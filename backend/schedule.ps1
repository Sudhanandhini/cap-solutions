# Register once as the Windows account that runs the local app.
[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
$php = (Get-Command php.exe).Source
$script = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot 'backup.php')).Path
$account = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$principal = New-ScheduledTaskPrincipal -UserId $account -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 30) -ExecutionTimeLimit (New-TimeSpan -Hours 1)
$action = New-ScheduledTaskAction -Execute $php -Argument ('"' + $script + '" --scheduled --demo') -WorkingDirectory $PSScriptRoot
$triggers = foreach ($time in '13:00','22:00') {
    New-ScheduledTaskTrigger -Daily -At $time
}
Register-ScheduledTask -Force -TaskName 'CAP Solutions - Daily Demo Backup' -Description 'Back up cap_solutions_demo at 1 PM and 10 PM. Retain four backup dates and copy to OneDrive.' -Action $action -Trigger $triggers -Settings $settings -Principal $principal
$previous = Get-ScheduledTask -TaskPath '\' -TaskName 'CAP Solutions - Daily Inventory Backup' -ErrorAction SilentlyContinue
if ($previous -and $previous.Actions.Arguments -eq ('"' + $script + '" --scheduled')) {
    Disable-ScheduledTask -InputObject $previous
}
