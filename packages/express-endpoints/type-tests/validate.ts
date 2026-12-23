// Checked by `tsc -p type-tests`, nothing here runs.
import { z } from 'zod';
import { ExpressRoute } from '../src/index.js';

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const expectType = <T extends true>() => {};
type Strings = { [key: string]: string };

// every part is typed by its schema, after the transforms
new ExpressRoute()
    .validate({
        params: { id: z.coerce.number() },
        query: z.object({ page: z.coerce.number().default(1) }),
        body: z.object({ name: z.string().trim(), tags: z.array(z.string()).optional() }),
    })
    .route((req) => {
        expectType<Same<typeof req.params, { id: number }>>();
        expectType<Same<typeof req.query, { page: number }>>();
        expectType<Same<typeof req.body, { name: string, tags?: string[] }>>();
        // @ts-expect-error not in the schema
        req.body.nope;
    });

// without validate the request keeps the plain types
new ExpressRoute().route((req) => {
    expectType<Same<typeof req.params, Strings>>();
    expectType<Same<typeof req.query, Strings>>();
    expectType<Same<typeof req.body, any>>();
});

// a part without a schema keeps the plain type
new ExpressRoute().validate({ body: z.object({ a: z.string() }) }).route((req) => {
    expectType<Same<typeof req.query, Strings>>();
    expectType<Same<typeof req.body, { a: string }>>();
});

// middleware runs before validate, so it gets the plain request
new ExpressRoute()
    .validate({ body: z.object({ a: z.string() }) })
    .use((req, res, next) => {
        expectType<Same<typeof req.body, any>>();
        next();
    });

// a used route brings the types it validated, the own validate wins
const auth = new ExpressRoute().validate({ query: z.object({ key: z.literal('secret') }), body: z.object({ from: z.string() }) });

new ExpressRoute().use(auth).route((req) => {
    expectType<Same<typeof req.query, { key: 'secret' }>>();
    expectType<Same<typeof req.body, { from: string }>>();
});

new ExpressRoute().validate({ body: z.object({ own: z.number() }) }).use(auth).route((req) => {
    expectType<Same<typeof req.query, { key: 'secret' }>>();
    expectType<Same<typeof req.body, { own: number }>>();
});

// the error handler and middleware written for Express are accepted
new ExpressRoute()
    .use((req: { cookies?: unknown }, res: { end(): void }, next: () => void) => next())
    .validate({ body: z.object({ a: z.string() }), handler: (errors, req, res) => res.status(422).json(errors.map(error => error.type)) });
