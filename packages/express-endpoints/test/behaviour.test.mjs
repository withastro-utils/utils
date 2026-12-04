import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { z } from 'zod';
import { ExpressRoute } from '../dist/index.js';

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
