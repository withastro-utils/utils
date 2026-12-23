# [5.0.0-beta.2](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@5.0.0-beta.1...@astro-utils/forms@5.0.0-beta.2) (2026-12-23)


### Bug Fixes

* **forms:** do not compress the session ([dc4885a](https://github.com/withastro-utils/utils/commit/dc4885a813a70f14f98bbf34e64aaca78a19a922))
* **forms:** encrypt the session and keep private pages out of shared caches ([5bb7541](https://github.com/withastro-utils/utils/commit/5bb7541e6170ef8766f043de1bbd5660a504cd86))
* **forms:** keep the visitors of the previous version signed in ([67d536a](https://github.com/withastro-utils/utils/commit/67d536a48a894010561128debb450d1cb6eed6f6))
* **forms:** limit the form size, mark secure cookies and drop five dependencies ([2dbb329](https://github.com/withastro-utils/utils/commit/2dbb3299cf2e44e7d0a68f87bf60e408639c7c20))

# [5.0.0-beta.1](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@4.0.7...@astro-utils/forms@5.0.0-beta.1) (2026-12-04)


### Bug Fixes

* **forms:** accept every radio option and keep radio values ([d5cb665](https://github.com/withastro-utils/utils/commit/d5cb665653a25e32d30863c9903957ac9bc87741))
* **forms:** default session lasts 7 days, not 19 years ([a3610a9](https://github.com/withastro-utils/utils/commit/a3610a9126065929e5f81e6c097ed3e84333dce1))
* **forms:** fix button actions, repeated slots, input values and uploads ([b03a1d7](https://github.com/withastro-utils/utils/commit/b03a1d77bdeed9e804092805e1407daee641d3e0))
* **forms:** fix uploads, dates and input values, renew active sessions ([f437609](https://github.com/withastro-utils/utils/commit/f437609b17f2d8180197fc3ec7b91e2db6c3193f))
* **forms:** keep islands and server islands working inside BindForm ([0c08e48](https://github.com/withastro-utils/utils/commit/0c08e48d32bbb8a7521b60e97e482dcbbd19fe80))
* **forms:** keep the server value for readonly inputs ([aa45f55](https://github.com/withastro-utils/utils/commit/aa45f55720382f2a060f30b37ee96ec82e611131))
* **forms:** refill password inputs and remove null search params ([b30349d](https://github.com/withastro-utils/utils/commit/b30349d343b6eb4e889d354d11ea9615eff1490a))
* **forms:** require zod 4.6.7 for a security advisory ([a631980](https://github.com/withastro-utils/utils/commit/a631980432d54df4f1dd94cd9eb2b3147d559529))
* **forms:** secure view state and harden uploads ([385c75f](https://github.com/withastro-utils/utils/commit/385c75fb4ba5775467647e51e8b65f30c6157951))
* **forms:** stop repeated upload parts from crashing the server ([6e471c1](https://github.com/withastro-utils/utils/commit/6e471c1589183e49c83faaecb3568353015d2115))


### BREAKING CHANGES

* **forms:** the secret must be at least 32 characters, and view states from older versions are rejected

## [4.0.7](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@4.0.6...@astro-utils/forms@4.0.7) (2026-10-30)


### Bug Fixes

* **BTextearea:** default value validation ([6a11707](https://github.com/withastro-utils/utils/commit/6a117077a4c81a2163b79af44e0539cb639ebb13))

## [4.0.6](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@4.0.5...@astro-utils/forms@4.0.6) (2026-10-20)


### Bug Fixes

* **forms:** regression in default submit ([0769682](https://github.com/withastro-utils/utils/commit/076968222e9c83564cb8357dba02b74da6c13e95))

## [4.0.5](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@4.0.4...@astro-utils/forms@4.0.5) (2026-10-19)


### Bug Fixes

* **BindForm:** script import ([e22cb6c](https://github.com/withastro-utils/utils/commit/e22cb6c2ed6720d13c4dfb1600f6f51e80c7547b))

## [4.0.4](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@4.0.3...@astro-utils/forms@4.0.4) (2026-10-18)


### Bug Fixes

* **cookie:** newer stringify ([e3dd947](https://github.com/withastro-utils/utils/commit/e3dd947adb58c7849127c3776856eaee3ee8e684))

## [4.0.3](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@4.0.2...@astro-utils/forms@4.0.3) (2026-10-07)


### Bug Fixes

* update enter key handling in form submission to prevent unintended submissions ([f7a6d24](https://github.com/withastro-utils/utils/commit/f7a6d24173b2c1a55e09cae5493eae4ad31310bd))

## [4.0.2](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@4.0.1...@astro-utils/forms@4.0.2) (2026-10-06)


### Bug Fixes

* particle parsing race condition ([8f78698](https://github.com/withastro-utils/utils/commit/8f78698cb31715a96ceba397bc0ce36ce2d93467))

## [4.0.1](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@4.0.0...@astro-utils/forms@4.0.1) (2026-10-01)


### Bug Fixes

* ensure types does not conflicts between astro versions ([ca0d478](https://github.com/withastro-utils/utils/commit/ca0d47809e82cc6924675d41cdf8424754b221ed))

# [4.0.0](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.16.1...@astro-utils/forms@4.0.0) (2026-09-30)


* refactor(forms): support parallel execution for astro@7 integration, huge performance boost. The core context matching and unique name generator is refactored to support this behaviour. ([4b7f2c7](https://github.com/withastro-utils/utils/commit/4b7f2c79efea7d8d06d2f9ac3de4100b19560d57))


### Bug Fixes

* **forms:** prevent re-submmiting edge cases ([2d747df](https://github.com/withastro-utils/utils/commit/2d747df08e3235c81870b4352f7379982a53ae0f))


### BREAKING CHANGES

* execution happens in parallel, be aware of that if you relay on global variables
* bump to `zod`@4

## [3.16.1](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.16.0...@astro-utils/forms@3.16.1) (2026-09-08)


### Bug Fixes

* **parse-input:** stringify time milliseconds ([5211538](https://github.com/withastro-utils/utils/commit/521153830f3affda73933661bfdefa09756e725d))

# [3.16.0](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.15.3...@astro-utils/forms@3.16.0) (2026-09-08)


### Features

* **input-parse:** add support for 'step' for time input and milliseconds time format ([69c8eec](https://github.com/withastro-utils/utils/commit/69c8eeca501e5633034c5821755904d704d65b5c))

## [3.15.3](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.15.2...@astro-utils/forms@3.15.3) (2026-01-31)


### Bug Fixes

* **session:** cookie types ([87032c0](https://github.com/withastro-utils/utils/commit/87032c09933ab83e6a126c2d363fd7aead3bf4c9))

## [3.15.2](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.15.1...@astro-utils/forms@3.15.2) (2025-10-21)


### Bug Fixes

* **reloadState:** stabilize render edge cases ([2bb9349](https://github.com/withastro-utils/utils/commit/2bb93499dbac4f16de17282633918e934603433f))

## [3.15.1](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.15.0...@astro-utils/forms@3.15.1) (2025-10-17)


### Bug Fixes

* lean state reload ([d3533b6](https://github.com/withastro-utils/utils/commit/d3533b6c86121411123d2c3ff193336f6e343d09))

# [3.15.0](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.14.1...@astro-utils/forms@3.15.0) (2025-10-17)


### Features

* full page reload ([12a0b5e](https://github.com/withastro-utils/utils/commit/12a0b5eab20370a45fbca6114fc0be7bcd24e28a))
* **button:** reset state ([f0d3882](https://github.com/withastro-utils/utils/commit/f0d388209a7135004d5e8c208e68521c243fe35a))

## [3.14.1](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.14.0...@astro-utils/forms@3.14.1) (2025-09-13)


### Bug Fixes

* **middleware:** type build ([86af21b](https://github.com/withastro-utils/utils/commit/86af21ba44c304fd450d12c0b1840a94ea9489f5))

# [3.14.0](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.13.21...@astro-utils/forms@3.14.0) (2025-09-11)


### Features

* **events:** start reload ([b91ca50](https://github.com/withastro-utils/utils/commit/b91ca5017dd99ce9081247bb8157ec2214f4a0af))

## [3.13.21](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.13.20...@astro-utils/forms@3.13.21) (2025-08-15)


### Bug Fixes

* **utils:** fix redirect search params ([21cc53d](https://github.com/withastro-utils/utils/commit/21cc53d833c98247289369ef38b4e327fb81f8fc))

## [3.13.20](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.13.19...@astro-utils/forms@3.13.20) (2025-07-11)


### Bug Fixes

* **bigFileUpload:** do not retry on validation errors ([66d3ad9](https://github.com/withastro-utils/utils/commit/66d3ad9f51028416c95809303c6597682746b4b9))

## [3.13.19](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.13.18...@astro-utils/forms@3.13.19) (2024-11-17)


### Bug Fixes

* **cookie:** secure type ([697340a](https://github.com/withastro-utils/utils/commit/697340a9901ad1196f8cee2eae925a8cf4b061b0))

## [3.13.18](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.13.17...@astro-utils/forms@3.13.18) (2024-09-20)


### Bug Fixes

* **uploadFile:** null ref ([e06368a](https://github.com/withastro-utils/utils/commit/e06368af25684b58a567d782a8578d8162e67d27))

## [3.13.17](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.13.16...@astro-utils/forms@3.13.17) (2024-09-17)


### Bug Fixes

* **uploadBigFile:** workaround timeouts when closing big file ([25f28fc](https://github.com/withastro-utils/utils/commit/25f28fc1b8daf85b9d51abf7508c171d94cf12d0))

## [3.13.16](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.13.15...@astro-utils/forms@3.13.16) (2024-09-12)


### Bug Fixes

* **bigFileUpload:** process ([1278672](https://github.com/withastro-utils/utils/commit/127867252abd6f63d2ac3dc1acf04f327fe87e89))

## [3.13.15](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.13.14...@astro-utils/forms@3.13.15) (2024-09-12)


### Bug Fixes

* **bigFileUpload:** export processBigFileUpload ([d5b87d3](https://github.com/withastro-utils/utils/commit/d5b87d3fdb995df279ad4760910c3f426731e3ae))

## [3.13.14](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.13.13...@astro-utils/forms@3.13.14) (2024-08-30)


### Bug Fixes

* **cookie:** default settings ([9c2a83b](https://github.com/withastro-utils/utils/commit/9c2a83ba76f9cf7e12b39e864b0a86ecabfe8540))

## [3.13.13](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.13.12...@astro-utils/forms@3.13.13) (2024-08-28)


### Bug Fixes

* **state:** save state ([945b02e](https://github.com/withastro-utils/utils/commit/945b02e00ab7171a45f35f3648de92104da005b6))

## [3.13.12](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.13.11...@astro-utils/forms@3.13.12) (2024-08-16)


### Bug Fixes

* **files:** parse multi file upload ([0a5c0db](https://github.com/withastro-utils/utils/commit/0a5c0dbf49fef4b75a8ea3c4a2a25241ffa726b0))

## [3.13.11](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.13.10...@astro-utils/forms@3.13.11) (2024-08-16)


### Bug Fixes

* **file:** parse empty files ([a88f4a6](https://github.com/withastro-utils/utils/commit/a88f4a6b07771d2f76ef81f6ff3058c42a16a30c))

## [3.13.10](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.13.9...@astro-utils/forms@3.13.10) (2024-08-13)


### Bug Fixes

* **BinForm:** map, unique 'key' ([ab49a83](https://github.com/withastro-utils/utils/commit/ab49a8311f86df1d0b6d8ba63900690e4968336f))

## [3.13.9](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.13.8...@astro-utils/forms@3.13.9) (2024-08-07)


### Bug Fixes

* **state:** disable state ([c1c497d](https://github.com/withastro-utils/utils/commit/c1c497da578dd7168dd15ad1cf22f33af2003aad))

## [3.13.8](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.13.7...@astro-utils/forms@3.13.8) (2024-07-28)


### Bug Fixes

* **bigFile:** max upload size ([0abe5da](https://github.com/withastro-utils/utils/commit/0abe5da629fa35ddb52fb8a71a2785434a12fc3e))

## [3.13.7](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.13.6...@astro-utils/forms@3.13.7) (2024-07-28)


### Bug Fixes

* **bigFile:** race condition ([10a7121](https://github.com/withastro-utils/utils/commit/10a7121a756dee79ff3d57d8b95fe981f37e7a46))

## [3.13.6](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.13.5...@astro-utils/forms@3.13.6) (2024-07-26)


### Bug Fixes

* **bigFiles:** missing chunks ([fb9e763](https://github.com/withastro-utils/utils/commit/fb9e763a4afa263232fc8bfb99b07afa981fc86c))

## [3.13.5](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.13.4...@astro-utils/forms@3.13.5) (2024-07-26)


### Bug Fixes

* **bigFile:** auto fix missing chunks ([6fb76d5](https://github.com/withastro-utils/utils/commit/6fb76d5442cc7f51245b04f9f1e1da8547661c30))

## [3.13.4](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.13.3...@astro-utils/forms@3.13.4) (2024-07-26)


### Bug Fixes

* **bigFile:** calc directory size ([4ab5311](https://github.com/withastro-utils/utils/commit/4ab5311aacf7268dce5866580ad6d44a5c680e04))

## [3.13.3](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.13.2...@astro-utils/forms@3.13.3) (2024-07-26)


### Bug Fixes

* **bigFile:** write error ([a04bef8](https://github.com/withastro-utils/utils/commit/a04bef80f680fdba46aaca040e747742b8adbf55))

## [3.13.2](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.13.1...@astro-utils/forms@3.13.2) (2024-07-26)


### Bug Fixes

* **bigFile:** connecting chunks ([6caa768](https://github.com/withastro-utils/utils/commit/6caa768fc01e15e1af23b136aaf4054d818a84a9))

## [3.13.1](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.13.0...@astro-utils/forms@3.13.1) (2024-07-26)


### Bug Fixes

* **bigFile:** export type ([27d3438](https://github.com/withastro-utils/utils/commit/27d3438fd265524b0384556294c0938bc5ac48c5))

# [3.13.0](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.12.1...@astro-utils/forms@3.13.0) (2024-07-26)


### Features

* **bigFile:** built in component for big files uploads ([ceb9b4d](https://github.com/withastro-utils/utils/commit/ceb9b4d23641bf0229a4be98ef51710254298934))

## [3.12.1](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.12.0...@astro-utils/forms@3.12.1) (2024-07-07)


### Bug Fixes

* **render:** race conditioning when rendering ([f442303](https://github.com/withastro-utils/utils/commit/f44230330935a1cf4bab315cc808f3803c97f329))

# [3.12.0](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.11.5...@astro-utils/forms@3.12.0) (2024-07-06)


### Features

* **button:** disable button while submitting ([53e0fe5](https://github.com/withastro-utils/utils/commit/53e0fe517e746bc1ffa1f95019fee4f15f5a00cf))

## [3.11.5](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.11.4...@astro-utils/forms@3.11.5) (2024-07-01)


### Bug Fixes

* update context ([b06538d](https://github.com/withastro-utils/utils/commit/b06538dedea3f93d869dd3acb8e32a163b0dc2a6))

## [3.11.4](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.11.3...@astro-utils/forms@3.11.4) (2024-07-01)


### Bug Fixes

* **deps:** context ([7938432](https://github.com/withastro-utils/utils/commit/7938432f65313bddeac975c487d6747078a83971))

## [3.11.3](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.11.2...@astro-utils/forms@3.11.3) (2024-06-30)


### Bug Fixes

* **json:** cast value ([cb853b9](https://github.com/withastro-utils/utils/commit/cb853b978a8ed159d752a7cc63e13b8a1b8a5e7d))

## [3.11.2](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.11.1...@astro-utils/forms@3.11.2) (2024-06-30)


### Bug Fixes

* **deps:** context ([b603d0c](https://github.com/withastro-utils/utils/commit/b603d0c2ceb7eed6818956fa5f605bc966abd539))

## [3.11.1](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.11.0...@astro-utils/forms@3.11.1) (2024-06-30)


### Bug Fixes

* **time:** parse ([f51281d](https://github.com/withastro-utils/utils/commit/f51281d30a5bf7cb2f4cd41aa6ceaea8e9c23978))
* **json:** stringify ([c3b1cb4](https://github.com/withastro-utils/utils/commit/c3b1cb4e7af2736216a211ed1394cb3cab344eb1))

# [3.11.0](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.10.6...@astro-utils/forms@3.11.0) (2024-06-29)


### Features

* **BInput:** support json value ([16701d6](https://github.com/withastro-utils/utils/commit/16701d6115fcb661deceaae229ad430422a8a95d))

## [3.10.6](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.10.5...@astro-utils/forms@3.10.6) (2024-06-20)


### Bug Fixes

* **dates:** stringify ([a4aa9f3](https://github.com/withastro-utils/utils/commit/a4aa9f3c709e803b8cc1d9b107df7a1d70c0129b))

## [3.10.5](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.10.4...@astro-utils/forms@3.10.5) (2024-05-28)


### Bug Fixes

* **secret:** custom ([955f12f](https://github.com/withastro-utils/utils/commit/955f12f3fdfa3e52573e1378d61ca7e4f8b7b631))

## [3.10.4](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.10.3...@astro-utils/forms@3.10.4) (2024-05-28)


### Bug Fixes

* **settings:** default ([04613aa](https://github.com/withastro-utils/utils/commit/04613aad93ab95f4d2636c61a354b4bff9a4f25c))

## [3.10.3](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.10.2...@astro-utils/forms@3.10.3) (2024-05-20)


### Bug Fixes

* **submit:** textarea shortcut ([06b262d](https://github.com/withastro-utils/utils/commit/06b262d1e06545470d32353cac722168e3672a99))

## [3.10.2](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.10.1...@astro-utils/forms@3.10.2) (2024-05-20)


### Bug Fixes

* **input:** readonly state ([cd1ec68](https://github.com/withastro-utils/utils/commit/cd1ec68d1dca6587b06c796963b084bd0594b289))

## [3.10.1](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.10.0...@astro-utils/forms@3.10.1) (2024-05-20)


### Bug Fixes

* **state:** not save on first get ([e83b889](https://github.com/withastro-utils/utils/commit/e83b889cff9182289c056ec6cbe626664cc56ed9))

# [3.10.0](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.9.9...@astro-utils/forms@3.10.0) (2024-05-14)


### Features

* **errors:** strict errors ([4687773](https://github.com/withastro-utils/utils/commit/4687773c12a63600109732123aa74cad8913c4a8))

## [3.9.9](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.9.8...@astro-utils/forms@3.9.9) (2024-05-12)


### Bug Fixes

* **state:** build state ([902540d](https://github.com/withastro-utils/utils/commit/902540df9e58c5aca8a1ac64cdfe97936d5b94c0))

## [3.9.8](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.9.7...@astro-utils/forms@3.9.8) (2024-05-12)


### Bug Fixes

* **state:** identity, know when this is new state ([a2b3900](https://github.com/withastro-utils/utils/commit/a2b390061275fab1e427ec27ad4e32bfed8c68dc))

## [3.9.7](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.9.6...@astro-utils/forms@3.9.7) (2024-05-11)


### Bug Fixes

* **props:** clone ([ad276b0](https://github.com/withastro-utils/utils/commit/ad276b027e563907201a931b0595fc7d1cb7e644))

## [3.9.6](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.9.5...@astro-utils/forms@3.9.6) (2024-05-10)


### Bug Fixes

* **astro:** first render bug ([8741184](https://github.com/withastro-utils/utils/commit/8741184e7a67e04c4243d8284598b8069ecfaf3d))

## [3.9.5](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.9.4...@astro-utils/forms@3.9.5) (2024-05-10)


### Bug Fixes

* **nest-formBind:** rerender only once ([520adc1](https://github.com/withastro-utils/utils/commit/520adc10280ad06a235532a72c3e65f8d6320e15))

## [3.9.4](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.9.3...@astro-utils/forms@3.9.4) (2024-05-08)


### Bug Fixes

* **nested-forms:** stack loading nested forms ([b2caa6e](https://github.com/withastro-utils/utils/commit/b2caa6e06a2b3e17207572e4e1829d3757883a95))

## [3.9.3](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.9.2...@astro-utils/forms@3.9.3) (2024-05-07)


### Bug Fixes

* **textarea:** name ([0991b16](https://github.com/withastro-utils/utils/commit/0991b16c60cbbee20c424eca1b3a7554152a89a2))

## [3.9.2](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.9.1...@astro-utils/forms@3.9.2) (2024-05-07)


### Bug Fixes

* **name:** the same name in different forms override one another ([1f2ebf7](https://github.com/withastro-utils/utils/commit/1f2ebf7b165ec04227af41dbf86db6f56deedede))

## [3.9.1](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.9.0...@astro-utils/forms@3.9.1) (2024-04-29)


### Bug Fixes

* **form:** default action ([697f0b5](https://github.com/withastro-utils/utils/commit/697f0b56342f4bd186c29a22d69106047c358e2b))

# [3.9.0](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.8.3...@astro-utils/forms@3.9.0) (2024-04-29)


### Features

* **forms:** easy form submit ([4caf5de](https://github.com/withastro-utils/utils/commit/4caf5de2844eae5aeb19cc4664be87c94d3b27ec))

## [3.8.3](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.8.2...@astro-utils/forms@3.8.3) (2024-04-28)


### Bug Fixes

* **select:** empty value ([5c8f6f1](https://github.com/withastro-utils/utils/commit/5c8f6f13c9b95874bf1d7f72cc01853baad50852))

## [3.8.2](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.8.1...@astro-utils/forms@3.8.2) (2024-04-28)


### Bug Fixes

* **set:** empty input update ([b67e2fc](https://github.com/withastro-utils/utils/commit/b67e2fc1d94c15b9516805f68f232740cd22bcf2))

## [3.8.1](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.8.0...@astro-utils/forms@3.8.1) (2024-04-28)


### Bug Fixes

* **submit:** default submit button ([d223c28](https://github.com/withastro-utils/utils/commit/d223c28fd29a6a3caac3ba065073d515d1f08b32))

# [3.8.0](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.7.0...@astro-utils/forms@3.8.0) (2024-04-27)


### Features

* **input:** redirect onEnter to a button ([5a05302](https://github.com/withastro-utils/utils/commit/5a053025c31c429bbc604fd6a54eb4c40a530019))

# [3.7.0](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.6.2...@astro-utils/forms@3.7.0) (2024-04-27)


### Features

* **form:** omit from state ([663274e](https://github.com/withastro-utils/utils/commit/663274e41927cc860332264e909d7d5782899de8))

## [3.6.2](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.6.1...@astro-utils/forms@3.6.2) (2024-04-20)


### Bug Fixes

* **BSelect:** parse date & numbers ([9b70002](https://github.com/withastro-utils/utils/commit/9b700023a0f607d6128edb1278e706b06d3483ec))

## [3.6.1](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.6.0...@astro-utils/forms@3.6.1) (2024-04-13)


### Bug Fixes

* **defaults:** load ([b8d8c31](https://github.com/withastro-utils/utils/commit/b8d8c31da968dbcc432c691adb1121636cb48cf7))

# [3.6.0](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.5.2...@astro-utils/forms@3.6.0) (2024-04-13)


### Features

* **state:** lifecycle events ([03ebfb4](https://github.com/withastro-utils/utils/commit/03ebfb437f5ee7414ce3bc6b138dfa3aed795cf8))

## [3.5.2](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.5.1...@astro-utils/forms@3.5.2) (2024-04-09)


### Bug Fixes

* **bind:** astro render before bind state has loaded ([cab5cfd](https://github.com/withastro-utils/utils/commit/cab5cfdc3c5871e1b832784fba72df30c56c3cbf))

## [3.5.1](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.5.0...@astro-utils/forms@3.5.1) (2024-04-09)


### Bug Fixes

* **input-parse:** date ([5d70012](https://github.com/withastro-utils/utils/commit/5d700125c6e67492d6ae9d062e50867843ff892c))

# [3.5.0](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.4.7...@astro-utils/forms@3.5.0) (2024-04-09)


### Features

* **forms:** nested value setters ([6debdcd](https://github.com/withastro-utils/utils/commit/6debdcda718a2a94365dbec12947f35b4b3a9bb3))

## [3.4.7](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.4.6...@astro-utils/forms@3.4.7) (2024-04-05)


### Bug Fixes

* **input:** stringify min max ([33cba2d](https://github.com/withastro-utils/utils/commit/33cba2d681ebfb98207c4a0713415fd3b4cf854e))

## [3.4.6](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.4.5...@astro-utils/forms@3.4.6) (2024-04-04)


### Bug Fixes

* min & max date ([e8a4b9b](https://github.com/withastro-utils/utils/commit/e8a4b9ba570cac5924fa3e8ebd5d0e27002f558b))

## [3.4.5](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.4.4...@astro-utils/forms@3.4.5) (2024-04-02)


### Bug Fixes

* **date:** parse & stringify forms dates input ([92997b2](https://github.com/withastro-utils/utils/commit/92997b2d4d06a05d8f0cdec9c6ab638f8108e3eb))
* **select:** read options ([241e350](https://github.com/withastro-utils/utils/commit/241e35091183acaabec49b992b8119b4838c8eaa))

## [3.4.4](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.4.3...@astro-utils/forms@3.4.4) (2024-04-02)


### Bug Fixes

* **context:** lock ([1dfdb4d](https://github.com/withastro-utils/utils/commit/1dfdb4d003af3582de117c9acad32d35d7cac831))

## [3.4.3](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.4.2...@astro-utils/forms@3.4.3) (2024-04-01)


### Bug Fixes

* **select:** lock context ([7c8e37f](https://github.com/withastro-utils/utils/commit/7c8e37f377840e9324585f21a8db9760fb9b6015))

## [3.4.2](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.4.1...@astro-utils/forms@3.4.2) (2024-04-01)


### Bug Fixes

* **slot:** wait for render to finish ([5deebe0](https://github.com/withastro-utils/utils/commit/5deebe07daf04c08acdb34d0ebd487e9bbb2e623))

## [3.4.1](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.4.0...@astro-utils/forms@3.4.1) (2024-03-31)


### Bug Fixes

* **session:** default cookie path ([b0372e0](https://github.com/withastro-utils/utils/commit/b0372e0b7e529cd695a4fc3d71e91fa5a3b148d3))

# [3.4.0](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.3.0...@astro-utils/forms@3.4.0) (2024-03-30)


### Features

* throw override response ([80862ce](https://github.com/withastro-utils/utils/commit/80862ce9c5e394947f33bf7b02eea632bd4eeec1))

# [3.3.0](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.2.7...@astro-utils/forms@3.3.0) (2023-12-30)


### Features

* override response ([767d31a](https://github.com/withastro-utils/utils/commit/767d31ae42836dd96444777acad488a8d24493c1))

## [3.2.7](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.2.6...@astro-utils/forms@3.2.7) (2023-12-30)


### Bug Fixes

* typo ([d535ae9](https://github.com/withastro-utils/utils/commit/d535ae975ecabb884aedd8aa0dce1d377b5e391d))

## [3.2.6](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.2.5...@astro-utils/forms@3.2.6) (2023-12-26)


### Bug Fixes

* default bind ([e2c9184](https://github.com/withastro-utils/utils/commit/e2c91849fcd70d3bc14d006806f78a179f8573f2))

## [3.2.5](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.2.4...@astro-utils/forms@3.2.5) (2023-12-26)


### Bug Fixes

* crypto algorithm to aes-256-ctr ([57060eb](https://github.com/withastro-utils/utils/commit/57060eb1387d393b5306104b1c1029be7d4ebaa0))

## [3.2.4](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.2.3...@astro-utils/forms@3.2.4) (2023-12-26)


### Bug Fixes

* **view-state:** crypto ([811da77](https://github.com/withastro-utils/utils/commit/811da7797108facbc0cb3a09044a3d672902c4db))

## [3.2.3](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.2.2...@astro-utils/forms@3.2.3) (2023-12-26)


### Bug Fixes

* no change in session ([6581a18](https://github.com/withastro-utils/utils/commit/6581a183c66f47bf8da2c4c2d05b25fc3c695b85))
* saving session ([4535f21](https://github.com/withastro-utils/utils/commit/4535f21e4703dff5b1bd3c7a85074c85b07aa28f))

## [3.2.2](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.2.1...@astro-utils/forms@3.2.2) (2023-12-25)


### Bug Fixes

* wait only for HTML content ([331937b](https://github.com/withastro-utils/utils/commit/331937b75a2d40639a11dc6e57e9f8e10d47c6db))

## [3.2.1](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.2.0...@astro-utils/forms@3.2.1) (2023-12-24)


### Bug Fixes

* parse first state ([e6dd31f](https://github.com/withastro-utils/utils/commit/e6dd31f9ad95ee69485c32ae2645b1ff02fa0e9f))

# [3.2.0](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.1.5...@astro-utils/forms@3.2.0) (2023-12-24)


### Features

* form state (ASPX) ([#3](https://github.com/withastro-utils/utils/issues/3)) ([1f71d80](https://github.com/withastro-utils/utils/commit/1f71d8035b4251f133333cfa35660070a5423492))

## [3.1.5](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.1.4...@astro-utils/forms@3.1.5) (2023-12-19)


### Bug Fixes

* astro local types ([c72171f](https://github.com/withastro-utils/utils/commit/c72171f6ac0b147be7c13f68381b038203f6ca11))
* astro locals - any ([6eb5ab1](https://github.com/withastro-utils/utils/commit/6eb5ab17c19b46ddc6d39a0f281a29bbd576b628))

## [3.1.5](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.1.4...@astro-utils/forms@3.1.5) (2023-12-19)


### Bug Fixes

* astro local types ([c72171f](https://github.com/withastro-utils/utils/commit/c72171f6ac0b147be7c13f68381b038203f6ca11))

## [3.1.4](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.1.3...@astro-utils/forms@3.1.4) (2023-12-18)


### Reverts

* Revert "style: better types" ([fc17859](https://github.com/withastro-utils/utils/commit/fc178598c28aa32d1f99b1a41490f5def509a3b2))

## [3.1.3](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.1.2...@astro-utils/forms@3.1.3) (2023-12-18)


### Bug Fixes

* deps ([2beb19c](https://github.com/withastro-utils/utils/commit/2beb19ca3b6be5af9fff46617d8ff48511167ca5))

## [3.1.2](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.1.1...@astro-utils/forms@3.1.2) (2023-12-18)

## [3.1.1](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.1.0...@astro-utils/forms@3.1.1) (2023-12-18)


### Bug Fixes

* remove @astro-utils/formidable deps ([16e95a2](https://github.com/withastro-utils/utils/commit/16e95a2bcea38e0de07c285d73ef6a6a07f4b468))

# [3.1.0](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.0.3...@astro-utils/forms@3.1.0) (2023-12-18)


### Features

* native form parser ([dbef97d](https://github.com/withastro-utils/utils/commit/dbef97db6d71f138edb8829d79b532b468d46e33))

## [3.0.3](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.0.2...@astro-utils/forms@3.0.3) (2023-12-04)


### Bug Fixes

* better errors ([b415f40](https://github.com/withastro-utils/utils/commit/b415f40f17653e452ea81620d77fb507db598541))

## [3.0.2](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.0.1...@astro-utils/forms@3.0.2) (2023-12-04)


### Bug Fixes

* forms close ([5dd2955](https://github.com/withastro-utils/utils/commit/5dd2955cb62a20d2e1587c83c5ce5e262207d2a4))

## [3.0.1](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@3.0.0...@astro-utils/forms@3.0.1) (2023-12-04)


### Bug Fixes

* jwt save session ([ecc6c76](https://github.com/withastro-utils/utils/commit/ecc6c767d706b649f90997eaf32cd1e70fb316c4))

# [3.0.0](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@2.0.0...@astro-utils/forms@3.0.0) (2023-11-23)


### Bug Fixes

* package description ([33dc830](https://github.com/withastro-utils/utils/commit/33dc830495710c2f8cd8e32ee1d0b3457d9efdd2))


### BREAKING CHANGES

* components renamed

# [2.0.0](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@1.1.3...@astro-utils/forms@2.0.0) (2023-11-23)

## [1.1.3](https://github.com/withastro-utils/utils/compare/@astro-utils/forms@1.1.2...@astro-utils/forms@1.1.3) (2023-11-21)


### Bug Fixes

* packages astro keywords ([04faf55](https://github.com/withastro-utils/utils/commit/04faf559ea1326936e137c2783894b2792cfa9af))
