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

test('values can not break out of the script tag', () => {
    const forms = new FormsReact({});
    forms.alert('</script><script>alert(1)</script>');
    forms.redirectTimeoutSeconds('\\"</script>');
    assert.ok(!forms.scriptToRun.includes('<'));
});

async function upload(info, serverOptions = {}) {
    const astro = { locals: { session: {}, __formsInternalUtils: { FORM_OPTIONS } } };
    const { token, filed } = await createFormToken(astro);

    const body = new FormData();
    body.set(filed, token);
    body.set('astroBigFileUpload', 'true');
    body.set('info', JSON.stringify({ uploadId: randomUUID(), ...info }));
    body.set('file', new File(['data'], 'video.mp4'));
    astro.request = new Request('http://site.test/upload', { method: 'POST', body });

    const tempDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'forms-test-'));
    try {
        await processBigFileUpload(astro, { tempDirectory, ...serverOptions });
    } catch (thrown) {
        return thrown.response.json();
    } finally {
        await fs.rm(tempDirectory, { recursive: true, force: true });
    }
}

test('an upload can not declare a huge amount of parts', async () => {
    const result = await upload({ uploadSize: 4, part: 1e9, total: 1e9 });
    assert.equal(result.error, 'Invalid request');
});

test('the upload directory size limit is enforced', async () => {
    const result = await upload({ uploadSize: 100, part: 1, total: 2 }, { maxDirectorySize: 50 });
    assert.equal(result.error, 'Directory size exceeded');
});
