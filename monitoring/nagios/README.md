# Nagios Core Monitoring for ImageForge

## Access Instructions
1. Ensure the `nagios` service is running via `docker compose ps`.
2. Open `http://<EC2_PUBLIC_IP>:8080` (restricted to `admin_cidr` in Terraform Security Group).
3. Sign in with the credentials configured in `.env`:
   - Username: `NAGIOSADMIN_USER` (default: `nagiosadmin`)
   - Password: `NAGIOSADMIN_PASS` (default in `.env.example`: `changeme_nagios_password`)

## Monitored Targets
- **ec2-host**: CPU load (`2.0`/`4.0`), Memory usage (`80%`/`90%`), Root disk free space (`20%`/`10%`).
- **imageforge-frontend**: Container TCP & HTTP `200` on `:8080`.
- **imageforge-backend**: Container TCP & `/api/health` JSON check (`status == "ok"` & MongoDB connectivity).
- **imageforge-mongodb**: Container TCP availability on `:27017`.
