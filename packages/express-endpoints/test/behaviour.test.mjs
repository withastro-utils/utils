import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { z } from 'zod';
import { ExpressError, ExpressRoute } from '../dist/index.js';

function context(init = {}) {
    const url = 'http://site.test/route';
    return { request: new Request(url, init), url: new URL(url), params: {}, locals: {}, clientAddress: '127.0.0.1' };
}

const call = (handler, init) => new ExpressRoute().route(handler)(context(init));
const post = (type, body) => ({ method: 'POST', headers: { 'content-type': type }, body });

test('a broken multipart body is a bad request', async () => {
    const response = await call((req, res) => res.send('ran'), post('multipart/form-data; boundary=x', 'garbage'));

    assert.equal(response.status, 400);
    assert.equal(await response.text(), 'Invalid request');
});

test('a urlencoded body has the same shape as other bodies', async () => {
    const schema = { body: z.object({ name: z.string(), tag: z.array(z.string()) }) };
    const route = new ExpressRoute().validate(schema).route((req, res) => res.json([req.body, req.param('name')]));
    const response = await route(context(post('application/x-www-form-urlencoded', 'name=Dan&tag=a&tag=b')));

    assert.deepEqual(await response.json(), [{ name: 'Dan', tag: ['a', 'b'] }, 'Dan']);
});

test('statuses without a body are sent', async () => {
    const handlers = [
        (req, res) => res.status(204).end(),
        (req, res) => res.sendStatus(304),
        (req, res) => res.status(304).sendFile(import.meta.filename),
    ];

    for (const handler of handlers) {
        const response = await call(handler);
        assert.ok([204, 304].includes(response.status));
        assert.equal(response.body, null);
    }
});

test('attachment accepts any file name', async () => {
    const hebrew = await call((req, res) => res.attachment(import.meta.filename, 'קובץ.mjs'));
    assert.match(hebrew.headers.get('content-disposition'), /filename\*=UTF-8''%D7%A7/);

    const unnamed = await call((req, res) => res.attachment(import.meta.filename));
    assert.match(unnamed.headers.get('content-disposition'), /filename="?behaviour\.test\.mjs/);
});

test('is() matches short and full type names', async () => {
    const response = await call((req, res) => res.json([req.is('json'), req.is('application/json'), req.is('html')]), post('application/json', '{}'));

    assert.deepEqual(await response.json(), [true, true, false]);
});

test('param() works with a null JSON body', async () => {
    const response = await call((req, res) => res.send(req.param('a', 'default')), post('application/json', 'null'));

    assert.equal(await response.text(), 'default');
});

test('a cookie maxAge does not need to be whole seconds', async () => {
    const response = await call((req, res) => res.cookie('a', 'b', { maxAge: 1500 }).send('ok'));

    assert.match(response.headers.get('set-cookie'), /Max-Age=1/);
});

test('a body over the limit is rejected before the handler', async () => {
    const send = (type, body, bodyType = 'auto') => new ExpressRoute().body(bodyType, { limit: 20 })
        .route((req, res) => res.send('ran'))(context(post(type, body)));

    for (const [type, small] of [['application/json', '{"a":1}'], ['application/x-www-form-urlencoded', 'a=1'], ['text/plain', 'a']]) {
        assert.equal((await send(type, small)).status, 200);
        assert.equal((await send(type, small + ' '.repeat(30))).status, 413);
    }

    const multipart = new Request('http://s', { method: 'POST', body: new FormData() });
    const type = multipart.headers.get('content-type');
    assert.equal((await send(type, 'x'.repeat(30), 'multipart')).status, 413);
});

test('sendFile does not put the server path in the content type', async () => {
    const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'קובץ-'));
    const filePath = path.join(folder, 'no-extension');
    await fs.writeFile(filePath, 'x');

    const response = await call((req, res) => res.sendFile(filePath));
    assert.equal(response.headers.get('content-type'), 'application/octet-stream; charset=utf-8');

    const known = await call((req, res) => res.sendFile(import.meta.filename));
    assert.match(known.headers.get('content-type'), /^text\/javascript/);
    await fs.rm(folder, { recursive: true });
});

test('cookies are for the whole site unless a path is given, like express', async () => {
    const response = await call((req, res) => res.cookie('a', 'b').cookie('c', 'd', { path: '/api', maxAge: 0 }).clearCookie('e').send('ok'));
    const [a, c, e] = response.headers.getSetCookie();

    assert.match(a, /Path=\/(;|$)/);
    assert.match(c, /Max-Age=0.*Path=\/api|Path=\/api.*Max-Age=0/);
    assert.match(e, /Path=\/(;|$)/);
});

test('a used route brings its pending validation, for the next route only', async () => {
    const base = new ExpressRoute().validate({ query: z.object({ key: z.literal('secret') }) });
    const router = new ExpressRoute().use(base);
    const ran = (req, res) => res.send('ran');

    assert.equal((await router.route(ran)(context())).status, 400);
    assert.equal((await router.route(ran)(context())).status, 200);
});

