import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Transform } from 'node:stream';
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
    const options = { uploadDir, maxFieldsSize: 1000, maxTotalFileSize: 100_000 };
    const form = await parseAstroForm(request, options);
    await new Promise(resolve => setTimeout(resolve, 100));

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

test('a JSON string or array is not split into fields', async () => {
    for (const body of ['"abc"', '[1,2,3]', 'null', '5']) {
        assert.deepEqual([...(await parseBody('application/json', body)).keys()], [], body);
    }
});

async function parseFiles(sizes, options) {
    const body = new FormData();
    sizes.forEach((size, i) => body.append('file', new File([Buffer.alloc(size, 'x')], `${i}.bin`)));
    const request = new Request('http://site.test', { method: 'POST', body });
    const bytes = new Uint8Array(await request.arrayBuffer());
    const headers = new Headers(request.headers);
    headers.set('content-length', String(bytes.length));
    return parseAstroForm(new Request('http://site.test', { method: 'POST', headers, body: bytes }), options);
}

test('a refused form leaves no files', () => withUploadDir(async uploadDir => {
    for (const [sizes, options] of [[[0, 5_000_000, 100], { allowEmptyFiles: false }], [[10, 10, 10, 10], { maxFiles: 1 }], [[10, 5000, 10], { maxFileSize: 100 }]]) {
        const form = await parseFiles(sizes, { uploadDir, ...options });
        await new Promise(resolve => setTimeout(resolve, 200));

        assert.deepEqual([...form.keys()], []);
        assert.deepEqual(await fs.readdir(uploadDir), [], JSON.stringify(options));
    }
}));

test('the multipart headers do not count against a small limit', () => withUploadDir(async uploadDir => {
    const form = await parseFiles([950], { uploadDir, maxTotalFileSize: 1000, maxFileSize: 1000, maxFieldsSize: 1 });

    assert.equal(form.getFile('file').size, 950);
}));

async function parseMultipart(parts, options) {
    const text = parts.map(([name, filename, content]) => `--x\r\nContent-Disposition: form-data; name="${name}"${filename == null ? '' : `; filename="${filename}"`}\r\n${filename == null ? '' : 'Content-Type: application/octet-stream\r\n'}\r\n${content}\r\n`).join('') + '--x--\r\n';
    const headers = { 'content-type': 'multipart/form-data; boundary=x' };
    return parseAstroForm(new Request('http://site.test', { method: 'POST', headers, body: text }), options);
}

test('an empty optional file input does not empty the form', () => withUploadDir(async uploadDir => {
    const form = await parseMultipart([['title', null, 'hello'], ['file', '', '']], { uploadDir });
    await new Promise(resolve => setTimeout(resolve, 100));

    assert.equal(form.getText('title'), 'hello');
    assert.equal(form.getFile('file'), null);
    assert.deepEqual(await fs.readdir(uploadDir), []);
}));

test('a file that could not be written fails the call', async () => {
    await assert.rejects(parseMultipart([['file', 'a.txt', 'abc']], { uploadDir: '/no/such/folder' }), { code: 'ENOENT' });
});

test('an exception from the filter option fails the call and not the process', () => withUploadDir(async uploadDir => {
    const filter = () => { throw new Error('bad filter'); };

    await assert.rejects(parseMultipart([['file', 'a.txt', 'abc']], { uploadDir, filter }), /bad filter/);
}));

test('the file size limit holds for a raw upload', () => withUploadDir(async uploadDir => {
    const headers = { 'content-type': 'application/octet-stream', 'x-file-name': 'a.bin', 'content-length': '1000' };
    const request = new Request('http://site.test', { method: 'POST', headers, body: 'x'.repeat(1000) });
    const form = await parseAstroForm(request, { uploadDir, maxFileSize: 10 });
    await new Promise(resolve => setTimeout(resolve, 100));

    assert.deepEqual([...form.keys()], []);
    assert.deepEqual(await fs.readdir(uploadDir), []);
}));

test('an exception from the file stream handler is the one reported', async () => {
    const fileWriteStreamHandler = () => { throw new Error('no stream'); };

    await assert.rejects(parseMultipart([['file', 'a.txt', 'abc']], { fileWriteStreamHandler }), /no stream/);
});

function rawForm(contentType, body) {
    const headers = { 'content-type': contentType, 'content-length': String(Buffer.byteLength(body)) };
    return new Request('http://site.test', { method: 'POST', headers, body });
}

const rawPart = (headers, value) => rawForm('multipart/form-data; boundary=b', `--b\r\n${headers}\r\n\r\n${value}\r\n--b--\r\n`);

test('a crafted file name header is refused before it can freeze the server', async () => {
    const header = `Content-Disposition: form-data; name="a"; ${'filename="'.repeat(120_000)}x`;
    const started = Date.now();
    const form = await parseAstroForm(rawPart(header, 'v'));

    assert.deepEqual([...form.keys()], []);
    assert.ok(Date.now() - started < 2000);
});

test('a content type naming two parsers does not raise the JSON limit', async () => {
    const body = JSON.stringify({ a: 'x'.repeat(2000) });
    const form = await parseAstroForm(rawForm('multipart/form-data; boundary=json', body), { maxFieldsSize: 1000 });

    assert.deepEqual([...form.keys()], []);
});

test('too many files leave nothing behind', () => withUploadDir(async uploadDir => {
    const file = name => `--b\r\nContent-Disposition: form-data; name="${name}"; filename="a.txt"\r\n\r\nx\r\n`;
    const type = 'multipart/form-data; boundary=b';

    await parseAstroForm(rawForm(type, `${file('a').repeat(1001)}--b--\r\n`), { uploadDir });
    await new Promise(resolve => setTimeout(resolve, 200));

    assert.deepEqual(await fs.readdir(uploadDir), []);
}));
