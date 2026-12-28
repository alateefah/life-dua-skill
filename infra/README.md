# Life Dua — AWS runbook

Everything AWS for the skill lives in one account, region `us-east-1`:

- **`infra/bootstrap`** — the Terraform state bucket, and the role GitHub uses to deploy.
- **`infra/skill`** — the Lambda `life-dua-skill`, its `live` alias, the permission that lets only
  this skill call it, 30-day logs, and a $5/month budget email.

You touch this about once a year. Every AWS command below runs in **AWS CloudShell**
(console → the `>_` icon, top bar), signed in as your IAM user. Nothing is installed on the Mac.
CloudShell deletes its files after 120 days unused, so nothing important is kept there: state is in
S3 and the code is in GitHub.

## First-time setup

### 0. Prepare

1. In the AWS console, on your IAM user: attach `AdministratorAccess`, turn on MFA, delete any access
   keys. Use this user (not root) from now on.
2. Inventory the account (Resource Explorer or Tag Editor, all regions) and delete the hackathon
   leftovers. **Never delete** `my-dua-alexa-app-bucket`.
3. In CloudShell:

   ```bash
   git clone https://github.com/alateefah/life-dua-skill.git
   cd life-dua-skill
   bash infra/scripts/cloudshell-setup.sh
   source ~/.bashrc
   aws iam list-open-id-connect-providers
   ```

   If the list contains `token.actions.githubusercontent.com`, GitHub is already connected to this
   account: add `-var create_oidc_provider=false` to the two `bootstrap` commands in step 1.

### 1. Bootstrap (state bucket + deploy role)

The first apply uses a temporary local backend, then moves its state into the bucket it creates.

```bash
cd infra/bootstrap
printf 'terraform {\n  backend "local" {}\n}\n' > backend_override.tf
terraform init
terraform apply
BUCKET=$(terraform output -raw state_bucket)
rm backend_override.tf
terraform init -migrate-state -backend-config="bucket=$BUCKET"
terraform output
```

Write down `state_bucket` and `deploy_role_arn`.

### 2. GitHub environment

GitHub → repo → Settings → Environments → New environment `production`. Restrict it to branch `main`.
Add an environment **variable** (not a secret) `AWS_DEPLOY_ROLE_ARN` = the `deploy_role_arn` above.

### 3. The Lambda and the alias

```bash
cd ../skill
cp private.auto.tfvars.example private.auto.tfvars   # put your budget email in it
terraform init -backend-config="bucket=$BUCKET"
terraform apply
```

This creates version 1 from a tiny placeholder, the alias `live`, the permission and the budget.
The placeholder is replaced by the real skill on the first deploy (step 5); nothing points Alexa at
it before then.

### 4. Upload the two Mufti Menk recordings

Upload `mufti-menk-morning-dua.mp3` and `mufti-menk-evening-dua.mp3` to `my-dua-alexa-app-bucket`
(same public-read setup as the others). The deploy refuses to run until every recording is reachable.

### 5. First deploy

Merge `feat/dua-catalog` and `feat/self-hosting` to `main`. The **Deploy** workflow builds, checks the
audio, uploads, smoke-tests and moves `live` to the new version.

Rehearse the rollback: Actions → Deploy → Run workflow → version `1`, then run it again with the
number the deploy printed (e.g. `2`). Version `1` is the placeholder, so the rollback to it only
rehearses the mechanics: it will be refused by the smoke test, which is what proves the guard works.
Roll back to a real version later instead.

### 6. Point the skill at the Lambda (development stage)

1. Developer console → Build → Endpoint → **AWS Lambda ARN** → paste the `live_alias_arn`
   (`terraform output live_alias_arn` in `infra/skill`) → Save. Default region only.
2. On the Mac, push the listing and voice model (needs `ask` logged in; no AWS access involved):

   ```bash
   AWS_ACCOUNT_ID=<12 digits> yarn manifest
   yarn push-metadata
   ```

   Amazon applies the push in the background: check the Build tab shows no errors in every locale
   before certifying. There is one endpoint (`us-east-1`) for every country; the old Amazon-hosted
   regional endpoints are gone on purpose, since this skill is tiny and the 8 s timeout is generous.

   **Untested caveat:** the listing's icons are `file://` paths that only a full skill-package import
   uploads, so `update-skill-manifest` may reject the manifest. If it does, the voice-model pushes still
   work (run them alone), and the listing is done by hand: Distribution tab for the descriptions, Build →
   Interfaces for the Audio Player toggle (APL/datastore off).

   If the CLI misbehaves, paste instead: Build → JSON Editor for each locale (copy from
   `build/skill-package/interactionModels/custom/`), and the manifest from `build/skill-package/skill.json`.

### 7. Test the development stage

Utterance Profiler on every phrase in the README; on your Echo (dev skill): each dua, pause → resume,
"start over", a routine with a custom command. Then find those requests in CloudWatch Logs
(`/aws/lambda/life-dua-skill`).

### 8. Certify

Submit for certification. On approval Amazon switches live users to the new endpoint.

### 9. Watch for a week

Glance at CloudWatch logs for `handler-error` / `playback-failed`, and compare Alexa Analytics with the
baseline (612 sessions, 23 customers, 98% successful responses over 30 days).

## Rollback

Code only. Actions → Deploy → Run workflow → `version` = a number from the Lambda console's Versions
tab. The workflow smoke-tests that version before moving `live` to it. Manual equivalent in CloudShell:

```bash
aws lambda update-alias --function-name life-dua-skill --name live --function-version <n>
```

A voice-model or listing change cannot be rolled back this way: it needs a new certification.
There is no way back to the old Alexa-hosted endpoint, so the alias is the safety net.

## Once a year

Nothing needs doing for the skill to keep working. If you want to change AWS settings:

```bash
[ -d life-dua-skill ] || git clone https://github.com/alateefah/life-dua-skill.git
cd life-dua-skill
git pull
bash infra/scripts/cloudshell-setup.sh && source ~/.bashrc
cd infra/skill
terraform init -backend-config="bucket=life-dua-tfstate-<your 12-digit account id>"
terraform apply        # asks for the budget email if private.auto.tfvars is gone
```

Terraform ignores the code and the alias version (the deploy workflow owns them), so a yearly apply
never rolls the skill back.

## Checks (Mac)

`bash infra/scripts/check.sh` — formatting, validation, Terraform tests and tflint, all in Docker and
offline. It never touches AWS.
