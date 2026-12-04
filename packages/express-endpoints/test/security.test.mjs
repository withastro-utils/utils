import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync } from 'node:child_process';
import test from 'node:test';
import { ExpressError, ExpressRoute } from '../dist/index.js';

function context(init = {}) {
    const url = 'http://site.test/route';
    return { request: new Request(url, init), url: new URL(url), params: {}, locals: {}, clientAddress: '127.0.0.1' };
}

function openCount(filePath) {
    return Number(execSync(`lsof -p ${process.pid} | grep -c ${path.basename(filePath)} || true`).toString());
}

const sendFileRoute = filePath => new ExpressRoute().route((req, res) => res.sendFile(filePath));

test('sendFile sends the whole file', async () => {
    const filePath = path.join(os.tmpdir(), `endpoints-small-${process.pid}`);
    fs.writeFileSync(filePath, 'x'.repeat(1_000_000));

    const response = await sendFileRoute(filePath)(context());
    assert.equal((await response.text()).length, 1_000_000);
    fs.rmSync(filePath);
});

test('sendFile closes the file when the download is cancelled', async () => {
    const filePath = path.join(os.tmpdir(), `endpoints-big-${process.pid}`);
    fs.writeFileSync(filePath, Buffer.alloc(10_000_000));

    for (let i = 0; i < 10; i++) {
        const response = await sendFileRoute(filePath)(context());
        const reader = response.body.getReader();
        await reader.read();
        await reader.cancel();
    }
    await new Promise(resolve => setTimeout(resolve, 200));

    assert.equal(openCount(filePath), 0);
    fs.rmSync(filePath);
});

test('sendFile of a missing file does not leak the path', async () => {
    const logged = console.error;
    console.error = () => {};
    const response = await sendFileRoute('/no/such/file')(context());
    console.error = logged;

    assert.equal(response.status, 404);
    assert.equal(await response.text(), 'Not Found');
});

const echo = new ExpressRoute().route((req, res) => res.json({
    body: req.body,
    plainPrototype: Object.getPrototypeOf(req.body) === Object.prototype,
    files: Object.fromEntries(Object.entries(req.filesMany).map(([key, files]) => [key, files.length])),
}));

test('multipart field names can not touch the prototype', async () => {
    const body = new FormData();
    body.append('__proto__', 'injected');
    body.append('__proto__', new File(['a'], 'a.txt'));
    body.append('constructor', 'one');
    body.append('toString', new File(['a'], 'a.txt'));
    body.append('empty', '');
    body.append('empty', 'second');

    const response = await echo(context({ method: 'POST', body }));
    assert.deepEqual(await response.json(), {
        body: { constructor: 'one', empty: ['', 'second'] },
        plainPrototype: true,
        files: { toString: 1 },
    });
});

test('a body that can not be parsed is a 400', async () => {
    for (const contentType of ['application/json', 'multipart/form-data']) {
        const init = { method: 'POST', body: '{bad', headers: { 'content-type': contentType } };

        const response = await echo(context(init));
        assert.equal(response.status, 400, contentType);
        assert.doesNotMatch(await response.text(), /JSON|position/);
    }
});

test('404 when every middleware calls next()', async () => {
    const route = new ExpressRoute().use((req, res, next) => next()).route((req, res, next) => next());

    const response = await route(context());
    assert.equal(response.status, 404);
    assert.equal(await response.text(), 'Not Found');
});

test('a response that is still streaming is not replaced with 404', async () => {
    const route = new ExpressRoute().route((req, res, next) => {
        res.write('first ');
        setTimeout(() => res.end('second'), 20);
        next();
    });

    const response = await route(context());
    assert.equal(response.status, 200);
    assert.equal(await response.text(), 'first second');
});

test('a middleware can respond later without calling next()', async () => {
    const route = new ExpressRoute().route((req, res) => {
        setTimeout(() => res.send('later'), 20);
    });

    const response = await route(context());
    assert.equal(response.status, 200);
    assert.equal(await response.text(), 'later');
});

test('an error with a status that has no name keeps the status', async () => {
    const handler = () => { throw new ExpressError('upstream failed', 520); };
    const response = await new ExpressRoute().route(handler)(context());

    assert.equal(response.status, 520);
    assert.equal(await response.text(), '520');
});
