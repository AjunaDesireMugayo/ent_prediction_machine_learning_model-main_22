<?php

declare(strict_types=1);

require __DIR__ . '/config.php';

session_start();

function messageRespond(array $payload, int $status = 200): never
{
    http_response_code($status);
    echo json_encode($payload);
    exit;
}

$role = $_SESSION['user_role'] ?? '';
$action = $_GET['action'] ?? '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if ($action === 'mark_read') {
        if ($role !== 'admin') {
            messageRespond(['success' => false, 'message' => 'Administrator access is required.'], 403);
        }

        $input = json_decode(file_get_contents('php://input'), true) ?: [];
        $messageId = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT);
        if (!$messageId) {
            messageRespond(['success' => false, 'message' => 'A valid message is required.'], 422);
        }

        $statement = $pdo->prepare("UPDATE messages SET status = 'read', read_at = COALESCE(read_at, NOW()) WHERE id = :id");
        $statement->execute([':id' => $messageId]);
        messageRespond(['success' => true]);
    }

    if ($role !== 'user') {
        messageRespond(['success' => false, 'message' => 'You must be logged in as a user to send a message.'], 403);
    }

    $input = json_decode(file_get_contents('php://input'), true) ?: [];
    $subject = trim((string) ($input['subject'] ?? ''));
    $body = trim((string) ($input['body'] ?? ''));

    if ($subject === '' || strlen($subject) > 180 || $body === '' || strlen($body) > 5000) {
        messageRespond(['success' => false, 'message' => 'Enter a subject and message. The subject must be 180 characters or fewer.'], 422);
    }

    $statement = $pdo->prepare('INSERT INTO messages (user_id, subject, body) VALUES (:user_id, :subject, :body)');
    $statement->execute([
        ':user_id' => (int) $_SESSION['user_id'],
        ':subject' => $subject,
        ':body' => $body,
    ]);

    messageRespond(['success' => true, 'message' => 'Your message was sent to the administrators.'], 201);
}

if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'inbox') {
    if ($role !== 'admin') {
        messageRespond(['success' => false, 'message' => 'Administrator access is required.'], 403);
    }

    $pdo->exec("DELETE FROM messages WHERE status = 'read' AND read_at IS NOT NULL AND read_at < NOW() - INTERVAL 1 DAY");

    $statement = $pdo->query(
        "SELECT messages.id, messages.subject, messages.body, messages.status, messages.read_at, messages.created_at,
                users.name AS sender_name, users.email AS sender_email
         FROM messages
         INNER JOIN users ON users.id = messages.user_id
         ORDER BY messages.created_at DESC"
    );

    messageRespond(['success' => true, 'messages' => $statement->fetchAll()]);
}

messageRespond(['success' => false, 'message' => 'Unknown message action.'], 400);