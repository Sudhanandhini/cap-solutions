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

function backupFiles($dir, $prefix = "")
{
    $files = [];
    foreach (scandir($dir, SCANDIR_SORT_DESCENDING) as $file) {
        if (
            !preg_match(
                '/^' . preg_quote($prefix, '/') . 'inventory-(\d{4}-\d{2}-\d{2}(?:-(?:1300|2200|\d{6}))?)\.sql$/D',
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

function expiredBackups($files)
{
    $days = [];
    $expired = [];
    foreach ($files as $id => $path) {
        $days[substr($id, 0, 10)] = true;
        if (count($days) > 4) {
            $expired[$id] = $path;
        }
    }
    return $expired;
}

function oneDriveAccount()
{
    global $env, $name;
    if ($name !== "cap_solutions_demo") {
        return "";
    }
    return trim($env["CAP_ONEDRIVE_ACCOUNT"] ?? "");
}

function oneDriveFolder($account)
{
    if (PHP_OS_FAMILY !== "Windows") {
        return null;
    }
    $script = <<<'PS'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
Get-ItemProperty 'HKCU:\Software\Microsoft\OneDrive\Accounts\Business*' -ErrorAction SilentlyContinue |
    Select-Object UserEmail,UserFolder | ConvertTo-Json -Compress
PS;
    $process = proc_open(
        [getenv("SystemRoot") . "\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
            "-NoProfile", "-NonInteractive", "-Command", $script],
        [1 => ["pipe", "w"]], $pipes, null, null, ["bypass_shell" => true],
    );
    if (!$process) {
        return null;
    }
    $json = stream_get_contents($pipes[1]);
    fclose($pipes[1]);
    if (proc_close($process) !== 0) {
        return null;
    }
    $accounts = json_decode($json, true) ?: [];
    foreach (isset($accounts["UserFolder"]) ? [$accounts] : $accounts as $entry) {
        if (!empty($entry["UserFolder"]) && strcasecmp($account, $entry["UserEmail"] ?? "") === 0) {
            $folder = $entry["UserFolder"] . "/Backup Database/Cap-solution";
            if (is_dir($folder)) {
                return $folder;
            }
        }
    }
    return null;
}

function mirrorBackups($dir, $folder, $database, $rotate = true)
{
    $prefix = $database . "-";
    $sources = backupFiles($dir);
    $sources = array_diff_key($sources, expiredBackups($sources));
    if (!$sources) {
        throw new RuntimeException("No local SQL snapshots");
    }
    foreach ($sources as $source) {
        $target = "$folder/$prefix" . basename($source);
        $hash = hash_file("sha256", $source);
        if (!$hash || is_link($target)) {
            throw new RuntimeException("Cannot verify SQL backup");
        }
        if (is_file($target) && hash_file("sha256", $target) === $hash) {
            continue;
        }
        $temp = "$folder/" . bin2hex(random_bytes(16)) . ".part";
        try {
            if (!copy($source, $temp) || hash_file("sha256", $temp) !== $hash || !rename($temp, $target)) {
                throw new RuntimeException("Cannot publish verified OneDrive copy");
            }
        } finally {
            if (is_file($temp)) {
                unlink($temp);
            }
        }
    }
    if (!$rotate) {
        return;
    }
    foreach (expiredBackups(backupFiles($folder, $prefix)) as $old) {
        if (!unlink($old)) {
            throw new RuntimeException("Cannot rotate OneDrive backups");
        }
    }
}

function backupListing($dir)
{
    global $name;
    clearstatcache();
    $files = [];
    foreach (backupFiles($dir) as $id => $file) {
        $files[] = [
            "id" => $id,
            "date" => substr($id, 0, 10),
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
        "oneDrive" => oneDriveAccount()
            ? (is_file("$dir/onedrive.txt") ? trim(file_get_contents("$dir/onedrive.txt")) : "pending")
            : null,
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
        "--complete-insert",
        "--skip-extended-insert",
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

function backupRowCounts()
{
    $counts = [];
    $tables = query("SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'")->fetchAll(PDO::FETCH_COLUMN);
    foreach ($tables as $table) {
        $quoted = str_replace("`", "``", $table);
        $counts[$table] = (int) query("SELECT COUNT(*) FROM `$quoted`")->fetchColumn();
    }
    return $counts;
}

function verifyDump($path, $before)
{
    $stream = fopen($path, "rb");
    if (!$stream) {
        throw new RuntimeException("Cannot check the dump");
    }
    $tables = [];
    $complete = false;
    $lineStart = true;
    try {
        while (($line = fgets($stream, 65536)) !== false) {
            // A PDF may span many read buffers. Count only real SQL line starts.
            if ($lineStart && preg_match('/^(CREATE TABLE|INSERT INTO) `((?:[^`]|\x60\x60)+)` /', $line, $match)) {
                $table = str_replace("``", "`", $match[2]);
                if ($match[1] === "CREATE TABLE") {
                    $tables[$table] = 0;
                } elseif (isset($tables[$table])) {
                    $tables[$table]++;
                }
            }
            $complete = $lineStart && str_starts_with($line, "-- Dump completed on ");
            $lineStart = str_ends_with($line, "\n");
        }
    } finally {
        fclose($stream);
    }
    $required = ["users", "labels", "products", "movements", "barcode_pdfs"];
    if (!$complete || array_diff($required, array_keys($tables)) || array_diff_key($before, $tables)) {
        throw new RuntimeException("Incomplete inventory dump: " . filesize($path) .
            " bytes, " . count($tables) . " tables, completion marker " . (int) $complete);
    }
    foreach ($before as $table => $count) {
        if ($tables[$table] !== $count) {
            // Writes may have committed between the initial count and the snapshot.
            $after ??= backupRowCounts();
            if (!isset($after[$table]) || $tables[$table] < min($count, $after[$table])
                || $tables[$table] > max($count, $after[$table])) {
                throw new RuntimeException("Backup row count mismatch for $table");
            }
        }
    }
}

function syncOneDrive($dir, $account, $rotate = true)
{
    global $name;
    try {
        $folder = oneDriveFolder($account);
        if (!$folder) {
            throw new RuntimeException("OneDrive work account or synced folder unavailable");
        }
        mirrorBackups($dir, $folder, $name, $rotate);
        file_put_contents("$dir/onedrive.txt", date("Y-m-d H:i:s"), LOCK_EX);
        return true;
    } catch (Throwable $e) {
        error_log($e->getMessage());
        file_put_contents("$dir/onedrive.txt", "pending", LOCK_EX);
        return false;
    }
}

function backupLock($dir)
{
    $lock = fopen("$dir/backup.lock", "c");
    if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) {
        throw new DomainException("A backup is already running.");
    }
    return $lock;
}

function syncSavedBackups($dir)
{
    $account = oneDriveAccount();
    if (!$account || !backupFiles($dir)) {
        throw new DomainException("No configured OneDrive account or saved backups.");
    }
    $lock = backupLock($dir);
    try {
        return syncOneDrive($dir, $account);
    } finally {
        fclose($lock);
    }
}

function saveBackup($dir, $day, $scheduled = false)
{
    $lock = backupLock($dir);
    $temp = "$dir/" . bin2hex(random_bytes(16)) . ".part";
    try {
        $account = oneDriveAccount();
        $hour = (int) date("H");
        $slot = $scheduled && $hour >= 13 ? ($hour >= 22 ? "2200" : "1300") : date("His");
        $target = "$dir/inventory-$day-$slot.sql";
        // A scheduler retry after a sync failure must preserve the original snapshot.
        if ($scheduled && is_file($target)) {
            return !$account || syncOneDrive($dir, $account);
        }
        try {
            $before = backupRowCounts();
            runDatabaseDump($temp);
            verifyDump($temp, $before);
        } catch (Throwable $error) {
            // A failed dump must never replace a known good snapshot.
            if ($scheduled && $account && backupFiles($dir)) {
                syncOneDrive($dir, $account, false);
            }
            throw $error;
        }
        if (!rename($temp, $target)) {
            throw new RuntimeException("Cannot publish backup");
        }
        foreach (expiredBackups(backupFiles($dir)) as $old) {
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
        return !$account || syncOneDrive($dir, $account);
    } finally {
        if (is_file($temp)) {
            unlink($temp);
        }
        fclose($lock);
    }
}
