output "public_ip" {
  description = "Public IP address of the server"
  value       = azurerm_public_ip.web.ip_address
}

output "ssh_command" {
  description = "Copy and paste this to log in"
  value       = "ssh -i ${trimsuffix(var.public_key_path, ".pub")} ${var.admin_username}@${azurerm_public_ip.web.ip_address}"
}

output "website_url" {
  description = "Open this after running the Ansible playbook"
  value       = "http://${azurerm_public_ip.web.ip_address}"
}
