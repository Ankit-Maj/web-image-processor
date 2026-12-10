variable "aws_region" {
  description = "AWS region to deploy ImageForge"
  type        = string
  default     = "us-east-1"
}

variable "project_name" {
  description = "Project prefix for resource naming and tags"
  type        = string
  default     = "imageforge"
}

variable "instance_type" {
  description = "EC2 instance type (t3.small recommended for Sharp + MongoDB + Nagios)"
  type        = string
  default     = "t3.small"
}

variable "ssh_public_key" {
  description = "SSH public key string for EC2 key pair access"
  type        = string
}

variable "admin_cidr" {
  description = "Administrator IP/CIDR allowed for SSH (22) and Nagios (8080)"
  type        = string
}

variable "app_port" {
  description = "Public HTTP port for ImageForge web interface"
  type        = number
  default     = 80
}

variable "nagios_port" {
  description = "Restricted port for Nagios monitoring Web UI"
  type        = number
  default     = 8080
}

variable "allocate_eip" {
  description = "Whether to attach a static Elastic IP to the EC2 instance"
  type        = bool
  default     = true
}
