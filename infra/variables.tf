variable "region" {
  description = "Cairo by default: the nearest African region to Morocco in our measures (108 to 110 ms)."
  type        = string
  default     = "af-north-1"
}

variable "flavor" {
  description = "2 vCPU and 2 GB. Check the stock in the region first."
  type        = string
  default     = "t7.large.1"
}

variable "key_pair" {
  description = "Name of an SSH key pair that already exists in the region."
  type        = string
}

variable "admin_cidr" {
  description = "The only address that may open SSH, for example 203.0.113.7/32."
  type        = string

  validation {
    condition     = can(cidrhost(var.admin_cidr, 0)) && var.admin_cidr != "0.0.0.0/0"
    error_message = "Give one address or a small network, never 0.0.0.0/0."
  }
}

variable "backup_bucket" {
  description = "Name of the OBS bucket for the copies of the database. It must be unique in the world."
  type        = string
}

variable "domain" {
  description = "Your own domain, if you have one. Empty: a free sslip.io name."
  type        = string
  default     = ""
}

variable "bandwidth_mbit" {
  type    = number
  default = 10
}

variable "managed_data" {
  description = "true: RDS for MySQL, for a network of schools. false: SQLite, for one school."
  type        = bool
  default     = false
}

variable "data_password" {
  description = "Password of the database. Give it with TF_VAR_data_password, never in a file."
  type        = string
  default     = ""
  sensitive   = true

  validation {
    condition     = var.data_password == "" || can(regex("^[A-Za-z0-9_-]{16,32}$", var.data_password))
    error_message = "16 to 32 letters, digits, hyphens or underscores. Huawei Cloud also wants a capital, a small letter, a digit and a sign."
  }
}

variable "mysql_flavor" {
  description = "Empty: the first single MySQL 8.0 flavor of the region. Read its price in the plan before you say yes."
  type        = string
  default     = ""
}
