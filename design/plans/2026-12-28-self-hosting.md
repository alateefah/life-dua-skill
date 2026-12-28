# Self-hosting — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Everything the founder needs to move Life Dua to a self-hosted Lambda: skill-id verification, a manifest step that keeps the account id out of the repo and pushes listing + voice model by skill id, an audio check, smoke-test events, Terraform (bootstrap + skill), a GitHub Actions deploy/rollback workflow, and a CloudShell runbook.

**Architecture:** Code changes stay in the existing TypeScript project (`src/`, `scripts/`, `test/`). Infrastructure lives in `infra/` as two Terraform roots (`bootstrap`, `skill`) checked offline in Docker. The deploy workflow builds, checks audio, uploads a new Lambda version, smoke-tests it, then moves the `live` alias.

**Tech Stack:** TypeScript + Jest (existing), Node 24, Terraform `>= 1.10, < 2.0` with AWS provider `~> 6.0`, tflint (aws ruleset 0.50.0), Docker, GitHub Actions with `aws-actions/configure-aws-credentials`.

**Spec:** `design/specs/2026-12-28-self-hosting-design.md` (approved 2026-12-28). Builds on `design/specs/2026-12-28-dua-catalog-and-fixes-design.md`.

## Global Constraints

- **Never `git add` / `git commit`** without the founder's approval; each task ends with a checkpoint. Never stage `.DS_Store`.
- Branch `feat/self-hosting` (from `feat/dua-catalog`) in the main repo folder; no worktree.
- **Never run AWS commands, `terraform plan/apply/init` with a backend, or read AWS credentials.** Terraform runs only through `infra/scripts/check.sh` (Docker, `init -backend=false`, mock providers).
- Nothing committed may contain the AWS account id, an email address, or the deploy role ARN. Placeholder: `{{AWS_ACCOUNT_ID}}`. Emails only in gitignored `infra/skill/private.auto.tfvars`.
- Region `us-east-1`. Function name `life-dua-skill`, alias `live`, deploy role `life-dua-deploy`, GitHub environment `production`, OIDC sub `repo:alateefah/life-dua-skill:environment:production`.
- Skill id `amzn1.ask.skill.e4bf4c6d-4ed4-4bd4-a4f1-a8385c24ea2f`.
- Lambda: `nodejs24.x`, `arm64`, 128 MB, timeout 8 s, handler `index.handler`, log retention 30 days.
- Budget: `life-dua-monthly`, 5 USD/month, email at 100% actual and 100% forecasted.
- yarn 1.22 only.

## Review Focus

1. **Pushing the listing/voice model to the wrong skill, or `ask deploy` refusing a hosted skill** → the push uses `ask smapi` with the explicit skill id, never `ask deploy`. Test in Task 2 (`push commands always name the existing skill id`).
2. **An MP3 missing from the bucket** (e.g. Mufti Menk not uploaded yet) → deploy stops before any code is uploaded. Test in Task 3 (`fails when any catalog url is not audio`).
3. **A request for another skill** reaching this Lambda → rejected. Test in Task 1 (`rejects a request for another skill id`).
4. **The alias pointing at `$LATEST`** → never; asserted in Task 5 (`alias targets a numbered version`).
5. **Two deploys racing / a deploy racing a rollback** → serialised by `concurrency`; asserted in Task 6 (`deploy workflow is serialised`).

---

### Task 1: Skill-id verification

**Files:** Modify `src/config.ts`, `src/skill.ts`, `test/fixtures/requests.ts`. Test: `test/skill-id.spec.ts`.

**Interfaces:** Produces `export const SKILL_ID = 'amzn1.ask.skill.e4bf4c6d-4ed4-4bd4-a4f1-a8385c24ea2f'` in `src/config.ts`. `createSkillBuilder()` calls `.withSkillId(SKILL_ID)`. Fixtures use `SKILL_ID` for `session.application.applicationId` and `context.System.application.applicationId`; `base()` gains option `applicationId?: string`.

- [ ] **Step 1: Failing test** `test/skill-id.spec.ts`: `accepts a request for this skill` (launch → speech present); `rejects a request for another skill id` (launch with `applicationId: 'amzn1.ask.skill.other'` → `invoke` rejects with an error mentioning the skill id).
- [ ] **Step 2: Run** `yarn jest test/skill-id.spec.ts` — Expected: FAIL (rejection test resolves).
- [ ] **Step 3: Implement** the config constant, `.withSkillId`, fixture changes.
- [ ] **Step 4: Run** `yarn test && yarn typecheck` — Expected: all PASS.
- [ ] **Step 5: Checkpoint.**

