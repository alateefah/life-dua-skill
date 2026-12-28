# Life Dua: dua catalog, playback fixes and repo structure — design

Date: 2026-12-28 · Status: approved by the founder 2026-12-28

## Intent

Life Dua is an Alexa skill the founder built so the morning and evening duas could be started by
voice instead of opening YouTube every morning. People use it daily, mostly through Alexa Routines
set up as **custom commands** (the instructions page tells them to type e.g.
`Alexa, ask Life Dua to play morning dua`).

This work makes the skill correct and easy to extend:

- fix the bugs that make requests fail today (including the reported "Repeat" failure);
- make adding a new dua a one-entry change;
- add **Mufti Menk's morning and evening duas**;
- give the repo a proper, tested structure ahead of the self-hosting move (Alexa-hosted skills
  must migrate by March 2027).

## Baseline

"Today" in this doc means the **development-stage** code and voice model exported from the Alexa
console on 2026-12-28 (now in `lambda/` and `skill-package/`). The live skill runs a separately
certified copy (`Release_0`) that was not exported and may differ.

- The exported code cannot run: `StartOverIntentHandler` declares `const audioPlayer` twice, a
  parse-time `SyntaxError`, so every request to that build fails. It is the most likely cause of the
  reported "Repeat" failure in testing; whether the live copy has it is unverified.
- **Live voice model and manifest verified identical** to the exported ones (2026-12-28, fetched
  with `ask smapi ... --stage live`; en-US model compared intent by intent, manifest differs only in
  how icon URLs are written). Only the live *code* is unverified. The exported model plus the
  phrases on the public instructions page are the compatibility contract.
- Live AudioPlayer tokens are assumed to be the exported ones (`morningDuaToken` etc.). An unknown
  token is harmless: Resume then gives the help prompt (see Resume target).

## Goals

1. Every request type the skill can receive gets a deliberate response; no unhandled requests.
2. Every phrase that works today, and every phrase on the instructions page, keeps playing the same
   recording. Existing routines must not change behaviour.
3. Adding a dua = one catalog entry (+ uploading its MP3). Code and the voice model follow from it.
4. Resume continues from where playback stopped.
5. Automated tests cover the catalog, phrase resolution and every handler.

## Non-goals

- **Renaming** the skill (to "Sakina") or changing the invocation name "life dua". Deferred until a
  rename can be done without breaking users' custom routine commands.
