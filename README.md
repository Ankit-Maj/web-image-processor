# ImageForge — DevOps-Powered Web Image Processor

ImageForge is a lightweight, full-stack batch image processing workstation built on the MERN stack + Sharp, packaged with Docker Compose, provisioned on AWS EC2 with Terraform, configured with Ansible, and monitored by Nagios Core.

## Architecture

```
Browser (React + Vite)
        │
        ▼
Nginx Reverse Proxy (:80) ──► Express API (:5000)
                                    │
                                    ├──► MongoDB (:27017)  [Job & Image Metadata]
                                    └──► Bounded Worker Queue ──► Sharp ──► Local Volume (/app/storage)

Nagios Core (:8080) ──► Monitors EC2 host (CPU, RAM, Disk) + Frontend, Backend (/api/health), MongoDB
```

---

## Prerequisites

- **Local Development**: Node.js `>= 20`, npm `>= 10`, MongoDB (optional for local dev; backend falls back to in-memory store if MongoDB is not running).
- **Containerized Deployment**: Docker Engine + Docker Compose v2.
- **AWS Cloud Deployment**: Terraform `>= 1.5`, Ansible `>= 2.15`, AWS CLI configured (`aws configure` or IAM role), SSH key pair.

---

## 1. Local Development

### Backend
```bash
cd backend
npm install
npm test
npm run dev
```
The API listens on `http://localhost:5000`. Check `http://localhost:5000/api/health`.

### Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. Vite proxies `/api/*` requests to `http://localhost:5000`.

---

## 2. Docker Compose Deployment

1. Copy `.env.example` to `.env` and update secrets (especially `NAGIOSADMIN_PASS`):
   ```bash
   cp .env.example .env
   ```
2. Build and start all services (`mongodb`, `backend`, `frontend`, `nagios`):
   ```bash
   docker compose up -d --build
   ```
3. Verify container health:
   ```bash
   docker compose ps
   ```
4. Access:
   - **ImageForge Workstation**: `http://localhost` (or `http://localhost:${APP_PORT}`)
   - **Nagios Monitoring UI**: `http://localhost:8080`

---

## 3. AWS Provisioning with Terraform

1. Navigate to `infrastructure/terraform`:
   ```bash
   cd infrastructure/terraform
   cp terraform.tfvars.example terraform.tfvars
   ```
2. Edit `terraform.tfvars` with your `ssh_public_key` and `admin_cidr` (e.g., `YOUR_IP/32` to restrict SSH and Nagios access).
3. Initialize and apply:
   ```bash
   terraform init
   terraform plan
   terraform apply
   ```
4. Note the `public_ip`, `app_url`, and `nagios_url` outputs.

---

## 4. Server Configuration & Deployment with Ansible

1. Navigate to `infrastructure/ansible`:
   ```bash
   cd infrastructure/ansible
   cp inventory.ini.example inventory.ini
   ```
2. Update `inventory.ini` with the EC2 `public_ip` from Terraform and your private key path, and set `nagios_password`.
3. Run the playbook:
   ```bash
   ansible-playbook -i inventory.ini playbook.yml
   ```
   Ansible installs Docker & Compose, syncs the repository to `/opt/imageforge`, writes `.env`, builds & starts the containers, enables a `systemd` unit for reboot persistence, and verifies `/api/health` and Nagios HTTP status.

---

## 5. Nagios Monitoring Access

- URL: `http://<EC2_PUBLIC_IP>:8080` (accessible only from `admin_cidr`).
- Default username: `nagiosadmin` (configured via `NAGIOSADMIN_USER` in `.env`).
- Password: configured via `NAGIOSADMIN_PASS` in `.env`.
- See [monitoring/nagios/README.md](monitoring/nagios/README.md) for monitored hosts, services, and alert thresholds.

---

## 6. Environment Variable Reference

| Variable | Default | Description |
|---|---|---|
| `APP_PORT` | `80` | Host port mapped to Frontend Nginx |
| `PORT` | `5000` | Backend Express API port |
| `MONGODB_URI` | `mongodb://mongodb:27017/imageforge` | MongoDB connection string |
| `MAX_FILE_SIZE_MB` | `25` | Max upload size per image (MB) |
| `MAX_FILES_PER_UPLOAD` | `50` | Max images per upload request |
| `MAX_WORKERS` | `3` | Default concurrent Sharp workers |
| `NAGIOS_PORT` | `8080` | Host port mapped to Nagios Web UI |
| `NAGIOSADMIN_USER` | `nagiosadmin` | Nagios basic-auth username |
| `NAGIOSADMIN_PASS` | `changeme_nagios_password` | Nagios basic-auth password |

---

## 7. Troubleshooting

- **Backend shows `IN-MEMORY` in Top Bar**: MongoDB is not reachable at `MONGODB_URI`. In Docker Compose, check `docker compose logs mongodb`.
- **Upload rejected with 400**: Verify file extension is one of JPG, JPEG, PNG, WebP, TIFF, GIF, BMP and size is under `MAX_FILE_SIZE_MB`.
- **Nagios unreachable on EC2**: Confirm your current public IP matches `admin_cidr` in `terraform.tfvars`.

---

## 8. AWS Cleanup

To tear down all AWS resources and avoid ongoing charges:
```bash
cd infrastructure/terraform
terraform destroy
```
