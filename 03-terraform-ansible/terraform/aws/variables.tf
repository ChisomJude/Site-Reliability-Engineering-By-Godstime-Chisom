variable "region" {
  description = "AWS region to create the server in"
  type        = string
  default     = "eu-west-2" # London. Change to one close to you.
}

variable "project_name" {
  description = "Name used for tags and resource names"
  type        = string
  default     = "sre-lab"
}

variable "instance_type" {
  description = "EC2 size. t3.micro is free-tier eligible in most regions."
  type        = string
  default     = "t3.micro"
}

variable "public_key_path" {
  description = "Path to your SSH public key. Ansible uses the matching private key to log in."
  type        = string
  default     = "~/.ssh/sre-lab.pub"
}

variable "allowed_ssh_cidr" {
  description = "Who may SSH to the server. Leave empty to allow only your current public IP."
  type        = string
  default     = ""
}
