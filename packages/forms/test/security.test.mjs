import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import Bind from '../dist/components-control/form-utils/bind-form.js';
import ViewStateManager from '../dist/components-control/form-utils/view-state.js';
import { processBigFileUpload } from '../dist/components/form/UploadBigFile/uploadBigFileServer.js';
import { createFormToken } from '../dist/form-tools/csrf.js';
import FormsReact from '../dist/form-tools/forms-react.js';
import { inputReturnValueAttr, validateFormInput } from '../dist/components-control/input-parse.js';
import { validateSelect } from '../dist/components-control/select.js';
import { JWTSession } from '../dist/jwt-session.js';
import { parseFormData } from '../dist/form-tools/post.js';
import astroForms from '../dist/middleware.js';
import { FORM_OPTIONS } from '../dist/settings.js';

astroForms({ secret: 'a'.repeat(32), logs: () => {} });

function visit({ page = '/page?id=1', visitor = 'visitor-a', form = 'form-a', sent } = {}) {
    const body = new FormData();
    if (sent) body.set(`__view-state${form}`, sent);

    const alerts = [];
    const locals = {
        session: { 'request-validation-secret': visitor },
        forms: { alert: message => alerts.push(message) },
        __formsInternalUtils: { FORM_OPTIONS },
    };
    const request = new Request(`http://site.test${page}`, { method: 'POST', body });
    const bind = Bind({ admin: false });
    const viewState = new ViewStateManager(bind, {}, { request, locals, props: {} }, form);
    return { viewState, bind, alerts, locals };
}

async function createState() {
    const { viewState, bind } = visit();
    bind.admin = true;
    return viewState.createViewState();
}

async function assertRejected(options) {
    const { viewState, bind, alerts } = visit(options);
    assert.equal(await viewState.loadState(), false);
    assert.equal(bind.admin, false);
    assert.equal(alerts.length, 1);
}

function changePart(state, index, change) {
    const parts = state.split('.');
    parts[index] = change(Buffer.from(parts[index], 'base64')).toString('base64');
    return parts.join('.');
}

const flipFirstByte = bytes => Buffer.from([bytes[0] ^ 1, ...bytes.subarray(1)]);

test('a genuine view state is loaded', async () => {
    const { viewState, bind, alerts } = visit({ sent: await createState() });
    assert.equal(await viewState.loadState(), true);
    assert.equal(bind.admin, true);
    assert.deepEqual(alerts, []);
});

test('a changed view state is rejected', async () => {
    const state = await createState();
    await assertRejected({ sent: changePart(state, 1, flipFirstByte) });
    await assertRejected({ sent: changePart(state, 2, flipFirstByte) });
    await assertRejected({ sent: changePart(state, 3, flipFirstByte) });
    await assertRejected({ sent: changePart(state, 2, tag => tag.subarray(0, 4)) });
    await assertRejected({ sent: 'aXY=.Y29udGVudA==' });
});

test('a view state can not be moved to another page, visitor or form', async () => {
    const sent = await createState();
    await assertRejected({ sent, page: '/page?id=2' });
    await assertRejected({ sent, visitor: 'visitor-b' });
    await assertRejected({ sent, form: 'form-b' });
});

test('an expired view state is rejected', async () => {
    const maxAge = FORM_OPTIONS.forms.viewStateMaxAge;
    FORM_OPTIONS.forms.viewStateMaxAge = -1;
    const sent = await createState();
    FORM_OPTIONS.forms.viewStateMaxAge = maxAge;

    await assertRejected({ sent });
});

test('a short secret is refused', () => {
    assert.throws(() => astroForms({ secret: 'secret' }), /at least 32/);
    astroForms({ secret: 'a'.repeat(32) });
});

test('a session lasts 7 days by default', () => {
    const session = new JWTSession({ get: () => undefined });
    session.sessionData.user = 'a';
    const response = session.addCookie(new Response());

    const cookie = response.headers.get('set-cookie');
    const token = cookie.split(';')[0].split('=')[1];
    const { iat, exp } = JSON.parse(Buffer.from(token.split('.')[1], 'base64url'));
    assert.equal(exp - iat, 60 * 60 * 24 * 7);
    assert.match(cookie, /Max-Age=604800/);
});

