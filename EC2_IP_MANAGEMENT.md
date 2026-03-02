# EC2 Dynamic IP Management

This document explains how to handle the dynamic IP addresses of EC2 instances that change on reboot, and provides automated solutions for managing these changes.

## Problem Statement

EC2 instances have dynamic public IP addresses that change when:
- Instance is stopped and started
- Instance is rebooted (in some cases)
- Instance is terminated and recreated

This causes issues with:
- SSH tunnel connections
- Application configuration
- Documentation references
- Development workflows

## Solutions Provided

### 1. Elastic IP Address (Recommended for Production)

**What it is**: A static IP address that remains constant even when the instance is stopped/started.

**Benefits**:
- Permanent IP address
- No configuration updates needed after reboots
- Professional setup for production environments
- Minimal downtime during instance restarts

**Cost**: Small hourly charge when not associated with a running instance

**Setup**:
```bash
# Assign Elastic IP to your instance
.\manage-ec2-ip.ps1 -AssignElasticIp -UpdateConfig
```

### 2. Automatic IP Detection and Update

**What it is**: Scripts that automatically detect IP changes and update configuration files.

**Benefits**:
- No manual intervention required
- Real-time configuration updates
- Multiple monitoring modes available
- Works with any IP address

**Setup**:
```bash
# One-time check and update
.\detect-ip-change.ps1 -AutoUpdate

# Continuous monitoring (run in background)
.\detect-ip-change.ps1 -Monitor -AutoUpdate -CheckInterval 30
```

### 3. Manual IP Management

**What it is**: Manual tools to check and update IP addresses when needed.

**Benefits**:
- Full control over when updates happen
- Simple to understand and use
- Good for occasional use cases

**Setup**:
```bash
# Check current IP
.\manage-ec2-ip.ps1 -ShowCurrentIp

# Update configuration with current IP
.\manage-ec2-ip.ps1 -UpdateConfig
```

## Available Tools

### `manage-ec2-ip.ps1` - IP Management Script

**Purpose**: Comprehensive IP management including Elastic IP operations.

**Usage**:
```bash
# Show help
.\manage-ec2-ip.ps1 -Help

# Check current IP addresses
.\manage-ec2-ip.ps1 -ShowCurrentIp

# Assign Elastic IP (recommended)
.\manage-ec2-ip.ps1 -AssignElasticIp -UpdateConfig

# Release Elastic IP
.\manage-ec2-ip.ps1 -ReleaseElasticIp

# Update configuration files with current IP
.\manage-ec2-ip.ps1 -UpdateConfig
```

**Features**:
- Checks if instance exists and is running
- Validates AWS CLI configuration
- Updates all relevant configuration files
- Provides detailed logging and error handling
- Supports custom instance IDs and configuration paths

### `detect-ip-change.ps1` - IP Monitoring Script

**Purpose**: Monitor IP changes and automatically update configuration.

**Usage**:
```bash
# Show help
.\detect-ip-change.ps1 -ShowHelp

# Check current IP and update if changed
.\detect-ip-change.ps1 -AutoUpdate

# Monitor IP changes continuously
.\detect-ip-change.ps1 -Monitor -AutoUpdate -CheckInterval 60

# Monitor with custom check interval
.\detect-ip-change.ps1 -Monitor -AutoUpdate -CheckInterval 30
```

**Features**:
- Real-time IP monitoring
- Automatic configuration updates
- Configurable check intervals
- Background monitoring capability
- Comprehensive error handling

## Configuration Files Managed

The IP management tools automatically update these files when IP changes:

### 1. `ec2-tunnel.config.json`
```json
{
  "ec2_instance_ip": "18.60.112.61",
  "ssh_key_path": "pdfAnalyserRSA_keyPair.pem",
  "ssh_user": "ec2-user",
  "local_port": 8000,
  "remote_port": 80
}
```

### 2. `STARTUP_GUIDE.md`
- Updates SSH tunnel commands
- Updates documentation references
- Maintains consistency across the guide

### 3. `manage-ec2-tunnel.ps1`
- Updates hardcoded IP addresses in tunnel management script
- Ensures consistency across management tools

### 4. `manage-ec2-ip.ps1`
- Updates instance IP references in IP management script
- Maintains self-consistency

## Best Practices

### For Development Environments

**Recommended Setup**:
1. Use `detect-ip-change.ps1` in monitor mode during active development
2. Run it in a separate terminal window
3. Set check interval to 30-60 seconds

**Example**:
```bash
# Start IP monitoring in background
Start-Process powershell -ArgumentList "-NoExit", "-Command", ".\detect-ip-change.ps1 -Monitor -AutoUpdate -CheckInterval 30"
```

**Workflow**:
1. Start IP monitoring script
2. Reboot EC2 instance when needed
3. Script automatically detects IP change and updates configuration
4. Restart application normally

### For Production Environments

**Recommended Setup**:
1. Assign an Elastic IP address to the instance
2. Use `manage-ec2-ip.ps1 -AssignElasticIp -UpdateConfig`
3. No further IP management needed

**Benefits**:
- Zero downtime during instance restarts
- No configuration updates required
- Professional, stable setup
- Minimal operational overhead

