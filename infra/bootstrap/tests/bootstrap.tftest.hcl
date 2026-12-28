mock_provider "aws" {
  mock_data "aws_caller_identity" {
    defaults = {
      account_id = "111111111111"
    }
  }

  mock_resource "aws_iam_openid_connect_provider" {
    defaults = {
      arn = "arn:aws:iam::111111111111:oidc-provider/token.actions.githubusercontent.com"
    }
  }

  mock_data "aws_iam_openid_connect_provider" {
    defaults = {
      arn = "arn:aws:iam::111111111111:oidc-provider/token.actions.githubusercontent.com"
    }
  }

  mock_resource "aws_iam_role" {
    defaults = {
      arn = "arn:aws:iam::111111111111:role/life-dua-deploy"
    }
  }
}

run "state_bucket_is_locked_down" {
  command = apply

  assert {
    condition     = aws_s3_bucket.state.bucket == "life-dua-tfstate-111111111111"
    error_message = "state bucket name must carry the account id"
  }
  assert {
    condition     = aws_s3_bucket_versioning.state.versioning_configuration[0].status == "Enabled"
    error_message = "state bucket must be versioned"
  }
  assert {
    condition     = one(aws_s3_bucket_server_side_encryption_configuration.state.rule).apply_server_side_encryption_by_default[0].sse_algorithm == "AES256"
    error_message = "state bucket must be encrypted"
  }
  assert {
    condition = alltrue([
      aws_s3_bucket_public_access_block.state.block_public_acls,
      aws_s3_bucket_public_access_block.state.block_public_policy,
      aws_s3_bucket_public_access_block.state.ignore_public_acls,
      aws_s3_bucket_public_access_block.state.restrict_public_buckets,
    ])
    error_message = "all four public access blocks must be on"
  }
  assert {
    condition     = strcontains(aws_s3_bucket_policy.state.policy, "aws:SecureTransport") && strcontains(aws_s3_bucket_policy.state.policy, "Deny")
    error_message = "bucket policy must deny non-TLS requests"
  }
}

run "deploy_role_trusts_only_production_env" {
  command = apply

  assert {
    condition     = jsondecode(aws_iam_role.deploy.assume_role_policy).Statement[0].Action == "sts:AssumeRoleWithWebIdentity"
    error_message = "must be a web identity trust"
  }
  assert {
    condition     = jsondecode(aws_iam_role.deploy.assume_role_policy).Statement[0].Condition.StringEquals["token.actions.githubusercontent.com:sub"] == "repo:alateefah/life-dua-skill:environment:production"
    error_message = "sub must be the production environment of this repo only"
  }
  assert {
    condition     = jsondecode(aws_iam_role.deploy.assume_role_policy).Statement[0].Condition.StringEquals["token.actions.githubusercontent.com:aud"] == "sts.amazonaws.com"
    error_message = "aud must be sts.amazonaws.com"
  }
  assert {
    condition     = aws_iam_role.deploy.name == "life-dua-deploy"
    error_message = "role name"
  }
}

run "deploy_policy_only_touches_the_function" {
  command = apply

  assert {
    condition = toset(jsondecode(aws_iam_role_policy.deploy.policy).Statement[0].Action) == toset([
      "lambda:UpdateFunctionCode",
      "lambda:PublishVersion",
      "lambda:GetFunction",
      "lambda:GetFunctionConfiguration",
      "lambda:InvokeFunction",
      "lambda:UpdateAlias",
      "lambda:GetAlias",
      "lambda:ListVersionsByFunction",
    ])
    error_message = "deploy actions must be exactly the allowed list"
  }
  assert {
    condition = alltrue([
      for r in jsondecode(aws_iam_role_policy.deploy.policy).Statement[0].Resource :
      startswith(r, "arn:aws:lambda:us-east-1:111111111111:function:life-dua-skill")
    ])
    error_message = "every resource must be the life-dua-skill function"
  }
  assert {
    condition     = length(jsondecode(aws_iam_role_policy.deploy.policy).Statement) == 1
    error_message = "one statement only"
  }
}

run "oidc_provider_created_by_default" {
  command = apply

  assert {
    condition     = length(aws_iam_openid_connect_provider.github) == 1
    error_message = "provider is created when create_oidc_provider is true"
  }
}

run "oidc_provider_reused_when_disabled" {
  command = apply

  variables {
    create_oidc_provider = false
  }

  assert {
    condition     = length(aws_iam_openid_connect_provider.github) == 0
    error_message = "no provider resource when reusing an existing one"
  }
  assert {
    condition     = jsondecode(aws_iam_role.deploy.assume_role_policy).Statement[0].Principal.Federated == "arn:aws:iam::111111111111:oidc-provider/token.actions.githubusercontent.com"
    error_message = "role must trust the existing provider"
  }
}
