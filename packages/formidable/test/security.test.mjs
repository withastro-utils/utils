import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { parseAstroForm } from '../dist/index.js';

async function multipart(fileSize) {
    const body = new FormData();
    body.set('title', 'hello');
    body.set('file', new File([Buffer.alloc(fileSize, 'x')], 'a.bin'));
    const request = new Request('http://site.test', { method: 'POST', body });
    const bytes = new Uint8Array(await request.arrayBuffer());
    const headers = new Headers(request.headers);
    headers.set('content-length', String(bytes.length));
    return { bytes, headers };
}

function streamed({ bytes, headers }, chunkSize) {
    const state = { sent: 0 };
    const body = new ReadableStream({
        pull(controller) {
            if (state.sent >= bytes.length) return controller.close();
            controller.enqueue(bytes.slice(state.sent, state.sent + chunkSize));
            state.sent += chunkSize;
        },
    });
    return { state, request: new Request('http://site.test', { method: 'POST', headers, body, duplex: 'half' }) };
}

async function withUploadDir(run) {
    const uploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'formidable-test-'));
    try {
        await run(uploadDir);
    } finally {
        await fs.rm(uploadDir, { recursive: true, force: true });
    }
}

test('a form sent in small chunks is parsed', () => withUploadDir(async uploadDir => {
    for (const chunkSize of [7, 1000, 1_000_000]) {
        const { request } = streamed(await multipart(5000), chunkSize);
        const form = await parseAstroForm(request, { uploadDir });

        assert.equal(form.getText('title'), 'hello');
        assert.equal(form.getFile('file').size, 5000);
    }
}));

test('reading stops at the size limit and leaves no files', () => withUploadDir(async uploadDir => {
    const { request, state } = streamed(await multipart(5_000_000), 10_000);
    let filesStarted = 0;
    const options = { uploadDir, maxFieldsSize: 1000, maxTotalFileSize: 100_000, filename: () => `upload-${++filesStarted}` };
    const form = await parseAstroForm(request, options);
    await new Promise(resolve => setTimeout(resolve, 100));

    assert.equal(filesStarted, 0);
    assert.deepEqual([...form.keys()], []);
    assert.ok(state.sent < 200_000, `read ${state.sent} bytes`);
    assert.deepEqual(await fs.readdir(uploadDir), []);
}));

test('there is a size limit without any options', async () => {
    const parse = async (type, body) => {
        const headers = { 'content-type': type, 'content-length': String(body.length) };
        return parseAstroForm(new Request('http://site.test', { method: 'POST', headers, body }));
    };

    const small = await parse('application/x-www-form-urlencoded', 'a=1');
    assert.equal(small.getText('a'), '1');

    const big = await parse('application/x-www-form-urlencoded', 'a=' + 'x'.repeat(25 * 1024 * 1024));
    assert.deepEqual([...big.keys()], []);
});

const parseBody = (type, body) => {
    const headers = { 'content-type': type, 'content-length': String(Buffer.byteLength(body)) };
    return parseAstroForm(new Request('http://site.test', { method: 'POST', headers, body }));
};

test('JSON values of any type are read', async () => {
    const form = await parseBody('application/json', '{"name":"Dan","age":5,"empty":null,"tags":["a","b"]}');

    assert.equal(form.getText('name'), 'Dan');
    assert.equal(form.getText('age'), '5');
    assert.equal(form.getText('empty'), 'null');
    assert.deepEqual(form.getAllText('tags'), ['a', 'b']);
});

test('a value that can not be read fails the call and not the process', async () => {
    await assert.rejects(parseBody('application/json', '{"a":{"toString":1}}'), TypeError);
});
