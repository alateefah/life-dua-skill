variable "github_oidc_sub" {
  description = "GitHub OIDC subject allowed to assume the deploy role."
  type        = string
  default     = "repo:alateefah/life-dua-skill:environment:production"
}

variable "create_oidc_provider" {
  description = "Set false when this account already has GitHub's OIDC provider (aws iam list-open-id-connect-providers)."
  type        = bool
  default     = true
}
