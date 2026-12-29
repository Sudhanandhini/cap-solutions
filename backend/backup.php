<?php
if (PHP_SAPI !== "cli") {
    exit();
}
umask(0077);
putenv("CAP_DEMO=" . (in_array("--demo", $argv, true) ? "1" : "0"));
require __DIR__ . "/db.php";
require __DIR__ . "/backups.php";
saveBackup(
    privateDirectory("backups"),
    date("Y-m-d"),
    in_array("--scheduled", $argv, true),
);
echo "Verified inventory backup for $name\n";
