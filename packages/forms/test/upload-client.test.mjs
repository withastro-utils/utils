import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.window = { clientWFS: {} };
globalThis.location = { href: 'http://site.test/' };
globalThis.document = { querySelector: () => null, createElement: () => ({}) };

let respond;
let requests = 0;
globalThis.XMLHttpRequest = class {
    upload = {};
    open() {}
    send(formData) {
        requests++;
        setTimeout(() => {
            const { status, type, body } = respond(formData);
            Object.assign(this, { status, responseText: body });
            this.getResponseHeader = () => type;
            this.onload();
        }, 1);
    }
};

const { uploadAllFiles } = await import('../dist/components/form/UploadBigFile/uploadBigFileClient.js');

const options = { retryChunks: 1, retryDelay: 1, chunkSize: 1024, parallelChunks: 3, parallelUploads: 3, waitFinishDelay: 1 };
const json = value => ({ status: 200, type: 'application/json', body: JSON.stringify(value) });

function fileInput(count) {
    const added = [];
    return {
        name: 'video',
        added,
        files: Array.from({ length: count }, (_, i) => new File(['data'], `file-${i}.txt`)),
        removeAttribute() { this.name = ''; },
        before: element => added.push(element),
    };
}

const results = input => input.added.map(element => ({ name: element.name, failed: JSON.parse(element.value.slice('big-file:'.length)).failed }));

test('every file of a multiple upload keeps the input name', async () => {
    respond = () => json({ ok: true });
    const input = fileInput(5);
    await uploadAllFiles([input], options);

    assert.deepEqual(results(input), Array(5).fill({ name: 'video', failed: undefined }));
});

test('failed uploads do not freeze the page', async () => {
    respond = () => json({ ok: false, retry: false });
    const input = fileInput(5);
    requests = 0;
    await uploadAllFiles([input], options);

    assert.equal(requests, 3);
    assert.deepEqual(results(input), Array(5).fill({ name: 'video', failed: true }));
});

test('an HTML response fails the upload instead of hanging', async () => {
    respond = () => ({ status: 200, type: 'text/html', body: '<p>' });
    const input = fileInput(1);
    requests = 0;
    await uploadAllFiles([input], options);

    assert.equal(requests, 1);

    assert.deepEqual(results(input), [{ name: 'video', failed: true }]);
});

test('uploads of files with the same name are all awaited', async () => {
    respond = () => json({ ok: true });
    const inputs = [fileInput(1), fileInput(1)];
    await uploadAllFiles(inputs, options);

    assert.deepEqual(inputs.map(input => input.added.length), [1, 1]);
});

test('files are sent in the selected order, not the finishing order', async () => {
    respond = () => json({ ok: true });
    const input = fileInput(3);
    const send = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.send = function (formData) {
        const isFirstFile = formData.get('file')?.size === 5;
        setTimeout(() => send.call(this, formData), isFirstFile ? 50 : 0);
    };
    input.files[0] = new File(['first'], 'file-0.txt');

    await uploadAllFiles([input], options);
    XMLHttpRequest.prototype.send = send;

    const names = input.added.map(element => JSON.parse(element.value.slice('big-file:'.length)).name);
    assert.deepEqual(names, ['file-0.txt', 'file-1.txt', 'file-2.txt']);
});
