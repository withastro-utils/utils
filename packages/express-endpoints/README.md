<div align="center">

<img src="https://raw.githubusercontent.com/withastro-utils/utils/main/assets/logo.svg" alt="Astro Utils rocket and toolkit logo" width="112" height="112" />

# Astro Utils Express Endpoints

**Familiar middleware. Native Astro routes.**

[![npm version](https://img.shields.io/npm/v/@astro-utils/express-endpoints?color=0b6ead&style=flat-square)](https://www.npmjs.com/package/@astro-utils/express-endpoints)
[![MIT license](https://img.shields.io/badge/license-MIT-82cfff?style=flat-square)](https://github.com/withastro-utils/utils/blob/main/LICENSE)
[![Documentation](https://img.shields.io/badge/docs-explore-0b6ead?style=flat-square)](https://withastro-utils.github.io/docs/)

[Documentation](https://withastro-utils.github.io/docs/) · [Examples](https://withastro-utils.github.io/docs/examples/) · [AI agent guide](https://withastro-utils.github.io/docs/llms.txt)

</div>

Compose middleware, read parsed request data, and return JSON, redirects, files, or streams from Astro endpoints. An Express-style API for Astro—not a drop-in replacement for every Express application.

## Install

```sh
npm install @astro-utils/express-endpoints zod@^4
```

## Validate a JSON request

**`src/pages/api/greet.ts`**

```ts
import { ExpressRoute } from '@astro-utils/express-endpoints';
import { z } from 'zod';

const router = new ExpressRoute();

router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
});

export const POST = router
    .validate({
        body: z.object({
            name: z.string().trim().min(1, 'A name is required.'),
        }),
    })
    .route((req, res) => {
        res.json({ message: `Hello, ${req.body.name}!` });
    });
```

Send a JSON body such as `{"name":"Alex"}` with `Content-Type: application/json` to `/api/greet`. The route returns `{"message":"Hello, Alex!"}`; missing, non-string, or blank names receive a 400 response with validation errors before the handler runs.

`validate()` gives the handler the parsed values, so `trim()`, `default()`, `coerce` and other transforms are applied. Chain `.route()` after it and `req.params`, `req.query` and `req.body` are typed by your schemas, with no casts. A part without a schema keeps its plain type (`req.query` is a string map, `req.body` is `any`).

A schema is a zod schema, or an object of schemas (`{ name: z.string() }`) that becomes `z.object()`. Invalid requests get `400` and `[{ type: 'body', errors: [...zod issues] }]`; pass `handler(errors, req, res)` to answer differently.

`validate()` applies to the next `route()` call, so one router can give every route its own validation (`router.validate(a).route(GET)`, `router.validate(b).route(POST)`). A route you `use()` brings its middleware and its pending validation, and its types too, unless the router has its own `validate()`. Middleware added with `use()` runs before the validation, so it sees the plain request.

This needs Zod 4 (`zod@^4.6.7`).

## A small routing toolbox

| Method | Purpose |
| --- | --- |
| `use(middleware)` | Add middleware. Call `next()` to continue, or send a response to stop. |
| `body(type, { limit })` | Select `auto`, `json`, `multipart`, `urlencoded`, or `text` parsing. `limit` is the largest body, in bytes or as text like `"500kb"` or `"1mb"`, larger ones get a 413. Without it: 1mb for json, urlencoded and text, 15mb for multipart and raw. `Infinity` removes the limit. The whole body is read into memory, so keep it as low as the route allows. |
| `validate({ params, query, body, handler })` | Validate the next route with zod, the handler gets the parsed values and their types. |
| `route(...handlers)` | Create an Astro endpoint handler. |

`res.sendFile()` reads the path as given: never build it from user input without checking it. It takes no `root` option and does not answer `Range` requests.

To stream your own source, use `pipeline(source, res, () => {})` and not `.pipe()`, which leaves the source open when the client leaves. Check `res.destroyed` before opening it.

Read parsed cookies through `req.cookies`; use `res.cookie()` to set response cookies. Forms-backed sessions are available when your application also installs and configures Forms middleware.

[Getting started](https://withastro-utils.github.io/docs/guides/express-endpoints/) · [Request API](https://withastro-utils.github.io/docs/reference/express/request/) · [Response API](https://withastro-utils.github.io/docs/reference/express/response/) · [Router and errors](https://withastro-utils.github.io/docs/reference/express/router-and-errors/)

## Support Astro Utils

If Astro Utils helps you build, a star on [GitHub](https://github.com/withastro-utils/utils) is appreciated. Bug reports, useful examples, and pull requests help too. Thank you for supporting the project.

[MIT license](https://github.com/withastro-utils/utils/blob/main/LICENSE)