- **Self-hosting / deploy** (Lambda in the founder's AWS account, CI deploy, Sentry, usage counts).
  Next phase, its own design. This work must not block it.
- Playlists (next/previous track, shuffle, loop), user accounts, persistence/databases, new
  languages beyond the 5 English locales already published.

## Anti-goals (failure even if it "works")

- A routine that played Omar Hisham's morning dua now plays something else, or asks a question.
- Adding a dua still means editing five JSON files by hand or writing a new handler.

## Constraints

- Alexa Skills Kit SDK for Node.js (`ask-sdk-core` v2). Lambda target runtime: Node.js 24.
- Audio stays in the existing public S3 bucket `my-dua-alexa-app-bucket` (us-east-1), HTTPS URLs.
  The founder uploads new MP3s; Claude never touches AWS.
- Five locales (en-US, en-GB, en-CA, en-AU, en-IN) share one identical voice model today.
- The repo is public and also serves the instructions page from `docs/` via GitHub Pages:
  `docs/` must only ever contain the public site.
- yarn 1.22, no `package-lock.json`.
- AudioPlayer rules: responses to `AudioPlayer.*` and `PlaybackController.*` requests must not
  contain speech or cards; only audio directives (or nothing).

## Approaches considered

1. **One intent per dua, list-driven handler.** Keeps today's intents (`MorningDuaIntent`, …); one
   shared handler looks the intent up in a catalog. Still needs a new intent with samples in five
   files per dua.
2. **One `PlayDuaIntent` with a `DUA` slot (chosen).** Each catalog entry becomes a slot value with
   synonyms; the five locale models are generated from the catalog by a script. A new dua is one
   catalog entry. Today's phrases are carried over as samples and synonyms so they keep resolving.
3. *Keep the code, patch the bugs.* Rejected: does not meet goals 3–5.

**Picked: 2** (founder, 2026-12-28) — lowest cost per new dua, single source of truth.

## Design

### The catalog (single source of truth)

`src/catalog/duas.ts` — an ordered list. Each entry:

| Field | Purpose | Example |
|---|---|---|
| `id` | stable key; slot value id **and** AudioPlayer token | `morning-omar-hisham` |
| `title` | spoken before playback ("Playing …") and in the help list | `morning dua` |
| `audioFile` | object key in the bucket | `morning-dua.mp3` |
| `phrases` | slot value + synonyms the user may say | `morning dua`, `muslim morning prayer` |
| `legacyTokens` | AudioPlayer tokens the old code used, for resume across the deploy | `morningDuaToken` |

Initial entries (phrases carried over from today's model and the instructions page):

| id | title | file | phrases (beyond the title) |
|---|---|---|---|
| `morning-omar-hisham` | morning dua | `morning-dua.mp3` | muslim morning prayer, morning adhkar |
| `morning-mufti-menk` | Mufti Menk morning dua | `mufti-menk-morning-dua.mp3` (founder uploads) | morning dua by mufti menk, mufti menk morning dua, mufti menk morning adhkar |
| `evening-omar-hisham` | evening dua | `evening-dua.mp3` | muslim evening prayer, evening adhkar |
| `evening-mufti-menk` | Mufti Menk evening dua | `mufti-menk-evening-dua.mp3` (founder uploads) | evening dua by mufti menk, mufti menk evening dua, mufti menk evening adhkar |
| `ad-duha` | Suratul Duha | `ad-duha.mp3` | suratul duha, ad duha, duha |
| `nasfat` | Nasfat prayer | `nasfat.mp3` | nasfat, nasfat prayer, nasfat audio, nasfat prayer book |

The bucket base URL lives in one constant (`src/config.ts`), so the self-hosting phase can move the
audio without touching the catalog.

Catalog invariants, enforced by tests: unique ids; no phrase (case/space-normalised) appears under
two entries; every entry has a file and at least one phrase; legacy tokens are unique.

### Voice model

- One custom intent `PlayDuaIntent`, slot `dua` of custom type `DUA`. Samples:
  `play {dua}`, `start {dua}`, `recite {dua}`, `play the {dua}`. The slot-only sample `{dua}` lives in
  its own `DuaOnlyIntent` (Amazon guidance), handled exactly like `PlayDuaIntent`.
  Because a custom slot accepts any words, playback words it captures ("start over" → dua="over",
  a bare "resume") are routed to the real action (start over / resume / pause / stop), never to
  no-match. The "by mufti menk"
  forms are synonyms of the Mufti Menk entry, so they fill the slot whole; no extra samples.
- Built-in intents, declared explicitly: Help, Cancel, Stop, Fallback, NavigateHome, Pause, Resume,
  StartOver, Repeat, Next, Previous, LoopOn, LoopOff, ShuffleOn, ShuffleOff.
- `HelloWorldIntent` (template leftover) is removed.
- `scripts/build-interaction-model.ts` writes all five `skill-package/interactionModels/custom/*.json`
  from the catalog + a small hand-written base (invocation name, built-ins, sample templates). A test
  fails if the committed JSON is out of date with the catalog, so the files can't drift.

### Phrase resolution (pure domain logic)

`src/domain/resolve-dua.ts`: given the request's slot, return a catalog entry or "no match".

1. Use the slot's entity-resolution match (`ER_SUCCESS_MATCH`) → entry by id.
2. Otherwise normalise the raw slot text (lower-case, strip punctuation, strip a leading "the")
   and look it up in the catalog phrases.
3. Otherwise no match.

No-match response, two cases:

- **One-shot request** (`session.new` is true — the routine / "ask life dua to …" path): "I don't
  have that one. Open Life Dua and say help to hear what I can play." and the session **ends**, so an
  unattended routine never leaves the microphone open.
- **Inside an open session** (after Launch or Help): "I don't have that one yet. You can say …" with
  a reprompt; session stays open.

**One-shot rule (all prompts).** Any reply that would ask a question — no-match, empty slot,
fallback, nothing to resume/repeat, catch-all — checks `session.new`: on a one-shot request it
speaks one sentence ending "Open Life Dua and say help to hear what I can play." and ends the
session. Only Launch and Help always keep the session open.

**Spoken lists.** Launch and no-match name the first three catalog entries plus "and more — say help
to hear them all"; Help names every entry. Order = catalog order.

`PlayDuaIntent` with an empty slot (e.g. "play") is treated like launch: help prompt.

### Request handling

| Request | Response |
|---|---|
| Launch | Short prompt listing what it can play (from catalog), reprompt. |
| PlayDuaIntent (match) | "Playing {title}." + Play `REPLACE_ALL`, token = entry id, offset 0. Ends session. |
| PlayDuaIntent (no/empty match) | As above (help/no-match prompt). |
| Pause | `AudioPlayer.Stop`, no speech, session ends. |
| Stop / Cancel | "Masalam!" (today's wording) + `AudioPlayer.Stop`, session ends. Same whatever the player state (sending Stop when nothing plays is harmless). |
| Resume | Play the resume target (below) with `REPLACE_ALL` from its offset, **token = the entry's current id** (a legacy token is replaced). No speech. No target → help prompt. |
| StartOver / Repeat | Same target, but a `FINISHED` recording counts (so "repeat" right after it ends works); offset 0, token = current id. No target → help prompt. |
| Next / Previous | "Each recording plays on its own. Say the name of the one you want." Session ends; no directive (audio stays paused; "resume" continues it). |
| Loop / Shuffle | "That isn't supported." Session ends; no directive. |
| Help | List from catalog, reprompt. |
| Fallback | "I didn't catch that." + list, reprompt. |
| NavigateHome | Empty response. |
| `AudioPlayer.PlaybackStarted/Finished/Stopped/NearlyFinished` | Empty response (log at debug). |
| `AudioPlayer.PlaybackFailed` | Empty response, log error with token + error payload. |
| `PlaybackController.PlayCommandIssued` | Resume target (below) as a directive only; nothing to resume → empty response. |
| `PlaybackController.PauseCommandIssued` | `AudioPlayer.Stop`. |
| `PlaybackController.Next/PreviousCommandIssued` | Empty response. |
| `System.ExceptionEncountered` | Empty response, log error. |
| SessionEnded | Empty response, log reason. |
| Legacy intents (`MorningDuaIntent`, `EveningDuaIntent`, `AdDuhaIntent`, `NasfatIntent`) | Mapped to their catalog entry and played exactly like `PlayDuaIntent`. Kept so the new code works with the old voice model during rollout or rollback (see Rollout). |
| Any other `IntentRequest` or unknown request type | Catch-all handler (registered last): for `AudioPlayer.*` / `PlaybackController.*` / `System.*` an empty response; otherwise the help prompt. Logged as a warning. |
| Any thrown error | Global error handler, logs the error. For `AudioPlayer.*` / `PlaybackController.*` / `System.*` requests: empty response (speech is not allowed). Otherwise: "Sorry, something went wrong. Please try again." |

**Resume target.** Alexa puts the last token and offset in every request's `context.AudioPlayer`
(sessions end when audio starts, so session attributes can't hold playback state). Resume target =
the catalog entry for that token (current or legacy id) at that offset. If `context.AudioPlayer` is
missing, has no token, has an unknown token, or the player activity is `FINISHED` → no resume target:
Resume/StartOver intents give the help prompt; PlaybackController gives an empty response. A missing
offset is treated as 0. No database: the device keeps this state for as long as Alexa does, which is
enough for "pause, then resume" and matches what the skill promises.

### Repo layout

```
life-dua-skill/
  docs/                      public instructions page (GitHub Pages) — public only
  design/specs/              design docs (this file)
  src/
    index.ts                 skill builder, handler registration, exports handler
    config.ts                audio base URL
    catalog/duas.ts          the catalog
    domain/                  pure logic: resolve-dua, phrase normalisation, playback-target
    handlers/                one file per concern: launch, play-dua, playback (pause/resume/
                             start-over/next/previous/loop/shuffle), playback-controller,
                             audio-player-events, help, stop-cancel, fallback, system, session-ended, error
    speech/                  user-facing strings in one file
  test/
    fixtures/                request-envelope builders
    *.spec.ts                catalog, domain, handlers, model-in-sync
  scripts/build-interaction-model.ts
  skill-package/             skill.json, generated interaction models, icons
  package.json, tsconfig.json, jest.config, .github/workflows/ci.yml
```

- TypeScript, strict. Jest + ts-jest. Prettier. Matches the founder's other services.
- `yarn build` (esbuild) writes **`build/lambda/`** (gitignored): one CommonJS `index.js` with all
  dependencies bundled, plus a minimal `package.json`. Syntax target Node 18, so the same output runs
  on the current Alexa-hosted Lambda **and** on a self-hosted Node 24 Lambda. This keeps both
  delivery paths open; this work does not depend on self-hosting.
- `aws-sdk`, `util.js` and the hosted template's `local-debugger.js` are removed (unused).
  The old `lambda/` folder is replaced by `src/`.
- CI (GitHub Actions on push/PR): install, typecheck, test, model-in-sync check. No deploy.
- `skill.json`, all five locales: description updated for the new Mufti Menk
  recordings and for resume now continuing where it stopped (the current text says it starts over).
  `examplePhrases` stay as they are (Amazon allows three; the current ones remain valid).
  The template's unused `ALEXA_DATASTORE_PACKAGEMANAGER` and APL interfaces are removed (founder,
  2026-12-28). Endpoint left as-is until self-hosting.

### Public page and README

- `docs/index.html` and `README.md`: add the new commands
  (`Alexa, ask Life Dua to play Mufti Menk morning dua`,
  `Alexa, ask Life Dua to play Mufti Menk evening dua`) and fix "resume starts over" to
  "resume continues where you stopped". Existing commands unchanged.
- README gains a short "Developing" section: install, test, add a dua.

### Testing

- Catalog invariants (above).
- Resolution: every phrase of every entry resolves to its entry; every phrase on the instructions
  page resolves to the documented recording; "nasfat prayer" → Nasfat; "morning/evening dua by mufti menk" and "mufti menk morning/evening dua" → the Mufti Menk entry (both
  via entity-resolution match and via the raw-text fallback); unknown → no match.
- Handlers: each row of the request table, using real-shaped request envelopes; asserts directive
  type, URL, token, offset, and that AudioPlayer/PlaybackController responses carry no speech.
- Resume with a legacy token (`morningDuaToken`) and an offset → right file, same offset.
- Model-in-sync: generating the model reproduces the committed JSON byte-for-byte, for all 5 locales.
- Historical utterances: every sample in today's model (minus `HelloWorldIntent`) and every command
  on the instructions page, with "Alexa, ask life dua to" stripped, matches a generated sample
  template with a catalog phrase in the slot and resolves to the same recording as today. This is a
  static check of the model; real speech recognition is confirmed by voice testing before submitting
  for certification.
- Error/catch-all handlers never return speech for `AudioPlayer.*` / `PlaybackController.*`.

## Rollout

Order matters because the code and the voice model deploy separately:

0. Upload `mufti-menk-morning-dua.mp3` and `mufti-menk-evening-dua.mp3` and check both URLs open in
   a private browser window. Without them the new commands say "Playing …" and then go silent.
1. Deploy the new code first. It handles both the old intents and `PlayDuaIntent`, so it works with
   either voice model.
2. Then deploy the new voice model. Old intents stop arriving; the legacy-intent mapping stays until
   the self-hosting phase removes it deliberately.
3. Rollback: restoring the old model is safe with the new code; restoring the old code requires the
   old model.

## How it reaches users

Built and tested locally; the founder deploys and decides when. Two paths, same build output:

- **Alexa-hosted (works today, until the March 2027 cut-off):** replace the console's `index.js` /
  `package.json` with `build/lambda/`, paste the generated voice model per locale, deploy, test.
- **Self-hosted:** the next phase deploys `build/lambda/` to the founder's Lambda.

Either way, the new phrases, descriptions and recordings go live only after Amazon certification.

### Acceptance before certification (founder runs, in the Alexa console)

Run every documented, legacy and new phrase through the **Utterance Profiler** in each locale and
record the intent and resolved `dua` id, plus a voice test on a real device of: each recording,
pause → resume (continues), repeat, and a routine with a custom command. Specifically check that
"morning dua" / "evening dua" → Omar Hisham, the Mufti Menk forms → Mufti Menk, and "nasfat prayer" → Nasfat.

## Left to the builder

File-level naming inside the folders above, test helper design, exact spoken wording beyond what is
quoted here, esbuild/jest configuration.

## Decisions and open items

- Goodbye stays "Masalam!" (founder, 2026-12-28).
- Unused APL / datastore interfaces removed from `skill.json` (founder, 2026-12-28).
- Nasfat stays as is: the existing recording is already complete (founder, 2026-12-28).
- Plain "morning dua" / "evening dua" stay Omar Hisham; Mufti Menk is asked for by name.
- Open: the founder uploads `mufti-menk-morning-dua.mp3` and `mufti-menk-evening-dua.mp3` (names are
  one catalog field each if they differ) and confirms the right to publish them (certification asks).
