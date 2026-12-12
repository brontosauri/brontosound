# Changelog

All notable changes to this project will be documented in this file. See [standard-version](https://github.com/conventional-changelog/standard-version) for commit guidelines.

## [0.4.0](https://github.com/brontosauri/brontosound/compare/v0.3.0...v0.4.0) (2026-12-12)


### ⚠ BREAKING CHANGES

* **backline:** Backline links are gone; Backline signs in again with OAuth.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
* **charts:** OnSong and chords-over-lyrics charts no longer play in
the player; only a .bronto chart in Bars does.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>

### Features

* **api:** the public API, /api/v1, with its route table, OpenAPI spec and docs page ([901687d](https://github.com/brontosauri/brontosound/commit/901687dddd0b1cec7dabef4206bb358c17eaf86f))
* **auth:** API tokens: personal ones with scopes, and OAuth 2.1 for apps ([8fea862](https://github.com/brontosauri/brontosound/commit/8fea86229396bf38a7750e1b96429eb6e9de9657))
* **auth:** gentler sign-up, Google sign-in in herd settings ([f096ef5](https://github.com/brontosauri/brontosound/commit/f096ef5baac9f703450694ea87e4753fc792637b))
* **backline:** back up projects to the band's storage; Backline decides whether members get in ([3ca275b](https://github.com/brontosauri/brontosound/commit/3ca275b09551fb1fd8e44b5b4868b68627b2c10e))
* **backline:** Backline signs in with OAuth and hosts its live session on /api/v1 ([aa9af15](https://github.com/brontosauri/brontosound/commit/aa9af150f4859a2acb5d296fcdbb9b5215120d44))
* **charts:** one view for every chord format, and a .bronto chart editor ([cd5bc5f](https://github.com/brontosauri/brontosound/commit/cd5bc5f70c514340e1c4be28c75656da8eb0fa8c))
* **charts:** sync charts with audio files ([91d6c7d](https://github.com/brontosauri/brontosound/commit/91d6c7d61beb6b6cb5e33b5bc007d0672615b693))
* **footer:** GitHub icon replaces the source code link, version beside the credit, no herd link ([f2d813a](https://github.com/brontosauri/brontosound/commit/f2d813a4090696c89a3de928257cc2f2949171fe))
* **player:** metronome icon for charts, 1---2---1-2-3-4 count-in that flashes the section and bar ([2e5cfa8](https://github.com/brontosauri/brontosound/commit/2e5cfa821e9dc01794eb8b60fcb77c126f38e17e))
* **songbook:** icon-only sync button, only on external storage ([35312a2](https://github.com/brontosauri/brontosound/commit/35312a2546649c4391ea1130e6ef3be8468fc9d3))
* **upgrades:** TypeORM migrations, run at startup, replace synchronize ([f1ce0d8](https://github.com/brontosauri/brontosound/commit/f1ce0d87aa11508a6a34f1d7b75a6f8f984ec7d7))
* **upgrades:** upgrade steps bring an instance's data to the new release ([ede8561](https://github.com/brontosauri/brontosound/commit/ede8561c39d89cb5e237565bff1bc698eecfc1f8))


### Bug Fixes

* **player:** phone sheet shows every control, no Options step ([970bebc](https://github.com/brontosauri/brontosound/commit/970bebcec9549123270fd61076a7e0c09949c47d))
* **player:** Play while a file loads plays it once loaded ([75c7b5f](https://github.com/brontosauri/brontosound/commit/75c7b5f96fa876faa19ef4c91e32057695ee7e0d))
* **player:** steady layout at every width, waveform centred on the buttons ([9d1b9bb](https://github.com/brontosauri/brontosound/commit/9d1b9bbaa25a808d5a76f182722cf06e7911bc82))
* **songbook:** keep tags the band already has when tagging a song ([22377a4](https://github.com/brontosauri/brontosound/commit/22377a440831a4a0e441120bec062bbed7aeff6b))
* storage and form errors are told apart and shown, not taken for a missing file or lost ([536d732](https://github.com/brontosauri/brontosound/commit/536d732f8b47bbf0e81f5a1cd2af09783cbcd9ed))
* **storage:** a band's folder holds its songs folder, on herd storage as on WebDAV ([57d9c28](https://github.com/brontosauri/brontosound/commit/57d9c28b4e1fa487dabeaf391ddb428d7982e38c))


### Refactors

* group src/lib and src/lib/server into domain folders ([68c02b9](https://github.com/brontosauri/brontosound/commit/68c02b996a62c135bf9ce9643f69e326e3db85eb))

## [0.3.0](https://github.com/brontosauri/brontosound/compare/v0.2.0...v0.3.0) (2026-11-28)


### ⚠ BREAKING CHANGES

* **backline:** link Backline to the account, band picked when sharing
* band pages at /@handle/… without /app
* **herd:** data is scoped per band under /@<handle>; .env and
herdSettings.json are replaced by config/config.json.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>

### Features

* **auth:** add OpenGraph metadata to invite links to improve link previews when shared ([ffef8e3](https://github.com/brontosauri/brontosound/commit/ffef8e3477064d3f832fc8e9edb551535eb81b36))
* **backline:** Backline section in the band, live session at /@handle/backline ([cf31d50](https://github.com/brontosauri/brontosound/commit/cf31d50eef9f489f0847a6db60e5febe60201528))
* **backline:** link Backline to the account, band picked when sharing ([f60adc9](https://github.com/brontosauri/brontosound/commit/f60adc920d7e29c901a34f8e441ddf5c1ce20288))
* BRONTOSOUND_DATA_DIR and BRONTOSOUND_CONFIG_DIR move the instance's folders ([a94e86c](https://github.com/brontosauri/brontosound/commit/a94e86c3152856f952c565d97d58e5d890869c15))
* **herd:** convert Brontosound from a single-band service to a multi-band platform ([81d9126](https://github.com/brontosauri/brontosound/commit/81d912667c9b1f6ce6388f0d651c23341f6b5f36))
* Home at /home and one navigation map for signed-in people ([2bda84e](https://github.com/brontosauri/brontosound/commit/2bda84e4113c1582deb570fa150548f06d5d7015))
* **ireal:** clearer iReal chart rendering, with repeats and jumps in playback ([06430f0](https://github.com/brontosauri/brontosound/commit/06430f0e3ac70053623f2883c2c2a25f7233eb17))
* **legal:** download your data, export a band, anonymise removed accounts ([ab1d878](https://github.com/brontosauri/brontosound/commit/ab1d8786c8afcf85bc453995451ae9168daa7920))
* **legal:** suspensions say why ([38cbcb0](https://github.com/brontosauri/brontosound/commit/38cbcb0b2ca6437a76781a9ba43b25ae56500b9f))
* **legal:** Terms and Privacy Policy, versioned, accepted at sign-up ([90d2829](https://github.com/brontosauri/brontosound/commit/90d2829e8e48bf7b1f07e97a1a4439ada33b7400))
* **player:** one source at a time, options behind a toggle, edge to edge on phones ([60d10e0](https://github.com/brontosauri/brontosound/commit/60d10e05ae9c695abc9c5c5076a741bbe5169f9c))
* **player:** Snap to beats, bars or sections ([49ea9fd](https://github.com/brontosauri/brontosound/commit/49ea9fd144da29c1c35b69e3358780b4cecb1b04))
* **song:** back link, quieter artist and tag placeholders in the header ([35230a0](https://github.com/brontosauri/brontosound/commit/35230a01a7c2c864ee15bc494c4037cd682d5d64))


### Bug Fixes

* fix build warnings ([189a70a](https://github.com/brontosauri/brontosound/commit/189a70a541fb88a66f3720ebb000b06922881686))
* **forms:** stop browsers filling settings as logins; give fields mobile keyboard hints ([cec275a](https://github.com/brontosauri/brontosound/commit/cec275af0d5f9e3ede014e2130a35f8c61e74da1))
* make `npm run check` pass under one strict tsconfig ([808798b](https://github.com/brontosauri/brontosound/commit/808798bb659d870283aab967b126646de2c7befd))


### Refactors

* band pages at /@handle/… without /app ([fc8f7b7](https://github.com/brontosauri/brontosound/commit/fc8f7b78e6503987d49335ab0c1402e8c1d97107))

## [0.2.0](https://github.com/dariowho/brontosound/compare/v0.1.0...v0.2.0) (2026-11-21)


### Features

* **auth:** hide edit controls from viewers ([7bf0968](https://github.com/dariowho/brontosound/commit/7bf096844ae8c6ee553a9a4151f8a72320f83c86))
* **auth:** let bands turn off the built-in admin ([4f63a94](https://github.com/dariowho/brontosound/commit/4f63a94485a61db09d104f54e646db02b106147d))
* **auth:** refuse new passwords found in data breaches ([acfe370](https://github.com/dariowho/brontosound/commit/acfe3709cbc30bc802443d0a0a41c80dd732e514))
* **auth:** two-step verification with an authenticator app ([edceea2](https://github.com/dariowho/brontosound/commit/edceea21984f13c4974565f6c562db8e518fe97b))
* **auth:** warn admins in the app about a short AUTH_SECRET ([ccb195d](https://github.com/dariowho/brontosound/commit/ccb195d2ec60cf0c838a65b5e4926a4a0d94ab01))
* **backline:** show and drive Backline's Live page at /backline ([f8d66f4](https://github.com/dariowho/brontosound/commit/f8d66f436607aefa3a63d65aaeea492b054cdcbf))
* **live:** drag gigs between pursuit columns to change their status ([ca0b767](https://github.com/dariowho/brontosound/commit/ca0b76772df44d0a703a7a3317de4752ddd62776))
* **live:** restyle the gig pursuit board ([5e9eff4](https://github.com/dariowho/brontosound/commit/5e9eff47935047a7d5f72c2bd5de9a92f5f14611))
* **maps:** add Mapbox, HERE and OpenStreetMap providers ([f91fc58](https://github.com/dariowho/brontosound/commit/f91fc5896046d584de59a4d899518158cb146b42))
* **player:** play MIDI files through General MIDI soundfonts ([f84c7ca](https://github.com/dariowho/brontosound/commit/f84c7ca6cb4626411638961c5b3298565b0b68b8))
* **profile:** sign out everywhere ([d89d33a](https://github.com/dariowho/brontosound/commit/d89d33aacdcaa6944da7796b26823ef5dfa466dc))
* **settings:** add WebDAV storage connection test ([b613977](https://github.com/dariowho/brontosound/commit/b6139772115381d4f8aee6383dbb950b27695861))
* **setup:** setup page and `npm run init` for a new install ([d194d52](https://github.com/dariowho/brontosound/commit/d194d52e27f62753ddff6c41376c6ee71d6a8f5c))
* **songbook:** song page with folder browser, chart viewers and practice player ([2efcff7](https://github.com/dariowho/brontosound/commit/2efcff727528e967461723069097aacef54c0ec2))
* **songbook:** upload, edit and delete song files; editable title and artist; mobile song page ([1398129](https://github.com/dariowho/brontosound/commit/13981290919cc45ab2aff0d9c04f50f4016337f7))
* **ui:** apply the design system ([0f46f16](https://github.com/dariowho/brontosound/commit/0f46f169b782f0815b291250f5a29ba19da2879e))
* **users:** implement password login and user management ([5b1eabe](https://github.com/dariowho/brontosound/commit/5b1eabe9de9c9f775ff44aeee3bce59d1d441374))


### Bug Fixes

* **api:** save only checked fields from requests, never client JSON as is ([a4a1a5a](https://github.com/dariowho/brontosound/commit/a4a1a5af78528ae4e957eefdbc4a8a3899f7ecf4))
* **auth:** enforce roles on every endpoint and action that changes data ([73baf9e](https://github.com/dariowho/brontosound/commit/73baf9e78e52ae07384b678756cea523b4a5eed7))
* **auth:** guard routes by the matched route, not the URL ([7dfb094](https://github.com/dariowho/brontosound/commit/7dfb0948bb6d1b86215ca30714909fb7f3b277d9))
* **auth:** refuse password checks past a queue cap ([dd0023f](https://github.com/dariowho/brontosound/commit/dd0023f4bfe9d1ea8d4fae2fd1e7fa6bbcbef372))
* **auth:** refuse to start with a missing or placeholder AUTH_SECRET ([adb9985](https://github.com/dariowho/brontosound/commit/adb998588a362d35becfb2cee9cd8aa1ca3cf46a))
* **auth:** require passwords of at least 12 characters ([b8b0b14](https://github.com/dariowho/brontosound/commit/b8b0b14d2f15fa4fa2343cc0c69cc527e57c679a))
* **auth:** slow down guessing per account and per address ([60abdd4](https://github.com/dariowho/brontosound/commit/60abdd469b45071e28b50662d47fe9675eedb165))
* **backline:** cap guest seats, configurable in band settings ([c6d2776](https://github.com/dariowho/brontosound/commit/c6d277612ca251d1c8dd8b958002f167a4d62867))
* **backline:** trade the PIN for a guest token instead of storing it in a cookie ([87de503](https://github.com/dariowho/brontosound/commit/87de50372071c4b9c09ca7a4e5084b8c754b5f3b))
* **backline:** warn before linking, and drop a removed user's links ([9ca0bf2](https://github.com/dariowho/brontosound/commit/9ca0bf2d565a2698a484e079a2e8954ec62eb6c4))
* **deps:** @magidoc/plugin-svelte-marked 9 and marked 18 ([22ed7a4](https://github.com/dariowho/brontosound/commit/22ed7a4b3ff1f12a35bde9c4e32887316b50fda1))
* **deps:** apply semver-compatible security updates ([b99ee6c](https://github.com/dariowho/brontosound/commit/b99ee6cbd40177fbd20c8c64e27a4d37b0aa1ee7))
* **deps:** TypeORM 1 on better-sqlite3 ([5bc7dc3](https://github.com/dariowho/brontosound/commit/5bc7dc37891776366af64cb506bb61e8eedf8722))
* **deps:** Vitest 5 and vite-node 6 ([4db3c59](https://github.com/dariowho/brontosound/commit/4db3c5974995d7835b31c4251348eb7182332bcc))
* **player:** normalise soundfont instruments to match the built-in synth's volume ([532b387](https://github.com/dariowho/brontosound/commit/532b387b5fc98166ba0b51ec7c7adc5d05aed390))
* **privacy:** stop logging gig, interaction and tag payloads ([8aa9be5](https://github.com/dariowho/brontosound/commit/8aa9be5307b81cf121c68c203b8cb1d35b3c6896))
* **security:** keep unexpected error details out of responses ([0e3118e](https://github.com/dariowho/brontosound/commit/0e3118e47520aa5b567e20d8f6bdd5fe1c285cf8))
* **security:** send anti-framing, nosniff and referrer headers ([dfe5b84](https://github.com/dariowho/brontosound/commit/dfe5b84aa0471be6fedf455b0ece05e789b14867))
* **settings:** fix settings page by showing actual values from bandSettings.json ([2ff0b40](https://github.com/dariowho/brontosound/commit/2ff0b408ca5f982e7f472e426226e691806de5f0))
* **songbook:** fix songbook sync issues on storage change ([1f54314](https://github.com/dariowho/brontosound/commit/1f543149d6eba5f2525e7fbbba321b2d8083a28d))
* **storage:** keep every storage path inside the songs folder ([f9c4cbb](https://github.com/dariowho/brontosound/commit/f9c4cbbc309829d86a12e73fb7fa05cc5cd6fd31))
* **storage:** keep the band's files in data/files/, apart from Brontosound's own ([20f0f04](https://github.com/dariowho/brontosound/commit/20f0f0431ab084382c0c32875d9ca9d3625dab03))
* **storage:** set parentPath when listing filesystem song folders ([72cb38e](https://github.com/dariowho/brontosound/commit/72cb38ef20315984a30e240ac51bccf2ff630464))
* **storage:** sync the songs folder with POST, not GET ([331661b](https://github.com/dariowho/brontosound/commit/331661bada77861c8518ad24929583533e714f1a))
* **types:** handle the session and locale the app layout now types ([69ee5c3](https://github.com/dariowho/brontosound/commit/69ee5c38c08620945d84e2e5545a202e7093950d))
* **xss:** render user Markdown and venue links safely ([79c78de](https://github.com/dariowho/brontosound/commit/79c78deb8d81979ad6e97638346589a67fd6aab0))


### Refactors

* **songbook:** remove the legacy songbook ([d1abec7](https://github.com/dariowho/brontosound/commit/d1abec76d4d4f4557973327df0e3241421435947))

## [0.1.0](https://github.com/dariowho/brontosound/releases/tag/v0.1.0) (2025-04-21)

Baseline release: everything up to this tag predates Conventional Commits.

### Features

* songbook: songs, chords (ChordPro) and readme, backed by the DB with files on local storage or WebDAV
* live: venues with Google Maps location, gigs, gig pursuit board and interaction log
* contacts, band settings, Google SSO with role-based users
* Docker image and Node deployment
