# Frontend Migration Guide: Deploy to New EC2 Instance

## Overview
This guide will help you move your PDF analysis frontend from your current setup to a new EC2 instance with the domain `www.flowanalyser.com/documentAnalyser`.

## What You'll Need
- AWS account with EC2 access
- Domain name (flowanalyser.com) - either already owned or need to purchase
- Basic command line knowledge
- About 2-3 hours of time

## Phase 1: Setting Up the New Server (30 minutes)

### Step 1: Create the New EC2 Instance
1. **Log into AWS Console**
   - Go to https://aws.amazon.com/
   - Sign in to your AWS Management Console

2. **Launch New EC2 Instance**
   - Navigate to EC2 Dashboard
   - Click "Launch Instance"
   - Name your instance: `pdf-analyser-frontend-instance`

3. **Choose Amazon Machine Image (AMI)**
   - Select "Ubuntu Server 22.04 LTS" (free tier eligible)
   - This is a user-friendly Linux distribution

4. **Choose Instance Type**
   - Select `t3.medium` (2 vCPUs, 4 GB RAM)
   - This provides good performance for a web application
   - Estimated cost: ~$15-20/month

5. **Configure Instance**
   - Leave most settings as default
   - Under "Network settings", click "Edit"
   - Create a new security group named `pdf-frontend-sg`
   - Add these inbound rules:
     - SSH (port 22) - Source: Your IP only
     - HTTP (port 80) - Source: Anywhere
     - HTTPS (port 443) - Source: Anywhere

6. **Add Storage**
   - Keep default 8 GB General Purpose SSD (gp3)
   - This is sufficient for the frontend application

7. **Add Tags**
   - Add tag: Key=`Name`, Value=`pdf-analyser-frontend-instance`

8. **Configure Security Key**
   - Create a new key pair
   - Name it: `pdf-analyser-frontend-key`
   - Download the `.pem` file and store it securely

9. **Launch Instance**
   - Click "Launch Instance"
   - Wait 2-3 minutes for the instance to start

### Step 2: Connect to Your New Server
1. **Find Your Instance's Public IP**
   - In EC2 Dashboard, find your instance
   - Note the "IPv4 Public IP" (looks like 54.123.456.789)

2. **Connect via SSH**
   ```bash
   # Make sure your key file is secure
   chmod 400 pdf-analyser-frontend-key.pem
   
   # Connect to your server
   ssh -i pdf-analyser-frontend-key.pem ubuntu@YOUR_PUBLIC_IP
   ```

## Phase 2: Install Required Software (20 minutes)

### Step 3: Install Web Server and Tools
Once connected to your server, run these commands:

```bash
# Update the system
sudo apt update && sudo apt upgrade -y

# Install Node.js (for running your frontend)
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install Git (for downloading your code)
sudo apt install git -y

# Install Nginx (web server)
sudo apt install nginx -y

# Install PM2 (process manager)
sudo npm install -g pm2

# Verify installations
node --version
npm --version
git --version
```

## Phase 3: Domain Setup (30 minutes)

### Step 4: Configure Your Domain
1. **If you already own flowanalyser.com:**
   - Go to your domain registrar (GoDaddy, Namecheap, etc.)
   - Find DNS management settings
   - Add an "A record":
     - Host: `www`
     - Points to: `YOUR_EC2_PUBLIC_IP`
     - TTL: 1 hour

2. **If you need to buy the domain:**
   - Go to a domain registrar (GoDaddy, Namecheap, Google Domains)
   - Search for "flowanalyser.com"
   - Purchase the domain (~$10-15/year)

3. **Alternative: Use AWS Route 53**
   - In AWS Console, go to Route 53
   - Register new domain or manage existing
   - Create hosted zone for flowanalyser.com
   - Add A record pointing to your EC2 IP

### Step 5: Set Up SSL Certificate (Free!)
```bash
# Install Certbot for SSL certificates
sudo apt install certbot python3-certbot-nginx -y

# Get SSL certificate (replace with your actual domain)
sudo certbot --nginx -d flowanalyser.com -d www.flowanalyser.com

# This will automatically configure SSL for you!
```

## Phase 4: Deploy Your Frontend (40 minutes)

### Step 6: Get Your Frontend Code
```bash
# Navigate to web directory
cd /var/www

# Remove default files
sudo rm -rf html

# Create your app directory
sudo mkdir pdf-frontend
cd pdf-frontend

# Clone your repository (replace with your actual repo URL)
sudo git clone [YOUR_GITHUB_REPO_URL] .

# Set proper permissions
sudo chown -R ubuntu:ubuntu /var/www/pdf-frontend
```

### Step 7: Configure Your Application
```bash
# Install dependencies
npm install

# Create environment file
cp .env.local.example .env.local

# Edit the environment file
nano .env.local
```

In the `.env.local` file, update these settings:
```
NEXT_PUBLIC_API_URL=http://YOUR_BACKEND_EC2_IP:8001
# or if your backend has a domain:
NEXT_PUBLIC_API_URL=https://your-backend-domain.com
```