---

### Task 2: Manifest step (`yarn manifest`) and metadata push (`yarn push-metadata`)

Ruling vs spec: the spec planned `ask deploy --target skill-metadata` with `.ask/ask-states.json`. ASK CLI v2's `deploy` refuses Alexa-hosted skills ("deployed by performing a git push") and, without a states file, creates a new skill. The push therefore uses `ask smapi` commands that take the skill id explicitly and work regardless of hosting.

**Files:** Create `scripts/build-manifest.ts`, `scripts/push-metadata.ts`, `src/manifest/fill-manifest.ts`, `src/manifest/push-commands.ts`. Modify `skill-package/skill.json`, `package.json` (scripts `manifest` = `tsx scripts/build-manifest.ts`, `push-metadata` = `tsx scripts/push-metadata.ts`), `test/skill-manifest.spec.ts`. Test: `test/fill-manifest.spec.ts`, `test/push-commands.spec.ts`.

**Interfaces:**
- `fillManifest(manifestJson: string, accountId: string): string` — throws `Error('AWS_ACCOUNT_ID must be 12 digits')` unless `/^\d{12}$/`; replaces every `{{AWS_ACCOUNT_ID}}`; throws if none was present.
- `pushCommands(skillId: string, dir: string, locales: readonly string[]): string[][]` → argv lists, in order: `['ask','smapi','update-skill-manifest','-s',skillId,'-g','development','--manifest',`file:${dir}/skill.json`]`, then per locale `['ask','smapi','set-interaction-model','-s',skillId,'-g','development','-l',locale,'--interaction-model',`file:${dir}/interactionModels/custom/${locale}.json`]`.
- `yarn manifest`: reads `AWS_ACCOUNT_ID` from env; copies `skill-package/` → `build/skill-package/` (fresh), writes the filled `skill.json` there; prints the next command.
- `yarn push-metadata`: requires `build/skill-package/skill.json` without the placeholder; first runs `ask smapi get-skill-manifest -s SKILL_ID -g development` and stops unless it returns the Life Dua manifest; then runs each `pushCommands(SKILL_ID, 'build/skill-package', LOCALES)` with `execFileSync` (no shell), stopping on the first failure. Fallback documented in the runbook: paste the files in the console (Build → JSON Editor per locale; Distribution for the listing).
- `skill.json`: `apis.custom.endpoint.uri` = `arn:aws:lambda:us-east-1:{{AWS_ACCOUNT_ID}}:function:life-dua-skill:live`; delete `apis.custom.regions`.

- [ ] **Step 1: Failing tests** — `fill-manifest.spec.ts`: `fills the placeholder`; `rejects a missing or non-12-digit id` (`''`, `'123'`, `'12345678901a'`); `fails if the placeholder is absent`. `push-commands.spec.ts`: `push commands always name the existing skill id` (every argv contains `-s` followed by `SKILL_ID` and `-g development`); `one interaction-model push per locale, after the manifest`. `skill-manifest.spec.ts`: replace `endpoint unchanged` with `endpoint is the live alias placeholder` and add `no regional endpoints` and `committed manifest contains no 12-digit account id` (`/\d{12}/` absent).
- [ ] **Step 2: Run** `yarn jest test/fill-manifest.spec.ts test/skill-manifest.spec.ts` — Expected: FAIL.
- [ ] **Step 3: Implement.** Edit `skill.json` with a JSON load/dump that keeps 2-space indent and trailing newline.
- [ ] **Step 4: Run** `yarn test && yarn typecheck`; then `AWS_ACCOUNT_ID=111111111111 yarn manifest` — Expected: PASS; `build/skill-package/skill.json` contains `111111111111`; `git status` does not show it (ignored). Never run `yarn push-metadata` here.
- [ ] **Step 5: Checkpoint.**

---

### Task 3: Audio check (`yarn check-audio`)

**Files:** Create `src/audio/check-audio.ts`, `scripts/check-audio.ts`. Modify `package.json` (script `check-audio` = `tsx scripts/check-audio.ts`). Test: `test/check-audio.spec.ts`.

