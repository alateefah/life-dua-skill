# Dua catalog, playback fixes and repo structure — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the exported Alexa-hosted skill code with a tested, catalog-driven TypeScript skill that handles every request type, resumes correctly, adds Mufti Menk's morning and evening duas, and generates its voice model from one list.

**Architecture:** A catalog (`src/catalog/`) is the single source of truth. Pure functions in `src/domain/` resolve what the user asked for and what to resume. Thin `ask-sdk-core` handlers in `src/handlers/` turn those results into responses, with all copy in `src/speech/`. A script generates the five locale voice models from the catalog; esbuild bundles the skill into `build/lambda/`, which runs on Alexa-hosted or self-hosted Lambda.

**Tech Stack:** TypeScript (strict), `ask-sdk-core` v2 + `ask-sdk-model`, Jest + ts-jest, esbuild, tsx (scripts), Prettier, yarn 1.22, GitHub Actions.

**Spec:** `design/specs/2026-12-28-dua-catalog-and-fixes-design.md` (approved 2026-12-28). Read it before starting; this plan argues from it.

## Global Constraints

- **Never `git add` or `git commit`.** Each task ends with a checkpoint: stop and report the changed files; the founder reviews in Source Control and approves every commit. Never stage `.DS_Store`.
- Work on branch `feat/dua-catalog` in the main repo folder `/Users/alateefah/Documents/repos/life-dua-skill` (no worktree). Create it from `main` before Task 1.
- yarn 1.22 only; never create `package-lock.json`.
- Never touch AWS, the Alexa console, or the network beyond `yarn install`. The founder deploys.
- `docs/` is the public GitHub Pages site: only `docs/index.html` changes there (Task 7). Design docs stay in `design/`.
- Invocation name stays exactly `life dua`. Locales: `en-US`, `en-GB`, `en-CA`, `en-AU`, `en-IN`, all identical.
- Audio base URL: `https://my-dua-alexa-app-bucket.s3.us-east-1.amazonaws.com/`.
- Responses to `AudioPlayer.*`, `PlaybackController.*` and `System.*` requests never contain speech, reprompt or card.
- Build output targets Node 18 syntax, CommonJS, one bundled file (runs on hosted and Node 24 self-hosted Lambda).
- No session attributes, no database. Playback state comes only from `context.AudioPlayer`.
- Types/interfaces live in their own `*.types.ts` files, never inside a handler file (founder's rule).

## Review Focus

1. **A routine fires a misheard command** ("ask life dua to play morning du") on an unattended Echo → it says one sentence and ends; the mic never stays open. Test in Task 3 (`no-match one-shot ends session`).
2. **"Resume" the morning after the recording finished** → help prompt, not a replay from the end. Test in Task 4 (`resume after FINISHED gives help`).
2b. **"Repeat" right after a recording ends** → replays it from the start (the originally reported broken command). Test in Task 4 (`repeat right after FINISHED replays from 0`).
3. **Alexa's entity resolution misses but the raw words are right** ("Mufti Menk Morning Dua", odd casing, "the" prefix) → still plays Mufti Menk. Test in Task 2 (`raw-text fallback resolves casing and the-prefix`).
4. **Someone paused under the old code, resumes under the new** (token `morningDuaToken`, offset 90000) → Omar Hisham morning dua from 90 s, emitted with token `morning-omar-hisham`. Test in Task 4 (`resume with legacy token`).
5. **A handler throws while answering a play/pause button press** → silent empty response, no speech. Test in Task 4 (`error on PlaybackController is silent`).

---

## File map

```
package.json, tsconfig.json, jest.config.js, .prettierrc, .prettierignore, .gitignore (add build/, coverage/)
src/
  config.ts                         AUDIO_BASE_URL
  catalog/dua.types.ts              Dua interface
  catalog/duas.ts                   DUAS: readonly Dua[]
  catalog/catalog.ts                lookups + audioUrl
  domain/normalise-phrase.ts        normalisePhrase
  domain/resolve-dua.types.ts       ResolveResult, SlotInput
  domain/resolve-dua.ts             resolveDua
  domain/resume-target.types.ts     AudioPlayerState, ResumeTarget
  domain/resume-target.ts           resumeTarget
  domain/request-kind.ts            isSilentRequest
  speech/speech.ts                  all user-facing copy
  handlers/*.ts                     one handler (or tight group) per file
  skill.ts                          createSkillBuilder()
  index.ts                          export handler
  model/interaction-model.types.ts  model JSON types
  model/build-interaction-model.ts  buildInteractionModel(duas)
scripts/write-interaction-model.ts  writes 5 locale files
scripts/build-lambda.mjs            esbuild → build/lambda/
test/fixtures/requests.ts           request-envelope builders
test/fixtures/historical-utterances.ts
test/*.spec.ts
.github/workflows/ci.yml
skill-package/skill.json, skill-package/interactionModels/custom/*.json (generated)
README.md, docs/index.html
lambda/                             deleted (Task 6)
```

---

### Task 1: Project scaffold and the catalog

**Files:**
- Create: `package.json`, `tsconfig.json`, `jest.config.js`, `.prettierrc`, `.prettierignore` (`skill-package/`, `docs/`, `design/`, `build/`, `coverage/`), `src/config.ts`, `src/catalog/dua.types.ts`, `src/catalog/duas.ts`, `src/catalog/catalog.ts`
- Modify: `.gitignore` (append `build/`, `coverage/`)
- Test: `test/catalog.spec.ts`

**Interfaces:**
- Produces:
  - `interface Dua { id: string; title: string; audioFile: string; phrases: readonly string[]; legacyTokens: readonly string[]; legacyIntent?: string }`
  - `const DUAS: readonly Dua[]` (order below is the spoken order)
  - `findById(id: string): Dua | undefined`
  - `findByToken(token: string): Dua | undefined` — matches `id` or any `legacyTokens`
  - `findByLegacyIntent(intentName: string): Dua | undefined`
  - `audioUrl(dua: Dua): string` — `AUDIO_BASE_URL + audioFile`
  - `const AUDIO_BASE_URL = 'https://my-dua-alexa-app-bucket.s3.us-east-1.amazonaws.com/'`

Catalog contents (exact; `phrases[0]` is the title, lower-cased):

| id | title | audioFile | phrases | legacyTokens | legacyIntent |
|---|---|---|---|---|---|
| morning-omar-hisham | morning dua | morning-dua.mp3 | morning dua, muslim morning prayer, morning adhkar | morningDuaToken | MorningDuaIntent |
| morning-mufti-menk | Mufti Menk morning dua | mufti-menk-morning-dua.mp3 | mufti menk morning dua, morning dua by mufti menk, mufti menk morning adhkar | — | — |
| evening-omar-hisham | evening dua | evening-dua.mp3 | evening dua, muslim evening prayer, evening adhkar | eveningDuaToken | EveningDuaIntent |
| evening-mufti-menk | Mufti Menk evening dua | mufti-menk-evening-dua.mp3 | mufti menk evening dua, evening dua by mufti menk, mufti menk evening adhkar | — | — |
| ad-duha | Suratul Duha | ad-duha.mp3 | suratul duha, ad duha, duha | adDuhaToken | AdDuhaIntent |
| nasfat | Nasfat prayer | nasfat.mp3 | nasfat prayer, nasfat, nasfat audio, nasfat prayer book | nasfatToken | NasfatIntent |

- [ ] **Step 1: Scaffold.** `yarn init -y`, then `yarn add ask-sdk-core ask-sdk-model` and `yarn add -D typescript jest ts-jest @types/jest @types/node esbuild tsx prettier`. Scripts: `typecheck` = `tsc --noEmit`, `test` = `jest`, `build` = `node scripts/build-lambda.mjs`, `model` = `tsx scripts/write-interaction-model.ts`, `format` = `prettier --write src test scripts`. `"private": true`, `"engines": {"node": ">=18"}`. tsconfig: `strict`, `target ES2022`, `module commonjs`, `esModuleInterop`, `include ["src","test","scripts"]`. Jest: preset `ts-jest`, `roots ['<rootDir>/test']`.
- [ ] **Step 2: Write the failing test** `test/catalog.spec.ts`:
  - `ids are unique`
  - `no phrase appears under two entries` (compare `phrase.trim().toLowerCase()`; Task 2 adds the stricter normalised check)
  - `every entry has audioFile ending .mp3 and at least one phrase`
  - `legacy tokens are unique across entries`
  - `findByToken('morningDuaToken')?.id === 'morning-omar-hisham'` and `findByToken('nasfat')?.id === 'nasfat'`
  - `findByLegacyIntent('AdDuhaIntent')?.id === 'ad-duha'`
  - `audioUrl(findById('nasfat')!) === 'https://my-dua-alexa-app-bucket.s3.us-east-1.amazonaws.com/nasfat.mp3'`
  - `the four existing URLs are unchanged` (morning-dua.mp3, evening-dua.mp3, ad-duha.mp3, nasfat.mp3)
- [ ] **Step 3: Run** `yarn test test/catalog.spec.ts` — Expected: FAIL (modules missing).
- [ ] **Step 4: Implement** the files above.
- [ ] **Step 5: Run** `yarn test test/catalog.spec.ts && yarn typecheck` — Expected: PASS, no type errors.
- [ ] **Step 6: Checkpoint** — report files; no git add/commit.

---

### Task 2: Domain logic — resolve, resume target, request kind

**Files:**
- Create: `src/domain/normalise-phrase.ts`, `src/domain/resolve-dua.types.ts`, `src/domain/resolve-dua.ts`, `src/domain/resume-target.types.ts`, `src/domain/resume-target.ts`, `src/domain/request-kind.ts`
- Test: `test/resolve-dua.spec.ts`, `test/resume-target.spec.ts`, `test/request-kind.spec.ts`; extend `test/catalog.spec.ts`

**Interfaces:**
- Consumes: Task 1 `DUAS`, `findById`, `findByToken`.
- Produces:
  - `normalisePhrase(text: string): string` — lower-case, replace any char not `[a-z0-9 ]` with space, collapse whitespace, trim, drop a leading `the `.
  - `type SlotInput = { value?: string; resolutionIds?: readonly string[] }` (handlers build it from the `dua` slot: `value`, and ids from `resolutions.resolutionsPerAuthority[*]` where `status.code === 'ER_SUCCESS_MATCH'`).
  - `type ResolveResult = { kind: 'match'; dua: Dua } | { kind: 'no-match'; heard: string } | { kind: 'empty' }`
  - `resolveDua(slot: SlotInput | undefined): ResolveResult` — order: first resolution id that `findById` knows → match; else `normalisePhrase(value)` equals a normalised catalog phrase → match; else non-empty value → no-match; else empty.
  - `type AudioPlayerState = { token?: string; offsetInMilliseconds?: number; playerActivity?: string }`
  - `type ResumeTarget = { dua: Dua; offsetMs: number }`
  - `resumeTarget(state: AudioPlayerState | undefined, opts?: { includeFinished?: boolean }): ResumeTarget | null` — null if no state, no token, unknown token, or `playerActivity === 'FINISHED'` unless `includeFinished`; missing offset → 0. Resume and the play button use the default; StartOver/Repeat pass `includeFinished: true` (they restart from 0, so "repeat" right after a recording ends works).
  - `isSilentRequest(requestType: string): boolean` — true for prefixes `AudioPlayer.`, `PlaybackController.`, `System.`, and for `SessionEndedRequest`.

- [ ] **Step 1: Write failing tests**
  - `resolve-dua.spec.ts`: `every catalog phrase resolves to its entry` (loop DUAS × phrases, raw value only); `resolution id wins over raw value` (`{value:'morning dua', resolutionIds:['evening-omar-hisham']}` → evening); `unknown resolution id falls back to raw text`; `raw-text fallback resolves casing and the-prefix` (`'The Mufti Menk Morning Dua'` → `morning-mufti-menk`); `"morning dua" is Omar Hisham, "morning dua by mufti menk" is Mufti Menk`; `same for evening`; `"nasfat prayer" → nasfat`; `unknown phrase → no-match with heard`; `undefined slot / blank value → empty`.
  - `resume-target.spec.ts`: `current token + offset`; `legacy token maps to entry` (`morningDuaToken`, 90000 → morning-omar-hisham, 90000); `missing offset → 0`; `resume after FINISHED gives null`; `FINISHED with includeFinished returns the entry`; `STOPPED and PAUSED resume`; `unknown token → null`; `undefined → null`.
  - `request-kind.spec.ts`: `AudioPlayer.PlaybackStarted`, `PlaybackController.PlayCommandIssued`, `System.ExceptionEncountered`, `SessionEndedRequest` → true; `IntentRequest`, `LaunchRequest` → false.
  - `catalog.spec.ts` add: `no normalisePhrase collision across entries`.
- [ ] **Step 2: Run** `yarn test` — Expected: FAIL (modules missing).
- [ ] **Step 3: Implement** the six files with the signatures above.
- [ ] **Step 4: Run** `yarn test && yarn typecheck` — Expected: PASS.
- [ ] **Step 5: Checkpoint** — report files; no git add/commit.

---

### Task 3: Speech, request fixtures, and the "ask for something" handlers

**Files:**
- Create: `src/speech/speech.ts`, `src/handlers/prompt-or-end.ts`, `test/fixtures/requests.ts`, `src/handlers/launch.handler.ts`, `src/handlers/play-dua.handler.ts`, `src/handlers/legacy-intent.handler.ts`, `src/handlers/help.handler.ts`, `src/handlers/fallback.handler.ts`, `src/handlers/stop-cancel.handler.ts`, `src/handlers/pause.handler.ts`, `src/handlers/play-response.ts`, `src/skill.ts`, `src/index.ts`
- Test: `test/handlers-request.spec.ts`

**Interfaces:**
- Consumes: Tasks 1–2.
- Produces:
  - `createSkillBuilder(): CustomSkillBuilder` in `src/skill.ts` — registers all handlers (Task 4 appends its handlers before the catch-all, and the error handler). `src/index.ts`: `export const handler = createSkillBuilder().lambda();`
  - `playDua(rb: ResponseBuilder, dua: Dua, offsetMs: number): ResponseBuilder` in `play-response.ts` — `addAudioPlayerPlayDirective('REPLACE_ALL', audioUrl(dua), dua.id, offsetMs, undefined)` + `withShouldEndSession(true)`.
  - Fixtures (all return `RequestEnvelope`): `launch()`, `intent(name: string, opts?: { slotValue?: string; resolutionIds?: string[]; newSession?: boolean; audioPlayer?: AudioPlayerState })`, `audioPlayerEvent(type: string, audioPlayer?: AudioPlayerState)`, `playbackController(type: string, audioPlayer?: AudioPlayerState)`, `systemException()`, `sessionEnded(reason?: string)`. Intent fixture puts the slot under `dua`; `newSession` defaults to `true`.
  - Test helper: `invoke(env): Promise<ResponseEnvelope>` = `createSkillBuilder().create().invoke(env)`.
  - Speech (exact copy; `list(xs)` joins as "a, b, or c"; `first3` = first three titles in catalog order, `all` = all titles):
    - `launch()` = `You can ask Life Dua to play ${list(first3)}, and more. Say help to hear them all. What would you like to play?`
    - `help()` = `You can ask Life Dua to play ${list(all)}. What would you like to play?`
    - `playing(title)` = `Playing ${title}.`
    - `oneShotHint()` = `Open Life Dua and say help to hear what I can play.`
    - `noMatchOneShot()` = `I don't have that one. ` + `oneShotHint()`
    - `noMatchInSession()` = `I don't have that one yet. You can say ${list(first3)}, and more. Say help to hear them all.`
    - `fallback()` = `I didn't catch that. ` + `help()`
    - `goodbye()` = `Masalam!`
    - `noPlaylist()` = `Each recording plays on its own. Say the name of the one you want.`
    - `unsupported()` = `That isn't supported.`
    - `error()` = `Sorry, something went wrong. Please try again.`
    - `reprompt()` = `What would you like to play?`

Behaviour (from the spec's request table):
- **One-shot rule.** `promptOrEnd(input: HandlerInput, speech: string, oneShotSpeech: string): Response` in `src/handlers/prompt-or-end.ts`: if `requestEnvelope.session?.new === true` → speak `oneShotSpeech` and end the session (no reprompt); else speak `speech` + `reprompt()`. Every prompt-giving path except LaunchRequest and Help uses it, so an unattended routine never leaves the mic open. One-shot copy: no-match → `noMatchOneShot()`; fallback → `I didn't catch that. ` + `oneShotHint()`; empty slot, nothing to resume/repeat, catch-all → `oneShotHint()`.
- Launch → `launch()` + reprompt, session open.
- PlayDuaIntent match → `playing(title)` + `playDua(dua, 0)`.
- PlayDuaIntent empty → `promptOrEnd(launch(), oneShotHint())`.
- PlayDuaIntent no-match → `promptOrEnd(noMatchInSession(), noMatchOneShot())`.
- Legacy intents (`MorningDuaIntent`, `EveningDuaIntent`, `AdDuhaIntent`, `NasfatIntent`) → like a match for `findByLegacyIntent`.
- Help → `help()` + reprompt. Fallback → `promptOrEnd(fallback(), "I didn't catch that. " + oneShotHint())`.
- Stop/Cancel → `goodbye()` + `addAudioPlayerStopDirective()`, session ends.
- Pause → `addAudioPlayerStopDirective()` only, session ends, no speech.

- [ ] **Step 1: Write failing tests** in `test/handlers-request.spec.ts` (assert on `response.outputSpeech.ssml` containing the copy, `directives[0]` type/url/token/offset, `shouldEndSession`):
  - `launch lists three and invites help`
  - `play morning dua plays Omar Hisham from 0` (url `.../morning-dua.mp3`, token `morning-omar-hisham`, offset 0, speech "Playing morning dua.")
  - `play mufti menk evening dua via resolution id`
  - `empty slot in session behaves like launch`; `empty slot one-shot ends session`
  - `no-match one-shot ends session` (newSession true → no reprompt, `shouldEndSession` true, no directive)
  - `no-match in session reprompts` (newSession false)
  - `legacy MorningDuaIntent still plays morning dua`
  - `help lists all six titles`
  - `fallback in session prefixes "I didn't catch that."`; `fallback one-shot ends session`
  - `stop says Masalam and stops audio`
  - `pause stops audio silently`
- [ ] **Step 2: Run** `yarn test test/handlers-request.spec.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** speech, fixtures, handlers, `skill.ts`, `index.ts`.
- [ ] **Step 4: Run** `yarn test && yarn typecheck` — Expected: PASS.
- [ ] **Step 5: Checkpoint** — report files; no git add/commit.

---

### Task 4: Playback, device events, catch-all and error handling

**Files:**
- Create: `src/handlers/resume.handler.ts`, `src/handlers/start-over.handler.ts`, `src/handlers/no-playlist.handler.ts` (Next/Previous), `src/handlers/unsupported.handler.ts` (LoopOn/LoopOff/ShuffleOn/ShuffleOff), `src/handlers/navigate-home.handler.ts`, `src/handlers/playback-controller.handler.ts`, `src/handlers/audio-player-events.handler.ts`, `src/handlers/system-exception.handler.ts`, `src/handlers/session-ended.handler.ts`, `src/handlers/catch-all.handler.ts`, `src/handlers/error.handler.ts`
- Modify: `src/skill.ts` (register; catch-all last; `addErrorHandlers(errorHandler)`)
- Test: `test/handlers-playback.spec.ts`

**Interfaces:**
- Consumes: `resumeTarget`, `isSilentRequest`, `playDua`, speech, fixtures.
- Produces: no new exports beyond handlers. Read the player state with `requestEnvelope.context.AudioPlayer`.

Behaviour:
- Resume → target ? `playDua(target.dua, target.offsetMs)` (no speech) : `promptOrEnd(help(), oneShotHint())`.
- StartOver / Repeat → `resumeTarget(state, { includeFinished: true })` ? `playDua(target.dua, 0)` : help prompt (via `promptOrEnd`).
- Next / Previous → `noPlaylist()`, session ends, no directive. Loop*/Shuffle* → `unsupported()`, session ends, no directive.
- NavigateHome → empty response.
- `PlaybackController.PlayCommandIssued` → target ? play directive only : empty. `PauseCommandIssued` → stop directive only. `Next/PreviousCommandIssued` → empty.
- `AudioPlayer.PlaybackStarted/Finished/Stopped/NearlyFinished` → empty; `PlaybackFailed` → empty + `console.error` with token and `request.error`.
- `System.ExceptionEncountered` → empty + `console.error`. SessionEnded → empty + `console.log(reason)`.
- Catch-all (`canHandle: () => true`, registered last): silent request → empty; else `promptOrEnd(help(), oneShotHint())`; `console.warn` the request type/intent.
- Error handler (`canHandle: () => true`): `console.error`; silent request → empty; else `error()`.

- [ ] **Step 1: Write failing tests** in `test/handlers-playback.spec.ts`:
  - `resume continues at offset` (token `nasfat`, 125000, STOPPED → url nasfat.mp3, offset 125000, no outputSpeech)
  - `resume with legacy token` (`morningDuaToken`, 90000 → token `morning-omar-hisham`, offset 90000)
  - `resume after FINISHED gives help`
  - `resume with no AudioPlayer context gives help` (newSession false); `resume with nothing to resume one-shot ends session`
  - `repeat and start over restart from 0`
  - `repeat right after FINISHED replays from 0`
  - `next and previous explain, end session, no directive`
  - `loop and shuffle say unsupported`
  - `play button resumes silently`; `play button with nothing to resume is empty`; `pause button stops`
  - `every AudioPlayer event returns no speech` (loop the five types)
  - `unknown intent hits catch-all with help`; `unknown AudioPlayer-ish type is silent`
  - `error on PlaybackController is silent`, `error on SessionEndedRequest is silent` and `error on IntentRequest apologises` — force a throw with `jest.spyOn(catalogModule, 'findByToken').mockImplementation(() => { throw new Error('boom') })`
- [ ] **Step 2: Run** `yarn test test/handlers-playback.spec.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** the handlers and registration.
- [ ] **Step 4: Run** `yarn test && yarn typecheck` — Expected: PASS.
- [ ] **Step 5: Checkpoint** — report files; no git add/commit.

---

### Task 5: Generated voice model

**Files:**
- Create: `src/model/interaction-model.types.ts`, `src/model/build-interaction-model.ts`, `scripts/write-interaction-model.ts`, `test/fixtures/historical-utterances.ts`
- Modify (generated): `skill-package/interactionModels/custom/{en-US,en-GB,en-CA,en-AU,en-IN}.json`
- Test: `test/interaction-model.spec.ts`

**Interfaces:**
- Consumes: `DUAS`.
- Produces:
  - `buildInteractionModel(duas: readonly Dua[]): InteractionModelFile` — `{ interactionModel: { languageModel: { invocationName: 'life dua', intents, types } } }`.
  - `const LOCALES = ['en-US','en-GB','en-CA','en-AU','en-IN'] as const`
  - `PlayDuaIntent` with slot `{ name: 'dua', type: 'DUA' }`, samples exactly: `play {dua}`, `start {dua}`, `recite {dua}`, `{dua}`, `play the {dua}`.
  - Type `DUA`: one value per entry `{ id, name: { value: phrases[0], synonyms: phrases.slice(1) } }`.
  - Built-ins with `samples: []`, in this order: Cancel, Help, Stop, Fallback, NavigateHome, Pause, Resume, StartOver, Repeat, Next, Previous, LoopOn, LoopOff, ShuffleOn, ShuffleOff (all `AMAZON.*Intent`).
  - Writer: `JSON.stringify(model, null, 2) + '\n'` to each locale file.
  - `HISTORICAL_UTTERANCES: readonly { text: string; expectedId: string }[]` — every non-HelloWorld sample in the current `en-US.json` plus the four play commands on `docs/index.html` (morning dua, evening dua, suratul duha, nasfat prayer), mapped to today's recording.

- [ ] **Step 1: Write failing tests** in `test/interaction-model.spec.ts`:
  - `invocation name is "life dua"`
  - `no HelloWorldIntent and no legacy custom intents`
  - `all fifteen built-ins present`
  - `DUA type has one value per catalog entry with id and synonyms`
  - `committed locale files match the generator byte-for-byte` (all five)
  - `every historical utterance still reaches the same recording`: strip leading `/^(alexa,? )?(ask life dua to )?/i`, normalise; find a sample template where replacing `{dua}` with some catalog phrase gives the same normalised text; assert that phrase's entry id === `expectedId`.
- [ ] **Step 2: Run** `yarn test test/interaction-model.spec.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** the builder, writer and fixture list. Build `HISTORICAL_UTTERANCES` from the current `en-US.json` **before** regenerating it.
- [ ] **Step 4: Run** `yarn model` then `yarn test && yarn typecheck` — Expected: PASS; `git diff --stat skill-package/interactionModels` shows all five files changed identically.
- [ ] **Step 5: Checkpoint** — report files; no git add/commit.

---

### Task 6: Bundle, remove the old code, CI

**Files:**
- Create: `scripts/build-lambda.mjs`, `.github/workflows/ci.yml`
- Delete: `lambda/index.js`, `lambda/util.js`, `lambda/local-debugger.js`, `lambda/package.json`
- Test: `test/build.spec.ts`

**Interfaces:**
- Produces: `build/lambda/index.js` (CommonJS, all deps bundled, `platform: 'node'`, `target: 'node18'`, `format: 'cjs'`, entry `src/index.ts`) and `build/lambda/package.json` = `{ "name": "life-dua-skill", "version": <root version>, "main": "index.js", "private": true }`.

- [ ] **Step 1: Write failing test** `test/build.spec.ts`: `bundle exports a handler function` — runs `execSync('yarn build')` once in `beforeAll` (timeout 60 s), then `require('../build/lambda/index.js').handler` is a function and invoking it with `launch()` resolves a response containing "What would you like to play?".
- [ ] **Step 2: Run** `yarn test test/build.spec.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** the build script; delete `lambda/`. CI workflow on `push` and `pull_request`: checkout, setup-node 24 with yarn cache, `yarn install --frozen-lockfile`, `yarn typecheck`, `yarn test`. No deploy, no secrets.
- [ ] **Step 4: Run** `yarn test && yarn typecheck` — Expected: PASS; `ls lambda` fails (folder gone).
- [ ] **Step 5: Checkpoint** — report files; no git add/commit.

---

### Task 7: Store listing, README and the public page

**Files:**
- Modify: `skill-package/skill.json`, `README.md`, `docs/index.html`
- Test: `test/skill-manifest.spec.ts`

**Interfaces:**
- Consumes: catalog titles (for the test only).

Changes:
- `skill.json`: remove the `ALEXA_PRESENTATION_APL` and `ALEXA_DATASTORE_PACKAGEMANAGER` entries from `apis.custom.interfaces` (keep `AUDIO_PLAYER`). In all five locale `description`s: replace "Pause and resume audio (note: resume currently starts from the beginning)" with "Pause and resume audio (resume continues where you stopped)"; add `“Alexa, ask Life Dua to play Mufti Menk morning dua”` and `“Alexa, ask Life Dua to play Mufti Menk evening dua”` after the nasfat line. `examplePhrases` unchanged (Amazon allows three). Endpoint untouched.
- `README.md`: add the two commands; resume line → "continues where you stopped"; credit Mufti Menk alongside Omar Hisham; new "Developing" section: `yarn install`, `yarn test`, `yarn build`, and "Adding a dua: add an entry to `src/catalog/duas.ts`, upload the MP3, run `yarn model`, run `yarn test`".
- `docs/index.html`: same two commands in the command list; "(starts over for now)" → "(continues where you stopped)"; features list gains "✅ Mufti Menk morning and evening duas"; the pending "⏳ Save resume position properly (continue where you stopped)" item becomes "✅ Resume continues where you stopped"; the intro sentence mentions Mufti Menk alongside Omar Hisham. Nothing else on the page changes.

- [ ] **Step 1: Write failing test** `test/skill-manifest.spec.ts`: `only AUDIO_PLAYER interface remains`; `every locale description mentions Mufti Menk and not "starts from the beginning"`; `endpoint unchanged` (still the `Release_0` ARN).
- [ ] **Step 2: Run** `yarn test test/skill-manifest.spec.ts` — Expected: FAIL.
- [ ] **Step 3: Edit** the three files.
- [ ] **Step 4: Run** `yarn test && yarn typecheck && yarn prettier --check src test scripts` — Expected: PASS.
- [ ] **Step 5: Checkpoint** — report files; no git add/commit. Then hand back to the founder for the code review gate (multi-llm-review on the full diff + `/code-review`).

**Release gate (founder, before deploying the new code or voice model):** both
`https://my-dua-alexa-app-bucket.s3.us-east-1.amazonaws.com/mufti-menk-morning-dua.mp3` and
`.../mufti-menk-evening-dua.mp3` open and play in a private browser window. Otherwise the new
commands would resolve and then fail to play.
