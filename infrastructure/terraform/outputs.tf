locals {
  effective_ip = var.allocate_eip ? aws_eip.imageforge_eip[0].public_ip : aws_instance.imageforge_host.public_ip
}

output "instance_id" {
  description = "EC2 instance ID"
  value       = aws_instance.imageforge_host.id
}

output "public_ip" {
  description = "Public IP address of the ImageForge server"
  value       = local.effective_ip
}

output "app_url" {
  description = "ImageForge Web UI URL"
  value       = "http://${local.effective_ip}:${var.app_port}"
}

output "nagios_url" {
  description = "Nagios Monitoring Web UI URL (restricted to admin_cidr)"
  value       = "http://${local.effective_ip}:${var.nagios_port}"
}

output "ssh_command" {
  description = "SSH command to connect to the host"
  value       = "ssh ubuntu@${local.effective_ip}"
}
