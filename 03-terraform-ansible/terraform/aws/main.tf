# ---------------------------------------------------------------------------
# DATA SOURCES: read information that already exists. Terraform creates nothing here.
# ---------------------------------------------------------------------------

# Your current public IP, so only you can SSH to the server.
data "http" "my_ip" {
  url = "https://checkip.amazonaws.com"
}

# The default VPC and subnets that every AWS account already has.
data "aws_vpc" "default" {
  default = true
}

# The newest Ubuntu 24.04 image published by Canonical (the company behind Ubuntu).
data "aws_ami" "ubuntu" {
  most_recent = true
  owners      = ["099720109477"] # Canonical

  filter {
    name   = "name"
    values = ["ubuntu/images/hvm-ssd-gp3/ubuntu-noble-24.04-amd64-server-*"]
  }
}

locals {
  ssh_cidr = var.allowed_ssh_cidr != "" ? var.allowed_ssh_cidr : "${chomp(data.http.my_ip.response_body)}/32"
}

# ---------------------------------------------------------------------------
# RESOURCES: things Terraform creates, updates and destroys.
# ---------------------------------------------------------------------------

# Upload your SSH public key so you (and Ansible) can log in.
resource "aws_key_pair" "lab" {
  key_name   = "${var.project_name}-key"
  public_key = file(pathexpand(var.public_key_path))
}

# Firewall: allow SSH from your IP only, and HTTP from anywhere.
resource "aws_security_group" "web" {
  name        = "${var.project_name}-web"
  description = "SSH from my IP, HTTP from anywhere"
  vpc_id      = data.aws_vpc.default.id

  ingress {
    description = "SSH"
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = [local.ssh_cidr]
  }

  ingress {
    description = "HTTP"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    description = "Allow all outbound (needed to install packages and pull Docker images)"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

# The server itself.
resource "aws_instance" "web" {
  ami                         = data.aws_ami.ubuntu.id
  instance_type               = var.instance_type
  key_name                    = aws_key_pair.lab.key_name
  vpc_security_group_ids      = [aws_security_group.web.id]
  associate_public_ip_address = true

  root_block_device {
    volume_size = 10
    volume_type = "gp3"
  }

  tags = {
    Name = "${var.project_name}-web"
  }
}

# Write an Ansible inventory file, so Ansible knows which server to configure.
# This is the "handover" from Terraform (build the server) to Ansible (configure it).
resource "local_file" "ansible_inventory" {
  filename        = "${path.module}/../../ansible/inventory.ini"
  file_permission = "0644"
  content = templatefile("${path.module}/../inventory.tftpl", {
    host             = aws_instance.web.public_ip
    user             = "ubuntu"
    private_key_path = trimsuffix(var.public_key_path, ".pub")
  })
}
