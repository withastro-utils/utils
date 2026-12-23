import type { AstroGlobalLike } from './utils.js';
import {randomUUID} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import { DEFAULT_SETTINGS as DEFAULT_SETTINGS_CSRF, ensureValidationSecret } from './form-tools/csrf.js';
import { JWTSession } from './jwt-session.js';
import { FORM_OPTIONS, type FormsSettings } from './settings.js';
import objectAssignDeep from 'object-assign-deep';
import FormsReact from './form-tools/forms-react.js';
import ThrowOverrideResponse from './throw-action/throwOverrideResponse.js';
import { DEFAULT_BIG_FILE_UPLOAD_OPTIONS_SERVER } from './components/form/UploadBigFile/uploadBigFileServer.js';
import { setFormBodyLimit } from './form-tools/body-limit.js';

const MIN_SECRET_LENGTH = 32;

const DEFAULT_FORM_OPTIONS: FormsSettings = {
    csrf: DEFAULT_SETTINGS_CSRF,
    forms: {
        viewStateFormFiled: '__view-state',
        viewStateMaxAge: 1000 * 60 * 60 * 24 * 3,
        viewStateRejectedMessage: 'This page is out of date, please try again.',
        bigFilesUpload: {
            bigFileServerOptions: DEFAULT_BIG_FILE_UPLOAD_OPTIONS_SERVER
        }
    },
    session: {
        cookieName: 'session',
        cookieOptions: {
            httpOnly: true,
            sameSite: "lax",
            maxAge: 60 * 60 * 24 * 7,
            path: '/'
        }
    },
    secret: randomUUID(),
    logs: (type, message) => {
        console[type](message);
    },
};

export default function astroForms(settings: Partial<FormsSettings> = {}) {
    objectAssignDeep(FORM_OPTIONS, DEFAULT_FORM_OPTIONS, settings);

    if (!FORM_OPTIONS.secret || FORM_OPTIONS.secret.length < MIN_SECRET_LENGTH) {
        throw new Error(`The forms "secret" must be at least ${MIN_SECRET_LENGTH} characters, you can create one with: openssl rand -base64 32`);
    }

    const bodyLimit = setFormBodyLimit(FORM_OPTIONS.forms?.bodyLimit);
    const chunkSize = FORM_OPTIONS.forms?.bigFilesUpload?.bigFileClientOptions?.chunkSize;
    if (chunkSize && chunkSize > bodyLimit) {
        FORM_OPTIONS.logs?.('warn', `The big file upload chunkSize (${chunkSize}) is bigger than forms.bodyLimit (${bodyLimit}), uploads will be refused`);
    }

    return async function onRequest({ locals, request, cookies, props }: AstroGlobalLike, next: () => Promise<Response>) {
        const likeAstro = { locals, request, cookies, props };
        const session = new JWTSession(cookies, request);
        Object.defineProperty(locals, 'session', {
            configurable: true,
            enumerable: true,
            get: () => session.sessionData,
            set: data => session.replace(data),
        });
        const forms = locals.forms = new FormsReact(likeAstro);
        await ensureValidationSecret(likeAstro);

        locals.__formsInternalUtils = {
            FORM_OPTIONS: FORM_OPTIONS,
            bindGlobalState: {},
            rootContext: {},
            activeGeneratedIds: new Set(),
            executedButtons: new Set()
        };

        const sessionBeforePage = structuredClone(session.sessionData);
        try {
            const response = await next();
            const isHTML = response.headers.get('Content-Type')?.includes('text/html');
            if (locals.webFormOff || !isHTML) {
                // A new secret or a renewal alone stays out, a shared cache could keep that cookie
                const isChanged = !isDeepStrictEqual(session.sessionData, sessionBeforePage);
                return isChanged ? session.addCookie(response) : response;
            }

            const content = await response.text();
            const newResponse = forms.overrideResponse || new Response(content, response);

            if (!(newResponse instanceof Response)) {
                throw new Error('Astro.locals.forms.overrideResponse must be a Response instance');
            }

            return session.addCookie(newResponse);
        } catch (error: any) {
            if (!(error instanceof ThrowOverrideResponse)) {
                throw error;
            }

            const newResponse = error.response ?? locals.forms.overrideResponse ?? new Response(error.message, { status: 500 });
            if (!(newResponse instanceof Response)) {
                throw new Error('ThrowOverrideResponse.response must be a Response instance');
            }

            return session.addCookie(newResponse);
        }
    };
}
