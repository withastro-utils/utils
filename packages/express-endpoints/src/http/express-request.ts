import ExpressResponse from './express-response.js';
import { APIContext, Props } from 'astro';
import { parseCookie } from 'cookie';
import { isIP } from 'node:net';
import mime from 'mime';
import ExpressBodyError from './http-errors/express-body-error.js';
import ExpressError from './http-errors/express-error.js';
import type { ExpressRouteBodyType } from '../express-route.js';
import type { ParsedBodyOptions } from '../express-route.js';
import { Accepts } from '@tinyhttp/accepts';
import { DEFAULT_BODY_LIMIT } from './body-limit.js';


const BODY_REQUEST_TYPES_MAP = {
    json: 'application/json',
    multipart: 'multipart/form-data',
    urlencoded: 'application/x-www-form-urlencoded',
    text: 'text/plain'
} as const;

const BODY_METHODS = ['POST', 'PUT', 'PATCH', 'DELETE'] as const;

export type StringMap = { [key: string]: string };

export default class ExpressRequest<TParams = StringMap, TQuery = StringMap, TBody = any> {
    private _accepts!: Accepts;

    /**
     * @internal
     */
    public _response: ExpressResponse;

    public query = {} as TQuery;
    public cookies: Record<string, string | Record<string, any>> = {};
    public session: StringMap = {};
    public body = {} as TBody;
    public headers: StringMap = {};
    public params = {} as TParams;
    public filesOne: {
        [key: string]: File
    } = {};
    public filesMany: {
        [key: string]: File[]
    } = {};
    public method: string = '';
    public url: string = '';
    public originalUrl: string = '';
    public path: string = '';
    public subdomains: string[] = [];
    public hostname: string = '';
    public locals: APIContext['locals'] = {};


    constructor(public astroContext: APIContext<Props>, private _bodyOptions: ParsedBodyOptions) {
        this._response = new ExpressResponse(astroContext);
    }

    public get ip() {
        return this.astroContext.clientAddress;
    }

    /**
     * @internal
     */
    public async _parse() {
        this.query = <any>Object.fromEntries(this.astroContext.url.searchParams.entries());
        this.headers = Object.fromEntries([...this.astroContext.request.headers].map(([key, value]) => [key.toLowerCase(), value]));
        this.method = this.astroContext.request.method;
        this.url = this.astroContext.url.href;
        this.originalUrl = this.astroContext.url.pathname + this.astroContext.url.search;
        this.path = this.astroContext.url.pathname;
        this.cookies = ExpressRequest._parseCookies(this.headers.cookie);
        this.locals = this.astroContext.locals;
        this.session = (this.astroContext.locals as any).session;
        this.params = <any>Object.fromEntries(Object.entries(this.astroContext.params).filter((entry): entry is [string, string] => entry[1] !== undefined));
        const { hostname } = this.astroContext.url;
        this.subdomains = isIP(hostname) ? [] : hostname.split('.').slice(0, -2).reverse();
        this.hostname = hostname;
        this._accepts = new Accepts(this);

        const isEmptyDelete = this.method === 'DELETE' && !this.get('content-type');
        if (this._bodyOptions.type && BODY_METHODS.includes(this.method as any) && !isEmptyDelete) {
            try {
                await this._parseBody(this._bodyOptions.type);
            } catch (error) {
                if (error instanceof ExpressError) {
                    throw error;
                }
                throw new ExpressBodyError('Invalid request');
            }
        }
    }

    /**
     * @internal
     */
    private async _parseBody(type: ExpressRouteBodyType) {
        if (!BODY_METHODS.includes(this.method as any)) {
            throw new ExpressBodyError(`Body parsing only available for ${ BODY_METHODS.join(', ') }`, 500);
        }

        if (type === 'auto') {
            const contentType = this._contentType();
            const knownType = Object.entries(BODY_REQUEST_TYPES_MAP).find(([, value]) => value === contentType)?.[0];
            if (!knownType) {
                return this.body;
            }
            type = knownType as ExpressRouteBodyType;
        }

        if (type === 'none') {
            return this.body;
        }

        // Forms keep what they read in request.formData(), the other types can not be read twice
        const isForm = type === 'multipart' || type === 'urlencoded';
        if (this.astroContext.request.bodyUsed && !isForm) {
            throw new ExpressBodyError('Request body already used', 500);
        }

        const content = await this._readContent(type as keyof typeof DEFAULT_BODY_LIMIT);
        switch (type) {
            case 'json': {
                const text = await content.text();
                if (text) {
                    this.body = JSON.parse(text);
                }
                break;
            }
            case 'multipart':
            case 'urlencoded':
                await this._parseBodyForm(content);
                break;
            case 'text':
                this.body = <any>await content.text();
                break;
            case 'raw':
                this.body = <any>await content.arrayBuffer();
                break;
            default:
                throw new ExpressBodyError(`Unknown body type ${ type }`);
        }

        return this.body;
    }