**Interfaces:** `checkAudio(urls: readonly string[], head: (url: string) => Promise<{ status: number; contentType: string | null }>): Promise<string[]>` returns a list of problem lines (empty = OK). A URL is OK when status is 200 and content type starts with `audio/`. The script calls it with all `audioUrl(d)` for `DUAS` and a `fetch(url, { method: 'HEAD' })` adapter, prints each problem, exits 1 if any.

- [ ] **Step 1: Failing tests:** `passes when every url is 200 audio`; `fails when any catalog url is not audio` (403 → line names the url and status; 200 `text/html` → named); `reports every bad url, not just the first`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `yarn test && yarn typecheck` — Expected: PASS. (Do not run the script against the real bucket from here; CI does.)
- [ ] **Step 5: Checkpoint.**

---

### Task 4: Smoke-test events and checker

**Files:** Create `test/fixtures/smoke/launch.json`, `test/fixtures/smoke/play-morning-dua.json`, `scripts/smoke-check.mjs`. Test: `test/smoke.spec.ts`.

**Interfaces:**
- The two JSON files are complete request envelopes for `SKILL_ID` (LaunchRequest; IntentRequest `PlayDuaIntent` with slot `dua` = `morning dua`, `session.new` true), no `context.AudioPlayer`.
- `node scripts/smoke-check.mjs <launch|play> <response.json>` exits 0 when: `launch` → `response.outputSpeech.ssml` contains `What would you like to play?`; `play` → first directive is `AudioPlayer.Play` with stream url ending `/morning-dua.mp3`. Otherwise prints why and exits 1. Also exits 1 if the file holds a Lambda error (`errorMessage` key).

- [ ] **Step 1: Failing test** `smoke.spec.ts`: invoke the skill with each JSON file (through `createSkillBuilder().create().invoke`), write the response to a temp file, run `smoke-check.mjs` via `execFileSync` → exit 0; a response with no speech → exit 1; a `{ "errorMessage": "x" }` file → exit 1.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `yarn test` — Expected: PASS.
- [ ] **Step 5: Checkpoint.**

---

### Task 5: Terraform — bootstrap, skill, offline checks, CloudShell setup

