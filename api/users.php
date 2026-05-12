<?php
require_once __DIR__ . '/../config.php';

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];

try {
    $pdo = getDB();

    // ---- GET: fetch nickname + lock state by ?owner_id=X ----
    if ($method === 'GET') {
        $ownerId = trim($_GET['owner_id'] ?? '');
        if (!$ownerId) {
            echo json_encode(['nickname' => '', 'locked_until_ms' => 0]);
            exit;
        }

        $stmt = $pdo->prepare('SELECT nickname, nick_locked_until FROM chat_users WHERE owner_id = ?');
        $stmt->execute([$ownerId]);
        $row = $stmt->fetch();

        if (!$row) {
            echo json_encode(['nickname' => '', 'locked_until_ms' => 0]);
            exit;
        }

        $lockedUntilMs = 0;
        if (!empty($row['nick_locked_until'])) {
            $ts = strtotime($row['nick_locked_until']);
            if ($ts) {
                $lockedUntilMs = $ts * 1000;
            }
        }

        echo json_encode([
            'nickname'        => $row['nickname'],
            'locked_until_ms' => $lockedUntilMs,
        ], JSON_UNESCAPED_UNICODE);

    // ---- POST: save / update nickname and lock ----
    } elseif ($method === 'POST') {
        $raw  = file_get_contents('php://input');
        $data = json_decode($raw, true);

        $ownerId      = substr(trim((string)($data['owner_id'] ?? '')), 0, 100);
        $nickname     = substr(trim((string)($data['nickname'] ?? '')), 0, 40);
        $lockUntilMs  = isset($data['locked_until_ms']) ? (int)$data['locked_until_ms'] : 0;

        if (!$ownerId || !$nickname) {
            http_response_code(400);
            echo json_encode(['error' => 'owner_id ose nickname mungon.'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $lockUntilDatetime = null;
        if ($lockUntilMs > 0) {
            $lockUntilDatetime = date('Y-m-d H:i:s', (int)($lockUntilMs / 1000));
        }

        $stmt = $pdo->prepare('
            INSERT INTO chat_users (owner_id, nickname, nick_locked_until)
            VALUES (?, ?, ?)
            ON DUPLICATE KEY UPDATE
                nickname          = VALUES(nickname),
                nick_locked_until = VALUES(nick_locked_until),
                updated_at        = CURRENT_TIMESTAMP
        ');
        $stmt->execute([$ownerId, $nickname, $lockUntilDatetime]);

        echo json_encode(['success' => true], JSON_UNESCAPED_UNICODE);

    } else {
        http_response_code(405);
        echo json_encode(['error' => 'Metoda nuk lejohet.'], JSON_UNESCAPED_UNICODE);
    }

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Gabim në server.'], JSON_UNESCAPED_UNICODE);
}