test('using a route without a limit keeps the own body limit', async () => {
    const router = new ExpressRoute().body('text', { limit: 3 }).use(new ExpressRoute().body('text'));

    assert.equal((await router.route((req, res) => res.send('ran'))(context(post('text/plain', '0123456789')))).status, 413);
});

test('a HEAD request closes the response stream', async () => {
    let response;
    const router = new ExpressRoute().route((req, res) => { response = res; res.write('data'); });
    const result = await router(context({ method: 'HEAD' }));

    assert.equal(result.body, null);
    assert.equal(response.destroyed, true);
});

test('a client that leaves before a response without a body is not an error', async () => {
    const logged = console.error;
    const errors = [];
    console.error = error => errors.push(error);

    for (const [method, status] of [['HEAD', 200], ['GET', 204]]) {
        const abort = new AbortController();
        const router = new ExpressRoute().route((req, res) => {
            res.status(status);
            setTimeout(() => abort.abort(), 10);
        });

        assert.equal((await router(context({ method, signal: abort.signal }))).status, status);
    }

    console.error = logged;
    assert.deepEqual(errors, []);
});

test('a client that leaves before the first byte closes the response', async () => {
    const abort = new AbortController();
    let closed = false;
    const router = new ExpressRoute().route((req, res) => { res.on('close', () => { closed = true; }); });
    const finished = router(context({ signal: abort.signal }));
    setTimeout(() => abort.abort(), 20);
    await finished;

    assert.equal(closed, true);
});

test('auto parsing leaves other content types and empty JSON alone', async () => {
    const echo = (req, res) => res.json(req.body);
    for (const [type, body] of [['image/png', 'x'], ['raw', 'x'], ['application/json', ''], ['Application/JSON', '{}']]) {
        const response = await call(echo, post(type, body));

        assert.equal(response.status, 200, type);
        assert.deepEqual(await response.json(), {}, type);
    }
});

test('numbers and booleans are sent as JSON', async () => {
    for (const value of [5, true]) {
        const response = await call((req, res) => res.send(value));

        assert.equal(await response.json(), value);
    }
});

test('an ExpressError in a handler keeps its status', async () => {
    const logged = console.error;
    console.error = () => {};
    const response = await call(() => { throw new ExpressError('nope', 403); });
    console.error = logged;

    assert.equal(response.status, 403);
    assert.equal(await response.text(), 'nope');
});

test('non latin redirects and set content types are kept', async () => {
    const redirect = await call((req, res) => res.redirect('/search?q=שלום&a=%20'));
    assert.equal(redirect.headers.get('location'), '/search?q=%D7%A9%D7%9C%D7%95%D7%9D&a=%20');

    const json = await call((req, res) => res.set('Content-Type', 'application/problem+json').json({}));
    assert.equal(json.headers.get('content-type'), 'application/problem+json');
});

test('clearing a cookie ignores the maxAge it was set with', async () => {
    const response = await call((req, res) => res.clearCookie('a', { maxAge: 100000 }).end());

    assert.doesNotMatch(response.headers.get('set-cookie'), /Max-Age/);
});

test('the client address is read only when used', async () => {
    const prerendered = context();
    Object.defineProperty(prerendered, 'clientAddress', { get: () => { throw new Error('prerendered'); } });
    const response = await new ExpressRoute().route((req, res) => res.send('ok'))(prerendered);

    assert.equal(response.status, 200);
});

test('both the used and the own validation apply to the next route', async () => {
    const auth = new ExpressRoute().validate({ query: z.object({ key: z.literal('secret') }) });
    const router = new ExpressRoute().validate({ body: z.object({ name: z.string() }) }).use(auth);
    const route = router.route((req, res) => res.send('ran'));
    const send = (query, body) => {
        const request = context(post('application/json', body));
        request.url = new URL(`http://site.test/route${query}`);
        return route(request);
    };

    assert.equal((await send('', '{"name":"a"}')).status, 400);
    assert.equal((await send('?key=secret', '{"name":5}')).status, 400);
    assert.equal((await send('?key=secret', '{"name":"a"}')).status, 200);
});

test('a client that leaves early does not stop the handlers', async () => {
    const abort = new AbortController();
    let handled = false;
    const slow = async (req, res, next) => { await new Promise(resolve => setTimeout(resolve, 40)); next(); };
    const router = new ExpressRoute().use(slow).route((req, res) => {
        res.sendFile(new URL(import.meta.url).pathname);
        res.json({});
        handled = true;
    });
    const finished = router(context({ signal: abort.signal }));
    setTimeout(() => abort.abort(), 10);
    await finished;
    await new Promise(resolve => setTimeout(resolve, 80));

    assert.equal(handled, true);
});

test('an error message is sent as plain text', async () => {
    const logged = console.error;
    console.error = () => {};
    const response = await call((req, res) => {
        res.type('html');
        throw new ExpressError('<script>1</script>', 404);
    });
    console.error = logged;

    assert.match(response.headers.get('content-type'), /^text\/plain/);
});

test('a DELETE without a body reaches a form route', async () => {
    const route = new ExpressRoute().body('multipart').route((req, res) => res.send('ran'));

    assert.equal((await route(context({ method: 'DELETE' }))).status, 200);
});

