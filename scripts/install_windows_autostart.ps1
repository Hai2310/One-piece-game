# Optional Windows Administrator helper:
# Registers a Windows Scheduled Task that boots WSL2 + Grand Battle Grounds + Cloudflare Tunnel
# immediately at Windows startup (even BEFORE logging in at the Windows Lock Screen).
# Usage (Run PowerShell as Administrator):
#   powershell -ExecutionPolicy Bypass -File "\\wsl$\Ubuntu\home\mhai\One piece game\scripts\install_windows_autostart.ps1"

$ErrorActionPreference = "Stop"
$TaskName = "GrandLineDuel-WSL-Boot"
$Runner = "/home/mhai/.local/bin/grandline-boot-keepalive"

$Action = New-ScheduledTaskAction `
  -Execute "wsl.exe" `
  -Argument "-d Ubuntu -u mhai -- $Runner"

$TriggerStartup = New-ScheduledTaskTrigger -AtStartup
$TriggerLogon = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME

$Settings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -ExecutionTimeLimit ([TimeSpan]::Zero) `
  -RestartCount 999 `
  -RestartInterval (New-TimeSpan -Minutes 1) `
  -StartWhenAvailable `
  -MultipleInstances IgnoreNew

Register-ScheduledTask `
  -TaskName $TaskName `
  -Action $Action `
  -Trigger @($TriggerStartup, $TriggerLogon) `
  -Settings $Settings `
  -User $env:USERNAME `
  -RunLevel Highest `
  -Force

Start-ScheduledTask -TaskName $TaskName
Write-Host "[OK] Registered & started '$TaskName' (AtStartup + AtLogOn)." -ForegroundColor Green
