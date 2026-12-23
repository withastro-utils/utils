import assert from 'node:assert/strict';
import test from 'node:test';
import { sealSession, openSession } from '../dist/session-token.js';
import { z } from 'zod';
import Bind from '../dist/components-control/form-utils/bind-form.js';
import { inputReturnValueAttr, toPatternAttribute, validateFormInput } from '../dist/components-control/input-parse.js';
import { parseFormData } from '../dist/form-tools/post.js';
import { getOptionText, validateSelect } from '../dist/components-control/select.js';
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
    return sealSession({ 'request-validation-secret': 'kept' }, 7 * DAY, iat);
}

test('a session is renewed only after half of its life', async () => {
    const fresh = await visit(sessionCookie(3));
    assert.deepEqual(fresh.headers.getSetCookie(), []);

    const old = await visit(sessionCookie(4));
    const [cookie] = old.headers.getSetCookie();
    const { session, exp } = openSession(cookie.match(/session=([^;]+)/)[1]);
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

test('a search param set to null or undefined is removed, the text "null" is kept', () => {
    const forms = new FormsReact({ request: { url: 'https://site.test/list?episode=1&user=2' } });
    const { search, redirect } = forms.updateSearchParams();
    search.set('episode', null);
    search.set('user', undefined);
    search.set('name', 'null');
    search.set('page', 0);
    redirect();

    assert.equal(forms.overrideResponse.headers.get('Location'), './list?name=null&page=0');
});

test('a date limit given as a Date accepts the day the browser accepts', async () => {
    const limit = new Date(2026, 0, 31);
    const bind = await submit('2026-01-31', undefined, { type: 'date', min: limit, max: limit });

    assert.deepEqual(bind.errors, []);
});

test('replacing the session object is saved with the same CSRF secret', async () => {
    const context = { locals: {}, request: new Request('http://site.test/'), cookies: { get: () => ({ value: sessionCookie(1) }) }, props: {} };
    const response = await middleware(context, async () => {
        context.locals.session = { user: 'new' };
        return new Response('<p>', { headers: { 'content-type': 'text/html' } });
    });

    const [cookie] = response.headers.getSetCookie();
    assert.deepEqual(openSession(cookie.match(/session=([^;]+)/)[1]).session, { user: 'new', 'request-validation-secret': 'kept' });
});

test('a redirect response with fixed headers still gets the session cookie', async () => {
    const context = { locals: {}, request: new Request('http://site.test/'), cookies: { get: () => ({ value: sessionCookie(5) }) }, props: {} };
    const response = await middleware(context, async () => {
        context.locals.forms.overrideResponse = Response.redirect('http://site.test/next');
        return new Response('<p>', { headers: { 'content-type': 'text/html' } });
    });

    assert.equal(response.status, 302);
    assert.equal(response.headers.get('location'), 'http://site.test/next');
    assert.equal(response.headers.getSetCookie().length, 1);
});

test('a required checkbox must be checked', async () => {
    const check = async (required, sent) => {
        const body = new FormData();
        if (sent) body.set('field', sent);
        const bind = Bind({});
        const request = new Request('http://site.test', { method: 'POST', body });
        await validateFormInput({ props: { name: 'field', type: 'checkbox', required }, request, locals: {} }, bind, '');
        return [bind.errors.length, bind.field];
    };

    assert.deepEqual(await check(true), [1, undefined]);
    assert.deepEqual(await check(true, 'on'), [0, true]);
    assert.deepEqual(await check(false), [0, false]);
});

test('a body that is not a form is read as an empty form', async () => {
    const request = new Request('http://site.test', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });

    assert.deepEqual([...await parseFormData(request)], []);
});

test('a broken date limit refuses the value, an empty one is ignored', async () => {
    const errors = async min => {
        const body = new URLSearchParams({ field: '1900-01-01' });
        const request = new Request('http://site.test', { method: 'POST', body });
        const bind = new Bind();
        await validateFormInput({ props: { name: 'field', type: 'date', min }, request, locals: {} }, bind, '');
        return bind.errors.length;
    };

    assert.equal(await errors(new Date('bad')), 1);
    assert.equal(await errors(''), 0);
});

test('a boolean value ticks a checkbox by default, a text value does not', () => {
    const render = (props, bound = {}) => inputReturnValueAttr({ props: { type: 'checkbox', name: 'field', ...props } }, bound);
    assert.deepEqual(render({ value: true }), { checked: true });
    assert.deepEqual(render({ value: false }), { checked: false });
    assert.deepEqual(render({ value: 'yes' }), { checked: undefined });
    assert.deepEqual(render({ value: true }, { field: false }), { checked: false });
});

test('an empty choice in a number or date select is not 0 or 1970', async () => {
    for (const type of ['number', 'date']) {
        for (const multiple of [false, true]) {
            const body = new URLSearchParams({ field: '' });
            const request = new Request('http://site.test', { method: 'POST', body });
            const bind = new Bind();
            await validateSelect({ props: { name: 'field', type, multiple }, request, locals: {} }, bind, '');
            assert.deepEqual(bind.field, multiple ? [] : null);
        }
    }
});

function render(cookie, page) {
    const context = { locals: {}, request: new Request('http://site.test/'), cookies: { get: () => cookie && { value: cookie } }, props: {} };
    return middleware(context, async () => page(context));
}

const html = (headers = {}) => new Response('<p>', { headers: { 'content-type': 'text/html', ...headers } });

test('every response is private to a shared cache, whether or not the page uses the session', async () => {
    const valid = sessionCookie(0);
    const results = [
        await render(valid, ({ locals }) => (locals.session.user, html())),
        await render(valid, () => html()),
        await render(valid, () => Response.json({ ok: true })),
        await render(undefined, () => html()),
    ];

    assert.deepEqual(results.map(response => response.headers.get('cache-control')), ['private', 'private', 'private', 'private']);
    assert.deepEqual(await results[2].json(), { ok: true });
});

test('a Cache-Control that the page set is kept', async () => {
    for (const value of ['public, s-maxage=60', 'no-store']) {
        const response = await render(sessionCookie(0), ({ locals }) => (locals.session.user, html({ 'cache-control': value })));
        assert.equal(response.headers.get('cache-control'), value);
    }
});

test('a response that can be changed is the same one, one with fixed headers is copied', async () => {
    const original = Response.json({ ok: true });
    const same = await render(sessionCookie(0), () => original);
    assert.equal(same, original);
    assert.equal(same.headers.get('cache-control'), 'private');

    const redirect = await render(sessionCookie(0), () => Response.redirect('http://site.test/next'));
    assert.equal(redirect.status, 302);
    assert.equal(redirect.headers.get('location'), 'http://site.test/next');
    assert.equal(redirect.headers.get('cache-control'), 'private');
});
