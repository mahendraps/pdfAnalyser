# PDF Application Startup Guide

This guide provides step-by-step instructions to start the PDF application from scratch, including setting up the EC2 backend and frontend.

## Prerequisites

- Python 3.10+ installed on your machine
- Node.js and npm installed
- AWS CLI configured (for EC2 operations)
- SSH key pair for EC2 access
- Access to the project files in `c:\julio_GenAI\062-pdf-app_aws`

## Step 1: Establish EC2 Tunnel Connection

### 1.1 Start the SSH Tunnel
Open a command prompt and navigate to the project directory:

```bash
cd c:\julio_GenAI\062-pdf-app_aws
```

Start the SSH tunnel to connect to the EC2 instance:

```bash
ssh -N -L 8000:127.0.0.1:80 ec2-user@18.60.112.61 -i pdfAnalyserRSA_keyPair.pem
```

**What this does:**
- Creates an SSH tunnel from your local port 8000 to the EC2 instance
- Allows access to services running on the EC2 instance
- Keep this terminal window open (don't close it)

**Expected output:**
```bash
The authenticity of host '18.60.112.61 (18.60.112.61)' can't be established.
ED25519 key fingerprint is SHA256:tgg8HoFkw1km2xCqmCkSD8XecAiRSWiaGwqcNBHth2g.
Are you sure you want to continue connecting (yes/no/[fingerprint])? yes
Warning: Permanently added '18.60.112.61' (ED25519) to the list of known hosts.
```

### 1.2 Handling Dynamic IP Addresses

**Important Note**: EC2 instances change their public IP address when stopped/started. This application provides tools to handle this:

#### Option 1: Use Elastic IP (Recommended)
An Elastic IP address is a static IP that remains constant even when the instance is rebooted.

**To assign an Elastic IP:**
```bash
# Run this PowerShell script to assign an Elastic IP
.\manage-ec2-ip.ps1 -AssignElasticIp -UpdateConfig
```

**Benefits of Elastic IP:**
- Static IP address that never changes
- No need to update configuration after reboots
- Professional setup for production use

#### Option 2: Automatic IP Detection
Use the IP detection script to automatically update configuration when IP changes:

```bash
# Check current IP and update configuration
.\detect-ip-change.ps1 -AutoUpdate

# Monitor IP changes continuously (run in background)
.\detect-ip-change.ps1 -Monitor -AutoUpdate -CheckInterval 30
```

#### Option 3: Manual IP Update
If you know the new IP address, update it manually:

```bash
# Update configuration with new IP
.\manage-ec2-ip.ps1 -UpdateConfig
```

**Configuration Files Updated:**
- `ec2-tunnel.config.json` - Tunnel configuration
- `STARTUP_GUIDE.md` - This documentation
- `manage-ec2-tunnel.ps1` - Tunnel management script
- `manage-ec2-ip.ps1` - IP management script

## Step 2: Start the Backend Server

### 2.1 Navigate to Backend Directory
Open a **new** command prompt window and navigate to the backend:

```bash
cd c:\julio_GenAI\062-pdf-app_aws\062-multimodal-LC1-backend
```

### 2.2 Install Backend Dependencies
Install the required Python packages:

```bash
pip install PyMuPDF langchain-chroma langchain-openai langchain-unstructured langchain
```

**Expected output:**
```
Collecting PyMuPDF
  Downloading pymupdf-1.27.1-cp310-abi3-win_amd64.whl (19.2 MB)
Installing collected packages: PyMuPDF
Successfully installed PyMuPDF-1.27.1
```

### 2.3 Start the Backend Server
Start the FastAPI backend server:

```bash
python -m uvicorn main:app --host 127.0.0.1 --port 8001
```

**Expected output:**
```
INFO:     Started server process [12345]
INFO:     Waiting for application startup.
INFO:     Application startup complete.
INFO:     Uvicorn running on http://127.0.0.1:8001 (Press CTRL+C to quit)
```

**Keep this terminal window open** - this is your backend server.

## Step 3: Configure and Start the Frontend

### 3.1 Navigate to Frontend Directory
Open a **third** command prompt window and navigate to the frontend:

```bash
cd c:\julio_GenAI\062-pdf-app_aws\062-multimodal-LC1-frontend
```

### 3.2 Configure Environment Variables
Ensure the `.env.local` file contains the correct configuration:

```bash
# Check the current configuration
type .env.local
```

It should contain:
```
NEXT_PUBLIC_API_URL=http://127.0.0.1:8001
BACKEND_PROXY_TARGET=http://127.0.0.1:8001
```

If it doesn't exist or has different values, create/update it:

```bash
echo NEXT_PUBLIC_API_URL=http://127.0.0.1:8001 > .env.local
echo BACKEND_PROXY_TARGET=http://127.0.0.1:8001 >> .env.local
```

### 3.3 Install Frontend Dependencies
Install the required Node.js packages:

```bash
npm install
```

**Expected output:**
```
added 1234 packages in 45s
```

### 3.4 Start the Frontend Server
Start the Next.js frontend server:

```bash
npm run dev
```

**Expected output:**
```
> 049-pdfapp-frontendd@0.1.0 dev
> next dev

✓ Ready in 947ms
- Local:         http://localhost:3000
- Network:       http://192.168.68.103:3000
```

**Note**: If the network URL doesn't work, ensure the `.env.local` file includes the correct IP addresses in the `NEXT_ALLOWED_DEV_ORIGINS` variable.

## Step 4: Verify Everything is Working

### 4.1 Test Backend API
Open a web browser and navigate to:
```
http://127.0.0.1:8001/docs
```

You should see the FastAPI documentation page with available endpoints.

### 4.2 Test Frontend
Open a web browser and navigate to:
```
http://localhost:3000
```

You should see the PDF application interface.

### 4.3 Test PDF Upload and Q&A
1. Upload a PDF file through the frontend interface
2. Select the uploaded PDF
3. Ask a question using the "Ask" button
4. Wait for the AI response (processing takes 30-90 seconds)

## Troubleshooting

### Common Issues and Solutions

**Issue: "Port already in use" error**
- Solution: Make sure no other applications are using ports 8000, 8001, or 3000
- Check with: `netstat -ano | findstr :8001`

**Issue: "Module not found" errors**
- Solution: Reinstall dependencies
- Backend: `pip install PyMuPDF langchain-chroma langchain-openai langchain-unstructured langchain`
- Frontend: `npm install`

**Issue: SSH tunnel connection fails**
- Solution: Verify the SSH key file exists and has correct permissions
- Check: `ls -la pdfAnalyserRSA_keyPair.pem`

**Issue: Frontend can't connect to backend**
- Solution: Verify the `.env.local` file has correct URLs
- Check: Both should point to `http://127.0.0.1:8001`

**Issue: AI processing fails**
- Solution: Check if OpenAI API keys are configured in the backend
- The backend needs valid OpenAI credentials to process PDFs

**Issue: Proxy timeout errors ("Failed to fetch")**
- **Root Cause**: Long-running AI operations can exceed default proxy timeouts
- **Solution**: The application is configured with 5-minute timeouts for AI operations
- **If still experiencing timeouts**: 
  - Ensure stable internet connection
  - Check if backend is processing other requests
  - Try again after a short wait
  - Verify SSH tunnel is stable (check terminal for errors)

**Issue: Network access not working**
- **Root Cause**: Next.js restricts external access by default
- **Solution**: The `.env.local` file includes `NEXT_ALLOWED_DEV_ORIGINS` with your network IP
- **If IP changes**: Update the IP address in `.env.local` and restart the frontend server

### Required Files
Ensure these files exist in the project directory:
- `pdfAnalyserRSA_keyPair.pem` - SSH private key
- `062-multimodal-LC1-backend/` - Backend directory
- `062-multimodal-LC1-frontend/` - Frontend directory

## Summary of Running Services

After following these steps, you should have:

1. **SSH Tunnel** (Terminal 1): `ssh -N -L 8000:127.0.0.1:80 ec2-user@18.60.112.61`
2. **Backend Server** (Terminal 2): `python -m uvicorn main:app --host 127.0.0.1 --port 8001`
3. **Frontend Server** (Terminal 3): `npm run dev`

**Access URLs:**
- Frontend: http://localhost:3000
- Backend API: http://127.0.0.1:8001
- Backend API Docs: http://127.0.0.1:8001/docs

## Stopping the Application

To stop the application:
1. Close the frontend terminal (Ctrl+C)
2. Close the backend terminal (Ctrl+C)
3. Close the SSH tunnel terminal (Ctrl+C)

## Starting Again

To restart the application, simply repeat Steps 1-3. The dependencies only need to be installed once.

## IP Management Tools

This application includes comprehensive tools to handle EC2 instance IP address changes:

### Available Scripts

#### 1. `manage-ec2-ip.ps1` - IP Management
```bash
# Show current IP addresses
.\manage-ec2-ip.ps1 -ShowCurrentIp

# Assign a new Elastic IP (recommended for production)
.\manage-ec2-ip.ps1 -AssignElasticIp -UpdateConfig

# Release Elastic IP
.\manage-ec2-ip.ps1 -ReleaseElasticIp

# Update configuration files with current IP
.\manage-ec2-ip.ps1 -UpdateConfig
```

#### 2. `detect-ip-change.ps1` - IP Monitoring
```bash
# Check current IP and update if changed
.\detect-ip-change.ps1 -AutoUpdate

# Monitor IP changes continuously (run in background)
.\detect-ip-change.ps1 -Monitor -AutoUpdate -CheckInterval 30

# Check IP every 10 seconds and auto-update
.\detect-ip-change.ps1 -Monitor -AutoUpdate -CheckInterval 10
```

### Best Practices for IP Management

#### For Development (Frequent Reboots)
1. Use `detect-ip-change.ps1` in monitor mode during development
2. Run it in a separate terminal window
3. It will automatically update configuration when IP changes

#### For Production (Stable Setup)
1. Assign an Elastic IP using `manage-ec2-ip.ps1 -AssignElasticIp`
2. Elastic IPs provide static addresses that never change
3. No need to update configuration after reboots

#### For Occasional Use
1. Check IP manually after each reboot: `manage-ec2-ip.ps1 -ShowCurrentIp`
2. Update configuration if needed: `manage-ec2-ip.ps1 -UpdateConfig`

### Required Permissions

Ensure your AWS CLI user has these EC2 permissions:
- `ec2:DescribeInstances`
- `ec2:AllocateAddress`
- `ec2:AssociateAddress`
- `ec2:DisassociateAddress`
- `ec2:ReleaseAddress`
- `ec2:DescribeAddresses`

### Configuration Files Managed

The IP management tools automatically update these files when IP changes:
- `ec2-tunnel.config.json` - SSH tunnel configuration
- `STARTUP_GUIDE.md` - This documentation
- `manage-ec2-tunnel.ps1` - Tunnel management script
- `manage-ec2-ip.ps1` - IP management script

### Troubleshooting IP Issues

**Issue: Instance has no public IP**
- Check if instance is running
- Verify instance has a public IP assigned in AWS console
- Consider using Elastic IP for reliability

**Issue: IP detection script fails**
- Verify AWS CLI is configured: `aws configure`
- Check IAM permissions for EC2 operations
- Ensure instance ID is correct

**Issue: Configuration files not updating**
- Check file permissions in project directory
- Verify scripts have execution permissions
- Check PowerShell execution policy: `Get-ExecutionPolicy`
