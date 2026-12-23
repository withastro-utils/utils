// TODO: delete this file, and the "legacy" lines in jwt-session.ts, once the sessions of the previous version have expired (7 days by default).
import { createHmac, timingSafeEqual } from 'node:crypto';
import { FORM_OPTIONS } from './settings.js';
import type { SessionPayload } from './session-token.js';

const BASE64URL = /^[\w-]+$/;

/** The previous version kept the session in a JSON Web Token signed with HS256, the new one starts with `v1.` */
export const isLegacySession = (token: string) => !token.startsWith('v1.');

export function openLegacySession(token: string): SessionPayload {
    const parts = token.split('.');
    if (parts.length !== 3 || !parts.every(part => BASE64URL.test(part))) {
        throw new Error('Invalid session');
    }

    const [header, payload, signature] = parts;
    const expected = createHmac('sha256', FORM_OPTIONS.secret!).update(`${header}.${payload}`).digest();
    const given = Buffer.from(signature, 'base64url');
    if (JSON.parse(Buffer.from(header, 'base64url').toString()).alg !== 'HS256' || given.length !== expected.length || !timingSafeEqual(given, expected)) {
        throw new Error('Invalid session');
    }

    const data: SessionPayload = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (!Number.isFinite(data.exp) || Date.now() / 1000 >= data.exp) {
        throw new Error('Session expired');
    }
    return data;
}
