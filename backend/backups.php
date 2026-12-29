<?php
// Paths are server configuration only. Each database has its own rotation and lock.
function privateDirectory($area)
{
    global $env, $name;
    $root = getenv("CAP_DATA_DIR") ?: $env["CAP_DATA_DIR"] ?? "";
    if (!$root && getenv("LOCALAPPDATA")) {
        $root = getenv("LOCALAPPDATA") . "/CAP Solutions";
    }
    if (!$root || !preg_match("~^(?:[a-zA-Z]:[\\\\/]|/)~", $root)) {
        throw new RuntimeException(
            "Set CAP_DATA_DIR to an absolute private directory",
        );
    }
    $path = "$root/$area/$name";
    if (!is_dir($path) && !@mkdir($path, 0700, true) && !is_dir($path)) {
        throw new RuntimeException("Cannot create private directory");
    }
    $path = realpath($path);
    foreach ([dirname(__DIR__), $_SERVER["DOCUMENT_ROOT"] ?? ""] as $base) {
        if (
            $base &&
            realpath($base) &&
            str_starts_with(
                strtolower($path . DIRECTORY_SEPARATOR),
                strtolower(realpath($base) . DIRECTORY_SEPARATOR),
            )
        ) {
            throw new RuntimeException(
                "Private directory must be outside the web root and application",
            );
        }
    }
    return $path;
}

function backupFiles($dir)
{
    $files = [];
    foreach (scandir($dir, SCANDIR_SORT_DESCENDING) as $file) {
        if (
            !preg_match(
                '/^inventory-(\d{4}-\d{2}-\d{2})\.sql$/D',
                $file,
                $matches,
            )
        ) {
            continue;
        }
        $path = "$dir/$file";
        if (is_file($path) && !is_link($path)) {
            $files[$matches[1]] = $path;
        }
    }
    return $files;
}

function backupListing($dir)
{
    global $name;
    clearstatcache();
    $files = [];
    foreach (backupFiles($dir) as $date => $file) {
        $files[] = [
            "date" => $date,
            "time" => date("H:i:s", filemtime($file)),
            "bytes" => filesize($file),
        ];
    }
    $lastRun = is_file("$dir/scheduled.txt")
        ? trim(file_get_contents("$dir/scheduled.txt"))
        : null;
    return [
        "database" => $name,
        "files" => $files,
        "lastScheduled" => $lastRun,
    ];
}

function runDatabaseDump($target)
{
    global $host, $port, $name, $dbUser, $dbPassword, $env;
    $exe = getenv("CAP_MYSQLDUMP") ?: $env["CAP_MYSQLDUMP"] ?? "";
    if (!$exe) {
        $exe =
            PHP_OS_FAMILY === "Windows"
                ? dirname(PHP_BINARY, 2) . "/mysql/bin/mysqldump.exe"
                : "/usr/bin/mysqldump";
    }
    $command = [
        $exe,
        "--no-defaults",
        "--protocol=TCP",
        "--host=$host",
        "--port=$port",
        "--user=$dbUser",
        "--single-transaction",
        "--quick",
        "--skip-lock-tables",
        "--skip-add-drop-table",
        "--hex-blob",
        "--default-character-set=utf8mb4",
        $name,
    ];
    // Pass the password only in the child environment, never in arguments or output.
    $childEnv = ["MYSQL_PWD" => $dbPassword];
    foreach (["SystemRoot", "PATH", "TEMP", "TMP"] as $key) {
        if (getenv($key)) {
            $childEnv[$key] = getenv($key);
        }
    }
    $proc = proc_open(
        $command,
        [
            0 => ["pipe", "r"],
            1 => ["file", $target, "wb"],
            2 => ["pipe", "w"],
        ],
        $pipes,
        null,
        $childEnv,
        ["bypass_shell" => true],
    );
    if (!is_resource($proc)) {
        throw new RuntimeException("Cannot start mysqldump");
    }
    fclose($pipes[0]);
    $message = stream_get_contents($pipes[2]);
    fclose($pipes[2]);
    if (proc_close($proc) !== 0) {
        throw new RuntimeException("Database dump failed: " . $message);
    }
}

function verifyDump($path)
{
    $stream = fopen($path, "rb");
    if (!$stream) {
        throw new RuntimeException("Cannot check the dump");
    }
    $tables = [];
    $complete = false;
    try {
        while (($line = fgets($stream, 65536)) !== false) {
            if (
                preg_match(
                    "/^CREATE TABLE `(users|labels|products|movements)` /",
                    $line,
                    $match,
                )
            ) {
                $tables[$match[1]] = true;
            }
            $complete = str_starts_with($line, "-- Dump completed on ");
        }
    } finally {
        fclose($stream);
    }
    if (count($tables) !== 4 || !$complete) {
        throw new RuntimeException("Incomplete inventory dump");
    }
}

function saveBackup($dir, $day, $scheduled = false)
{
    $lock = fopen("$dir/backup.lock", "c");
    if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) {
        throw new DomainException("A backup is already running.");
    }
    $temp = "$dir/" . bin2hex(random_bytes(16)) . ".part";
    try {
        runDatabaseDump($temp);
        verifyDump($temp);
        if (!rename($temp, "$dir/inventory-$day.sql")) {
            throw new RuntimeException("Cannot publish backup");
        }
        // Keep the newest seven successful dates, including today. Never prune on dump failure.
        foreach (array_slice(backupFiles($dir), 7) as $old) {
            if (!unlink($old)) {
                throw new RuntimeException("Cannot rotate backup");
            }
        }
        if (
            $scheduled &&
            file_put_contents(
                "$dir/scheduled.txt",
                date("Y-m-d H:i:s"),
                LOCK_EX,
            ) === false
        ) {
            throw new RuntimeException("Cannot record backup time");
        }
    } finally {
        if (is_file($temp)) {
            unlink($temp);
        }
        fclose($lock);
    }
}
