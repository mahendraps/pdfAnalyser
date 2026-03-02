# EC2 Tunnel Reliability Runbook

This project uses a local SSH tunnel:

- Local: `127.0.0.1:8000`
- Remote: `ec2-user@<EC2_PUBLIC_DNS_OR_IP>:22` forwarding to `127.0.0.1:80` on EC2

The tunnel target is resolved dynamically from EC2 metadata (instance name/ID), so you do **not** need to hardcode a public IP.

To keep the tunnel resilient, use `manage-ec2-tunnel.ps1` instead of manual `ssh -L`.

## Single source of tunnel configuration

File: `ec2-tunnel.config.json`

Default values:

- `InstanceName`: `pdf-analyser-instance`
- `InstanceId`: `i-0f477bdf58aa0e373`
- `Region`: `ap-south-2`
- `UserName`: `ec2-user`
- `KeyPath`: `pdfAnalyserRSA_keyPair.pem`

> The script prefers `InstanceId` when both are set. Keep `InstanceId` set to avoid ambiguity.

## Commands

From `C:\julio_GenAI\062-pdf-app_aws`:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage-ec2-tunnel.ps1 start
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage-ec2-tunnel.ps1 status
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage-ec2-tunnel.ps1 stop
```

Resolve and print current EC2 host (via AWS CLI):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage-ec2-tunnel.ps1 resolve
```

Manual host override (only if needed):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\manage-ec2-tunnel.ps1 start -HostName <TEMP_HOST_OR_IP>
```

## Prerequisites

1. AWS CLI is installed (`aws --version`).
2. AWS credentials/profile are configured with permission to call `ec2:DescribeInstances`.
3. EC2 security group allows SSH (`22`) from your current public IP.

## Health checks

```powershell
curl.exe -sS --max-time 8 http://127.0.0.1:8000/
curl.exe -s -o NUL -w "http=%{http_code}\n" http://localhost:3000/backend-api/pdfs/all
```

## Logs

Manager + SSH logs:

- `.tunnel-state\tunnel.log`
- `.tunnel-state\ssh.stderr.log`
- `.tunnel-state\ssh.stdout.log`

## Required AWS networking (must be correct)

If tunnel keeps dropping with timeout, this is usually AWS/network reachability, not app code:

1. EC2 instance `i-0f477bdf58aa0e373` is **running**.
2. Security Group inbound has:
   - SSH `22` from your current public IP
   - HTTP `80` as needed
3. NACL/route tables allow return traffic.
4. Your local network/firewall allows outbound SSH `22`.

If SSH is unreachable, auto-reconnect cannot recover until reachability is restored.
