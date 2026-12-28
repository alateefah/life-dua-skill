variable "skill_id" {
  description = "Alexa skill allowed to invoke the function."
  type        = string
  default     = "amzn1.ask.skill.e4bf4c6d-4ed4-4bd4-a4f1-a8385c24ea2f"
}

variable "lambda_zip_path" {
  description = "Zip used only to create the function. Later code changes are deployed by GitHub Actions and ignored here."
  type        = string
  default     = "tests/fixtures/lambda.zip"
}

variable "budget_email" {
  description = "Where the 5 USD budget alert goes. Kept out of the repo."
  type        = string
  sensitive   = true
}
