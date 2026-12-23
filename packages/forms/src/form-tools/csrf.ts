import {createHmac, randomBytes, timingSafeEqual} from 'node:crypto';
import {withLock} from 'lifecycle-utils';
import {type AstroGlobalLike} from '../utils.js';
import {getFormValue, isPost} from './post.js';
import {FORM_OPTIONS, getFormOptions} from '../settings.js';

export type CSRFSettings = {
    formFiled: string,
    sessionFiled: string
}

export const DEFAULT_SETTINGS: CSRFSettings = {
    formFiled: 'request-validation-token',
    sessionFiled: 'request-validation-secret'
};

const createSecret = () => randomBytes(18).toString('base64url');
const sign = (secret: string, salt: string) => Buffer.from(createHmac('sha256', secret).update(salt).digest('base64url'));

function createToken(secret: string) {
    const salt = randomBytes(8).toString('base64url');
    return `${salt}.${sign(secret, salt)}`;
}

function verifyToken(secret: string, token: string) {
    const [salt, signature, extra] = token.split('.');
    if (!salt || !signature || extra !== undefined) return false;

    const expected = sign(secret, salt);
    const given = Buffer.from(signature);
    return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function ensureValidationSecret(astro: AstroGlobalLike, formOptions = getFormOptions(astro)) {
    const currentSession = astro.locals.session;
    return currentSession[formOptions.csrf!.sessionFiled] ??= createSecret();
}

export async function validateFrom(astro: AstroGlobalLike) {
    return await withLock([astro.request, 'validateForm'], async () => {
        if (!isPost(astro) || typeof astro.request.formData.requestFormValid === 'boolean') {
            return astro.request.formData.requestFormValid;
        }

        const validationSecret = await ensureValidationSecret(astro);
        const validateToken = await getFormValue(astro.request, getFormOptions(astro).csrf!.formFiled);

        const requestValid = validateToken && validationSecret && typeof validateToken == 'string' &&
            verifyToken(validationSecret, validateToken);

        return astro.request.formData.requestFormValid = Boolean(requestValid);
    });
}

export async function createFormToken(astro: AstroGlobalLike) {
    const validationSecret = await ensureValidationSecret(astro);
    const token = createToken(validationSecret);

    return {
        token,
        filed: FORM_OPTIONS.csrf!.formFiled
    };
}
