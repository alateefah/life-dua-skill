# Life Dua: self-hosting on the founder's AWS account — design

Date: 2026-12-28 · Status: approved by the founder 2026-12-28 · amended in planning (see end)
Builds on: `2026-12-28-dua-catalog-and-fixes-design.md` (committed 0d9414b, `feat/dua-catalog`).

## Intent

Amazon is retiring Alexa-hosted skills: no new ones since 2026-12-08, existing ones must move to a
self-hosted endpoint by **March 2027**. Life Dua has a small, steady daily audience (30 days to
2026-12-28: 612 sessions, 23 unique customers, ~12 a day, mostly routines), so the move must not
break anyone's morning or evening dua.

The founder wants the skill to run in **their own AWS account**, with **GitHub as the home of the
code** and deploys driven from it, and to ship the catalog rebuild **together with** the new endpoint
in a single certification (decided 2026-12-28: "straight to self-hosting").

## Goals

1. The skill's endpoint is a Lambda in the founder's AWS account; nothing runs in Alexa-hosted.
2. Merging to `main` deploys the code automatically, with no long-lived AWS keys anywhere.
3. A bad deploy can be rolled back in one command, without recertification.
4. The founder is emailed if AWS spend passes $5 in a month (budget alerts are free).
5. All infrastructure is code in this repo, reviewable like the skill code.

## Non-goals

- Sentry and CloudWatch error alarms (founder, 2026-12-28: they check Alexa Analytics and the
  CloudWatch logs themselves). Logs are kept so a problem can be diagnosed. The only alert is the
  $5 budget.
- Pushing the voice model / store listing from CI (founder chose option A: they run `ask deploy`
  themselves, rarely).
- Moving the audio: it stays in `my-dua-alexa-app-bucket`, same URLs.
- The Sakina rename, new duas, multi-region Lambdas.

## Anti-goals

- Routines stop working for any of the ~23 users during or after the move.
- Any long-lived AWS access key (IAM user keys) on the founder's Mac or in GitHub.
- Any new fixed monthly cost.
- The founder's AWS account id, email or other personal values committed to this public repo.
- A deploy path where a broken build reaches users without a smoke test.

## Constraints

- AWS region **us-east-1** (same as the bucket). One account: the founder's former hackathon account,
  which holds the bucket. Claude never runs AWS commands or reads AWS credentials; the founder runs
  every AWS step.
- Cost baseline: ~10 GB/month audio out (free tier 100 GB), Lambda ~3,000 requests/month (free tier
  1M). Expected cost ≈ $0; nothing in this design may add a fixed monthly charge.