async function submitReadonly(validate, props, serverValue) {
    const body = new FormData();
    body.set('field', 'changed by the client');

    const request = new Request('http://site.test', { method: 'POST', body });
    const bind = Bind(serverValue === undefined ? {} : { field: serverValue });
    const astro = { props: { name: 'field', readonly: true, required: true, ...props }, request, locals: {} };
    const selected = await validate(astro, bind, '');
    return { value: bind.field, errors: bind.errors.length, selected };
}

test('a readonly input keeps the server value, whatever its type', async () => {
    const date = new Date('2024-05-01T10:30');
    const values = {
        text: 'abc', email: 'a@b.com', url: 'https://a.com', color: '#ff0000', checkbox: true, number: 5, int: 5,
        range: 5, date, 'datetime-local': date, month: date, week: date, time: date, json: { a: 1 }, file: undefined,
    };

    for (const [type, serverValue] of Object.entries(values)) {
        const result = await submitReadonly(validateFormInput, { type }, serverValue);
        assert.equal(result.value, serverValue, type);
        assert.equal(result.errors, 0, type);
    }
});

test('a readonly select keeps the server value', async () => {
    const result = await submitReadonly(validateSelect, { type: 'number', value: 1 }, 2);
    assert.deepEqual(result, { value: 2, errors: 0, selected: ['2'] });
});

test('a readonly value prop is bound when the form has none', async () => {
    assert.equal((await submitReadonly(validateFormInput, { type: 'number', value: 7 })).value, 7);
    assert.equal((await submitReadonly(validateFormInput, { type: 'radio', value: 'a' })).value, undefined);
    assert.equal((await submitReadonly(validateFormInput, { type: 'radio', value: 'b', checked: true })).value, 'b');
    assert.equal((await submitReadonly(validateFormInput, { type: 'radio', value: 'b', checked: true }, 'a')).value, 'a');
});

async function submitRadios(options, picked) {
    const body = new FormData();
    body.set('field', picked);

    const request = new Request('http://site.test', { method: 'POST', body });
    const bind = Bind({});
    for (const value of options) {
        await validateFormInput({ props: { type: 'radio', name: 'field', value }, request, locals: {} }, bind, '');
    }
    bind.__finishFormValidation();
    return { value: bind.field, errors: bind.errors.length };
}

test('every radio option can be picked, and only them', async () => {
    for (const picked of ['a', 'b', 'c']) {
        assert.deepEqual(await submitRadios(['a', 'b', 'c'], picked), { value: picked, errors: 0 });
    }
    assert.deepEqual(await submitRadios([1, 2], '2'), { value: '2', errors: 0 });
    assert.deepEqual(await submitRadios(['a', 'b'], 'z'), { value: undefined, errors: 1 });
});

test('a radio is checked by the bound value and keeps its own value', () => {
    const render = (value, bound, checked) => inputReturnValueAttr({ props: { type: 'radio', name: 'field', value, checked } }, Bind(bound));

    assert.deepEqual(render('a', { field: 'b' }, true), { checked: false });
    assert.deepEqual(render('b', { field: 'b' }), { checked: true });
    assert.deepEqual(render(2, { field: '2' }), { checked: true });
    assert.deepEqual(render('a', {}, true), { checked: true });
});

test('values can not break out of the script tag', () => {
    const forms = new FormsReact({});
    forms.alert('</script><script>alert(1)</script>');
    forms.redirectTimeoutSeconds('\\"</script>');
    assert.ok(!forms.scriptToRun.includes('<'));
});

async function postUpload(fields, serverOptions) {
    const astro = { locals: { session: {}, __formsInternalUtils: { FORM_OPTIONS } } };
    const { token, filed } = await createFormToken(astro);

    const body = new FormData();
    body.set(filed, token);
    body.set('astroBigFileUpload', 'true');
    for (const [key, value] of Object.entries(fields)) {
        body.set(key, value);
    }
    astro.request = new Request('http://site.test/upload', { method: 'POST', body });

    try {
        await processBigFileUpload(astro, serverOptions);
    } catch (thrown) {
        return thrown.response.json();
    }
}

function sendPart(info, serverOptions, content = 'data') {
    return postUpload({ info: JSON.stringify(info), file: new File([content], 'video.mp4') }, serverOptions);
}

