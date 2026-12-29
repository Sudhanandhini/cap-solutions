<?php
if (PHP_SAPI !== "cli") {
    exit();
}
require __DIR__ . "/db.php";
query(
    "CREATE TABLE IF NOT EXISTS users (id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(120), email VARCHAR(190) UNIQUE, password VARCHAR(255), role VARCHAR(40)) ENGINE=InnoDB",
);
query(
    "CREATE TABLE IF NOT EXISTS labels(id INT AUTO_INCREMENT PRIMARY KEY, created TIMESTAMP DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB",
);
query(
    "CREATE TABLE IF NOT EXISTS products(cap VARCHAR(30) PRIMARY KEY, serial VARCHAR(150) UNIQUE, category VARCHAR(60), item_condition VARCHAR(20), name VARCHAR(180), location VARCHAR(150), price DECIMAL(12,2), tax DECIMAL(5,2), config JSON, received DATE, state VARCHAR(40)) ENGINE=InnoDB",
);
query(
    "CREATE TABLE IF NOT EXISTS movements(id INT AUTO_INCREMENT PRIMARY KEY, cap VARCHAR(30), kind VARCHAR(40), state VARCHAR(40), details JSON, worker INT, day DATE, FOREIGN KEY(cap) REFERENCES products(cap), FOREIGN KEY(worker) REFERENCES users(id)) ENGINE=InnoDB",
);
if (query("SELECT id FROM users LIMIT 1")->fetch()) {
    exit();
}
$password = $demo ? bin2hex(random_bytes(20)) : getenv("ADMIN_PASSWORD");
$email = $demo ? "demo@cap.example" : getenv("ADMIN_EMAIL");
if (strlen($password) < 10 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    fwrite(STDERR, "Set ADMIN_EMAIL and ADMIN_PASSWORD (10+ characters)\n");
    exit(1);
}
$db->beginTransaction();
query(
    "INSERT INTO users(name,email,password,role) VALUES(?,?,?,'Super Admin')",
    $demo ? "Arjun Kumar" : "Administrator",
    $email,
    password_hash($password, PASSWORD_DEFAULT),
);
$uid = $db->lastInsertId();
if ($demo) {
    mt_srand(42);
    $names = [
        "Dell Latitude 5420",
        'Dell 24" Monitor',
        "HP EliteDesk 800",
        "Samsung 980 SSD",
        "Logitech M185",
        "SanDisk Ultra",
        "NVIDIA RTX 3060",
        "SanDisk Extreme",
    ];
    $pool = [];
    for ($i = 29; $i >= 0; $i--) {
        $date = date("Y-m-d", strtotime("-$i days"));
        $added = [
            18,
            24,
            20,
            31,
            26,
            38,
            28,
            22,
            30,
            32,
            24,
            40,
            29,
            26,
            33,
            42,
            36,
            29,
            23,
            34,
            41,
            32,
            25,
            38,
            46,
            35,
            28,
            37,
            43,
            34,
        ][29 - $i];
        for ($j = 0; $j < $added; $j++) {
            $k = $i === 0 && $j >= 29 ? [4, 3, 2, 1, 0][$j - 29] : false;
            if ($k === false) {
                $r = mt_rand(1, 100);
                foreach ([33, 53, 68, 78, 86, 92, 97, 100] as $k => $limit) {
                    if ($r <= $limit) {
                        break;
                    }
                }
            }
            $cap = label();
            addProduct(
                [
                    "cap" => $cap,
                    "serial" =>
                        "SN" . mt_rand(10000000, 99999999) . substr($cap, -3),
                    "category" => $categories[$k],
                    "condition" => $j % 3 ? "Fresh" : "Refurbished",
                    "name" => $names[$k],
                    "location" => "Main Store",
                    "price" => [
                        42500,
                        11500,
                        24200,
                        4200,
                        650,
                        550,
                        28000,
                        850,
                    ][$k],
                    "tax" => 18,
                    "config" =>
                        $k === 0 || $k === 2
                            ? [
                                "RAM" => "16 GB",
                                "SSD" => "512 GB",
                                "Processor" => "Intel Core i5",
                            ]
                            : [],
                ],
                $uid,
                $date,
            );
            $pool[] = $cap;
        }
        shuffle($pool);
        for ($j = 0; $j < round($added * 0.56) + (($i % 4) - 2); $j++) {
            $rental = $j % 3 === 0;
            $details = ["name" => "Sample Client", "company" => "Demo Systems"];
            if ($rental) {
                $details += [
                    "from" => $date,
                    "to" => date("Y-m-d", strtotime("$date +30 days")),
                ];
            }
            recordEvent(
                array_pop($pool),
                $rental ? "Rental" : "Sell",
                $rental ? "Rented" : "Sold",
                $details,
                $uid,
                $date,
            );
        }
    }
}
$db->commit();
echo "Ready: $name\n";
