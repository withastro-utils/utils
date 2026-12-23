# [4.0.0-beta.2](https://github.com/withastro-utils/utils/compare/@astro-utils/express-endpoints@4.0.0-beta.1...@astro-utils/express-endpoints@4.0.0-beta.2) (2026-12-23)


### Features

* **express-endpoints:** limit the body size and type validate by its schemas ([7fc592e](https://github.com/withastro-utils/utils/commit/7fc592e41d34b375e23ded41f9958563b6969b50))

# [4.0.0-beta.1](https://github.com/withastro-utils/utils/compare/@astro-utils/express-endpoints@3.0.3...@astro-utils/express-endpoints@4.0.0-beta.1) (2026-12-04)


### Bug Fixes

* **express-endpoints:** close cancelled files and handle bad or unanswered requests ([e3e40e1](https://github.com/withastro-utils/utils/commit/e3e40e1058ccdf88000b8b0873d495d7d834ea16))
* **express-endpoints:** fix redirects, cookies, HEAD requests and types ([4f21302](https://github.com/withastro-utils/utils/commit/4f213022706fc7174334e8e48c4791192b87b126))
* **express-endpoints:** fix urlencoded bodies, statuses and cookies, add a body limit ([332022a](https://github.com/withastro-utils/utils/commit/332022ae14f8768e45405ad207777e0a22135e45))
* **express-endpoints:** no false error when a client leaves a response without a body ([d9565f3](https://github.com/withastro-utils/utils/commit/d9565f3da17eaabaa7f9ba450e0d4cc3e9633787))
* **express-endpoints:** work with content-disposition 1 and 3 ([3fb83a2](https://github.com/withastro-utils/utils/commit/3fb83a27bd8b14dab191664dcdc066de073a3cd5))


### BREAKING CHANGES

* **express-endpoints:** urlencoded bodies are plain objects, req.error was removed, broken multipart bodies get a 400 and cookies default to Path=/

## [3.0.3](https://github.com/withastro-utils/utils/compare/@astro-utils/express-endpoints@3.0.2...@astro-utils/express-endpoints@3.0.3) (2026-10-20)


### Bug Fixes

* **express-endpoint:** close response on caught error ([2e2a857](https://github.com/withastro-utils/utils/commit/2e2a8572a715292830b14c908bc6a7fbfb1553a8))

## [3.0.2](https://github.com/withastro-utils/utils/compare/@astro-utils/express-endpoints@3.0.1...@astro-utils/express-endpoints@3.0.2) (2026-10-01)


### Bug Fixes

* **readme:** zod 4 ([4d679f5](https://github.com/withastro-utils/utils/commit/4d679f52f275201bdce9689f60da9e140e51c718))

## [3.0.1](https://github.com/withastro-utils/utils/compare/@astro-utils/express-endpoints@3.0.0...@astro-utils/express-endpoints@3.0.1) (2026-10-01)


### Bug Fixes

* support zod@4 ([9b76dff](https://github.com/withastro-utils/utils/commit/9b76dff459daff53437bce47654b978bad9c8ea9))

# [3.0.0](https://github.com/withastro-utils/utils/compare/@astro-utils/express-endpoints@2.1.2...@astro-utils/express-endpoints@3.0.0) (2026-09-30)


### Bug Fixes

* add explicit MIT license ([e901957](https://github.com/withastro-utils/utils/commit/e901957b0962a9b927643f03632eb757675ace71))


### Features

* **express-endpoints:** http like streaming response & more express like headers methods ([a502b1c](https://github.com/withastro-utils/utils/commit/a502b1c234a508a4f1b2aa93637d167fab8fbc33))


### BREAKING CHANGES

* **express-endpoints:** `responseBody` props is no longer available,  use `send` or `write` instead
* **express-endpoints:** using raw express like http cookies instead of `Astro.cookies`
* **express-endpoints:** response start sending regardless of if the middleware function exited or not
* **express-endpoints:** `ExpressRequest` no longer inherits from `EventEmitter`

# [3.0.0](https://github.com/withastro-utils/utils/compare/@astro-utils/express-endpoints@2.1.2...@astro-utils/express-endpoints@3.0.0) (2026-09-30)


### Bug Fixes

* add explicit MIT license ([e901957](https://github.com/withastro-utils/utils/commit/e901957b0962a9b927643f03632eb757675ace71))


### Features

* **express-endpoints:** http like streaming response & more express like headers methods ([a502b1c](https://github.com/withastro-utils/utils/commit/a502b1c234a508a4f1b2aa93637d167fab8fbc33))


### BREAKING CHANGES

* **express-endpoints:** `responseBody` props is no longer available,  use `send` or `write` instead
* **express-endpoints:** using raw express like http cookies instead of `Astro.cookies`
* **express-endpoints:** response start sending regardless of if the middleware function exited or not
* **express-endpoints:** `ExpressRequest` no longer inherits from `EventEmitter`

## [2.1.2](https://github.com/withastro-utils/utils/compare/@astro-utils/express-endpoints@2.1.1...@astro-utils/express-endpoints@2.1.2) (2025-10-16)


### Bug Fixes

* **express-endpoint:** body response type ([f951d51](https://github.com/withastro-utils/utils/commit/f951d51334047910fd7030bed065587b757ab65b))

## [2.1.1](https://github.com/withastro-utils/utils/compare/@astro-utils/express-endpoints@2.1.0...@astro-utils/express-endpoints@2.1.1) (2024-04-04)


### Bug Fixes

* min & max date ([e8a4b9b](https://github.com/withastro-utils/utils/commit/e8a4b9ba570cac5924fa3e8ebd5d0e27002f558b))

# [2.1.0](https://github.com/withastro-utils/utils/compare/@astro-utils/express-endpoints@2.0.0...@astro-utils/express-endpoints@2.1.0) (2023-12-24)


### Features

* form state (ASPX) ([#3](https://github.com/withastro-utils/utils/issues/3)) ([1f71d80](https://github.com/withastro-utils/utils/commit/1f71d8035b4251f133333cfa35660070a5423492))

# [2.0.0](https://github.com/withastro-utils/utils/compare/@astro-utils/express-endpoints@1.0.3...@astro-utils/express-endpoints@2.0.0) (2023-12-18)


### Features

* multipart using native form parser ([9bbc717](https://github.com/withastro-utils/utils/commit/9bbc71760cfc0ce99daebe7cff62f8e433d4ee6d))


### BREAKING CHANGES

* cannot configure formidable options

## [1.0.3](https://github.com/withastro-utils/utils/compare/@astro-utils/express-endpoints@1.0.2...@astro-utils/express-endpoints@1.0.3) (2023-11-21)


### Bug Fixes

* packages astro keywords ([04faf55](https://github.com/withastro-utils/utils/commit/04faf559ea1326936e137c2783894b2792cfa9af))
