# Changelog

## [1.5.0](https://github.com/MagPasulke/abap-string-interpreter/compare/abap-string-interpreter-v1.4.0...abap-string-interpreter-v1.5.0) (2026-12-30)


### Features

* add dedicated authorization object for config maintenance ([#270](https://github.com/MagPasulke/abap-string-interpreter/issues/270)) ([19c1c00](https://github.com/MagPasulke/abap-string-interpreter/commit/19c1c00249e95112e10f684c245413bb3c88cc68))
* limit the size of HTTP request inputs ([#268](https://github.com/MagPasulke/abap-string-interpreter/issues/268)) ([8069c5c](https://github.com/MagPasulke/abap-string-interpreter/commit/8069c5ce3ea697198e98223c6a4f62074b71b0b5))


### Bug Fixes

* **utils:** handle unlimited and zero page size in domain value help ([#267](https://github.com/MagPasulke/abap-string-interpreter/issues/267)) ([03f1cc9](https://github.com/MagPasulke/abap-string-interpreter/commit/03f1cc9fdfae37f2fa32ce98dfc9c44d00ee82ff))


### Development & Tooling

* update the pinned open-abap libraries with Renovate ([#271](https://github.com/MagPasulke/abap-string-interpreter/issues/271)) ([84d8114](https://github.com/MagPasulke/abap-string-interpreter/commit/84d8114f079dbc78f7ae02a9ea5612cb31065948))

## [1.4.0](https://github.com/MagPasulke/abap-string-interpreter/compare/abap-string-interpreter-v1.3.0...abap-string-interpreter-v1.4.0) (2026-12-29)


### Features

* add code coverage report for ABAP sources ([#220](https://github.com/MagPasulke/abap-string-interpreter/issues/220)) ([2af1ba9](https://github.com/MagPasulke/abap-string-interpreter/commit/2af1ba991b416b2ec5c14216dd76df4fcbfa46c8))
* expose catalogs as business configurations ([#230](https://github.com/MagPasulke/abap-string-interpreter/issues/230)) ([90678da](https://github.com/MagPasulke/abap-string-interpreter/commit/90678daf9c050c9b066248063241fb8158cafe58))


### Bug Fixes

* show Event Producer field on RuleSet item UI ([#238](https://github.com/MagPasulke/abap-string-interpreter/issues/238)) ([ef7e80d](https://github.com/MagPasulke/abap-string-interpreter/commit/ef7e80db39aaf85fd6425e716f810993fe2e9a37))


### Documentation

* explain testing and CI/CD responsibilities and limits ([#265](https://github.com/MagPasulke/abap-string-interpreter/issues/265)) ([c2ad039](https://github.com/MagPasulke/abap-string-interpreter/commit/c2ad03960afe4d659af38d60248fe0292fbd355f))


### Development & Tooling

* add sap-seed to create the sap-test RuleSet ([#233](https://github.com/MagPasulke/abap-string-interpreter/issues/233)) ([e0cc620](https://github.com/MagPasulke/abap-string-interpreter/commit/e0cc6201d63774689d26ef8ddce135fa46502819))
* cover class validation and event producer creation ([#249](https://github.com/MagPasulke/abap-string-interpreter/issues/249)) ([f901365](https://github.com/MagPasulke/abap-string-interpreter/commit/f90136583fabe49ca565e367671190011ca0911c))
* cover cloud HTTP and UI helpers and automate mutation test inventories ([#263](https://github.com/MagPasulke/abap-string-interpreter/issues/263)) ([169f864](https://github.com/MagPasulke/abap-string-interpreter/commit/169f8646147345dd5b8e13bf9b95ef2975b49d59)), closes [#262](https://github.com/MagPasulke/abap-string-interpreter/issues/262)
* cover RAP domain value help filtering and paging ([#250](https://github.com/MagPasulke/abap-string-interpreter/issues/250)) ([5d6168a](https://github.com/MagPasulke/abap-string-interpreter/commit/5d6168aed298c53f4fe5f28bc472381dea169757))
* cover RuleSet permissions, HTTP 403 and cache invalidation ([#251](https://github.com/MagPasulke/abap-string-interpreter/issues/251)) ([fc27380](https://github.com/MagPasulke/abap-string-interpreter/commit/fc2738060bde24d3fcf4de75dc36444330323e26))
* **deps:** bump actions/setup-node from 7.1.0 to 7.2.0 in the github-actions group ([#223](https://github.com/MagPasulke/abap-string-interpreter/issues/223)) ([6431c4c](https://github.com/MagPasulke/abap-string-interpreter/commit/6431c4c1c8cee66a347fd548ad9f29fd46b1ebba))
* **deps:** bump cross-spawn from 7.0.6 to 7.1.2 in the npm_and_yarn group across 1 directory ([#226](https://github.com/MagPasulke/abap-string-interpreter/issues/226)) ([1589550](https://github.com/MagPasulke/abap-string-interpreter/commit/1589550b082af6f9f241eaf6d877966695fade8e))
* **deps:** bump googleapis/release-please-action from 5.0.0 to 5.0.1 in the github-actions group ([#228](https://github.com/MagPasulke/abap-string-interpreter/issues/228)) ([600cb83](https://github.com/MagPasulke/abap-string-interpreter/commit/600cb83e763a9b3fb05a5325fb82b7f7bda95228))
* eliminate surviving mutants found by the mutation testing trial ([#236](https://github.com/MagPasulke/abap-string-interpreter/issues/236)) ([ff8673a](https://github.com/MagPasulke/abap-string-interpreter/commit/ff8673a22112dce9a0ccf54646ea653784cd8527))
* include ICF scenarios in the local ABAP mutation report ([#248](https://github.com/MagPasulke/abap-string-interpreter/issues/248)) ([5750945](https://github.com/MagPasulke/abap-string-interpreter/commit/57509454a9bb68723ae58d52ae01e9eb15862025))
* remove SAP CI integration ([#227](https://github.com/MagPasulke/abap-string-interpreter/issues/227)) ([8078286](https://github.com/MagPasulke/abap-string-interpreter/commit/80782864c23d729505c99515ce37c0284dced759))
* remove SMBC transpile exclude ([#229](https://github.com/MagPasulke/abap-string-interpreter/issues/229)) ([b0401e9](https://github.com/MagPasulke/abap-string-interpreter/commit/b0401e981e837d1c85e8c884e1858cb9f0a2d12e))
* report new surviving ABAP mutants and lost detections on pull requests ([#264](https://github.com/MagPasulke/abap-string-interpreter/issues/264)) ([aa6d7f0](https://github.com/MagPasulke/abap-string-interpreter/commit/aa6d7f0955b267294f4d27f0750f448b60e80b1d))
* run all shared scenarios against SAP ([#234](https://github.com/MagPasulke/abap-string-interpreter/issues/234)) ([f56583e](https://github.com/MagPasulke/abap-string-interpreter/commit/f56583e6cecadd932c24039057bc6c0817598655))
* set up mutation testing with stryker-abap ([#239](https://github.com/MagPasulke/abap-string-interpreter/issues/239)) ([c08084d](https://github.com/MagPasulke/abap-string-interpreter/commit/c08084d10a2706d79ecb94b45ad8d4490846cd48))
* update Agents.md ([#240](https://github.com/MagPasulke/abap-string-interpreter/issues/240)) ([323cfb7](https://github.com/MagPasulke/abap-string-interpreter/commit/323cfb7631d88032b7e047dfb6089b1bca68b1a8))

## [1.3.0](https://github.com/MagPasulke/abap-string-interpreter/compare/abap-string-interpreter-v1.2.0...abap-string-interpreter-v1.3.0) (2026-12-04)


### Features

* track service bindings in repository ([#198](https://github.com/MagPasulke/abap-string-interpreter/issues/198)) ([d29761f](https://github.com/MagPasulke/abap-string-interpreter/commit/d29761f97c0e8770084b6763868e51052ed6a159))


### Bug Fixes

* reference service binding's service name in config SMBC ([#219](https://github.com/MagPasulke/abap-string-interpreter/issues/219)) ([3202da0](https://github.com/MagPasulke/abap-string-interpreter/commit/3202da0fbe2c4281e02c1433169585c48e39fb8a))


### Development & Tooling

* **deps:** bump the github-actions group with 2 updates ([#216](https://github.com/MagPasulke/abap-string-interpreter/issues/216)) ([e5c9831](https://github.com/MagPasulke/abap-string-interpreter/commit/e5c983177289893b7b385825756943f30b744399))
* remove project MCP servers from OpenCode config and update MCP docs ([#218](https://github.com/MagPasulke/abap-string-interpreter/issues/218)) ([f833eeb](https://github.com/MagPasulke/abap-string-interpreter/commit/f833eeb956e0c2041a2b40101d6a7d7222e0a7ed))
* update deps ([#214](https://github.com/MagPasulke/abap-string-interpreter/issues/214)) ([81d00c4](https://github.com/MagPasulke/abap-string-interpreter/commit/81d00c4ee30cc9cb03dadfd4173a749b321ef183))

## [1.2.0](https://github.com/MagPasulke/abap-string-interpreter/compare/abap-string-interpreter-v1.1.0...abap-string-interpreter-v1.2.0) (2026-11-29)


### Features

* add bulk interpretation endpoint ([#163](https://github.com/MagPasulke/abap-string-interpreter/issues/163)) ([8a0214f](https://github.com/MagPasulke/abap-string-interpreter/commit/8a0214fec84f4a1b8fddae3c9c675170a19727c0))
* add config table and key domain ([#183](https://github.com/MagPasulke/abap-string-interpreter/issues/183)) ([19d0d5f](https://github.com/MagPasulke/abap-string-interpreter/commit/19d0d5fe690be71cce1649026bb4d832895dfd88))
* add unique index Z01 on RuleSet ID ([#211](https://github.com/MagPasulke/abap-string-interpreter/issues/211)) ([c719cc2](https://github.com/MagPasulke/abap-string-interpreter/commit/c719cc260e6be1e30d48ef95f0c2d2a9303a464e))
* bulk envelope validation (ticket 02) ([#169](https://github.com/MagPasulke/abap-string-interpreter/issues/169)) ([524662d](https://github.com/MagPasulke/abap-string-interpreter/commit/524662d230e9991f0287e2cee94938f431420fe0))
* bulk item errors and stopOnFirstError (ticket 03) ([#171](https://github.com/MagPasulke/abap-string-interpreter/issues/171)) ([6691628](https://github.com/MagPasulke/abap-string-interpreter/commit/6691628c4e6867044c964ead840036225ec8be1c))
* business configuration for bulk max items ([#191](https://github.com/MagPasulke/abap-string-interpreter/issues/191)) ([8637210](https://github.com/MagPasulke/abap-string-interpreter/commit/8637210aebc176fb58201396a1240fdc54fe6c7d)), closes [#181](https://github.com/MagPasulke/abap-string-interpreter/issues/181)
* maintain config via RAP service ([#187](https://github.com/MagPasulke/abap-string-interpreter/issues/187)) ([6b71016](https://github.com/MagPasulke/abap-string-interpreter/commit/6b710162e4f181db6a68ca743be765251dcb0f89))
* read bulk max items from config ([#186](https://github.com/MagPasulke/abap-string-interpreter/issues/186)) ([f471234](https://github.com/MagPasulke/abap-string-interpreter/commit/f471234e1f69a1d8515a8bc4dfa593633fc5fb35))


### Bug Fixes

* deterministic RuleSet header read and select_single_full_key ([#200](https://github.com/MagPasulke/abap-string-interpreter/issues/200)) ([#203](https://github.com/MagPasulke/abap-string-interpreter/issues/203)) ([c0bc6ee](https://github.com/MagPasulke/abap-string-interpreter/commit/c0bc6ee002d923fc3ee81e701e11842288765257))
* enable strict mode 2 for RuleSet behavior definitions ([#207](https://github.com/MagPasulke/abap-string-interpreter/issues/207)) ([d1a4e0b](https://github.com/MagPasulke/abap-string-interpreter/commit/d1a4e0b625e4ea5e49f5f01010dddf7947994b6f))
* flag empty CATCH blocks and mark intentional ones with ##NO_HANDLER ([#166](https://github.com/MagPasulke/abap-string-interpreter/issues/166)) ([f8db5d0](https://github.com/MagPasulke/abap-string-interpreter/commit/f8db5d0428f391924666d0c21b5e0e6760a01510))
* review fixes for RuleSet header read ([#200](https://github.com/MagPasulke/abap-string-interpreter/issues/200)) ([#205](https://github.com/MagPasulke/abap-string-interpreter/issues/205)) ([f30f9e1](https://github.com/MagPasulke/abap-string-interpreter/commit/f30f9e1f82cec3cdf29f58aa46306afc86093d74))


### Documentation

* **agents:** restrict agent output to issues and skill-defined docs ([#190](https://github.com/MagPasulke/abap-string-interpreter/issues/190)) ([8d8e805](https://github.com/MagPasulke/abap-string-interpreter/commit/8d8e80527991a8ec15bf5eb0e65f59e6882f1f2f))
* configure issue tracker, triage labels and domain docs for agent skills ([#182](https://github.com/MagPasulke/abap-string-interpreter/issues/182)) ([bb2b4ff](https://github.com/MagPasulke/abap-string-interpreter/commit/bb2b4ff4562ddd93ad3de6315bbd620e44293db9))
* recommend /zasis/api ICF node and align related docs ([#167](https://github.com/MagPasulke/abap-string-interpreter/issues/167)) ([62f6786](https://github.com/MagPasulke/abap-string-interpreter/commit/62f6786170dec46983631e371a9881f5186393af))
* require English for public artifacts and update target system to 2025 ([#177](https://github.com/MagPasulke/abap-string-interpreter/issues/177)) ([20975b7](https://github.com/MagPasulke/abap-string-interpreter/commit/20975b7ab18b331f1fdde4c097256ad98414079a))


### Development & Tooling

* add mattpocock engineering skills ([#165](https://github.com/MagPasulke/abap-string-interpreter/issues/165)) ([c994407](https://github.com/MagPasulke/abap-string-interpreter/commit/c9944073427761879f766bd92032af53195e6a39))
* carry local config and node_modules into new Orca worktrees ([#168](https://github.com/MagPasulke/abap-string-interpreter/issues/168)) ([750b32a](https://github.com/MagPasulke/abap-string-interpreter/commit/750b32afb4c63a7e47ef33740fc285d70a3a7b23))
* **deps-dev:** update abaplint packages and @types/node ([#158](https://github.com/MagPasulke/abap-string-interpreter/issues/158)) ([3c8faa3](https://github.com/MagPasulke/abap-string-interpreter/commit/3c8faa397fe13cbf44732cdb25dfb713625d4a4a))
* **deps:** override vulnerable effect/zod of @opencode-ai/plugin ([#161](https://github.com/MagPasulke/abap-string-interpreter/issues/161)) ([b03350a](https://github.com/MagPasulke/abap-string-interpreter/commit/b03350a20d839791b41a077ebc0995191ac905b1))
* **deps:** update abaplint tooling and drop obsolete excludes ([#172](https://github.com/MagPasulke/abap-string-interpreter/issues/172)) ([b08ae0e](https://github.com/MagPasulke/abap-string-interpreter/commit/b08ae0e1d0f168086f14ed821cce8572e63b32d0))
* ensure new worktrees start from up-to-date state ([#195](https://github.com/MagPasulke/abap-string-interpreter/issues/195)) ([cf138e3](https://github.com/MagPasulke/abap-string-interpreter/commit/cf138e300d7078403c3f9bc14269034f6bfcaa45))
* fix typecheck script and enable unused_ddic ([#159](https://github.com/MagPasulke/abap-string-interpreter/issues/159)) ([c6aceca](https://github.com/MagPasulke/abap-string-interpreter/commit/c6aceca2adf99d711991845c69f01eea1492d509))
* ignore tmp/ folder ([#162](https://github.com/MagPasulke/abap-string-interpreter/issues/162)) ([8ff3425](https://github.com/MagPasulke/abap-string-interpreter/commit/8ff34253ed5d18a4c60b30849d6f2c7b0e737148))
* **lint:** abaplint phase 2 – new rules, tightened thresholds, autofix rules ([#196](https://github.com/MagPasulke/abap-string-interpreter/issues/196)) ([8c4b2c6](https://github.com/MagPasulke/abap-string-interpreter/commit/8c4b2c6b2afdb91132b7ccef04237b82eae8922b))
* **lint:** enable abaplint bdef_check_syntax and cds_check_syntax ([#213](https://github.com/MagPasulke/abap-string-interpreter/issues/213)) ([79bc612](https://github.com/MagPasulke/abap-string-interpreter/commit/79bc6127cd21b9e9a1dbc9eccce13133ab2bd4f0))
* **lint:** enable phase 1 abaplint rules ([#194](https://github.com/MagPasulke/abap-string-interpreter/issues/194)) ([f65cdef](https://github.com/MagPasulke/abap-string-interpreter/commit/f65cdefa37565bd4215b8ef4ccef5be8327c9d54))
* port ADT custom tools to OpenCode V2 plugin API ([#185](https://github.com/MagPasulke/abap-string-interpreter/issues/185)) ([eba0330](https://github.com/MagPasulke/abap-string-interpreter/commit/eba0330375c48017a8227874609e56b57091b3a5))
* remove session-summary skill and docs/sessions ([#210](https://github.com/MagPasulke/abap-string-interpreter/issues/210)) ([906b7df](https://github.com/MagPasulke/abap-string-interpreter/commit/906b7df34b95e39f959b63587ca03e95cf976497))
* update abaplint and outdated dependencies ([#193](https://github.com/MagPasulke/abap-string-interpreter/issues/193)) ([2d8b9ec](https://github.com/MagPasulke/abap-string-interpreter/commit/2d8b9ecc965799cb04900e3c51727fbeda2f7b83))

## [1.1.0](https://github.com/MagPasulke/abap-string-interpreter/compare/abap-string-interpreter-v1.0.3...abap-string-interpreter-v1.1.0) (2026-11-23)


### Features

* **adt:** support custom CA certificate for ADT scripts ([#156](https://github.com/MagPasulke/abap-string-interpreter/issues/156)) ([c4d166a](https://github.com/MagPasulke/abap-string-interpreter/commit/c4d166af4d110384fde197b8a42682db749153ae))

## [1.0.3](https://github.com/MagPasulke/abap-string-interpreter/compare/abap-string-interpreter-v1.0.2...abap-string-interpreter-v1.0.3) (2026-11-23)


### Development & Tooling

* add ponytail skills ([#154](https://github.com/MagPasulke/abap-string-interpreter/issues/154)) ([2c7b876](https://github.com/MagPasulke/abap-string-interpreter/commit/2c7b8764814fad916a8759f112bf963f1e24cf74))
* **deps-dev:** update abaplint packages ([#155](https://github.com/MagPasulke/abap-string-interpreter/issues/155)) ([0901b4f](https://github.com/MagPasulke/abap-string-interpreter/commit/0901b4f5baad8b731d4c6c384840e16b6780cb1a))
* reduce abaplint and transpiler excludes ([#151](https://github.com/MagPasulke/abap-string-interpreter/issues/151)) ([bd324a6](https://github.com/MagPasulke/abap-string-interpreter/commit/bd324a6b82c968d274651e994fbbcca43728b544))

## [1.0.2](https://github.com/MagPasulke/abap-string-interpreter/compare/abap-string-interpreter-v1.0.1...abap-string-interpreter-v1.0.2) (2026-11-22)


### Development & Tooling

* add PR title and workflow linting, pin actions to SHAs ([#148](https://github.com/MagPasulke/abap-string-interpreter/issues/148)) ([8d74037](https://github.com/MagPasulke/abap-string-interpreter/commit/8d74037fe896d2289a64169b31b07b3277b3bbd2))
* **deps:** bump the github-actions group with 4 updates ([#150](https://github.com/MagPasulke/abap-string-interpreter/issues/150)) ([6fbb38c](https://github.com/MagPasulke/abap-string-interpreter/commit/6fbb38c4583ee3a6ba89b884f31ccbcb716c4890))

## [1.0.1](https://github.com/MagPasulke/abap-string-interpreter/compare/abap-string-interpreter-v1.0.0...abap-string-interpreter-v1.0.1) (2026-11-22)


### Bug Fixes

* replace dd07 select by RTTI ([#139](https://github.com/MagPasulke/abap-string-interpreter/issues/139)) ([84fa03e](https://github.com/MagPasulke/abap-string-interpreter/commit/84fa03e265847e9e35b3b89c459c79255c5637fc))
* rewrite calcexport url, no cds types ([#143](https://github.com/MagPasulke/abap-string-interpreter/issues/143)) ([28b7e93](https://github.com/MagPasulke/abap-string-interpreter/commit/28b7e93c0eec34f243a59c93bf58caedb9f6f44e))


### Development & Tooling

* **build:** fix CI transpile, drop unused libs and update dev dependencies ([#147](https://github.com/MagPasulke/abap-string-interpreter/issues/147)) ([9308919](https://github.com/MagPasulke/abap-string-interpreter/commit/9308919ccd3a89d4e3d793fbc3bb9e059a92ccbd))
* deps ([820e658](https://github.com/MagPasulke/abap-string-interpreter/commit/820e658488cda57c1ee5f0b283ad067dfbc36daf))
* deps ([c451439](https://github.com/MagPasulke/abap-string-interpreter/commit/c451439dba97dd0accf9cc122ba42a5ed6e7a057))
* **deps-dev:** bump fast-xml-parser ([#146](https://github.com/MagPasulke/abap-string-interpreter/issues/146)) ([c2d5d2c](https://github.com/MagPasulke/abap-string-interpreter/commit/c2d5d2ce9497e311ba0c38d49572b978d16e4917))

## [1.0.0](https://github.com/MagPasulke/abap-string-interpreter/compare/abap-string-interpreter-v0.8.1...abap-string-interpreter-v1.0.0) (2026-07-05)


### Development & Tooling

* release 1.0.0 ([#137](https://github.com/MagPasulke/abap-string-interpreter/issues/137)) ([a3836ef](https://github.com/MagPasulke/abap-string-interpreter/commit/a3836ef78c0446cb926e52bf346ec54a074c5100))
* update deps ([#135](https://github.com/MagPasulke/abap-string-interpreter/issues/135)) ([3bcc591](https://github.com/MagPasulke/abap-string-interpreter/commit/3bcc591272ca11187afeda367687ab7e722488a1))

## [0.8.1](https://github.com/MagPasulke/abap-string-interpreter/compare/abap-string-interpreter-v0.8.0...abap-string-interpreter-v0.8.1) (2026-07-01)


### Development & Tooling

* **abaplint:** add missing rules and fix non-7bit ASCII in comments ([#133](https://github.com/MagPasulke/abap-string-interpreter/issues/133)) ([1fab66f](https://github.com/MagPasulke/abap-string-interpreter/commit/1fab66f4d572ec34b49a0570fd3331b0887727f7))

## [0.8.0](https://github.com/MagPasulke/abap-string-interpreter/compare/abap-string-interpreter-v0.7.3...abap-string-interpreter-v0.8.0) (2026-07-01)


### Features

* add separate RAP event producer catalog ([#127](https://github.com/MagPasulke/abap-string-interpreter/issues/127)) ([2aac49e](https://github.com/MagPasulke/abap-string-interpreter/commit/2aac49e7d19fbe52e0fd388c8d4b3e1c3f6e9ae6))


### Documentation

* **technical:** align architecture/install/auth docs with split catalog RAP model ([#130](https://github.com/MagPasulke/abap-string-interpreter/issues/130)) ([cda05a7](https://github.com/MagPasulke/abap-string-interpreter/commit/cda05a721c25ab5b9b1dd7a0494058476f2b0a64))
* update user manual for PR [#127](https://github.com/MagPasulke/abap-string-interpreter/issues/127) — feat: add separate RAP event producer catalog ([#131](https://github.com/MagPasulke/abap-string-interpreter/issues/131)) ([3e09e7c](https://github.com/MagPasulke/abap-string-interpreter/commit/3e09e7c240ce0b8f907be3ce0e5b7785bfaa2622))

## [0.7.3](https://github.com/MagPasulke/abap-string-interpreter/compare/abap-string-interpreter-v0.7.2...abap-string-interpreter-v0.7.3) (2026-06-24)


### Development & Tooling

* abaplint_activate_rules ([#125](https://github.com/MagPasulke/abap-string-interpreter/issues/125)) ([3562166](https://github.com/MagPasulke/abap-string-interpreter/commit/3562166431165d5f11420472daf09b279f556537))
* **ci:** fix typecheck:ci glob failure on Windows ([#121](https://github.com/MagPasulke/abap-string-interpreter/issues/121)) ([0e16e17](https://github.com/MagPasulke/abap-string-interpreter/commit/0e16e1779c7383934a08618c87a0ac33b1831794))
* update deps ([#124](https://github.com/MagPasulke/abap-string-interpreter/issues/124)) ([a67b375](https://github.com/MagPasulke/abap-string-interpreter/commit/a67b375f3d76c0fc95ece3ade3f728ee5985459c))

## [0.7.2](https://github.com/MagPasulke/abap-string-interpreter/compare/abap-string-interpreter-v0.7.1...abap-string-interpreter-v0.7.2) (2026-06-17)


### Development & Tooling

* deps + abaplint pragmas ([0577fdf](https://github.com/MagPasulke/abap-string-interpreter/commit/0577fdff8f2a387fcdd581446446a746b4c804f4))
* **deps:** update deps & lint config ([d715ebb](https://github.com/MagPasulke/abap-string-interpreter/commit/d715ebb43b792343f14afa38654f62492fe514b7))
* **deps:** update dev dependencies to latest ([#112](https://github.com/MagPasulke/abap-string-interpreter/issues/112)) ([47b18b2](https://github.com/MagPasulke/abap-string-interpreter/commit/47b18b234d23d72ef8de3bbcbda5b82a0d5ef52a))
* **transpile:** shorten exclude list and tighten abaplint rules ([55d6fca](https://github.com/MagPasulke/abap-string-interpreter/commit/55d6fcac21c06ff66b00f38247f7fbdff203cfb7))
* update deps + enable rules ([#119](https://github.com/MagPasulke/abap-string-interpreter/issues/119)) ([e597828](https://github.com/MagPasulke/abap-string-interpreter/commit/e59782805e33413184e413debcb6d4bbf70838b5))

## [0.7.1](https://github.com/MagPasulke/abap-string-interpreter/compare/abap-string-interpreter-v0.7.0...abap-string-interpreter-v0.7.1) (2026-06-14)


### Documentation

* restructure README and introduce Technical Reference ([7985d55](https://github.com/MagPasulke/abap-string-interpreter/commit/7985d556761b74270803848e3ba36d50d89fc75d))
* update cicd.md for update-technical-docs workflow (PR [#107](https://github.com/MagPasulke/abap-string-interpreter/issues/107)) ([#109](https://github.com/MagPasulke/abap-string-interpreter/issues/109)) ([7fefa15](https://github.com/MagPasulke/abap-string-interpreter/commit/7fefa150d539d351fe502a6dadbd826b41fd4aad))


### Development & Tooling

* **docs:** add technical docs update workflow and fix issue closure ([#107](https://github.com/MagPasulke/abap-string-interpreter/issues/107)) ([e437cf3](https://github.com/MagPasulke/abap-string-interpreter/commit/e437cf301735300cef83075b95f01b6e60162661))
* **opencode:** add /ponytail-review command for over-engineering review ([#111](https://github.com/MagPasulke/abap-string-interpreter/issues/111)) ([b1c0139](https://github.com/MagPasulke/abap-string-interpreter/commit/b1c01394178d77b09f59cf7cf6eb7496920b7fe4))

## [0.7.0](https://github.com/MagPasulke/abap-string-interpreter/compare/abap-string-interpreter-v0.6.1...abap-string-interpreter-v0.7.0) (2026-06-13)


### ⚠ BREAKING CHANGES

* **interpreter:** migrate regex from POSIX to PCRE ([#53](https://github.com/MagPasulke/abap-string-interpreter/issues/53))

### Features

* add copy ruleset factory action ([#85](https://github.com/MagPasulke/abap-string-interpreter/issues/85)) ([1634710](https://github.com/MagPasulke/abap-string-interpreter/commit/1634710993ff16e65b3baeb40a1f103524d41f8a))
* add interpretation context passing to event producer and custom logic ([#17](https://github.com/MagPasulke/abap-string-interpreter/issues/17)) ([d03151d](https://github.com/MagPasulke/abap-string-interpreter/commit/d03151d6bf0f479da1293a0394455f501a99daf7)), closes [#12](https://github.com/MagPasulke/abap-string-interpreter/issues/12)
* **enhcatalog:** add Custom Logic Catalog BO with RAP managed draft ([6b3ee9a](https://github.com/MagPasulke/abap-string-interpreter/commit/6b3ee9a88deba9becbce46c5b4bb086a5ae60aa3)), closes [#77](https://github.com/MagPasulke/abap-string-interpreter/issues/77)
* export ruleset as JSON file ([#89](https://github.com/MagPasulke/abap-string-interpreter/issues/89)) ([06b2a65](https://github.com/MagPasulke/abap-string-interpreter/commit/06b2a6533c50c2036c5b8fdcc9ba9cc52cfd3d8d))
* **http:** accept and forward interpretation context from POST body ([#24](https://github.com/MagPasulke/abap-string-interpreter/issues/24)) ([3528e37](https://github.com/MagPasulke/abap-string-interpreter/commit/3528e371871b3099b7e85133a3ec9260927a66c6))
* include interpretation context in interpreter result ([#54](https://github.com/MagPasulke/abap-string-interpreter/issues/54)) ([9ed13b1](https://github.com/MagPasulke/abap-string-interpreter/commit/9ed13b17e9ac87a22e648bbad70839bae6e7f19e))
* **srv:** add ABAP Cloud HTTP handler with adapter pattern ([#74](https://github.com/MagPasulke/abap-string-interpreter/issues/74)) ([dcb6830](https://github.com/MagPasulke/abap-string-interpreter/commit/dcb6830be26e4efae4a7455fb49cad2a1f8c79b6))


### Bug Fixes

* add bump-minor-pre-major to prevent premature 1.0.0 release ([05e707a](https://github.com/MagPasulke/abap-string-interpreter/commit/05e707a3cccea71095aeda306b6af72e4e132b83))
* add WITH_UNIT_TESTS indicator to validator class XML ([#78](https://github.com/MagPasulke/abap-string-interpreter/issues/78)) ([95b3044](https://github.com/MagPasulke/abap-string-interpreter/commit/95b3044a7a503a1712ef9b60bcd88ca9691f3880))
* align DDIC structure naming to _line suffix convention ([#50](https://github.com/MagPasulke/abap-string-interpreter/issues/50)) ([43b7f27](https://github.com/MagPasulke/abap-string-interpreter/commit/43b7f27baed2d60b5cd046c83126fd880f7fc307))
* align release-please config to properly bump version files ([#81](https://github.com/MagPasulke/abap-string-interpreter/issues/81)) ([3e39d9b](https://github.com/MagPasulke/abap-string-interpreter/commit/3e39d9b5b8f8f273b0e9dc509cdc208b2daff223))
* **ci:** add --esm flag to tsx to support top-level await in CI runner ([#60](https://github.com/MagPasulke/abap-string-interpreter/issues/60)) ([5e0b1ed](https://github.com/MagPasulke/abap-string-interpreter/commit/5e0b1edd4ffa6baf19b997d1d62b586fc5570f57))
* **ci:** replace top-level await with async IIFE in CI runner ([#61](https://github.com/MagPasulke/abap-string-interpreter/issues/61)) ([b8995c5](https://github.com/MagPasulke/abap-string-interpreter/commit/b8995c555da7b5f78c48ed0d9dd4f3007461d4af))
* **ci:** split typecheck into ci and local variants ([ca1a5f1](https://github.com/MagPasulke/abap-string-interpreter/commit/ca1a5f131cbc6e93b41d6e3b477e2a1dcbaa0782))
* **ci:** use COPILOT_PAT + agent_assignment for Copilot issue assignment ([78dde76](https://github.com/MagPasulke/abap-string-interpreter/commit/78dde76a6ae34018305d20060cef44023925a785))
* inline variable declarations to resolve abaplint prefer_inline errors ([#38](https://github.com/MagPasulke/abap-string-interpreter/issues/38)) ([0e304c2](https://github.com/MagPasulke/abap-string-interpreter/commit/0e304c2e74f929c3c7f7f4fe174a42ccf9e77043))
* **interpreter:** return no match for REPLACE rules with non-matching regex ([#23](https://github.com/MagPasulke/abap-string-interpreter/issues/23)) ([1ed86d0](https://github.com/MagPasulke/abap-string-interpreter/commit/1ed86d0266ed33e5aeb18664ef73ca16a5ef7c88))
* **lint:** add proper exception handling to resolve uncaught exception errors ([#20](https://github.com/MagPasulke/abap-string-interpreter/issues/20)) ([b985bc0](https://github.com/MagPasulke/abap-string-interpreter/commit/b985bc029082d74a71c40e0dfeae016391d9c57f))
* Make deploy workflow manual and gated by CI ([#64](https://github.com/MagPasulke/abap-string-interpreter/issues/64)) ([b6b38ed](https://github.com/MagPasulke/abap-string-interpreter/commit/b6b38ed13c9c612e6a3c853d2533d759f2856130))
* migrate http-test env from VS Code settings to http-client.env.json ([#52](https://github.com/MagPasulke/abap-string-interpreter/issues/52)) ([0a26c6e](https://github.com/MagPasulke/abap-string-interpreter/commit/0a26c6e591af254bc6b61efc92f2433d2ac42e56))
* resolve potential bugs - RETURN in loop, overly broad CATCH ([#42](https://github.com/MagPasulke/abap-string-interpreter/issues/42)) ([0046363](https://github.com/MagPasulke/abap-string-interpreter/commit/00463637c27e344d2be1b8ba696dbbb701e11f34))
* structured JSON error responses for HTTP API ([cab73f2](https://github.com/MagPasulke/abap-string-interpreter/commit/cab73f2d7210eb82ed1b0ec4d31b7b5df7679935))
* technical debt - typos, dead code, inconsistent casing ([#31](https://github.com/MagPasulke/abap-string-interpreter/issues/31)) ([#40](https://github.com/MagPasulke/abap-string-interpreter/issues/40)) ([eb18170](https://github.com/MagPasulke/abap-string-interpreter/commit/eb18170bd74f14591c5130f6557d699cf06888dd))
* **utils:** check sy-subrc after SELECT and READ TABLE in domain fix values query provider ([#35](https://github.com/MagPasulke/abap-string-interpreter/issues/35)) ([68b8081](https://github.com/MagPasulke/abap-string-interpreter/commit/68b8081d6fc4bc47e3216f28215a19b33160a91c))


### Documentation

* add ABAP Doc comments to all public methods and interfaces ([#45](https://github.com/MagPasulke/abap-string-interpreter/issues/45)) ([71ed870](https://github.com/MagPasulke/abap-string-interpreter/commit/71ed87007bd4efe8a3b12e3ddbe45776148ea1af))
* add docs:user-manual label automation + seed initial user manual ([#69](https://github.com/MagPasulke/abap-string-interpreter/issues/69)) ([223dc41](https://github.com/MagPasulke/abap-string-interpreter/commit/223dc419b8513dfc762951ac761a79a8a3fe6317))
* add pre-release breaking changes notice and update README screenshots ([#3](https://github.com/MagPasulke/abap-string-interpreter/issues/3)) ([3bdfaab](https://github.com/MagPasulke/abap-string-interpreter/commit/3bdfaab2115df175a3e840ec1c03db7cd137e54b))
* add session summary for context passing feature ([#12](https://github.com/MagPasulke/abap-string-interpreter/issues/12)) ([f9d9956](https://github.com/MagPasulke/abap-string-interpreter/commit/f9d99563e1fbc4b2f9e96706f355625b0e4310f1))
* add session summary for custom logic resolver refactoring ([c4aefc2](https://github.com/MagPasulke/abap-string-interpreter/commit/c4aefc21fcb307a89455aead8bdbf09823dda217))
* add session summary for uncaught exception fix session ([03c1e4c](https://github.com/MagPasulke/abap-string-interpreter/commit/03c1e4c969ce41220639aca47f265e048838510c))
* add unit test writing guidance to AGENTS.md ([#43](https://github.com/MagPasulke/abap-string-interpreter/issues/43)) ([6ba1d42](https://github.com/MagPasulke/abap-string-interpreter/commit/6ba1d42854def932d540007df9eb301c7e47c479))
* **agents:** add exception handling chapter to AGENTS.md ([09483f4](https://github.com/MagPasulke/abap-string-interpreter/commit/09483f4daeaf4216a5a7429c106f557870f594f3))
* **conventional-commit:** fix BREAKING CHANGE footer format in skill ([27757fc](https://github.com/MagPasulke/abap-string-interpreter/commit/27757fcbeefedf0ccd2dc99e4cc7e993ff959d33))
* extract exception handling to skill, update AGENTS.md reference ([c42017c](https://github.com/MagPasulke/abap-string-interpreter/commit/c42017c366f86fe76448fded8996b8f03517781d))
* revamp git workflow and update architecture section ([#36](https://github.com/MagPasulke/abap-string-interpreter/issues/36)) ([cf20a2e](https://github.com/MagPasulke/abap-string-interpreter/commit/cf20a2e44799a0c32fd4515f3880d2c12ecd45cc))
* revert OffsetPost back to RightTrim — matches data element label shown in Fiori UI ([a0b9b0d](https://github.com/MagPasulke/abap-string-interpreter/commit/a0b9b0d4663954e8c0b7df9238e62c0068709b54))
* update session summary with PR-49 ([68faf2b](https://github.com/MagPasulke/abap-string-interpreter/commit/68faf2bd901cea47d06af254ef646aeda1b6e660))
* update user manual for custom logic catalog status workflow ([#99](https://github.com/MagPasulke/abap-string-interpreter/issues/99)) ([060edea](https://github.com/MagPasulke/abap-string-interpreter/commit/060edeae1d6941b23f6f150968ddeb0021b425f1))
* update user manual for PR [#69](https://github.com/MagPasulke/abap-string-interpreter/issues/69) — fix OffsetPost, add Test RuleSet UI, fix event producer description ([6b9a064](https://github.com/MagPasulke/abap-string-interpreter/commit/6b9a06489319a8027b3858d54f2255738004191b)), closes [#70](https://github.com/MagPasulke/abap-string-interpreter/issues/70)
* update user manual for PR [#74](https://github.com/MagPasulke/abap-string-interpreter/issues/74) HTTP service changes ([#76](https://github.com/MagPasulke/abap-string-interpreter/issues/76)) ([c27e886](https://github.com/MagPasulke/abap-string-interpreter/commit/c27e886c7abc5b0659940cb37caced3e4731c7c8))
* update user manual for PR [#85](https://github.com/MagPasulke/abap-string-interpreter/issues/85) — feat: add copy ruleset factory action ([#104](https://github.com/MagPasulke/abap-string-interpreter/issues/104)) ([9c6ed03](https://github.com/MagPasulke/abap-string-interpreter/commit/9c6ed0361c9ee0fe37949a2e70d50a76c0ec814a))
* update user manual for PR [#89](https://github.com/MagPasulke/abap-string-interpreter/issues/89) — feat: export ruleset as JSON file ([#102](https://github.com/MagPasulke/abap-string-interpreter/issues/102)) ([4d02011](https://github.com/MagPasulke/abap-string-interpreter/commit/4d02011e3efa975fe96ef7bc8eb45905a2abf558))


### Development & Tooling

* add adt_gitpull custom tool for OpenCode ([#58](https://github.com/MagPasulke/abap-string-interpreter/issues/58)) ([d66cc31](https://github.com/MagPasulke/abap-string-interpreter/commit/d66cc3196d29ea201cdfa10ab9b75cffe17fcc5e))
* add adt_rununit OpenCode tool for remote ABAP unit test execution ([#62](https://github.com/MagPasulke/abap-string-interpreter/issues/62)) ([a5e0b15](https://github.com/MagPasulke/abap-string-interpreter/commit/a5e0b15e63dc63d6ed67e400f1063161e84dafe7))
* add naming & hygiene abaplint rules (closes [#29](https://github.com/MagPasulke/abap-string-interpreter/issues/29)) ([#39](https://github.com/MagPasulke/abap-string-interpreter/issues/39)) ([17bf657](https://github.com/MagPasulke/abap-string-interpreter/commit/17bf65750030942a64bc9cdf739a7d351243f82e))
* add version interface and pre-commit version sync hook ([#25](https://github.com/MagPasulke/abap-string-interpreter/issues/25)) ([b616039](https://github.com/MagPasulke/abap-string-interpreter/commit/b6160393f648a58c54e2e944ad0cb5d1e7ca9b8b))
* deploy-sap workflow — auto abapGit pull after CI passes on main ([#59](https://github.com/MagPasulke/abap-string-interpreter/issues/59)) ([7f42251](https://github.com/MagPasulke/abap-string-interpreter/commit/7f42251e1a4a609fd436aa3a7331c54ef81a00a8))
* enhance adt_gitpull to support pulling from different branches ([#65](https://github.com/MagPasulke/abap-string-interpreter/issues/65)) ([5b1fc4c](https://github.com/MagPasulke/abap-string-interpreter/commit/5b1fc4c7161cb3be786483de5800d5ef9bb87113))
* **lint:** add performance abaplint rules ([#34](https://github.com/MagPasulke/abap-string-interpreter/issues/34)) ([3d8728b](https://github.com/MagPasulke/abap-string-interpreter/commit/3d8728b2922c1a64a7e83a28e9a4b5c385d913b5))
* refactor custom logic to instance-based resolver pattern ([#19](https://github.com/MagPasulke/abap-string-interpreter/issues/19)) ([5185449](https://github.com/MagPasulke/abap-string-interpreter/commit/518544903cd680732b7b8be50bac34e63514a692))
* **adt:** add check-errors tool for syntax error detection after git pull ([#87](https://github.com/MagPasulke/abap-string-interpreter/issues/87)) ([6ac9fe7](https://github.com/MagPasulke/abap-string-interpreter/commit/6ac9fe792b1ab1a0b08656767d3e6381458f7758))
* **agents:** update AGENTS.md ([0ed74fb](https://github.com/MagPasulke/abap-string-interpreter/commit/0ed74fbddfc5fabbd721d570a18f7cd67a8afa77))
* **bytemark:** fakepush to resolve bytemark ([#80](https://github.com/MagPasulke/abap-string-interpreter/issues/80)) ([d611bd3](https://github.com/MagPasulke/abap-string-interpreter/commit/d611bd30cfc17dc80bad687ac422d0380e16872c))
* **ci:** bump actions/checkout to v6 in deploy-sap workflow ([2ca0ca8](https://github.com/MagPasulke/abap-string-interpreter/commit/2ca0ca8598e52e4a86cecb9840f6db35acaa2ba0))
* **ci:** bump actions/setup-node to v6 in deploy-sap workflow ([9513ece](https://github.com/MagPasulke/abap-string-interpreter/commit/9513eced06452d605b64bff9ad52b92c55fa90d7))
* **config:** add ADT MCP server and untrack vscode settings ([aa36b9f](https://github.com/MagPasulke/abap-string-interpreter/commit/aa36b9f5dcfd82d2f924dad1afb3834c3179aaf7))
* fix typecheck:ci TS5112, add opencode tools tsconfig, restructure docs ([ce52f58](https://github.com/MagPasulke/abap-string-interpreter/commit/ce52f58aaa134eef186243cac5081ff62e2dd44f))
* install .opencode dependencies for typecheck ([8b6bcee](https://github.com/MagPasulke/abap-string-interpreter/commit/8b6bcee7be523f9f1303cbd3d2f3cd567eaf272b))
* **interpreter:** expand edge case and integration coverage ([#22](https://github.com/MagPasulke/abap-string-interpreter/issues/22)) ([d555f53](https://github.com/MagPasulke/abap-string-interpreter/commit/d555f53aa038807b38da7fd94c733ce5786738eb))
* **main:** release 0.5.0 ([#57](https://github.com/MagPasulke/abap-string-interpreter/issues/57)) ([f7b32d8](https://github.com/MagPasulke/abap-string-interpreter/commit/f7b32d8e3f987437f8e592f7628d10aceee4c73e))
* **main:** release 0.6.0 ([#66](https://github.com/MagPasulke/abap-string-interpreter/issues/66)) ([2b747ad](https://github.com/MagPasulke/abap-string-interpreter/commit/2b747adcbead56c3a3ec3d5939b05f8a6731e1da))
* **main:** release 0.6.1 ([#79](https://github.com/MagPasulke/abap-string-interpreter/issues/79)) ([e682f23](https://github.com/MagPasulke/abap-string-interpreter/commit/e682f23f23a2366d47ca7c43dffd0f92467bff2b))
* moved ts config, added license in package.json, updated extensions and MCPs ([fb8628c](https://github.com/MagPasulke/abap-string-interpreter/commit/fb8628c50104a5907eb73f0c2dfe02d34acc91e7))
* **release-please:** configure changelog categories ([#93](https://github.com/MagPasulke/abap-string-interpreter/issues/93)) ([8065f87](https://github.com/MagPasulke/abap-string-interpreter/commit/8065f87d99a16e14d044073508acb3478c257f63))
* remove ignored ABAP backend artifacts from repo ([5fbe956](https://github.com/MagPasulke/abap-string-interpreter/commit/5fbe9567511ba6612f19107c304f02d8d3a12258))
* rename session summaries to YYYY-MM-DD_PR-NN_title convention ([#33](https://github.com/MagPasulke/abap-string-interpreter/issues/33)) ([58501cc](https://github.com/MagPasulke/abap-string-interpreter/commit/58501cc85638fbc53568623f2aada454b6fc703d))
* rename workflow to ci and add badge to README ([a24c5c2](https://github.com/MagPasulke/abap-string-interpreter/commit/a24c5c2842f01eccb1dc653359db16a3c2070ee5))
* set up release-please automation ([98d06ac](https://github.com/MagPasulke/abap-string-interpreter/commit/98d06ac208aa1c7e9e4d28b615bc67066533ddc3))
* **skills:** restore lock entries and align agent guidance ([#2](https://github.com/MagPasulke/abap-string-interpreter/issues/2)) ([e1d776f](https://github.com/MagPasulke/abap-string-interpreter/commit/e1d776f879f3a0aba793febb1d9a6e47c80db77e))
* **tooling:** add conventional-commit skill and update lint lockfiles ([#1](https://github.com/MagPasulke/abap-string-interpreter/issues/1)) ([fafaf2d](https://github.com/MagPasulke/abap-string-interpreter/commit/fafaf2d4f11d9e69a72532bf2caaaffe561c89c6))
* update abaplint toolsets to latest ([#37](https://github.com/MagPasulke/abap-string-interpreter/issues/37)) ([0f671b6](https://github.com/MagPasulke/abap-string-interpreter/commit/0f671b6005260d1d33f3e27719d5a7dc1b7d74c1))


### Code Refactoring

* **interpreter:** migrate regex from POSIX to PCRE ([#53](https://github.com/MagPasulke/abap-string-interpreter/issues/53)) ([4212dd4](https://github.com/MagPasulke/abap-string-interpreter/commit/4212dd410ee199aa51d31fb6874af040f06cfb04))

## [0.6.1](https://github.com/MagPasulke/abap-string-interpreter/compare/v0.6.0...v0.6.1) (2026-06-10)


### Bug Fixes

* add WITH_UNIT_TESTS indicator to validator class XML ([#78](https://github.com/MagPasulke/abap-string-interpreter/issues/78)) ([95b3044](https://github.com/MagPasulke/abap-string-interpreter/commit/95b3044a7a503a1712ef9b60bcd88ca9691f3880))

## [0.6.0](https://github.com/MagPasulke/abap-string-interpreter/compare/v0.5.0...v0.6.0) (2026-06-09)


### Features

* add docs:user-manual label automation + seed initial user manual ([#69](https://github.com/MagPasulke/abap-string-interpreter/issues/69)) ([223dc41](https://github.com/MagPasulke/abap-string-interpreter/commit/223dc419b8513dfc762951ac761a79a8a3fe6317))
* **srv:** add ABAP Cloud HTTP handler with adapter pattern ([#74](https://github.com/MagPasulke/abap-string-interpreter/issues/74)) ([dcb6830](https://github.com/MagPasulke/abap-string-interpreter/commit/dcb6830be26e4efae4a7455fb49cad2a1f8c79b6))


### Bug Fixes

* **ci:** use COPILOT_PAT + agent_assignment for Copilot issue assignment ([78dde76](https://github.com/MagPasulke/abap-string-interpreter/commit/78dde76a6ae34018305d20060cef44023925a785))
* Make deploy workflow manual and gated by CI ([#64](https://github.com/MagPasulke/abap-string-interpreter/issues/64)) ([b6b38ed](https://github.com/MagPasulke/abap-string-interpreter/commit/b6b38ed13c9c612e6a3c853d2533d759f2856130))

## [0.5.0](https://github.com/MagPasulke/abap-string-interpreter/compare/v0.4.0...v0.5.0) (2026-05-30)


### Features

* add adt_gitpull custom tool for OpenCode ([#58](https://github.com/MagPasulke/abap-string-interpreter/issues/58)) ([d66cc31](https://github.com/MagPasulke/abap-string-interpreter/commit/d66cc3196d29ea201cdfa10ab9b75cffe17fcc5e))
* add adt_rununit OpenCode tool for remote ABAP unit test execution ([#62](https://github.com/MagPasulke/abap-string-interpreter/issues/62)) ([a5e0b15](https://github.com/MagPasulke/abap-string-interpreter/commit/a5e0b15e63dc63d6ed67e400f1063161e84dafe7))
* deploy-sap workflow — auto abapGit pull after CI passes on main ([#59](https://github.com/MagPasulke/abap-string-interpreter/issues/59)) ([7f42251](https://github.com/MagPasulke/abap-string-interpreter/commit/7f42251e1a4a609fd436aa3a7331c54ef81a00a8))
* enhance adt_gitpull to support pulling from different branches ([#65](https://github.com/MagPasulke/abap-string-interpreter/issues/65)) ([5b1fc4c](https://github.com/MagPasulke/abap-string-interpreter/commit/5b1fc4c7161cb3be786483de5800d5ef9bb87113))


### Bug Fixes

* **ci:** add --esm flag to tsx to support top-level await in CI runner ([#60](https://github.com/MagPasulke/abap-string-interpreter/issues/60)) ([5e0b1ed](https://github.com/MagPasulke/abap-string-interpreter/commit/5e0b1edd4ffa6baf19b997d1d62b586fc5570f57))
* **ci:** replace top-level await with async IIFE in CI runner ([#61](https://github.com/MagPasulke/abap-string-interpreter/issues/61)) ([b8995c5](https://github.com/MagPasulke/abap-string-interpreter/commit/b8995c555da7b5f78c48ed0d9dd4f3007461d4af))
* **ci:** split typecheck into ci and local variants ([ca1a5f1](https://github.com/MagPasulke/abap-string-interpreter/commit/ca1a5f131cbc6e93b41d6e3b477e2a1dcbaa0782))
* structured JSON error responses for HTTP API ([cab73f2](https://github.com/MagPasulke/abap-string-interpreter/commit/cab73f2d7210eb82ed1b0ec4d31b7b5df7679935))
