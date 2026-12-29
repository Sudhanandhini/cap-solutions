<?php
if (PHP_SAPI !== "cli") {
    exit();
}
define("CAP_SETUP", true);
require __DIR__ . "/db.php";
$schema = file_get_contents(__DIR__ . "/schema.sql");
if (!$schema) {
    throw new RuntimeException("Cannot read backend/schema.sql");
}
$db->exec($schema);
require __DIR__ . "/barcodes.php";
initializeLabels();
foreach (["labels", "products", "movements"] as $table) {
    if (!query("SHOW COLUMNS FROM `$table` LIKE 'deleted_by'")->fetch()) {
        query("ALTER TABLE `$table` ADD deleted_by VARCHAR(120) NULL");
    }
    if (!query("SHOW COLUMNS FROM `$table` LIKE 'deleted_at'")->fetch()) {
        query("ALTER TABLE `$table` ADD deleted_at TIMESTAMP NULL DEFAULT NULL");
    }
}
if (!query("SHOW COLUMNS FROM movements LIKE 'deleted_with'")->fetch()) {
    query("ALTER TABLE movements ADD deleted_with INT NULL");
}
if (query("SELECT id FROM users LIMIT 1")->fetch()) {
    exit();
}
$password = getenv("ADMIN_PASSWORD");
$email = getenv("ADMIN_EMAIL") ?: null;
if (strlen($password) < 8 || ($email && !filter_var($email, FILTER_VALIDATE_EMAIL))) {
    fwrite(STDERR, "Set ADMIN_PASSWORD (8+ characters) and optionally a valid ADMIN_EMAIL.\n");
    exit(1);
}
$db->beginTransaction();
query(
    "INSERT INTO users(name,email,password,role) VALUES(?,?,?,'Super Admin')",
    "CapSolution",
    $email,
    password_hash($password, PASSWORD_DEFAULT),
);
$uid = $db->lastInsertId();
if ($demo) {
    require __DIR__ . "/demo.php";
    seedDemoInventory($uid);
    archiveBarcodes($newLabels);
}
$db->commit();
echo "Ready: $name\n";
