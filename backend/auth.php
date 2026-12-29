<?php
// Limit repeated failures for this client, independently of session cookies.
function verifyLogin($identifier, $password)
{
    check(
        is_string($identifier) && is_string($password),
        "Invalid sign-in details",
    );
    $dir = privateDirectory("sign-in");
    $client = hash("sha256", $_SERVER["REMOTE_ADDR"] ?? "local");
    $file = fopen("$dir/$client.json", "c+");
    if (!$file || !flock($file, LOCK_EX)) {
        throw new RuntimeException("Sign-in state unavailable");
    }
    try {
        $attempts = json_decode(stream_get_contents($file), true) ?: [];
        $attempts = array_values(
            array_filter($attempts, fn($ts) => $ts > time() - 900),
        );
        if (count($attempts) >= 10) {
            http_response_code(429);
            header("Retry-After: " . max(1, $attempts[0] + 900 - time()));
            throw new DomainException(
                "Too many sign-in attempts. Try again in 15 minutes.",
            );
        }
        $identifier = trim($identifier);
        $user = query(
            "SELECT id, password FROM users WHERE email=? OR (role='Super Admin' AND name=?)",
            $identifier,
            $identifier,
        )->fetch();
        $valid = $user && password_verify($password, $user["password"]);
        $attempts[] = time();
        rewind($file);
        ftruncate($file, 0);
        fwrite($file, json_encode($valid ? [] : $attempts));
        check($valid, "Incorrect username, email or password");
        return $user["id"];
    } finally {
        fclose($file);
    }
}

function endSession()
{
    $_SESSION = [];
    $settings = session_get_cookie_params();
    setcookie(session_name(), "", [
        "expires" => 1,
        "path" => $settings["path"],
        "secure" => $settings["secure"],
        "httponly" => true,
        "samesite" => "Strict",
    ]);
    session_destroy();
}
