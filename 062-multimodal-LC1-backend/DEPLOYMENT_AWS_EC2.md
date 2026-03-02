# AWS EC2 Deployment Runbook (Backend + PostgreSQL)

This runbook deploys the backend and database to the EC2 free-tier instance:

- Instance name: `pdf-analyser-instance`
- Instance ID: `i-0f477bdf58aa0e373`
- SSH users: `ec2-user` or `genaiuser`
- PEM key (local): `C:\julio_GenAI\062-pdf-app_aws\pdfAnalyserRSA_keyPair.pem`

---

## 1) Pre-checks (AWS console)

1. Verify the instance is running.
2. Security Group inbound rules:
   - `22/tcp` from **your public IP only**
   - `80/tcp` from `0.0.0.0/0`
   - `443/tcp` from `0.0.0.0/0` (optional, if SSL)
3. Do **not** expose `5432` publicly.
4. Attach an IAM role to EC2 with S3 permissions for your bucket.

Example least-privilege actions:
- `s3:ListBucket` on `arn:aws:s3:::mahendra-pdf-analyser-public-bucket-2026`
- `s3:GetObject`, `s3:PutObject`, `s3:DeleteObject` on `arn:aws:s3:::mahendra-pdf-analyser-public-bucket-2026/*`

---

## 2) Connect to EC2 from Windows

> Avoid hardcoding EC2 public IP. Resolve current host dynamically:

```bash
aws ec2 describe-instances --region ap-south-2 --instance-ids i-0f477bdf58aa0e373 \
  --query "Reservations[0].Instances[0].PublicDnsName" --output text
```

Use the resolved value as `<EC2_HOST>` in commands below.

```bash
ssh -i "C:\julio_GenAI\062-pdf-app_aws\pdfAnalyserRSA_keyPair.pem" ec2-user@<EC2_HOST>
```

If `ec2-user` is unavailable, use:

```bash
ssh -i "C:\julio_GenAI\062-pdf-app_aws\pdfAnalyserRSA_keyPair.pem" genaiuser@<EC2_HOST>
```

---

## 3) Install system dependencies on EC2

> Commands below target Amazon Linux 2023 style environments.

```bash
sudo dnf update -y
sudo dnf install -y git nginx postgresql15 postgresql15-server postgresql15-contrib \
  gcc gcc-c++ make openssl-devel bzip2-devel libffi-devel zlib-devel

# Python 3.11 (install if missing)
sudo dnf install -y python3.11 python3.11-pip
python3.11 --version
```

Install Poetry (as app user):

```bash
curl -sSL https://install.python-poetry.org | python3.11 -
echo 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.bashrc
source ~/.bashrc
poetry --version
```

---

## 4) Prepare project on EC2

Create target path:

```bash
sudo mkdir -p /opt/pdf-analyser
sudo chown -R ec2-user:ec2-user /opt/pdf-analyser
```

Then either:

### Option A: clone from git
```bash
cd /opt/pdf-analyser
git clone <YOUR_REPO_URL> .
```

### Option B: copy from local machine
From local Windows shell:
```bash
scp -i "C:\julio_GenAI\062-pdf-app_aws\pdfAnalyserRSA_keyPair.pem" -r \
  "C:\julio_GenAI\062-pdf-app_aws\062-multimodal-LC1-backend" \
  ec2-user@<EC2_HOST>:/opt/pdf-analyser/
```

---

## 5) Setup PostgreSQL on EC2

Initialize and start:

```bash
sudo postgresql-setup --initdb
sudo systemctl enable postgresql
sudo systemctl start postgresql
```

Create DB and user:

```bash
sudo -u postgres psql <<'SQL'
CREATE USER pdfuser WITH PASSWORD 'pdfuser';
CREATE DATABASE mypdfdatabase OWNER pdfuser;
GRANT ALL PRIVILEGES ON DATABASE mypdfdatabase TO pdfuser;
SQL
```

---

## 6) Configure backend environment

```bash
cd /opt/pdf-analyser/062-multimodal-LC1-backend
cp .env.example .env
```

Edit `.env` and set at minimum:

```env
DATABASE_HOST=127.0.0.1
DATABASE_PORT=5432
DATABASE_NAME=mypdfdatabase
DATABASE_USER=pdfuser
DATABASE_PASSWORD=<strong-password>

# Keep empty when using IAM role
AWS_KEY=
AWS_SECRET=

AWS_REGION=ap-south-2
AWS_S3_BUCKET=mahendra-pdf-analyser-public-bucket-2026

OPENAI_API_KEY=<your-openai-key>
UNSTRUCTURED_API_KEY=<your-unstructured-key>

ALLOWED_ORIGINS=http://localhost:3000,http://<EC2_HOST>
```

Prefer hostname-based origin (or your stable frontend domain) instead of a volatile EC2 public IP.

---

## 7) Install python dependencies + run migrations

```bash
cd /opt/pdf-analyser/062-multimodal-LC1-backend
poetry env use python3.11
poetry install --no-interaction
poetry run alembic upgrade head
```

Quick local smoke test on EC2:

```bash
poetry run uvicorn main:app --host 0.0.0.0 --port 8000
```

Then from your local machine:

```bash
curl http://<EC2_HOST>:8000/
```

Stop test server after successful check.

---

## 8) Configure systemd service

Copy the provided service file:

```bash
sudo cp /opt/pdf-analyser/062-multimodal-LC1-backend/deploy/pdf-backend.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable pdf-backend
sudo systemctl start pdf-backend
sudo systemctl status pdf-backend --no-pager
```

Live logs:

```bash
journalctl -u pdf-backend -f
```

---

## 9) Configure Nginx reverse proxy

```bash
sudo cp /opt/pdf-analyser/062-multimodal-LC1-backend/deploy/nginx-pdf-analyser.conf /etc/nginx/conf.d/
sudo nginx -t
sudo systemctl enable nginx
sudo systemctl restart nginx
```

Test:

```bash
curl http://<EC2_HOST>/
```

---

## 10) Data migration (old DB -> EC2 DB)

If your old PostgreSQL is local or on another host, export and import:

On source machine:
```bash
pg_dump -h <source-host> -U <source-user> -d <source-db> -Fc -f pdf_backup.dump
```

Copy dump to EC2 and restore:
```bash
scp -i "C:\julio_GenAI\062-pdf-app_aws\pdfAnalyserRSA_keyPair.pem" pdf_backup.dump ec2-user@<EC2_HOST>:/tmp/
ssh -i "C:\julio_GenAI\062-pdf-app_aws\pdfAnalyserRSA_keyPair.pem" ec2-user@<EC2_HOST>
pg_restore -h 127.0.0.1 -U pdfuser -d mypdfdatabase --clean --if-exists /tmp/pdf_backup.dump
```

---

## 11) Final validation checklist

1. `GET /` responds through nginx.
2. `/pdfs/all` lists bucket files.
3. Upload endpoint works and writes S3 + DB row.
4. Update endpoint (`PUT /pdfs/{id}`) accepts partial payload.
5. `/pdfs/{id}/ask` works with OpenAI and Unstructured keys.
6. Reboot test:
   - `sudo reboot`
   - verify backend service is auto-started.

---

## 12) Common failure fixes

- **422 on PUT update**: fixed by `PDFUpdateRequest` (optional fields).
- **S3 credential errors on EC2**: ensure IAM role is attached and has bucket permissions.
- **OpenAI/Unstructured errors**: verify `.env` keys are set and loaded.
- **DB connection errors**: confirm `DATABASE_*` values and PostgreSQL service state.
- **CORS issues**: ensure frontend origin is listed in `ALLOWED_ORIGINS`.