    private async _readContent(type: keyof typeof DEFAULT_BODY_LIMIT) {
        const { request } = this.astroContext;
        const limit = this._bodyOptions.limit ?? DEFAULT_BODY_LIMIT[type];
        if (limit === Infinity || request.bodyUsed) {
            return request;
        }

        if (Number(request.headers.get('content-length')) > limit) {
            throw new ExpressBodyError('Body too large', 413);
        }

        const chunks: Uint8Array[] = [];
        let received = 0;
        for await (const chunk of <any>request.body ?? []) {
            received += chunk.byteLength;
            if (received > limit) {
                throw new ExpressBodyError('Body too large', 413);
            }
            chunks.push(chunk);
        }

        return new Response(Buffer.concat(chunks), { headers: request.headers });
    }

    /**
     * @internal
     */
    private async _parseBodyForm(content: Request | Response) {
        const formData = await content.formData();
        this.astroContext.request.formData = () => Promise.resolve(formData);
        const body: any = this.body;

        for (const [key, value] of formData) {
            if (key === '__proto__') {
                continue;
            }

            if (typeof value === 'string') {
                if (Object.hasOwn(body, key)) {
                    if (!Array.isArray(body[key])) {
                        body[key] = [body[key]];
                    }

                    body[key].push(value);
                } else {
                    body[key] = value;
                }
                continue;
            }

            this.filesOne[key] = value;
            if (!Object.hasOwn(this.filesMany, key)) {
                this.filesMany[key] = [];
            }
            this.filesMany[key].push(value);
        }
    }

    /**
     * Returns the value of a request header, using a case-insensitive header name.
     *
     * @example
     * request.get('content-type');
     */
    public get(headerName: string): string | undefined {
        return this.headers[headerName.toLowerCase()];
    }

    /**
     * Checks whether the request Content-Type matches the supplied MIME type or shorthand.
     *
     * @example
     * request.is('json');
     */
    public is(type: string) {
        const expectedType = BODY_REQUEST_TYPES_MAP[type] ?? mime.getType(type) ?? type;
        return this._contentType() === expectedType;
    }

    private _contentType() {
        return this.get('content-type')?.split(';')[0].trim().toLowerCase();
    }

    /**
     * Returns the best content type accepted by the client, or false when none match.
     *
     * @example
     * request.accepts(['json', 'html']);
     */
    public accepts(types: string | string[], ...args: string[]) {
        return this._accepts.types(types, ...args);
    }

    /**
     * Returns the best character set accepted by the client, or false when none match.
     *
     * @example
     * request.acceptsCharsets(['utf-8', 'iso-8859-1']);
     */
    public acceptsCharsets(types: string | string[], ...args: string[]) {
        return this._accepts.charsets(types, ...args);
    }

    /**
     * Returns the best content encoding accepted by the client, or false when none match.
     *
     * @example
     * request.acceptsEncodings(['gzip', 'identity']);
     */
    public acceptsEncodings(types: string | string[], ...args: string[]) {
        return this._accepts.encodings(types, ...args);
    }

    /**
     * Returns the best language accepted by the client, or false when none match.
     *
     * @example
     * request.acceptsLanguages(['en', 'fr']);
     */
    public acceptsLanguages(types: string | string[], ...args: string[]) {
        return this._accepts.languages(types, ...args);
    }

    /**
     * Returns a named route parameter, body field, or query parameter, in that order.
     * Returns the optional default value when the name is absent from all three sources.
     *
     * @example
     * request.param('userId', 'anonymous');
     */
    public param(name: string, defaultValue?: any) {
        return (this.params as any)[name] ?? (this.body as any)?.[name] ?? (this.query as any)[name] ?? defaultValue;
    }

    /**
     * Returns a request header value, or the optional default value when it is absent.
     * This is the default-value variant of `get()`.
     *
     * @example
     * request.header('x-request-id', 'unknown');
     */
    public header(name: string, defaultValue?: any) {
        return this.get(name) ?? defaultValue;
    }

    private static _parseCookies(cookie = '') {
        return Object.fromEntries(Object.entries(parseCookie(cookie)).filter(([, value]) => value != null).map(([key, value]) => {
            if (value?.startsWith('j:')) {
                try {
                    value = JSON.parse(value.slice(2));
                } catch { }
            }
            return [key, value];
        })) as Record<string, string | Record<string, any>>;
    }
}