- Terraform `>= 1.10, < 2.0`, AWS provider `~> 6.0`, S3 backend with `use_lockfile` (no DynamoDB) —
  matches Rallvo. Offline Terraform checks run only in Docker (founder's rule from Rallvo).
- Repo is public; GitHub Pages serves `docs/` from `main`.
- Alexa waits up to 8 s for a response.

## Approaches considered

1. **Terraform + GitHub OIDC deploy role (chosen).** Terraform creates the Lambda, its permissions,
   logs, a $5 budget alert and a deploy role GitHub assumes with short-lived credentials. GitHub Actions
   uploads new code on merge to `main`. Same pattern as Rallvo.
2. **ASK CLI's Lambda deployer** (`ask deploy` creates the Lambda through CloudFormation). Simplest
   start, but needs long-lived AWS keys on the Mac and gives no GitHub deploy. Rejected (anti-goal).
3. **AWS SAM / CloudFormation.** Same outcome as 1 with a tool the founder doesn't use elsewhere.

**Picked: 1** (founder, 2026-12-28).

## Design

### Before anything: clean the account (founder)

The account (confirmed by the founder: the "Lateefah AWS" account that holds the bucket) still has
hackathon leftovers. **Inventory first, delete second:** the founder lists every resource (Resource
Explorer, or Tag Editor with all regions / all types) and shares the list; together they mark what
goes. Expected from the bill: CloudFormation stacks (delete these first), EC2 leftovers, ECR,
DynamoDB, Glue, KMS keys, Payment Cryptography keys, ACM certificates, CloudWatch log groups,
non-default VPCs. Never touched: `my-dua-alexa-app-bucket` and its public-read setup.

**The founder's own access (an IAM user, no access keys).** The account has no IAM user to work
with, and the founder touches this skill about once a year, so the login must survive long gaps
without rotation chores:

- Use the founder's existing IAM user (the one with a console password; name not recorded here):
  attach `AdministratorAccess`, enable **MFA**, reset the old password, and delete any access keys.
  Sign in with it instead of the root user from then on; root stays MFA-protected and unused. A second,
  unused IAM user in the account is checked for keys and deleted if not needed.
- **All AWS terminal steps run in AWS CloudShell** (founder, 2026-12-28), signed in as that user:
  no CLI, keys or Terraform to maintain on the Mac between yearly visits. CloudShell has AWS CLI
  2.44.6; `infra/scripts/cloudshell-setup.sh` installs a pinned, checksum-verified Terraform into the
  home folder. The repo is cloned there from GitHub.
- **CloudShell deletes a home folder after 120 days without use**, so nothing may live only there:
  the bootstrap's state is moved into the S3 state bucket right after its first apply
  (`terraform init -migrate-state` with an S3 backend block), and the setup script is re-runnable.
- The Mac is used only for code, offline checks (Docker) and `ask deploy` (Amazon developer login,
  no AWS).

### Terraform layout

```
infra/
  bootstrap/        local state for the first apply, then migrated to the state bucket (key bootstrap/)
    main.tf         state bucket, GitHub OIDC provider (or data source if it exists), deploy role
  skill/            S3 backend (key skill/terraform.tfstate, use_lockfile)
    main.tf         lambda (+ published version), alias, Alexa permission, log group, budget
    variables.tf    skill_id, github_oidc_sub, lambda_zip_path, budget_email
    private.auto.tfvars.example   (real private.auto.tfvars is gitignored; holds budget_email)
    private.auto.tfvars.example   (real private.auto.tfvars is gitignored)
  scripts/check.sh  offline checks in Docker: fmt, validate, tflint, terraform test with mock provider
```

Every resource is tagged `Project=life-dua`, `ManagedBy=terraform`. No provider profile: CloudShell supplies the signed-in user's credentials.
The state bucket name embeds the account id, so it is passed at `terraform init` and never committed
(as Rallvo does).

### Bootstrap (run once by the founder)

- **State bucket:** versioned, encrypted, public access blocked, TLS-only policy.
- **GitHub OIDC provider** for `token.actions.githubusercontent.com`. If the cleaned account already
  has one, reference it with a data source instead of creating a second (builder checks at apply time
  via `terraform plan` output; founder decides).
- **Deploy role `life-dua-deploy`:** trust limited to the OIDC `sub`
  `repo:alateefah/life-dua-skill:environment:production` (a variable; this repo uses GitHub's default
  subject format — checked 2026-12-28 with `gh api repos/alateefah/life-dua-skill/actions/oidc/customization/sub`,
  unlike Rallvo's immutable format), audience `sts.amazonaws.com`. Permissions
  only on the one function:
  `lambda:UpdateFunctionCode`, `lambda:PublishVersion`, `lambda:GetFunction`,
  `lambda:GetFunctionConfiguration`, `lambda:InvokeFunction` (smoke test), `lambda:UpdateAlias`,
  `lambda:GetAlias`, `lambda:ListVersionsByFunction` on
  `arn:aws:lambda:us-east-1:<account>:function:life-dua-skill` and its versions/alias.
  No IAM, no S3, nothing else.

### Skill infrastructure

- **Lambda `life-dua-skill`:** Node.js 24 runtime (`nodejs24.x`; fall back to the newest Lambda Node
  runtime if 24 is not offered), arm64, 128 MB, 8 s timeout, handler `index.handler`, code from the
  `build/lambda/` zip. Terraform creates it with an initial zip the founder builds locally
  (`yarn build` + zip **from the catalog code**), with `publish = true` so that zip becomes numbered
  version 1, then **ignores code changes** (`lifecycle.ignore_changes` on the code hash/zip) so CI
  owns the code.
- **Alias `live`:** the skill endpoint points at the alias. Terraform creates it pointing at the
  **numbered** version 1 (never `$LATEST`; a `terraform test` asserts this) and ignores later
  `function_version` changes. Each deploy publishes an immutable version and moves the alias only
  after it passes the smoke test, so `$LATEST` holding new code never reaches users.
- **Alexa trigger:** `aws_lambda_permission` for principal `alexa-appkit.amazon.com` with
  `event_source_token = var.skill_id`, qualified to the `live` alias. Only this skill can invoke it.
- **Execution role:** CloudWatch Logs write to its own log group only. No S3 access needed (audio is
  fetched by the device from public URLs, not by the Lambda).
- **Log group** `/aws/lambda/life-dua-skill`, **30-day retention**.
- **Finding problems:** the skill logs one JSON line per problem (`handler-error`,
  `playback-failed`, `system-exception`, `dua-no-match`, `unhandled-request`). The founder searches
  them in CloudWatch Logs Insights with e.g. `filter @message like /handler-error/`, and watches the
  **Endpoint Response** success rate in Alexa Analytics (baseline 98%).
- **Budget `life-dua-monthly`:** AWS Budgets cost budget, $5/month, emails `var.budget_email` at
  100% of actual spend and 100% of forecast. Budgets with two alerts cost nothing. The email lives
  only in the gitignored `private.auto.tfvars`.
- **Outputs:** function name, alias ARN (the endpoint), deploy role ARN.

### Code changes in the skill

- **Skill-id check:** `createSkillBuilder()` calls `.withSkillId(SKILL_ID)` so the SDK rejects
  requests for any other skill. `SKILL_ID` is a constant in `src/config.ts`
  (`amzn1.ask.skill.e4bf4c6d-4ed4-4bd4-a4f1-a8385c24ea2f`; skill ids are public in store links).
  Test fixtures use the real id; a test asserts another id is rejected.
- **Smoke-test event:** `test/fixtures/` gains a JSON LaunchRequest for this skill id that CI sends to
  a new version before moving the alias.

### Endpoint in `skill.json` without committing the account id

- The committed `skill-package/skill.json` endpoint becomes
  `arn:aws:lambda:us-east-1:{{AWS_ACCOUNT_ID}}:function:life-dua-skill:live`, and the hosted
  `regions` block (EU / FE endpoints pointing at Amazon's hosted Lambdas) is **removed**: one default
  endpoint serves every locale.
- `yarn manifest` (new script) copies `skill-package/` to `build/skill-package/`, replacing
  `{{AWS_ACCOUNT_ID}}` from the `AWS_ACCOUNT_ID` environment variable (fails loudly if unset or not 12
  digits). `ask-resources.json` points `skillMetadata.src` at `./build/skill-package`.
- `yarn manifest` also writes `.ask/ask-states.json` with the **existing** skill id
  (`SKILL_ID` from `src/config.ts`), because without it `ask deploy` would create a brand-new skill.
  `.ask/` stays gitignored.
- The founder deploys listing + voice model with:
  `AWS_ACCOUNT_ID=… yarn manifest && ask deploy --target skill-metadata`.
  Before the first run: `ask smapi get-skill-manifest -s <skill id> --stage development` must return
  the Life Dua manifest (proves the CLI targets the right skill).
- **Amazon's documented migration** ("Convert from Alexa-hosted to self-hosted", Manage Alexa-Hosted
  Skills page, updated 2026-12-07): download the skill, create your own Lambda, upload the code, move
  any hosted S3/DynamoDB data, then **"on the Build > Endpoint page in the developer console, replace
  the endpoint with your Lambda Amazon Resource Name (ARN)"**, test, and submit for certification.
  Life Dua uses no hosted S3 or DynamoDB (audio is already in the founder's bucket), so there is no
  data to move. This design follows those steps: the **endpoint switch is done in the console**
  exactly as documented (Build → Endpoint → AWS Lambda ARN = the `live` alias ARN, default region,
  no regional endpoints). `ask deploy --target skill-metadata` is then used only for the voice model
  and listing; because the committed `skill.json` carries the same endpoint, it keeps it unchanged.
- Amazon's page also confirms: changing only Lambda code needs no recertification; changing the voice
  model does.
- Tests: placeholder present in the committed file; `yarn manifest` fills it; rejects missing/invalid
  id; no `regions` block.

### Deploy workflow (`.github/workflows/deploy.yml`)

Triggered on push to `main` (and manually via `workflow_dispatch` for rollback). Runs in GitHub
environment **`production`** (so only `main` can assume the role). `concurrency: { group:
life-dua-deploy, cancel-in-progress: false }` so deploys and rollbacks never interleave.

1. Install, typecheck, test (same as CI; deploy never runs on red). Then `yarn check-audio`: an HTTP
   HEAD on every catalog URL must return 200 with an audio content type (catches a missing upload).
2. `yarn build`, zip `build/lambda/`.
3. Assume `life-dua-deploy` via OIDC (`aws-actions/configure-aws-credentials`), role ARN from a
   GitHub environment **variable** (not committed).
4. `update-function-code`, wait until updated, `publish-version --code-sha256 <the uploaded hash>`
   (fails if `$LATEST` changed underneath).
5. **Smoke test** the new version (not the alias) with two fixtures: a LaunchRequest (response
   contains "What would you like to play?") and a PlayDuaIntent for "morning dua" (an
   `AudioPlayer.Play` directive with the `morning-dua.mp3` URL). On failure stop: the alias still
   points at the old version, so users are unaffected.
6. Move alias `live` to the new version. Print old and new version numbers.

**Rollback:** `workflow_dispatch` with input `version` moves `live` to that version (skips build).
What it covers: **code-only regressions** within the current voice model. It cannot undo a voice-model
or listing change (those go through `ask deploy` + certification), and there is no self-hosted copy
of the pre-catalog code (version 1 is already the catalog code). For a bug found after go-live the
usual answer is **fix forward**: code changes to the Lambda reach users on merge, with no
recertification.

**Trade-off, stated:** after go-live the development and live stages both point at `:live`, so every
merge to `main` reaches users directly. Protections: the test suite, the audio check, the two-request
smoke test and one-command rollback. A separate `dev` alias was considered and dropped for a
~23-user skill: certification copies the development manifest to live, so the endpoint would have to
be switched back to `:live` before every submission.
Equivalent manual command for the founder:
`aws lambda update-alias --function-name life-dua-skill --name live --function-version <n>` (in CloudShell).

Docs-only pushes to `main` (e.g. `docs/index.html`) also redeploy the same code; harmless, so no
path filters.

### Rollout (founder runs; ordered)

0. Prepare the existing IAM user (AdministratorAccess, MFA, no keys); inventory and clean the account;
   in CloudShell: clone the repo, run `infra/scripts/cloudshell-setup.sh`.
1. `infra/bootstrap`: `terraform apply` (local state), then migrate its state into the new bucket.
   Note the state bucket and role ARN.
2. Create GitHub environment `production` (branch `main` only) with variable `AWS_DEPLOY_ROLE_ARN`.
3. On the catalog code: `yarn build`, zip, `infra/skill`: `terraform init -backend-config=…`,
   `terraform apply` → version 1, alias `live` = 1, budget created.
4. Upload `mufti-menk-morning-dua.mp3` and `mufti-menk-evening-dua.mp3`; check both URLs (the
   deploy's audio check will refuse to deploy without them).
5. Merge `feat/dua-catalog` and this work to `main` → first CI deploy → version 2. **Rollback
   rehearsal:** run the rollback workflow to version 1, then back to 2.
6. Console: **Build → Endpoint** → AWS Lambda ARN = the `live` alias ARN → Save. Then verify the
   CLI targets the right skill (above) and run
   `AWS_ACCOUNT_ID=… yarn manifest && ask deploy --target skill-metadata` → the **development**
   stage now uses the new Lambda and model. Live users are still on the hosted copy.
7. Test the development stage: Utterance Profiler on every documented and new phrase; on the
   founder's Echo (dev skill): each dua, pause → resume, repeat, "start over", a routine with a
   custom command; then find those requests in CloudWatch Logs to confirm logging works.
8. Submit for certification. On approval Amazon switches live users to the new endpoint.
9. For a week after: glance at CloudWatch logs for `handler-error` / `playback-failed`, and compare
   Alexa Analytics with the baseline (612 sessions / 23 customers / 98% success over 30 days).

**Rolling back:** before step 8 nothing live has changed. After step 8, alias rollback (above)
restores the previous code in seconds; there is no way back to the hosted endpoint without another
certification, so the alias is the safety net.

### Testing

- Skill code: existing suite + skill-id rejection + manifest script tests (Jest).
- Infra: `infra/scripts/check.sh` (Docker only) runs `terraform fmt -check`, `validate`, `tflint`,
  and `terraform test` with `mock_provider` asserting: deploy role trust is limited to the repo +
  `production` environment; deploy policy resources are only this function; Lambda permission has the
  skill id as event source token and targets the alias; alias points at a numbered version, never
  `$LATEST`; log retention 30; budget limit 5 USD with two email notifications. CI runs the same script (no AWS credentials involved).
- `yarn check-audio` and `yarn manifest`: Jest tests with the network/filesystem stubbed at the edge.
- Deploy workflow: exercised for real at rollout step 5, including the rollback rehearsal, before
  certification.

## Left to the builder

Exact Terraform resource names beyond those quoted, tflint ruleset, zip tooling in CI, workflow step
names, wording of the smoke-test failure message.

## Decisions and open items

- Same AWS account as the bucket ("Lateefah AWS") (founder, 2026-12-28).
- No IAM Identity Center; existing IAM user (console + MFA, no access keys); all AWS steps in
  CloudShell (founder, 2026-12-28: touches the skill about once a year).
- $5 budget alert yes; no error alarms or Sentry (founder, 2026-12-28).
- Follow Amazon's documented unhosting steps (founder shared the page, 2026-12-28).
- AWS account id stays out of the public repo via the placeholder (founder, 2026-12-28).
- Open: the resource inventory of the account, before anything is deleted.

## Amendments from plan review (2026-12-28)

- **Listing + voice model push:** `ask deploy` refuses Alexa-hosted skills and can create a new skill
  without a states file, so the push is `yarn push-metadata`: `ask smapi update-skill-manifest` and
  `ask smapi set-interaction-model` per locale, always with the explicit skill id, after a
  `get-skill-manifest` check. No `ask-resources.json` / `.ask/`. Console paste stays the fallback.
- **Bootstrap backend** is committed live; only the very first apply uses a temporary gitignored
  local-backend override, then state is migrated to S3.
- **Existing GitHub OIDC provider** is reused via `create_oidc_provider = false` (checked in step 0).
- **Yearly applies** need no fresh build (zip path defaults to a tiny committed stub; code changes are
  ignored) and prompt for the budget email if the local tfvars is gone.
- **Rollback** accepts only a numbered version and smoke-tests it before moving `live`.