### For Occasional Use

**Recommended Setup**:
1. Check IP manually after each reboot
2. Update configuration if needed
3. Use simple manual commands

**Example Workflow**:
```bash
# After rebooting instance
.\manage-ec2-ip.ps1 -ShowCurrentIp
.\manage-ec2-ip.ps1 -UpdateConfig
# Restart application
```

## AWS Permissions Required

Ensure your AWS CLI user has these EC2 permissions:

```json
{
    "Version": "2012-10-17",
    "Statement": [
        {
            "Effect": "Allow",
            "Action": [
                "ec2:DescribeInstances",
                "ec2:DescribeAddresses",
                "ec2:AllocateAddress",
                "ec2:AssociateAddress",
                "ec2:DisassociateAddress",
                "ec2:ReleaseAddress"
            ],
            "Resource": "*"
        }
    ]
}
```

## Troubleshooting

### Common Issues

**Issue: AWS CLI not configured**
```bash
# Configure AWS CLI
aws configure
# Enter your Access Key ID, Secret Access Key, region, and output format
```

**Issue: Insufficient permissions**
```bash
# Check current permissions
aws iam get-user-policy --user-name your-username --policy-name your-policy
# Contact your AWS administrator to add required permissions
```

**Issue: Instance not found**
```bash
# Verify instance ID
aws ec2 describe-instances --instance-ids i-0f477bdf58aa0e373
# Check if instance is running
```

**Issue: Scripts not executing**
```bash
# Check PowerShell execution policy
Get-ExecutionPolicy
# Set execution policy if needed (requires admin)
Set-ExecutionPolicy RemoteSigned -Scope CurrentUser
```

**Issue: Configuration files not updating**
```bash
# Check file permissions
Get-Acl .\ec2-tunnel.config.json
# Ensure write permissions for your user
```

### Debug Mode

Enable verbose logging by adding `-Verbose` to any script:

```bash
.\manage-ec2-ip.ps1 -ShowCurrentIp -Verbose
.\detect-ip-change.ps1 -AutoUpdate -Verbose
```

## Integration with Application Startup

### Automatic IP Detection on Startup

You can integrate IP detection into your startup workflow:

```bash
# In your startup script or batch file
echo "Checking for IP changes..."
powershell -Command ".\detect-ip-change.ps1 -AutoUpdate"
echo "Starting application..."
# Continue with normal startup
```

### Pre-startup IP Verification

Add IP verification to your startup process:

```bash
# Check if IP has changed before starting
powershell -Command ".\manage-ec2-ip.ps1 -ShowCurrentIp"
# Verify the IP in ec2-tunnel.config.json matches
```

## Cost Considerations

### Elastic IP Costs
- **Free**: When associated with a running instance
- **Charged**: When not associated with a running instance (~$0.005/hour)
- **Recommendation**: Always associate Elastic IPs with running instances

### Monitoring Script Costs
- **Free**: No additional AWS costs
- **Resource Usage**: Minimal CPU and network usage
- **Recommendation**: Safe to run continuously

## Security Considerations

### Script Security
- Scripts validate instance existence before operations
- Error handling prevents partial updates
- Logging provides audit trail of changes

### AWS Security
- Use IAM roles with minimal required permissions
- Avoid storing AWS credentials in scripts
- Use AWS CLI configuration for credentials

### File Security
- Configuration files contain IP addresses (not sensitive)
- Scripts have execution permissions only
- No sensitive data stored in plain text

## Advanced Usage

### Custom Instance IDs

All scripts support custom instance IDs:

```bash
# Use with different instance
.\manage-ec2-ip.ps1 -InstanceId i-1234567890abcdef0 -ShowCurrentIp
.\detect-ip-change.ps1 -InstanceId i-1234567890abcdef0 -AutoUpdate
```

### Custom Configuration Paths

Specify custom configuration directory:

```bash
# Use with different project path
.\manage-ec2-ip.ps1 -ConfigPath "C:\my-project" -UpdateConfig
.\detect-ip-change.ps1 -ConfigPath "C:\my-project" -AutoUpdate
```

### Integration with CI/CD

For automated environments, integrate IP detection:

```yaml
# Example GitHub Actions workflow
- name: Check for IP changes
  run: |
    powershell -Command ".\detect-ip-change.ps1 -AutoUpdate"
- name: Start application
  run: |
    # Your application startup commands
```

## Support and Maintenance

### Regular Maintenance

1. **Weekly**: Check if Elastic IP is properly associated
2. **Monthly**: Review monitoring script logs for errors
3. **After major changes**: Verify all configuration files are updated

### Monitoring

Monitor these aspects:
- IP address stability
- Script execution success
- Configuration file consistency
- Application connectivity

### Updates

When updating the application:
1. Test IP management scripts with new configuration files
2. Update file paths in scripts if project structure changes
3. Verify all managed files are still being updated correctly

## Conclusion

This IP management system provides comprehensive solutions for handling dynamic EC2 IP addresses:

- **Elastic IP**: Best for production, zero maintenance
- **Automatic Detection**: Best for development, hands-off management
- **Manual Tools**: Best for occasional use, full control

Choose the solution that best fits your use case and operational requirements.