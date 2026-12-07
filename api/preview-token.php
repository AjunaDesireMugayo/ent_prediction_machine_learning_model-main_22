<?php

declare(strict_types=1);

require __DIR__ . '/config.php';
session_cache_limiter('private_no_expire');
session_start();

header('Content-Type: application/json; charset=utf-8');

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Please log in to preview documents.']);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Method not allowed.']);
    exit;
}

$input = json_decode(file_get_contents('php://input'), true) ?: [];
$id = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT);
if (!$id) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Invalid document id.']);
    exit;
}

$statement = $pdo->prepare('SELECT id FROM posts WHERE id = :id LIMIT 1');
$statement->execute([':id' => $id]);
if (!$statement->fetch()) {
    http_response_code(404);
    echo json_encode(['success' => false, 'message' => 'Document not found.']);
    exit;
}

if (!isset($_SESSION['preview_tokens']) || !is_array($_SESSION['preview_tokens'])) {
    $_SESSION['preview_tokens'] = [];
}
if (count($_SESSION['preview_tokens']) > 20) {
    $_SESSION['preview_tokens'] = array_slice($_SESSION['preview_tokens'], -10, null, true);
}

$token = bin2hex(random_bytes(24));
$_SESSION['preview_tokens'][$token] = [
    'post_id' => $id,
    'expires' => time() + 30,
    'used' => false,
];

echo json_encode(['success' => true, 'token' => $token, 'expiresIn' => 30]);
