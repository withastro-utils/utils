import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { FORM_OPTIONS } from './settings.js';

const VERSION = 'v1';
const PURPOSE = 'astro-forms:session:v1';
const ALGORITHM = 'aes-256-gcm';
const SALT_LENGTH = 16;
const KEY_LENGTH = 32;
const NONCE_LENGTH = 12;
const TAG_LENGTH = 16;
const MAX_SESSION_BYTES = 1024 * 1024;
const BASE64URL = /^[\w-]+$/;

export const DEFAULT_SESSION_SECONDS = 60 * 60 * 24 * 7;

export type SessionPayload = { session: any, iat: number, exp: number };

// A new key for every session, so one key never encrypts two messages
function deriveKey(salt: Buffer) {
    const bytes = Buffer.from(hkdfSync('sha256', FORM_OPTIONS.secret!, salt, PURPOSE, KEY_LENGTH + NONCE_LENGTH));
    return { key: bytes.subarray(0, KEY_LENGTH), nonce: bytes.subarray(KEY_LENGTH) };
}

/** `version.salt.tag.content`, all base64url: the session is compressed, then encrypted and authenticated with the forms secret. */
export function sealSession(session: any, lifetimeSeconds: number, iat = Math.floor(Date.now() / 1000)) {
    const salt = randomBytes(SALT_LENGTH);
    const { key, nonce } = deriveKey(salt);
    const cipher = createCipheriv(ALGORITHM, key, nonce, { authTagLength: TAG_LENGTH });
    cipher.setAAD(Buffer.from(PURPOSE));

    const compressed = deflateRawSync(JSON.stringify({ session, iat, exp: iat + lifetimeSeconds }));
    const content = Buffer.concat([cipher.update(compressed), cipher.final()]);
    return [VERSION, salt, cipher.getAuthTag(), content].map(part => typeof part === 'string' ? part : part.toString('base64url')).join('.');
}

export function openSession(token: string): SessionPayload {
    const parts = token.split('.');
    if (parts.length !== 4 || parts[0] !== VERSION || !parts.slice(1).every(part => BASE64URL.test(part))) {
        throw new Error('Invalid session');
    }

    let data: SessionPayload;
    try {
        const [salt, tag, content] = parts.slice(1).map(part => Buffer.from(part, 'base64url'));
        if (salt.length !== SALT_LENGTH) throw new Error('salt');

        const { key, nonce } = deriveKey(salt);
        const decipher = createDecipheriv(ALGORITHM, key, nonce, { authTagLength: TAG_LENGTH });
        decipher.setAAD(Buffer.from(PURPOSE));
        decipher.setAuthTag(tag);

        const compressed = Buffer.concat([decipher.update(content), decipher.final()]);
        data = JSON.parse(inflateRawSync(compressed, { maxOutputLength: MAX_SESSION_BYTES }).toString());
    } catch {
        throw new Error('Invalid session');
    }

    if (!Number.isFinite(data.exp) || Date.now() / 1000 >= data.exp) {
        throw new Error('Session expired');
    }
    return data;
}
