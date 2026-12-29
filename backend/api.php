<?php
header("Content-Type: application/json");
function respond($data)
{
    echo json_encode($data);
    exit();
}
function check($ok, $msg)
{
    if (!$ok) {
        throw new DomainException($msg);
    }
}
try {
    require __DIR__ . "/db.php";
    check(
        $_SERVER["REQUEST_METHOD"] === "POST" &&
            ($_SERVER["HTTP_X_CAP"] ?? "") === "1",
        "Invalid request",
    );
    session_name($demo ? "capdemo" : "capsession");
    session_start([
        "cookie_httponly" => true,
        "cookie_samesite" => "Strict",
        "cookie_secure" => !empty($_SERVER["HTTPS"]),
        "use_strict_mode" => true,
    ]);
    $p = json_decode(file_get_contents("php://input"), true);
    $action = $p["action"] ?? "";
    if ($action === "logout") {
        session_destroy();
        respond(["demo" => $demo]);
    }
    if ($action === "login") {
        $identifier = trim($p["login"] ?? $p["email"] ?? "");
        $u = query(
            "SELECT * FROM users WHERE email=? OR (role='Super Admin' AND name=?)",
            $identifier,
            $identifier,
        )->fetch();
        check(
            $u && password_verify($p["password"] ?? "", $u["password"]),
            "Incorrect username, email or password",
        );
        session_regenerate_id(true);
        $_SESSION["authenticated_id"] = $u["id"];
    }
    $uid = $_SESSION["authenticated_id"] ?? 0;
    $user = query(
        "SELECT id,name,email,role FROM users WHERE id=?",
        $uid,
    )->fetch();
    if (!$user) {
        respond(["demo" => $demo]);
    }
    $super = $user["role"] === "Super Admin";
    $today = date("Y-m-d");
    $db->beginTransaction();
    if ($action === "user") {
        check($super, "Super Admin access required");
        check(
            trim($p["name"]) &&
                filter_var($p["email"], FILTER_VALIDATE_EMAIL) &&
                strlen($p["password"]) >= 10,
            "Enter valid details and a password of 10+ characters",
        );
        query(
            "INSERT INTO users(name,email,password,role) VALUES(?,?,?,'Admin')",
            $p["name"],
            $p["email"],
            password_hash($p["password"], PASSWORD_DEFAULT),
        );
    }
    if ($action === "generate") {
        check($p["count"] >= 1 && $p["count"] <= 100, "Choose 1 to 100 labels");
        for ($i = 0; $i < (int) $p["count"]; $i++) {
            $generated[] = label();
        }
    }
    if ($action === "add") {
        check(
            count($p["rows"]) > 0 && count($p["rows"]) <= 2000,
            "Provide 1 to 2000 products",
        );
        foreach ($p["rows"] as $i => $row) {
            try {
                addProduct($row, $uid, $today);
            } catch (DomainException $e) {
                throw new DomainException(
                    "Product " . ($i + 1) . " · " . $e->getMessage(),
                );
            }
        }
    }
    if ($action === "move") {
        $cap = $p["cap"];
        $state = query(
            "SELECT state FROM products WHERE cap=? FOR UPDATE",
            $cap,
        )->fetchColumn();
        $kind = $p["kind"];
        $options = [
            "Stock on Hand" => [
                "Sell" => "Sold",
                "Rental" => "Rented",
                "Stock Out" => "Dispatched",
                "Asset Allocation" => "Allocated",
                "Asset Disposal" => "Disposed",
                "Repair / Service" => "Under Repair",
                "Purchase Return" => "Returned to Supplier",
                "Stock Transfer" => "Stock on Hand",
            ],
            "Sold" => ["Sales Return" => "Stock on Hand"],
            "Rented" => ["Rental Return" => "Stock on Hand"],
            "Allocated" => ["Stock In" => "Stock on Hand"],
            "Under Repair" => ["Stock In" => "Stock on Hand"],
            "Dispatched" => ["Stock In" => "Stock on Hand"],
        ];
        check(
            isset($options[$state][$kind]),
            "This action is unavailable for the current stock status",
        );
        $details = $p["details"];
        if (in_array($kind, ["Rental", "Sell"])) {
            foreach (["name", "email", "phone", "address", "company"] as $key) {
                check(trim($details[$key] ?? "") !== "", "Missing $key");
            }
            check(
                filter_var($details["email"], FILTER_VALIDATE_EMAIL),
                "Invalid email",
            );
            if ($kind === "Rental") {
                foreach (["from", "to"] as $key) {
                    check(
                        date("Y-m-d", strtotime($details[$key])) ===
                            $details[$key],
                        "Invalid date",
                    );
                }
                check(
                    $details["from"] <= $details["to"],
                    "End date precedes start date",
                );
            }
        } else {
            check(
                trim($details["reference"] ?? "") !== "",
                "Enter reference details",
            );
        }
        if ($kind === "Stock Transfer") {
            $details["previousLocation"] = query(
                "SELECT location FROM products WHERE cap=?",
                $cap,
            )->fetchColumn();
            check(
                $details["previousLocation"] !== trim($details["reference"]),
                "Select a different location",
            );
            query(
                "UPDATE products SET location=? WHERE cap=?",
                trim($details["reference"]),
                $cap,
            );
        }
        recordEvent(
            $cap,
            $kind,
            $options[$state][$kind],
            $details,
            $uid,
            $today,
        );
    }
    $db->commit();
    // Load products and their history from the same database snapshot.
    $db->beginTransaction();
    $products = query(
        "SELECT *, item_condition AS `condition` FROM products ORDER BY received DESC,cap DESC",
    )->fetchAll();
    foreach ($products as &$product) {
        $product["config"] = json_decode($product["config"]);
    }
    $events = query(
        "SELECT m.*,u.name AS admin FROM movements m JOIN users u ON u.id=m.worker ORDER BY m.id DESC",
    )->fetchAll();
    foreach ($events as &$event) {
        $event["details"] = json_decode($event["details"]);
    }
    $labels = query(
        "SELECT CONCAT('CAP-',LPAD(id,GREATEST(6,LENGTH(id)),'0')) AS cap FROM labels ORDER BY id DESC",
    )->fetchAll(PDO::FETCH_COLUMN);
    $users = $super
        ? query("SELECT id,name,email,role FROM users")->fetchAll()
        : [];
    $db->commit();
    respond(
        compact(
            "user",
            "products",
            "events",
            "labels",
            "users",
            "today",
            "categories",
            "demo",
        ) + ["generated" => $generated ?? []],
    );
} catch (Throwable $e) {
    if (isset($db) && $db->inTransaction()) {
        $db->rollBack();
    }
    if ($e instanceof DomainException) {
        respond(["error" => $e->getMessage()]);
    }
    error_log((string) $e);
    respond([
        "error" =>
            $e->getCode() === "23000"
                ? "Duplicate barcode, serial number or email. Nothing was saved."
                : "Unable to process request. Check server logs and field lengths.",
    ]);
}
