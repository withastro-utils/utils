import { createHmac, hkdfSync, timingSafeEqual } from 'node:crypto';
import { FORM_OPTIONS } from './settings.js';

const KEY_PURPOSE = 'astro-forms:session:v1';

export type SessionPayload = { session: any, iat: number, exp?: number };

let cachedKey: { secret: string, key: Buffer } | undefined;

function getKey() {
    const secret = FORM_OPTIONS.secret!;
    if (cachedKey?.secret !== secret) {
        cachedKey = { secret, key: Buffer.from(hkdfSync('sha256', secret, Buffer.alloc(0), KEY_PURPOSE, 32)) };
    }
    return cachedKey.key;
}

const mac = (payload: string) => createHmac('sha256', getKey()).update(payload).digest();

/** `payload.signature`, both base64url. Signed with the forms secret, not encrypted. */
export function signSession(session: any, lifetimeSeconds?: number, iat = Math.floor(Date.now() / 1000)) {
    const exp = lifetimeSeconds == null ? undefined : iat + lifetimeSeconds;
    const payload = Buffer.from(JSON.stringify({ session, iat, exp })).toString('base64url');
    return `${payload}.${mac(payload).toString('base64url')}`;
}

export function verifySession(token: string): SessionPayload {
    const [payload, signature, extra] = token.split('.');
    const expected = payload && mac(payload);
    const given = Buffer.from(signature ?? '', 'base64url');
    if (!expected || extra !== undefined || given.length !== expected.length || !timingSafeEqual(given, expected)) {
        throw new Error('Invalid session');
    }

    const data: SessionPayload = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (data.exp != null && Date.now() / 1000 >= data.exp) {
        throw new Error('Session expired');
    }
    return data;
}
