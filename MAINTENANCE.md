# How to change Life Dua (read this first)

## The one rule

**The code lives in this repo, not in the Alexa console.**

- **Never edit anything in the console's Code tab.** It shows a leftover copy of the old Alexa-hosted
  code. It is not connected to anything any more, so edits there do nothing.
- **Never click "Update live skill"** or use `ask deploy`. Both are for Alexa-hosted skills and do not
  apply (`ask deploy` can even create a second, new skill).
- Edit files here, open a pull request, merge it. GitHub does the rest.

## What are you changing?

| I want to… | What to do | Needs certification? |
|---|---|---|
| Fix a bug, change what Alexa says, change how playback behaves | **A** | No |
| Add or rename a dua, add phrases people can say | **B** | **Yes** |
| Change the store listing text, icons, example phrases | **C** | **Yes** |
| Undo a bad code deploy | **D** | No |
| Change AWS settings (Lambda, logs, budget) | **E** | No |

Always start with: `git checkout main && git pull && git checkout -b <short-name>`.

### A. Code-only change (a fix, new wording, playback behaviour)

1. Edit under `src/` (spoken wording is in `src/speech/speech.ts`). Write or update a test in `test/`.
2. `yarn test && yarn typecheck`.
3. Open a pull request and merge it to `main`.
4. The **Deploy** workflow (GitHub → Actions) tests, checks the audio, uploads, smoke-tests, then moves
   the `live` alias. When it is green, **live users already have the change**. No certification.
5. Done when the log ends `live: version N -> N+1`. If it fails, nothing changed for users.

### B. New dua, or new phrases (changes the voice model)

1. **Upload the MP3 first** to the S3 bucket `my-dua-alexa-app-bucket`, same name you will use in the
   catalog, and make it public like the others.
2. Add an entry to `src/catalog/duas.ts` (`id`, `title`, `audioFile`, `phrases`, `legacyTokens: []`).
   Keep ids stable: they are saved in listeners' players, so never rename an existing `id`.
3. `yarn model` (rewrites the voice model for all five locales), `yarn test`, `yarn check-audio`.
4. Pull request, merge. The code deploys, but the new phrases only work after steps 5 to 7.
5. Push the voice model to the **development** stage:
   ```bash
   AWS_ACCOUNT_ID=<your 12-digit account id> yarn manifest
   yarn push-metadata
   ```
   (Your account id is not stored in the repo. It is in the AWS console, top right menu, or in the
   `live_alias_arn` that `terraform output` prints in `infra/skill`.) Needs `ask` logged in.
6. In the Alexa console, **Test** tab, switch to **Development**, say "open life dua", and try the new
   phrases. Check Build shows no errors for any locale.
7. **Certification** tab → Validation → Submit for review. Live users get it on approval.
8. Update `README.md` and `docs/index.html` with the new commands.

### C. Listing text, icons, example phrases

1. Edit `skill-package/skill.json` (descriptions per locale), then `yarn test`, PR, merge.
2. Same as B steps 5 to 7: `yarn manifest`, `yarn push-metadata`, check in the console, submit for
   certification. (Icons are not changed by the push; change those in the console's Distribution tab.)
3. Keep `docs/index.html` (the public instructions page) in line with the listing.

### The public instructions page (`docs/index.html`)

The GitHub Pages site lives in this repo, in `docs/`. It goes live when a pull request touching it is
merged to `main` (no certification, no Deploy workflow involved). Update it whenever users should know
about a change: a new dua and its phrase, a renamed command, or anything in the store listing (B and C).
Check it still matches what Alexa actually answers to.

### D. Roll back a bad code deploy

GitHub → Actions → **Deploy** → **Run workflow** → enter the version number to go back to (the
previous number from the failed run's log, or the Lambda console's Versions tab). It smoke-tests that
version, then moves `live` to it. It cannot undo a voice-model or listing change (those need a new
certification). Then fix forward with process A.

### E. AWS settings

Open **AWS CloudShell** (signed in as your IAM user, with MFA) and follow `infra/README.md`,
section "Once a year". Terraform ignores the code and the alias version, so it never rolls the skill back.

## Checks and where to look

- **Is it up?** CloudWatch → Log groups → `/aws/lambda/life-dua-skill`. Search `"event":"request"` to
  see what Alexa sent, or `handler-error` / `playback-failed` for problems.
- **Which version is live?** Lambda console → `life-dua-skill` → Aliases → `live`.
- **Testing resume/pause properly:** use a real Echo or the Alexa app on a phone. The browser
  simulator always reports position 0, so resume looks broken there when it is not.
- **Testing on your account:** the console Test tab must be on **Development** and the device on the
  same Amazon account. The dev version replaces the live one for your account only.
- **Costs:** about $0 at today's use. The $5/month budget emails you if that changes (confirm the
  AWS email subscription once, or it never arrives).

## Things that will bite you

- Alexa rejects a push if the manifest has `file://` icon paths. `yarn push-metadata` handles this by
  copying the existing icon URLs, so always use it instead of pasting `skill.json` yourself.
- Lambda on Node 24 needs an **async** handler (`src/index.ts`). Do not go back to the SDK's
  `.lambda()` wrapper.
- A merge to `main` deploys immediately. There is no staging stage, so rely on tests and the smoke test.
- When AWS announces the end of the `nodejs24.x` runtime (years away), change the runtime in
  `infra/skill/main.tf`, the build target in `scripts/build-lambda.mjs`, and the Node version in the CI and Deploy workflows, together.
- The skill name stays "Life Dua" because people's routines say "ask life dua to…". A rename (Sakina)
  breaks those, so it waits.
