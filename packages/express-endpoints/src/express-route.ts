import ExpressRequest, { type StringMap } from './http/express-request.js';
import ExpressResponse from './http/express-response.js';
import ExpressError from './http/http-errors/express-error.js';
import { STATUS_CODES } from 'node:http';
import { APIRoute } from 'astro';
import { createValidation, type SchemaOutput, type ValidationSchema, type ValidationSchemas } from './validate.js';
import { parseBodyLimit, type BodyLimit } from './http/body-limit.js';

export type ExpressRouteBodyType = 'json' | 'multipart' | 'urlencoded' | 'text' | 'auto' | 'raw' | 'none';
export type ExpressRouteCallback<TRequest = ExpressRequest> = (req: TRequest, res: ExpressResponse, next: (error?: unknown) => void) => any;

declare const unvalidated: unique symbol;
export type Unvalidated = { readonly [unvalidated]: true };
type Validated<TPart, TDefault> = [TPart] extends [Unvalidated] ? TDefault : TPart;
// The own validation runs after the used one, so it wins
type KeepOwn<TOwn, TUsed> = [TOwn] extends [Unvalidated] ? TUsed : TOwn;
// Not `undefined`: without strictNullChecks it is assignable to every schema
type SetByValidate<TSchema, TBefore> = [TSchema] extends [Unvalidated] ? TBefore : SchemaOutput<TSchema>;

export type ValidatedRequest<TParams, TQuery, TBody> =
    ExpressRequest<Validated<TParams, StringMap>, Validated<TQuery, StringMap>, Validated<TBody, any>>;
export type ExpressRouteBodyOptions = {
    type?: ExpressRouteBodyType,
    default?: boolean,
    /**
     * Largest body to read, in bytes or as text like `"500kb"` or `"1mb"`, larger ones get a 413.
     * Default: 1mb for json, urlencoded and text, 15mb for multipart and raw. `Infinity` for no limit.
     */
    limit?: BodyLimit
};

/** `ExpressRouteBodyOptions` after `body()` parsed the limit */
export type ParsedBodyOptions = Omit<ExpressRouteBodyOptions, 'limit'> & { limit?: number };

export default class ExpressRoute<TParams = Unvalidated, TQuery = Unvalidated, TBody = Unvalidated> {
    private _middleware: ExpressRouteCallback[] = [];
    private _lastValidation: ExpressRouteCallback[] = [];
    private _usedValidation: ExpressRouteCallback[] = [];
    private _bodyOptions: ParsedBodyOptions = { type: 'auto', default: true };

    public constructor() {
    }

    /** Use the middleware and the pending `validate()` of another route, for the next route only. */
    use<TUsedParams, TUsedQuery, TUsedBody>(route: ExpressRoute<TUsedParams, TUsedQuery, TUsedBody>):
        ExpressRoute<KeepOwn<TParams, TUsedParams>, KeepOwn<TQuery, TUsedQuery>, KeepOwn<TBody, TUsedBody>>;
    use(middleware: ExpressRouteCallback): this;
    /** Middleware written for Express (like `cors()`) */
    use(middleware: (req: any, res: any, next: any) => any): this;
    use(middleware: ExpressRouteCallback | ExpressRoute<any, any, any>): any {
        if (middleware instanceof ExpressRoute) {
            this._middleware = this._middleware.concat(middleware._middleware);
            this._usedValidation = this._usedValidation.concat(middleware._usedValidation, middleware._lastValidation.slice(-1));
            if (!middleware._bodyOptions.default) {
                const { limit = this._bodyOptions.limit } = middleware._bodyOptions;
                this._bodyOptions = { ...middleware._bodyOptions, limit };
            }
            return this;
        }
        this._middleware.push(middleware as any);
        return this;
    }

    body(type: ExpressRouteBodyType, options: Pick<ExpressRouteBodyOptions, 'limit'> = {}) {
        const limit = options.limit == null ? undefined : parseBodyLimit(options.limit);
        this._bodyOptions = { type, limit };
        return this;
    }

    /**
     * Validate `params`, `query` and `body` of the next `route()` with zod. The handlers get the parsed values, typed.
     * Invalid requests get 400 and `[{ type, errors }]`, change it with `handler`.
     */
    validate<
        TParamsSchema extends ValidationSchema | Unvalidated = Unvalidated,
        TQuerySchema extends ValidationSchema | Unvalidated = Unvalidated,
        TBodySchema extends ValidationSchema | Unvalidated = Unvalidated
    >(schemas: ValidationSchemas<TParamsSchema, TQuerySchema, TBodySchema>):
        ExpressRoute<SetByValidate<TParamsSchema, TParams>, SetByValidate<TQuerySchema, TQuery>, SetByValidate<TBodySchema, TBody>> {
        this._lastValidation.push(createValidation(schemas));
        return this as any;
    }

    route(...handlers: ExpressRouteCallback<ValidatedRequest<TParams, TQuery, TBody>>[]): APIRoute {
        const middlewares: ExpressRouteCallback<any>[] = handlers;
        const bodyOptions = this._bodyOptions;
        const validation = this._lastValidation.pop();
        if (validation) {
            middlewares.unshift(validation);
        }
        middlewares.unshift(...this._usedValidation.splice(0));
        return async (context) => {
            try {
                const request = new ExpressRequest(context, bodyOptions);
                const disconnect = () => request._response._disconnect();
                context.request.signal.addEventListener('abort', disconnect);
                if (context.request.signal.aborted) {
                    disconnect();
                }
                await request._parse();

                void this._runMiddleware(request, middlewares);
                return await request._response._createResponseNativeObject();
            } catch (error: any) {
                const status = error instanceof ExpressError ? error.code : 500;
                if (status < 500) {
                    return new Response(error.message, { status });
                }

                console.error(error);
                return new Response(STATUS_CODES[status] ?? String(status), { status });
            }
        };
    }

    private async _runMiddleware(req: ExpressRequest, extraMiddleware: ExpressRouteCallback<any>[] = []) {
        const res = req._response;
        const { promise: closed, resolve: close } = Promise.withResolvers<boolean>();
        // Handlers still run for a client that left, like in Express
        const onClose = () => {
            if (!res._clientLeft) {
                close(false);
            }
        };
        res.once('close', onClose);

        try {
            for (const middleware of this._middleware.concat(extraMiddleware)) {
                const isClosed = res.destroyed && !res._clientLeft;
                if (res.writableEnded || isClosed) break;

                const { promise, resolve } = Promise.withResolvers<boolean>();

                const fail = (error: unknown) => {
                    console.error(error);
 
                    try {
                        if (res.destroyed || res.writableEnded) {
                            return;
                        }

                        const status = error instanceof ExpressError ? error.code : 500;
                        if (res.headersSent) {
                            res.destroy();
                        } else if (status < 500) {
                            // Without a type the browser would run HTML found in the message
                            res.status(status).type('txt').send((error as ExpressError).message);
                        } else {
                            res.sendStatus(status);
                        }
                    } finally {
                        resolve(false);
                    }
                };

                Promise.resolve().then(() =>
                    middleware(req, res, error => error ? fail(error) : resolve(true))
                ).catch(fail);

                if (!await Promise.race([promise, closed])) break;
            }

            if (!res.headersSent && !res.destroyed) {
                res.sendStatus(404);
            }
        } finally {
            res.off('close', onClose);
        }
    }
}
