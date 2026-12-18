# Stop Clip Studio Autopilot from starting at log on.
Unregister-ScheduledTask -TaskName 'ClipStudio Autopilot' -Confirm:$false
Write-Host 'ยกเลิกการเริ่มอัตโนมัติแล้ว'
