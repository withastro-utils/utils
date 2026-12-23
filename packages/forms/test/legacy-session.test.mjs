// TODO: delete this file together with src/legacy-session.ts
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import test from 'node:test';
import { JWTSession } from '../dist/jwt-session.js';
import astroForms from '../dist/middleware.js';
import { openSession } from '../dist/session-token.js';

const secret = 'legacy-test-secret-legacy-test-secret';
const middleware = astroForms({ secret, logs: () => {} });

// Made by jsonwebtoken 9.0.3, the library of the previous version: sign({ session, iat }, secret, { expiresIn })
const SESSION = { 'request-validation-secret': 'legacy-csrf-secret', user: 'dana', list: [1, 2] };
const VALID = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzZXNzaW9uIjp7InJlcXVlc3QtdmFsaWRhdGlvbi1zZWNyZXQiOiJsZWdhY3ktY3NyZi1zZWNyZXQiLCJ1c2VyIjoiZGFuYSIsImxpc3QiOlsxLDJdfSwiaWF0IjoxNzY3MjI1NjAwLCJleHAiOjQ3NjcyMjU2MDB9.szQyXGW6aV44mnAigRyKbEOHRtIFf6RenyTcyCJpK4w';
const EXPIRED = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzZXNzaW9uIjp7InJlcXVlc3QtdmFsaWRhdGlvbi1zZWNyZXQiOiJsZWdhY3ktY3NyZi1zZWNyZXQiLCJ1c2VyIjoiZGFuYSIsImxpc3QiOlsxLDJdfSwiaWF0IjoxMDAwMDAwMDAwLCJleHAiOjEwMDAwMDAwNjB9.4sVcuiUQhBsYR_uRtmZznM2V_YU9TxNXUGs88ZDTEGg';

const b64 = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const forge = (header, payload, key = secret, algorithm = 'sha256') => {
    const content = `${b64(header)}.${b64(payload)}`;
    return `${content}.${createHmac(algorithm, key).update(content).digest('base64url')}`;
};
const payload = { session: { user: 'admin' }, iat: 1767225600, exp: 4767225600 };

const visit = cookie => {
    const context = { locals: {}, request: new Request('http://site.test/'), cookies: { get: () => ({ value: cookie }) }, props: {} };
    return middleware(context, async () => new Response('<p>', { headers: { 'content-type': 'text/html' } })).then(response => ({ response, context }));
};

test('a session of the previous version is read, and written again in the new format', async () => {
    assert.deepEqual(new JWTSession({ get: () => ({ value: VALID }) }).sessionData, SESSION);

    const { response, context } = await visit(VALID);
    assert.deepEqual(context.locals.session, SESSION);

    const [cookie] = response.headers.getSetCookie();
    const migrated = cookie.match(/session=([^;]+)/)[1];
    assert.ok(migrated.startsWith('v1.'));
    assert.deepEqual(openSession(migrated).session, SESSION);
    assert.ok(openSession(migrated).exp > Date.now() / 1000 + 6 * 24 * 60 * 60);

    // the new cookie is the one that is read from now on, and it is not written again
    const next = await visit(migrated);
    assert.deepEqual(next.response.headers.getSetCookie(), []);
    assert.deepEqual(next.context.locals.session, SESSION);
});

test('a session of the previous version that is expired, or not valid, starts an empty session', () => {
    const cases = {
        expired: EXPIRED,
        'signed with another secret': forge({ alg: 'HS256', typ: 'JWT' }, payload, 'another-secret-another-secret-xx'),
        'a changed payload': VALID.split('.').with(1, b64({ ...payload, session: { user: 'admin' } })).join('.'),
        'no algorithm': `${b64({ alg: 'none', typ: 'JWT' })}.${b64(payload)}.`,
        'another algorithm': forge({ alg: 'HS512', typ: 'JWT' }, payload, secret, 'sha512'),
        'no expiry': forge({ alg: 'HS256', typ: 'JWT' }, { session: { user: 'admin' }, iat: 1 }),
        'a missing signature': VALID.split('.').slice(0, 2).join('.'),
        'a signature with junk': `${VALID}!!`,
        garbage: 'garbage',
    };

    for (const [name, value] of Object.entries(cases)) {
        assert.deepEqual(new JWTSession({ get: () => ({ value }) }).sessionData, {}, name);
    }
});
