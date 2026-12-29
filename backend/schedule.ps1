# Register once as the Windows account that runs the local app.
[CmdletBinding()]
param([switch]$IncludeDemo)
$ErrorActionPreference = 'Stop'
$php = (Get-Command php.exe).Source
$script = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot 'backup.php')).Path
$account = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$principal = New-ScheduledTaskPrincipal -UserId $account -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 30) -ExecutionTimeLimit (New-TimeSpan -Hours 1)
$jobs = @(@{Name='CAP Solutions - Daily Inventory Backup';Time='02:00';Args=''})
if ($IncludeDemo) {
    $jobs += @{Name='CAP Solutions - Daily Demo Backup';Time='02:05';Args=' --demo'}
}
foreach ($job in $jobs) {
    $action = New-ScheduledTaskAction -Execute $php -Argument ('"' + $script + '" --scheduled' + $job.Args) -WorkingDirectory $PSScriptRoot
    $trigger = New-ScheduledTaskTrigger -Daily -At $job.Time
    Register-ScheduledTask -TaskName $job.Name -Description 'Back up CAP Solutions inventory locally. Retain seven successful daily SQL snapshots.' -Action $action -Trigger $trigger -Settings $settings -Principal $principal
}
