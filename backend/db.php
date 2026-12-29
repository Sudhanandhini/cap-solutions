<?php
date_default_timezone_set("Asia/Kolkata");
$demo =
    getenv("CAP_DEMO") === "1" &&
    in_array(PHP_SAPI, ["cli", "cli-server"], true);
$name = $demo ? "cap_solutions_demo" : (getenv("DB_NAME") ?: "cap_solutions");
if (!preg_match('/^\w+$/D', $name)) {
    throw new Exception("Invalid database name");
}
$db = new PDO(
    "mysql:host=" . (getenv("DB_HOST") ?: "127.0.0.1") . ";charset=utf8mb4",
    getenv("DB_USER") ?: "root",
    getenv("DB_PASSWORD") ?: "",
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
if (PHP_SAPI === "cli") {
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
function label()
{
    global $db;
    query("INSERT INTO labels () VALUES ()");
    return "CAP-" . str_pad($db->lastInsertId(), 6, "0", STR_PAD_LEFT);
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
function addProduct($p, $uid, $day)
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
    $cap = trim($p["cap"] ?? "") ?: label();
    if (
        !preg_match('/^CAP-\d{6,}$/D', $cap) ||
        !query("SELECT id FROM labels WHERE id=?", substr($cap, 4))->fetch() ||
        $cap !== "CAP-" . str_pad((int) substr($cap, 4), 6, "0", STR_PAD_LEFT)
    ) {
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
