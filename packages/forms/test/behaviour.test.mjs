import assert from 'node:assert/strict';
import test from 'node:test';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import Bind from '../dist/components-control/form-utils/bind-form.js';
import { toPatternAttribute, validateFormInput } from '../dist/components-control/input-parse.js';
import { getOptionText } from '../dist/components-control/select.js';
import { createFormToken } from '../dist/form-tools/csrf.js';
import FormsReact from '../dist/form-tools/forms-react.js';
import astroForms from '../dist/middleware.js';

const secret = 'a'.repeat(32);
const middleware = astroForms({ secret, logs: () => {} });
const DAY = 60 * 60 * 24;

function visit(cookie, page = () => new Response('<p>', { headers: { 'content-type': 'text/html' } })) {
    const context = { locals: {}, request: new Request('http://site.test/'), cookies: { get: () => cookie && { value: cookie } }, props: {} };
    return middleware(context, async () => page());
}

function sessionCookie(daysOld) {
    const iat = Math.floor(Date.now() / 1000) - daysOld * DAY;
    return jwt.sign({ session: { 'request-validation-secret': 'kept' }, iat }, secret, { expiresIn: 7 * DAY });
}

test('a session is renewed only after half of its life', async () => {
    const fresh = await visit(sessionCookie(3));
    assert.deepEqual(fresh.headers.getSetCookie(), []);

    const old = await visit(sessionCookie(4));
    const [cookie] = old.headers.getSetCookie();
    const { session, exp } = jwt.verify(cookie.match(/session=([^;]+)/)[1], secret);
    assert.equal(session['request-validation-secret'], 'kept');
    assert.ok(exp > Date.now() / 1000 + 6 * DAY);
});

test('cookies set by the page are kept', async () => {
    const response = await visit(undefined, () => new Response('<p>', { headers: { 'content-type': 'text/html', 'set-cookie': 'mine=1' } }));
    assert.deepEqual(response.headers.getSetCookie().map(cookie => cookie.split('=')[0]), ['mine', 'session']);
});

test('a search param redirect stays on the site', () => {
    for (const pathname of ['/anime/http:evil.example', '/anime/tag:foo', '/anime/']) {
        const page = `https://site.test${pathname}`;
        const forms = new FormsReact({ request: { url: page } });
        forms.updateOneSearchParam('page', '2');

        const target = new URL(forms.overrideResponse.headers.get('Location'), page);
        assert.equal(target.href, `${page}?page=2`);
    }
});

async function submit(value, validate, props = {}) {
    const locals = { session: {} };
    const { token, filed } = await createFormToken({ locals });
    const body = new FormData();
    body.set(filed, token);
    body.set('field', value);

    const bind = Bind();
    const request = new Request('http://site.test/', { method: 'POST', body });
    await validateFormInput({ locals, request, props: { type: 'text', name: 'field', validate, ...props } }, bind, '');
    return bind;
}

test('a validate function can return 0, false or an empty string', async () => {
    for (const value of [0, false, '']) {
        const bind = await submit('text', () => ({ value }));
        assert.equal(bind.field, value);
    }
});

test('an async zod schema validates the input', async () => {
    const schema = z.string().refine(async value => value === 'good', 'Not good');

    assert.equal((await submit('good', schema)).field, 'good');
    assert.equal((await submit('bad', schema)).errors[0].message, 'Not good');
});

test('option text is what the browser submits', () => {
    assert.equal(getOptionText('\n    אצ&#39;י &amp; &quot;x&quot;\n  y  '), 'אצ\'י & "x" y');
});

test('new lines are counted like the browser counts them', async () => {
    const bind = await submit('abc\r\ndef', undefined, { maxlength: 7 });

    assert.deepEqual(bind.errors, []);
    assert.equal(bind.field, 'abc\ndef');
});

test('the pattern attribute accepts what the server accepts', () => {
    for (const pattern of [/^[a-z]+$/, /\d/, /a|b/]) {
        // How a browser applies the attribute
        const browser = new RegExp(`^(?:${toPatternAttribute(pattern)})$`, 'v');
        for (const value of ['abc', 'x1y', 'zzbz', '123', 'ABC', '']) {
            assert.equal(browser.test(value), pattern.test(value), `${pattern} ${value}`);
        }
    }
    assert.equal(toPatternAttribute(/abc/i), undefined);
});

test('every empty search param is removed', () => {
    const forms = new FormsReact({ request: { url: 'https://site.test/list?a=&b=&c=&t=&t=x&keep=1' } });
    forms.updateSearchParams().redirect();

    assert.equal(forms.overrideResponse.headers.get('Location'), './list?t=x&keep=1');
});

test('a date limit given as a Date accepts the day the browser accepts', async () => {
    const limit = new Date(2026, 0, 31);
    const bind = await submit('2026-01-31', undefined, { type: 'date', min: limit, max: limit });

    assert.deepEqual(bind.errors, []);
});