Press `Ctrl+X`, then `Y`, then `Enter` to save and exit.

### Step 8: Build and Start Your Application
```bash
# Build the application
npm run build

# Start the application
npm start

# Test it's working (in another terminal)
curl http://localhost:3000
```

### Step 9: Set Up Process Management
```bash
# Start with PM2 (process manager)
pm2 start npm --name "pdf-frontend" -- start

# Save PM2 configuration
pm2 save

# Set up automatic startup
pm2 startup
# Follow the instructions it displays
```

## Phase 5: Configure Web Server (20 minutes)

### Step 10: Configure Nginx
```bash
# Create Nginx configuration
sudo nano /etc/nginx/sites-available/pdf-frontend
```

Paste this configuration:
```nginx
server {
    listen 80;
    server_name flowanalyser.com www.flowanalyser.com;
    
    # Redirect HTTP to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl;
    server_name flowanalyser.com www.flowanalyser.com;
    
    # SSL certificate paths (automatically created by Certbot)
    ssl_certificate /etc/letsencrypt/live/flowanalyser.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/flowanalyser.com/privkey.pem;
    
    # Security headers
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;
    add_header X-XSS-Protection "1; mode=block";
    
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
    
    # Serve static files efficiently
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

Save and exit (`Ctrl+X`, `Y`, `Enter`).

### Step 11: Enable the Configuration
```bash
# Enable the site
sudo ln -s /etc/nginx/sites-available/pdf-frontend /etc/nginx/sites-enabled/

# Test Nginx configuration
sudo nginx -t

# If successful, restart Nginx
sudo systemctl restart nginx

# Enable Nginx to start on boot
sudo systemctl enable nginx
```

## Phase 6: Configure Backend Access (15 minutes)

### Step 12: Update Backend CORS Settings
You need to tell your backend that requests from your new domain are allowed.

In your backend code (likely in `main.py`), find the CORS configuration and add your domain:

```python
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://flowanalyser.com",
        "https://www.flowanalyser.com",
        "http://localhost:3000"  # Keep this for local development
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

### Step 13: Update Frontend API Configuration
Make sure your frontend knows where to find the backend:

In your `.env.local` file, set:
```
NEXT_PUBLIC_API_URL=https://YOUR_BACKEND_DOMAIN_OR_IP
```

## Phase 7: Final Setup and Testing (20 minutes)

### Step 14: Set Up Automatic SSL Renewal
```bash
# Add automatic SSL renewal
sudo crontab -e
```

Add this line at the end:
```
0 12 * * * /usr/bin/certbot renew --quiet
```

Save and exit.

### Step 15: Test Your Website
1. **Wait 5-10 minutes** for DNS changes to propagate
2. **Visit your website**: https://www.flowanalyser.com
3. **Test functionality**:
   - Upload a PDF
   - Try the Q&A feature
   - Check that everything works as expected

### Step 16: Set Up Monitoring
```bash
# Install basic monitoring
sudo apt install htop -y

# Check your application status
pm2 status

# View logs
pm2 logs pdf-frontend
```

## Troubleshooting Common Issues

### Website Not Loading?
- Check your security group allows HTTP/HTTPS
- Verify DNS settings are correct
- Check Nginx status: `sudo systemctl status nginx`

### API Calls Failing?
- Verify backend CORS settings include your domain
- Check backend is running and accessible
- Test API directly: `curl https://your-backend.com/pdfs/all`

### SSL Certificate Issues?
- Check certificate status: `sudo certbot certificates`
- Renew if needed: `sudo certbot renew --force-renewal`

## Estimated Costs
- EC2 t3.medium: ~$15-20/month
- Domain name: ~$10-15/year
- SSL certificate: Free (Let's Encrypt)
- **Total: ~$20-25/month**

## Next Steps
1. **Set up backups** of your application
2. **Monitor performance** and scale if needed
3. **Consider adding a CDN** for faster loading
4. **Set up monitoring alerts** for uptime

## Quick Reference Commands

### Server Management
```bash
# Check server status
sudo systemctl status nginx
sudo systemctl status pm2

# View application logs
pm2 logs pdf-frontend

# Restart services
sudo systemctl restart nginx
pm2 restart pdf-frontend

# Check disk space
df -h

# Check memory usage
free -h
```

### SSL Management
```bash
# Check SSL certificate status
sudo certbot certificates

# Renew SSL certificate
sudo certbot renew

# Force SSL renewal
sudo certbot renew --force-renewal
```

### Application Management
```bash
# Navigate to app directory
cd /var/www/pdf-frontend

# Update application
git pull
npm run build
pm2 restart pdf-frontend

# Check application status
pm2 status
pm2 info pdf-frontend
```

This setup gives you a professional, secure, and scalable frontend deployment. The SSL certificate ensures all data is encrypted, and the reverse proxy setup provides good performance and security.