async function waitForAssembly(uploadId, serverOptions) {
    while ((await postUpload({ wait: uploadId }, serverOptions)).wait) {
        await new Promise(resolve => setTimeout(resolve, 10));
    }
}

async function withTempDirectory(run) {
    const tempDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'forms-test-'));
    try {
        return await run(tempDirectory);
    } finally {
        await fs.rm(tempDirectory, { recursive: true, force: true });
    }
}

function upload(info, serverOptions = {}) {
    return withTempDirectory(tempDirectory => sendPart({ uploadId: randomUUID(), ...info }, { tempDirectory, ...serverOptions }));
}

test('a repeated last part assembles the file once', () => withTempDirectory(async tempDirectory => {
    for (let attempt = 0; attempt < 20; attempt++) {
        const uploadId = randomUUID();
        const content = 'x'.repeat(1_000_000);
        const info = { uploadId, uploadSize: content.length * 2, total: 2 };
        await sendPart({ ...info, part: 1 }, { tempDirectory }, content);

        const last = () => sendPart({ ...info, part: 2 }, { tempDirectory }, content);
        const first = last();
        await new Promise(resolve => setTimeout(resolve, attempt % 8));
        await Promise.all([first, last(), last()]);
        await waitForAssembly(uploadId, { tempDirectory });

        const file = await fs.stat(path.join(tempDirectory, uploadId));
        assert.equal(file.size, content.length * 2);
    }
}));

test('a failure after the upload is logged and not thrown', () => withTempDirectory(async tempDirectory => {
    const logs = [];
    const previousLogs = FORM_OPTIONS.logs;
    FORM_OPTIONS.logs = (type, message) => logs.push(message);

    const uploadId = randomUUID();
    const onFinished = () => { throw new Error('hook failed'); };
    await sendPart({ uploadId, uploadSize: 4, part: 1, total: 1 }, { tempDirectory, onFinished });
    await waitForAssembly(uploadId, { tempDirectory });
    FORM_OPTIONS.logs = previousLogs;

    assert.match(logs.join(), /hook failed/);
}));

test('an upload can not declare a huge amount of parts', async () => {
    const result = await upload({ uploadSize: 4, part: 1e9, total: 1e9 });
    assert.equal(result.error, 'Invalid request');
});

test('the upload directory size limit is enforced', async () => {
    const result = await upload({ uploadSize: 100, part: 1, total: 2 }, { maxDirectorySize: 50 });
    assert.equal(result.error, 'Directory size exceeded');
});

test('a folder removed during the size check does not stop the process', () => withTempDirectory(async tempDirectory => {
    await fs.mkdir(path.join(tempDirectory, 'chunks_finishing'));
    const readdir = fs.readdir;
    fs.readdir = async (folder, ...options) => {
        if (folder.endsWith('chunks_finishing')) await fs.rm(folder, { recursive: true, force: true });
        return readdir(folder, ...options);
    };

    const response = await sendPart({ uploadId: randomUUID(), uploadSize: 4, part: 1, total: 2 }, { tempDirectory, maxUploadTime: 1e9 });
    fs.readdir = readdir;

    assert.equal(response.ok, true);
}));

test('a form can be read more than once', async () => {
    const multipart = new FormData();
    multipart.set('a', '1');

    for (const body of [new URLSearchParams({ a: '1' }), multipart]) {
        const request = new Request('http://site.test', { method: 'POST', body });

        assert.equal((await parseFormData(request)).get('a'), '1');
        assert.equal((await parseFormData(request)).get('a'), '1');
        assert.equal((await request.formData()).get('a'), '1');
    }
});

test('a session change is saved on a response that is not HTML', async () => {
    const onRequest = astroForms({ secret: 'x'.repeat(32) });
    const locals = {};
    const response = await onRequest(
        { locals, request: new Request('http://site.test'), cookies: { get: () => undefined }, props: {} },
        async () => {
            locals.session.fingerprint = 'abc';
            return new Response('ok', { headers: { 'content-type': 'text/plain' } });
        }
    );

    assert.match(response.headers.get('set-cookie'), /^session=/);
    const untouched = await onRequest(
        { locals: {}, request: new Request('http://site.test'), cookies: { get: () => undefined }, props: {} },
        async () => new Response('ok', { headers: { 'content-type': 'text/plain' } })
    );
    assert.equal(untouched.headers.get('set-cookie'), null);
});
