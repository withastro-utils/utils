import {FORM_OPTIONS} from './settings.js';
import type {AstroGlobalLike} from './utils.js';
import jwt from 'jsonwebtoken';
import {stringifySetCookie} from 'cookie';
import {isDeepStrictEqual} from 'util';

export class JWTSession {
    private stringifyCookie?: string
    private lastData = {};
    private needsRenewal = false;
    sessionData: any = {};

    constructor(private cookies: AstroGlobalLike['cookies']) {
        this.loadData();
    }

    private loadData() {
        const cookieContent = this.cookies.get(FORM_OPTIONS.session?.cookieName!)?.value;
        if (!cookieContent) return;

        try {
            const { session, iat, exp } = <any>jwt.verify(cookieContent, FORM_OPTIONS.secret!, { algorithms: ['HS256'] });
            this.sessionData = session || {};
            this.lastData = structuredClone(this.sessionData);

            const halfLifeTime = (iat + exp) / 2;
            this.needsRenewal = Date.now() / 1000 > halfLifeTime;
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

        const token = jwt.sign({session: this.sessionData}, FORM_OPTIONS.secret!, {
            expiresIn: FORM_OPTIONS.session?.cookieOptions?.maxAge!
        });

        this.stringifyCookie = stringifySetCookie({
            name: FORM_OPTIONS?.session?.cookieName!,
            ...FORM_OPTIONS.session?.cookieOptions,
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