**Files:**
- Create `infra/.tflint.hcl` (copy Rallvo's: terraform recommended preset, aws ruleset 0.50.0).
- Create `infra/bootstrap/{versions.tf,main.tf,variables.tf,outputs.tf}`, `infra/bootstrap/tests/bootstrap.tftest.hcl`.
- Create `infra/skill/{versions.tf,backend.tf,main.tf,variables.tf,outputs.tf,private.auto.tfvars.example}`, `infra/skill/tests/skill.tftest.hcl`.
- Create `infra/scripts/check.sh` (adapted from Rallvo: Docker `hashicorp/terraform:1.17.3` and `ghcr.io/terraform-linters/tflint:v0.66.0`, `fmt -check`, `init -backend=false`, `validate`, `test`, tflint; plus: no `@` in committed tfvars, no 12-digit number in any committed `.tf`/`.tfvars`).
- Create `infra/scripts/cloudshell-setup.sh`, `infra/README.md` (runbook).
- Modify `.gitignore`: `infra/**/.terraform/`, `*.tfstate*`, `infra/skill/private.auto.tfvars`, `infra/.cache/`, `infra/.tflint.d/`, `*.zip`, and the exception `!infra/skill/tests/fixtures/lambda.zip` (a tiny committed fixture: one `index.js` exporting a no-op handler). Modify `.prettierignore`: `infra/`.

**Interfaces / exact values:**
- Both roots: `required_version = ">= 1.10, < 2.0"`, `aws ~> 6.0`, provider region `us-east-1`, no profile, default tags `Project = "life-dua"`, `ManagedBy = "terraform"`.
- **bootstrap** (`data.aws_caller_identity.current`):
  - `aws_s3_bucket.state` named `life-dua-tfstate-${account_id}`; versioning Enabled; SSE `AES256`; all four public-access-block flags; policy denying `aws:SecureTransport = false`.
  - Variable `create_oidc_provider` (bool, default `true`): `true` → `aws_iam_openid_connect_provider.github` for `https://token.actions.githubusercontent.com`, client `sts.amazonaws.com`; `false` → `data "aws_iam_openid_connect_provider"` by that URL (an existing provider is reused). The role's `Federated` principal uses whichever exists (`local.oidc_provider_arn`).
  - `aws_iam_role.deploy` `life-dua-deploy`; trust `sts:AssumeRoleWithWebIdentity`, `StringEquals` on `token.actions.githubusercontent.com:sub = var.github_oidc_sub` (default `repo:alateefah/life-dua-skill:environment:production`) and `:aud = sts.amazonaws.com`.
  - `aws_iam_role_policy.deploy` with exactly the actions `lambda:UpdateFunctionCode`, `lambda:PublishVersion`, `lambda:GetFunction`, `lambda:GetFunctionConfiguration`, `lambda:InvokeFunction`, `lambda:UpdateAlias`, `lambda:GetAlias`, `lambda:ListVersionsByFunction` on `arn:aws:lambda:us-east-1:${account_id}:function:life-dua-skill` and `…:function:life-dua-skill:*`.
  - Outputs `state_bucket`, `deploy_role_arn`.
  - A **live, committed** `backend "s3"` block (key `bootstrap/terraform.tfstate`, region `us-east-1`, `use_lockfile = true`, `encrypt = true`; bucket passed at init). The first apply only uses a temporary, gitignored `infra/bootstrap/backend_override.tf` containing `terraform { backend "local" {} }`; the runbook then deletes it and runs `terraform init -migrate-state -backend-config=bucket=<state_bucket>`. Nothing about the backend lives only in CloudShell.
- **skill** (backend `s3`, key `skill/terraform.tfstate`, region `us-east-1`, `use_lockfile = true`, `encrypt = true`; bucket passed at init):
  - Variables: `skill_id` (default the skill id), `lambda_zip_path` (default `"tests/fixtures/lambda.zip"`, so later yearly applies need no build; the **first** apply passes the real catalog zip with `-var lambda_zip_path=…`, per the runbook), `budget_email` (no default, `sensitive = true`; Terraform prompts for it if `private.auto.tfvars` is gone after a CloudShell wipe).
  - `aws_iam_role.lambda` (`life-dua-skill-lambda`, trust `lambda.amazonaws.com`) + inline policy `logs:CreateLogStream`, `logs:PutLogEvents` on `${aws_cloudwatch_log_group.this.arn}:*`.
  - `aws_cloudwatch_log_group.this` `/aws/lambda/life-dua-skill`, retention 30.
  - `aws_lambda_function.this` with the constraint values, `filename = var.lambda_zip_path`, `source_code_hash = filebase64sha256(var.lambda_zip_path)`, `publish = true`, `depends_on` the log group, `lifecycle { ignore_changes = [filename, source_code_hash] }`.
  - `aws_lambda_alias.live` name `live`, `function_version = aws_lambda_function.this.version`, `lifecycle { ignore_changes = [function_version] }`.
  - `aws_lambda_permission.alexa`: `statement_id = "alexa-skill"`, `action = "lambda:InvokeFunction"`, `principal = "alexa-appkit.amazon.com"`, `event_source_token = var.skill_id`, `qualifier = aws_lambda_alias.live.name`.
  - `aws_budgets_budget.monthly` `life-dua-monthly`, `COST`, `MONTHLY`, limit `5` `USD`; two `notification` blocks (`ACTUAL` and `FORECASTED`, `GREATER_THAN`, 100 `PERCENTAGE`, `subscriber_email_addresses = [var.budget_email]`).
  - Outputs `function_name`, `live_alias_arn`.
- **cloudshell-setup.sh:** idempotent; downloads Terraform `1.17.3` (linux_amd64 or linux_arm64 by `uname -m`) and its SHA256SUMS from releases.hashicorp.com, verifies the checksum, installs to `~/bin/terraform`, adds `~/bin` to PATH in `~/.bashrc` once, prints `terraform version`. Refuses to run unless `AWS_EXECUTION_ENV` contains `CloudShell`.

- [ ] **Step 1: Failing tests** (terraform test, every `run` block `command = apply`, `mock_provider "aws"` with `aws_caller_identity` account `111111111111`, a fixture zip at `tests/fixtures/lambda.zip` for skill):
  - bootstrap: `oidc_provider_reused_when_disabled` (`create_oidc_provider = false` → no resource, role trusts the data source ARN); `state_bucket_is_locked_down` (name, versioning, SSE, PAB, TLS-deny statement); `deploy_role_trusts_only_production_env` (sub and aud exact); `deploy_policy_only_touches_the_function` (every Resource starts with `arn:aws:lambda:us-east-1:111111111111:function:life-dua-skill`, action list exact).
  - skill: `lambda_config` (runtime, arch, memory, timeout, handler, publish); `alias targets a numbered version` (override `aws_lambda_function.this` `version = "1"` → alias `function_version == "1"` and `!= "$LATEST"`); `alexa_permission` (principal, token == skill id, qualifier `live`); `logs` (retention 30; lambda policy resource is the group ARN + `:*`); `budget` (limit 5 USD, two notifications 100%, ACTUAL and FORECASTED).
- [ ] **Step 2: Run** `bash infra/scripts/check.sh` — Expected: FAIL (roots missing).
- [ ] **Step 3: Implement** the roots, `.tflint.hcl`, check.sh, setup script, runbook. Runbook (`infra/README.md`) = the spec's rollout steps 0–9 as copy-paste CloudShell commands, with: step 0 also runs `aws iam list-open-id-connect-providers` (if GitHub's is listed, set `create_oidc_provider = false`); step 6 uses `AWS_ACCOUNT_ID=… yarn manifest && yarn push-metadata` on the Mac (console paste as fallback). Plus "Rollback" and "Once a year" sections (re-run setup script, `git pull`, re-create `private.auto.tfvars` or answer the prompt; nothing else stored in CloudShell).
- [ ] **Step 4: Run** `bash infra/scripts/check.sh` and `bash -n infra/scripts/cloudshell-setup.sh` — Expected: `check.sh: OK`; syntax OK. `yarn test` still PASS.
- [ ] **Step 5: Checkpoint.**

