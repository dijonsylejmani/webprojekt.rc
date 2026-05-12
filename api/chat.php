<?php
require_once __DIR__ . '/../config.php';

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];

try {
    $pdo = getDB();

    // ---- GET: last 200 messages with their attachments ----
    if ($method === 'GET') {
        $stmt = $pdo->query('SELECT * FROM chat_messages ORDER BY created_at ASC LIMIT 200');
        $messages = $stmt->fetchAll();

        $attachmentMap = [];
        if (!empty($messages)) {
            $ids = array_column($messages, 'id');
            $placeholders = implode(',', array_fill(0, count($ids), '?'));
            $attStmt = $pdo->prepare("SELECT * FROM chat_attachments WHERE message_id IN ($placeholders)");
            $attStmt->execute($ids);
            foreach ($attStmt->fetchAll() as $att) {
                $attachmentMap[$att['message_id']][] = [
                    'name'    => $att['file_name'],
                    'mime'    => $att['mime_type'],
                    'dataUrl' => $att['data_url'],
                ];
            }
        }

        $result = array_map(function (array $m) use ($attachmentMap): array {
            $out = [
                'id'      => $m['id'],
                'ownerId' => $m['owner_id'],
                'author'  => $m['author'],
                'text'    => $m['message_text'] ?? '',
                'time'    => $m['time_display'] ?? '',
            ];
            if (!empty($attachmentMap[$m['id']])) {
                $out['attachments'] = $attachmentMap[$m['id']];
            }
            return $out;
        }, $messages);

        echo json_encode($result, JSON_UNESCAPED_UNICODE);

    // ---- POST: create new message (with optional attachments) ----
    } elseif ($method === 'POST') {
        $raw  = file_get_contents('php://input');
        $data = json_decode($raw, true);

        if (!$data || empty($data['id']) || empty($data['owner_id'])) {
            http_response_code(400);
            echo json_encode(['error' => 'Të dhënat janë të pakompletuara.'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $id          = substr(preg_replace('/[^a-zA-Z0-9._-]/', '', (string)$data['id']), 0, 64);
        $ownerId     = substr(trim((string)$data['owner_id']), 0, 100);
        $author      = substr(trim((string)($data['author'] ?? 'Anonim')), 0, 40) ?: 'Anonim';
        $text        = trim((string)($data['text'] ?? ''));
        $time        = substr(trim((string)($data['time'] ?? '')), 0, 50);
        $attachments = $data['attachments'] ?? [];

        if (!$id || !$ownerId) {
            http_response_code(400);
            echo json_encode(['error' => 'ID ose owner_id mungon.'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $stmt = $pdo->prepare('
            INSERT INTO chat_messages (id, owner_id, author, message_text, time_display)
            VALUES (?, ?, ?, ?, ?)
        ');
        $stmt->execute([$id, $ownerId, $author, $text, $time]);

        if (!empty($attachments) && is_array($attachments)) {
            $attStmt = $pdo->prepare('
                INSERT INTO chat_attachments (message_id, file_name, mime_type, data_url)
                VALUES (?, ?, ?, ?)
            ');
            foreach (array_slice($attachments, 0, 5) as $att) {
                if (empty($att['dataUrl'])) continue;
                $attStmt->execute([
                    $id,
                    substr(trim((string)($att['name'] ?? 'skedar')), 0, 255),
                    substr(trim((string)($att['mime'] ?? '')), 0, 100),
                    (string)$att['dataUrl'],
                ]);
            }
        }

        echo json_encode(['success' => true], JSON_UNESCAPED_UNICODE);

    // ---- DELETE: remove message by ?id=X&owner_id=Y ----
    } elseif ($method === 'DELETE') {
        $id      = trim($_GET['id'] ?? '');
        $ownerId = trim($_GET['owner_id'] ?? '');

        if (!$id || !$ownerId) {
            http_response_code(400);
            echo json_encode(['error' => 'ID ose owner_id mungon.'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $stmt = $pdo->prepare('DELETE FROM chat_messages WHERE id = ? AND owner_id = ?');
        $stmt->execute([$id, $ownerId]);
        echo json_encode(['success' => true]);

    } else {
        http_response_code(405);
        echo json_encode(['error' => 'Metoda nuk lejohet.'], JSON_UNESCAPED_UNICODE);
    }

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Gabim në server.'], JSON_UNESCAPED_UNICODE);
}
