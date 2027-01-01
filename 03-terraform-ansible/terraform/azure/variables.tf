variable "location" {
  description = "Azure region to create the server in"
  type        = string
  default     = "uksouth" # Change to one close to you, e.g. southafricanorth
}

variable "project_name" {
  description = "Name used for tags and resource names"
  type        = string
  default     = "sre-lab"
}

variable "vm_size" {
  description = "VM size. Standard_B1s is free-tier eligible for new accounts."
  type        = string
  default     = "Standard_B1s"
}

variable "admin_username" {
  description = "Linux user created on the VM"
  type        = string
  default     = "azureuser"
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
