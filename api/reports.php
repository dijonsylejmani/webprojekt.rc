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

    // ---- GET: list all reports (optionally filtered by ?type=request|complaint) ----
    if ($method === 'GET') {
        $type = $_GET['type'] ?? null;
        if ($type !== null && !in_array($type, ['request', 'complaint'], true)) {
            $type = null;
        }

        if ($type) {
            $stmt = $pdo->prepare('SELECT * FROM reports WHERE type = ? ORDER BY created_at DESC');
            $stmt->execute([$type]);
        } else {
            $stmt = $pdo->query('SELECT * FROM reports ORDER BY created_at DESC');
        }

        $rows = $stmt->fetchAll();
        $result = array_map(function (array $r): array {
            return [
                'id'            => (string)$r['id'],
                'type'          => $r['type'],
                'municipality'  => $r['municipality'],
                'village'       => $r['village'],
                'eventDate'     => $r['event_date'] ?? '',
                'exactLocation' => $r['exact_location'] ?? '',
                'streetName'    => $r['street_name'] ?? '',
                'locationLat'   => $r['location_lat'] !== null ? (float)$r['location_lat'] : null,
                'locationLng'   => $r['location_lng'] !== null ? (float)$r['location_lng'] : null,
                'content'       => $r['content'],
                'date'          => $r['created_date'] ?? '',
                'time'          => $r['created_time'] ?? '',
            ];
        }, $rows);

        echo json_encode($result, JSON_UNESCAPED_UNICODE);

    // ---- POST: create new report ----
    } elseif ($method === 'POST') {
        $raw  = file_get_contents('php://input');
        $data = json_decode($raw, true);

        if (!$data || !isset($data['type'], $data['municipality'], $data['content'])) {
            http_response_code(400);
            echo json_encode(['error' => 'Të dhënat janë të pakompletuara.'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $type         = in_array($data['type'], ['request', 'complaint'], true) ? $data['type'] : null;
        $municipality = trim((string)($data['municipality'] ?? ''));
        $village      = trim((string)($data['village'] ?? 'Nuk ka')) ?: 'Nuk ka';
        $eventDate    = !empty($data['eventDate']) ? $data['eventDate'] : null;
        $exactLoc     = trim((string)($data['exactLocation'] ?? ''));
        $streetName   = trim((string)($data['streetName'] ?? ''));
        $lat          = isset($data['locationLat']) && is_numeric($data['locationLat']) ? (float)$data['locationLat'] : null;
        $lng          = isset($data['locationLng']) && is_numeric($data['locationLng']) ? (float)$data['locationLng'] : null;
        $content      = trim((string)($data['content'] ?? ''));
        $createdDate  = trim((string)($data['date'] ?? ''));
        $createdTime  = trim((string)($data['time'] ?? ''));

        if (!$type || !$municipality || !$content) {
            http_response_code(400);
            echo json_encode(['error' => 'Fushat e detyrueshme mungojnë.'], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $stmt = $pdo->prepare('
            INSERT INTO reports
                (type, municipality, village, event_date, exact_location, street_name,
                 location_lat, location_lng, content, created_date, created_time)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ');
        $stmt->execute([
            $type, $municipality, $village, $eventDate, $exactLoc, $streetName,
            $lat, $lng, $content, $createdDate, $createdTime,
        ]);

        echo json_encode(['success' => true, 'id' => (string)$pdo->lastInsertId()], JSON_UNESCAPED_UNICODE);

    // ---- DELETE: remove report by ?id=N ----
    } elseif ($method === 'DELETE') {
        $id = (int)($_GET['id'] ?? 0);
        if (!$id) {
            http_response_code(400);
            echo json_encode(['error' => 'ID mungon.'], JSON_UNESCAPED_UNICODE);
            exit;
        }
        $stmt = $pdo->prepare('DELETE FROM reports WHERE id = ?');
        $stmt->execute([$id]);
        echo json_encode(['success' => true]);

    } else {
        http_response_code(405);
        echo json_encode(['error' => 'Metoda nuk lejohet.'], JSON_UNESCAPED_UNICODE);
    }

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Gabim në server. Provoni përsëri.'], JSON_UNESCAPED_UNICODE);
}
