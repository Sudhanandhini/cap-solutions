<?php
date_default_timezone_set("Asia/Kolkata");
$demo =
    getenv("CAP_DEMO") === "1" &&
    in_array(PHP_SAPI, ["cli", "cli-server"], true);
$envPath = dirname(__DIR__) . "/.env";
$env = is_file($envPath)
    ? parse_ini_file($envPath, false, INI_SCANNER_RAW)
    : [];
$url =
    getenv("DATABASE_URL") ?:
    $env["DATABASE_URL"] ?? "mysql://root@127.0.0.1:3306/cap_solutions";
$connection = parse_url($url);
if (
    ($connection["scheme"] ?? "") !== "mysql" ||
    empty($connection["host"]) ||
    empty($connection["path"])
) {
    throw new RuntimeException("Invalid MySQL DATABASE_URL");
}
$host = getenv("DB_HOST") ?: $connection["host"];
$port = (int) (getenv("DB_PORT") ?: $connection["port"] ?? 3306);
$name = $demo
    ? "cap_solutions_demo"
    : (getenv("DB_NAME") ?:
    ltrim($connection["path"], "/"));
if (!preg_match('/^\w+$/D', $name)) {
    throw new Exception("Invalid database name");
}
$dbUser = getenv("DB_USER") ?: rawurldecode($connection["user"] ?? "root");
$dbPassword =
    getenv("DB_PASSWORD") !== false
        ? getenv("DB_PASSWORD")
        : rawurldecode($connection["pass"] ?? "");
$db = new PDO(
    "mysql:host=$host;port=$port;charset=utf8mb4",
    $dbUser,
    $dbPassword,
    [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ],
);
function query($sql, ...$args)
{
    global $db;
    $stmt = $db->prepare($sql);
    $stmt->execute($args);
    return $stmt;
}
if (PHP_SAPI === "cli" && defined("CAP_SETUP")) {
    query(
        "CREATE DATABASE IF NOT EXISTS `$name` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    );
}
query("USE `$name`");
$categories = [
    "Laptop",
    "Monitor",
    "CPU",
    "SSD",
    "Mouse",
    "Pendrive",
    "Graphic Card",
    "Memory Card",
];
$newLabels = [];
function label($manual = "")
{
    global $db, $newLabels;
    $code = strtoupper(trim($manual));
    if ($code !== "") {
        barcodeBars($code);
        query("INSERT INTO labels (code) VALUES (?)", $code);
    } else {
        do {
            query("INSERT INTO labels () VALUES ()");
            $id = $db->lastInsertId();
            $code = "CAP-" . str_pad($id, 6, "0", STR_PAD_LEFT);
            // A typed code may already occupy this automatic number.
            if (query("UPDATE IGNORE labels SET code=? WHERE id=?", $code, $id)->rowCount()) break;
            query("DELETE FROM labels WHERE id=? AND code IS NULL", $id);
        } while (true);
    }
    $newLabels[] = $code;
    return $code;
}
function recordEvent($cap, $type, $status, $details, $uid, $day)
{
    query(
        "INSERT INTO movements(cap,kind,state,details,worker,day) VALUES (?,?,?,?,?,?)",
        $cap,
        $type,
        $status,
        json_encode($details),
        $uid,
        $day,
    );
    query("UPDATE products SET state=? WHERE cap=?", $status, $cap);
}
function validateProduct($p)
{
    global $categories;
    foreach (
        ["serial", "category", "condition", "name", "location", "price", "tax"]
        as $key
    ) {
        if (!isset($p[$key]) || trim($p[$key]) === "") {
            throw new DomainException("Missing $key");
        }
    }
    if (
        !in_array($p["category"], $categories, true) ||
        !in_array($p["condition"], ["Fresh", "Refurbished"], true)
    ) {
        throw new DomainException("Invalid category or condition");
    }
    if (
        !is_numeric($p["price"]) ||
        $p["price"] < 0 ||
        $p["price"] > 999999999 ||
        !is_numeric($p["tax"]) ||
        $p["tax"] < 0 ||
        $p["tax"] > 100
    ) {
        throw new DomainException("Invalid price or tax rate");
    }
}
function addProduct($p, $uid, $day)
{
    validateProduct($p);
    $cap = strtoupper(trim($p["cap"] ?? ""));
    if ($cap === "") $cap = label();
    if (!query("SELECT id FROM labels WHERE code=? AND deleted_at IS NULL FOR UPDATE", $cap)->fetch()) {
        throw new DomainException("Generate the barcode before using it");
    }
    query(
        "INSERT INTO products(cap,serial,category,item_condition,name,location,price,tax,config,received) VALUES(?,?,?,?,?,?,?,?,?,?)",
        $cap,
        trim($p["serial"]),
        $p["category"],
        $p["condition"],
        trim($p["name"]),
        trim($p["location"]),
        $p["price"],
        $p["tax"],
        json_encode($p["config"] ?? []),
        $day,
    );
    recordEvent(
        $cap,
        $p["supplier"] ?? "" ? "Goods Receipt (GRN)" : "Stock In",
        "Stock on Hand",
        ["supplier" => $p["supplier"] ?? "", "location" => $p["location"]],
        $uid,
        $day,
    );
}