---

### Task 6: Deploy and rollback workflow; CI runs infra checks

**Files:** Create `.github/workflows/deploy.yml`. Modify `.github/workflows/ci.yml` (add job `infra` running `bash infra/scripts/check.sh`). Test: `test/workflows.spec.ts` (parses YAML with `yaml` dev dependency).

**Interfaces / exact behaviour (`deploy.yml`):**
- `on: push: branches: [main]` and `workflow_dispatch` with input `version` (string, optional; set = rollback).
- `permissions: { id-token: write, contents: read }`; `concurrency: { group: life-dua-deploy, cancel-in-progress: false }`; job `environment: production`; `runs-on: ubuntu-24.04`.
- Credentials: `aws-actions/configure-aws-credentials@v4` with `role-to-assume: ${{ vars.AWS_DEPLOY_ROLE_ARN }}`, `aws-region: us-east-1`.
- Toolchain: `actions/setup-node@v4` with `node-version: 24` and `cache: yarn` (as in `ci.yml`), then `yarn install --frozen-lockfile`.
- **Rollback path** (input `version` set): pass the input through `env:` (never inline `${{ inputs.version }}` in a script); refuse unless it matches `^[1-9][0-9]*$` (so never `$LATEST`); confirm the version exists (`get-function --qualifier`); run the **same two smoke checks** against it; only then `aws lambda update-alias --function-name life-dua-skill --name live --function-version "$VERSION"`; print old → new; stop.
- **Deploy path:** `yarn typecheck`, `yarn test`, `yarn check-audio`, `yarn build`, zip `build/lambda/` contents to `lambda.zip`; `update-function-code --zip-file fileb://lambda.zip` → capture `CodeSha256`; `aws lambda wait function-updated`; `publish-version --code-sha256 "$SHA"` → `NEW`; invoke `life-dua-skill:$NEW` with each smoke fixture (`--cli-binary-format raw-in-base64-out`) and `node scripts/smoke-check.mjs`; only then `update-alias … --function-version "$NEW"`; print old and new version.

- [ ] **Step 1: Failing test** `workflows.spec.ts`: `deploy workflow is serialised` (concurrency group, cancel false); `rollback refuses a non-numbered version and smoke-tests before moving the alias`; `deploy sets up node 24 with yarn cache`; `deploy runs only in production with OIDC` (environment, `id-token: write`, role from `vars.AWS_DEPLOY_ROLE_ARN`, no `secrets.` reference to AWS keys); `alias moves only after both smoke checks` (step order: two smoke-check steps precede the `update-alias` step of the deploy path); `audio check runs before upload`; `ci runs infra checks`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** (`yarn add -D yaml`).
- [ ] **Step 4: Run** `yarn test && yarn typecheck && bash infra/scripts/check.sh` — Expected: PASS / OK.
- [ ] **Step 5: Checkpoint**, then the code review gate (multi-llm-review + `/code-review high`) and the founder's commit approval.