test('the body limit has a default for every type and accepts text sizes', async () => {
    const send = (limitOptions, type, size, bodyType = 'auto') => new ExpressRoute().body(bodyType, limitOptions)
        .route((req, res) => res.send('ran'))(context(post(type, 'a'.repeat(size))));
    const MB = 1024 * 1024;

    assert.equal((await send({}, 'text/plain', MB)).status, 200);
    assert.equal((await send({}, 'text/plain', MB + 1)).status, 413);
    assert.equal((await send({}, 'application/json', 2 * MB)).status, 413);
    assert.equal((await send({}, 'application/octet-stream', 2 * MB, 'raw')).status, 200);
    assert.equal((await send({ limit: '1kb' }, 'text/plain', 1025)).status, 413);
    assert.equal((await send({ limit: '2MB' }, 'text/plain', 2 * MB)).status, 200);
    assert.equal((await send({ limit: Infinity }, 'text/plain', 20 * MB)).status, 200);
});

test('a body without a declared size is limited while it is read', async () => {
    const stream = new ReadableStream({
        pull(controller) {
            controller.enqueue(new Uint8Array(512));
        }
    });
    const init = { method: 'POST', headers: { 'content-type': 'text/plain' }, body: stream, duplex: 'half' };
    const response = await new ExpressRoute().body('text', { limit: '2kb' }).route((req, res) => res.send('ran'))(context(init));

    assert.equal(response.status, 413);
});

test('a wrong body limit fails when the route is built', () => {
    assert.throws(() => new ExpressRoute().body('json', { limit: 'big' }), /Invalid body limit/);
    assert.throws(() => new ExpressRoute().body('json', { limit: -1 }), /Invalid body limit/);
});

test('validate gives the handler the parsed values, with the transforms applied', async () => {
    const route = new ExpressRoute()
        .validate({
            params: { id: z.coerce.number() },
            query: z.object({ page: z.coerce.number().default(1) }),
            body: { name: z.string().trim() },
        })
        .route((req, res) => res.json([req.params, req.query, req.body]));
    const request = context(post('application/json', '{"name":"  Dan  ","extra":true}'));
    request.params = { id: '5' };

    assert.deepEqual(await (await route(request)).json(), [{ id: 5 }, { page: 1 }, { name: 'Dan' }]);
});

test('an invalid request gets 400 with the issues of every invalid part', async () => {
    const route = new ExpressRoute()
        .validate({ query: { page: z.coerce.number() }, body: { name: z.string() } })
        .route((req, res) => res.send('ran'));
    const response = await route(context(post('application/json', '{"name":5}')));
    const errors = await response.json();

    assert.equal(response.status, 400);
    assert.deepEqual(errors.map(error => error.type), ['query', 'body']);
    assert.deepEqual(errors[1].errors[0].path, ['name']);
});

test('validate can use its own error handler', async () => {
    const route = new ExpressRoute()
        .validate({ body: { name: z.string() }, handler: (errors, req, res) => res.status(422).json(errors.map(error => error.type)) })
        .route((req, res) => res.send('ran'));
    const response = await route(context(post('application/json', '{}')));

    assert.equal(response.status, 422);
    assert.deepEqual(await response.json(), ['body']);
});

test('every route of one router has its own validate', async () => {
    const router = new ExpressRoute();
    const ran = (req, res) => res.send('ran');
    const first = router.validate({ query: { a: z.string() } }).route(ran);
    const second = router.validate({ query: { b: z.string() } }).route(ran);
    const send = (route, query) => {
        const request = context();
        request.url = new URL(`http://site.test/route${query}`);
        return route(request);
    };

    assert.equal((await send(first, '?a=1')).status, 200);
    assert.equal((await send(first, '?b=1')).status, 400);
    assert.equal((await send(second, '?b=1')).status, 200);
    assert.equal((await send(second, '?a=1')).status, 400);
});

test('a form read by the route stays readable with request.formData()', async () => {
    const request = context(post('application/x-www-form-urlencoded', 'a=1')).request;
    const route = new ExpressRoute().route(async (req, res) => res.json([req.body, [...await request.formData()]]));
    const response = await route({ ...context(), request });

    assert.deepEqual(await response.json(), [{ a: '1' }, [['a', '1']]]);
});

test('a form that was already read is taken from request.formData()', async () => {
    const request = context(post('application/x-www-form-urlencoded', 'a=1&b=2')).request;
    const saved = await request.formData();
    request.formData = () => Promise.resolve(saved);
    const response = await new ExpressRoute().body('urlencoded', { limit: 1 }).route((req, res) => res.json(req.body))({ ...context(), request });

    assert.deepEqual(await response.json(), { a: '1', b: '2' });
});

test('a body that can not be read twice is a server error when it was already read', async () => {
    const request = context(post('application/json', '{}')).request;
    await request.text();
    const response = await new ExpressRoute().route((req, res) => res.send('ran'))({ ...context(), request });

    assert.equal(response.status, 500);
});
