# Run once (right-click > Run with PowerShell): Clip Studio Autopilot starts by itself every time you log on.
# Remove it again with uninstall-startup.ps1.
$ErrorActionPreference = 'Stop'
$cmd = Join-Path $PSScriptRoot 'start-autopilot.cmd'
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -WindowStyle Hidden -Command `"& '$cmd'`""
$trigger = New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME"
$trigger.Delay = 'PT1M'   # give Windows a minute to settle (network, Claude login) before starting
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName 'ClipStudio Autopilot' -Action $action -Trigger $trigger -Settings $settings `
  -Description 'Clip Studio: idea -> clip -> QA -> post -> stats, dashboard at http://localhost:8787' -Force | Out-Null
Write-Host 'ตั้งค่าเรียบร้อย: Autopilot จะเริ่มเองทุกครั้งที่เข้าสู่ระบบ Windows (หลังเข้าเครื่อง 1 นาที)'
Write-Host 'เริ่มตอนนี้เลยไหม? กด Enter เพื่อเริ่ม หรือปิดหน้าต่างนี้'
Read-Host | Out-Null
Start-ScheduledTask -TaskName 'ClipStudio Autopilot'
