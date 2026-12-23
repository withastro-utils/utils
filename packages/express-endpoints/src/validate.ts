import { z } from 'zod';
import type ExpressRequest from './http/express-request.js';
import type ExpressResponse from './http/express-response.js';

const REQUEST_PARTS = ['params', 'query', 'body'] as const;

/** A zod schema, or an object of zod schemas that is wrapped in `z.object()` (unknown keys are removed). */
export type ValidationSchema = z.ZodType | z.ZodRawShape;

export type SchemaOutput<TSchema> =
    TSchema extends z.ZodType ? z.output<TSchema> :
    TSchema extends z.ZodRawShape ? z.output<z.ZodObject<TSchema>> : never;

export type ValidationError = { type: typeof REQUEST_PARTS[number], errors: z.ZodError };

/** Called when a part of the request is not valid. By default: 400 with `[{ type, errors: issues }]`. */
export type ValidationErrorHandler = (errors: ValidationError[], req: ExpressRequest<any, any, any>, res: ExpressResponse, next: (error?: unknown) => void) => any;

export type ValidationSchemas<TParams, TQuery, TBody> = {
    params?: TParams,
    query?: TQuery,
    body?: TBody,
    handler?: ValidationErrorHandler
};

const sendIssues: ValidationErrorHandler = (errors, _req, res) => {
    res.status(400).send(errors.map(({ type, errors }) => ({ type, errors: errors.issues })));
};

const isZodType = (schema: ValidationSchema): schema is z.ZodType => typeof (schema as z.ZodType).safeParseAsync === 'function';

export function createValidation(schemas: ValidationSchemas<ValidationSchema | undefined, ValidationSchema | undefined, ValidationSchema | undefined>) {
    const parsers = Object.fromEntries(REQUEST_PARTS.map(part => {
        const schema = schemas[part];
        return [part, !schema ? z.any() : isZodType(schema) ? schema : z.object(schema)];
    }));

    return async (req: any, res: ExpressResponse, next: (error?: unknown) => void) => {
        const errors: ValidationError[] = [];
        for (const part of REQUEST_PARTS) {
            const parsed = await parsers[part].safeParseAsync(req[part] ?? {});
            if (parsed.success) {
                req[part] = parsed.data;
            } else {
                errors.push({ type: part, errors: parsed.error });
            }
        }

        if (errors.length) {
            return (schemas.handler ?? sendIssues)(errors, req, res, next);
        }
        next();
    };
}
