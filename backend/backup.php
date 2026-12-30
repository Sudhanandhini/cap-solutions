<?php
if (PHP_SAPI !== "cli") {
    exit();
}
umask(0077);
if ($local = getenv("LOCALAPPDATA")) {
    $logDir = $local . "/CAP Solutions";
    if (is_dir($logDir)) {
        ini_set("log_errors", "1");
        ini_set("error_log", "$logDir/backup-errors.log");
    }
}
// Backup jobs always use the same database as the demo admin panel.
putenv("CAP_DEMO=1");
require __DIR__ . "/db.php";
require __DIR__ . "/backups.php";
if (in_array("--sync-only", $argv, true)) {
    $copied = syncSavedBackups(privateDirectory("backups"));
    echo $copied ? "Verified OneDrive folder copies for $name\n" : "OneDrive copy pending for $name\n";
    exit($copied ? 0 : 1);
}
$complete = saveBackup(
    privateDirectory("backups"),
    date("Y-m-d"),
    in_array("--scheduled", $argv, true),
);
echo "Verified inventory backup for $name\n";
if (!$complete) {
    fwrite(STDERR, "Local SQL saved. OneDrive copy pending. Check the work account and synced folder.\n");
    exit(1);
}
