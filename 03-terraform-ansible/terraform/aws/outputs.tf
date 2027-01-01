output "public_ip" {
  description = "Public IP address of the server"
  value       = aws_instance.web.public_ip
}

output "ssh_command" {
  description = "Copy and paste this to log in"
  value       = "ssh -i ${trimsuffix(var.public_key_path, ".pub")} ubuntu@${aws_instance.web.public_ip}"
}

output "website_url" {
  description = "Open this after running the Ansible playbook"
  value       = "http://${aws_instance.web.public_ip}"
}
