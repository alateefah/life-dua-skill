mock_provider "aws" {
  mock_resource "aws_iam_role" {
    defaults = {
      arn = "arn:aws:iam::111111111111:role/life-dua-skill-lambda"
    }
  }

  # Publishing creates numbered versions; the mock stands in for version 1.
  mock_resource "aws_lambda_function" {
    defaults = {
      version = "1"
    }
  }

  mock_resource "aws_cloudwatch_log_group" {
    defaults = {
      arn = "arn:aws:logs:us-east-1:111111111111:log-group:/aws/lambda/life-dua-skill"
    }
  }
}

variables {
  lambda_zip_path = "tests/fixtures/lambda.zip"
  budget_email    = "someone@example.invalid"
}

run "lambda_config" {
  command = apply

  assert {
    condition = alltrue([
      aws_lambda_function.this.function_name == "life-dua-skill",
      aws_lambda_function.this.runtime == "nodejs24.x",
      aws_lambda_function.this.architectures[0] == "arm64",
      aws_lambda_function.this.memory_size == 128,
      aws_lambda_function.this.timeout == 8,
      aws_lambda_function.this.handler == "index.handler",
      aws_lambda_function.this.publish == true,
    ])
    error_message = "lambda settings drifted from the spec"
  }
}

run "alias_targets_a_numbered_version" {
  command = apply

  assert {
    condition     = aws_lambda_alias.live.name == "live"
    error_message = "alias must be named live"
  }
  assert {
    condition     = aws_lambda_alias.live.function_version == "1" && aws_lambda_alias.live.function_version != "$LATEST"
    error_message = "alias must point at a numbered version, never $LATEST"
  }
}

run "alexa_permission" {
  command = apply

  assert {
    condition = alltrue([
      aws_lambda_permission.alexa.principal == "alexa-appkit.amazon.com",
      aws_lambda_permission.alexa.event_source_token == "amzn1.ask.skill.e4bf4c6d-4ed4-4bd4-a4f1-a8385c24ea2f",
      aws_lambda_permission.alexa.qualifier == "live",
      aws_lambda_permission.alexa.action == "lambda:InvokeFunction",
    ])
    error_message = "only this skill may invoke the live alias"
  }
}

run "logs" {
  command = apply

  assert {
    condition     = aws_cloudwatch_log_group.this.retention_in_days == 30 && aws_cloudwatch_log_group.this.name == "/aws/lambda/life-dua-skill"
    error_message = "log group name and 30 day retention"
  }
  assert {
    condition     = jsondecode(aws_iam_role_policy.lambda_logs.policy).Statement[0].Resource == "arn:aws:logs:us-east-1:111111111111:log-group:/aws/lambda/life-dua-skill:*"
    error_message = "lambda may only write to its own log group"
  }
}

run "budget" {
  command = apply

  assert {
    condition = alltrue([
      aws_budgets_budget.monthly.name == "life-dua-monthly",
      aws_budgets_budget.monthly.limit_amount == "5",
      aws_budgets_budget.monthly.limit_unit == "USD",
      aws_budgets_budget.monthly.time_unit == "MONTHLY",
      aws_budgets_budget.monthly.budget_type == "COST",
    ])
    error_message = "budget is 5 USD per month"
  }
  assert {
    condition = toset([for n in aws_budgets_budget.monthly.notification : n.notification_type]) == toset(["ACTUAL", "FORECASTED"]) && alltrue([
      for n in aws_budgets_budget.monthly.notification : n.threshold == 100 && n.threshold_type == "PERCENTAGE"
    ])
    error_message = "email at 100% actual and 100% forecasted"
  }
}
