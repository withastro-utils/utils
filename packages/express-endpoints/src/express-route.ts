import ExpressRequest from './http/express-request.js';
import ExpressResponse from './http/express-response.js';
import ExpressError from './http/http-errors/express-error.js';
import statuses from 'statuses';
import { APIRoute } from 'astro';
import validate, { setGlobalOptions, type CompleteValidationSchema, type ValidationSchema } from 'express-zod-safe';
import type { RequestHandler } from 'express-serve-static-core';

export type ExpressRouteBodyType = 'json' | 'multipart' | 'urlencoded' | 'text' | 'auto' | 'raw' | 'none';
export type ExpressRouteCallback = (req: ExpressRequest, res: ExpressResponse, next: (error?: unknown) => void) => any;
export type ExpressRouteBodyOptions = {
    type?: ExpressRouteBodyType,
    default?: boolean,
    /** Largest body to parse, in bytes. No limit when not set. */
    limit?: number
};

setGlobalOptions({
    defaultSchemaObject: 'lax',
    missingSchemaBehavior: 'any'
});

export default class ExpressRoute {
    private _middleware: ExpressRouteCallback[] = [];
    private _lastValidation: ExpressRouteCallback[] = [];
    private _usedValidation: ExpressRouteCallback[] = [];
    private _bodyOptions: ExpressRouteBodyOptions = { type: 'auto', default: true };

    public constructor() {
    }

    use(middleware: ExpressRouteCallback | ExpressRoute): this;
    use(middleware: RequestHandler): this;
    use(middleware: ExpressRouteCallback | RequestHandler | ExpressRoute) {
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
        this._bodyOptions = { type, ...options };
        return this;
    }

    /**
     * Add validation middleware
     *
     * Check out [express-zod-safe](https://www.npmjs.com/package/express-zod-safe), globals sets to: 
     *  - defaultSchemaObject: lax
     *  - missingSchemaBehavior: any
     */
    validate<TParams extends ValidationSchema, TQuery extends ValidationSchema, TBody extends ValidationSchema>(schemas: CompleteValidationSchema<TParams, TQuery, TBody>) {
        this._lastValidation.push(validate(schemas) as any);
        return this;
    }

    route(...middlewares: ExpressRouteCallback[]): APIRoute {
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
                return new Response(statuses.message[status] ?? String(status), { status });
            }
        };
    }

    private async _runMiddleware(req: ExpressRequest, extraMiddleware: ExpressRouteCallback[] = []) {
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
