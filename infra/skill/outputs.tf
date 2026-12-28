output "function_name" {
  value = aws_lambda_function.this.function_name
}

output "live_alias_arn" {
  description = "Goes in the skill endpoint; yarn manifest builds the same ARN."
  value       = aws_lambda_alias.live.arn
}
