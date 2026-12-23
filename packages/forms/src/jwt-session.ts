import {FORM_OPTIONS} from './settings.js';
import type {AstroGlobalLike} from './utils.js';
import {DEFAULT_SESSION_SECONDS, sealSession, openSession} from './session-token.js';
import {isLegacySession, openLegacySession} from './legacy-session.js';
import {stringifySetCookie} from 'cookie';
import {isDeepStrictEqual} from 'util';

export class JWTSession {
    private stringifyCookie?: string
    private lastData = {};
    private needsRenewal = false;
    sessionData: any = {};

    constructor(private cookies: AstroGlobalLike['cookies'], private request?: Request) {
        this.loadData();
    }

    private isSecureConnection() {
        if (!this.request) return false;
        if (new URL(this.request.url).protocol === 'https:') return true;
        return this.request.headers.get('x-forwarded-proto')?.split(',')[0].trim().toLowerCase() === 'https';
    }

    private loadData() {
        const cookieContent = this.cookies.get(FORM_OPTIONS.session?.cookieName!)?.value;
        if (!cookieContent) return;

        try {
            const isLegacy = isLegacySession(cookieContent);
            const { session, iat, exp } = isLegacy ? openLegacySession(cookieContent) : openSession(cookieContent);
            this.sessionData = session || {};
            this.lastData = structuredClone(this.sessionData);

            // A legacy session is written again, in the new format
            this.needsRenewal = isLegacy || Date.now() / 1000 > (iat + exp) / 2;
        } catch { }
    }

    // The CSRF secret stays, forms already on the page were created for it
    replace(sessionData: any) {
        const secretKey = FORM_OPTIONS.csrf!.sessionFiled;
        const secret = this.sessionData[secretKey];
        this.sessionData = sessionData ?? {};
        this.sessionData[secretKey] ??= secret;
    }

    private save() {
        const unchanged = isDeepStrictEqual(this.sessionData, this.lastData);
        if (unchanged && !this.needsRenewal) return;

        const token = sealSession(this.sessionData, FORM_OPTIONS.session?.cookieOptions?.maxAge ?? DEFAULT_SESSION_SECONDS);

        this.stringifyCookie = stringifySetCookie({
            name: FORM_OPTIONS?.session?.cookieName!,
            ...FORM_OPTIONS.session?.cookieOptions,
            secure: FORM_OPTIONS.session?.cookieOptions?.secure ?? this.isSecureConnection(),
            value: token,
        });
    }

    addCookie(response: Response) {
        this.save();
        if (!this.stringifyCookie) {
            return response;
        }

        // The headers of Response.redirect() and fetch() responses can not be changed
        const copy = new Response(response.body, response);
        copy.headers.append('Set-Cookie', this.stringifyCookie);
        return copy;
    }
}
