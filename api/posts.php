<?php

declare(strict_types=1);

require __DIR__ . '/config.php';
session_start();

function respond(array $payload, int $status = 200): never
{
    http_response_code($status);
    echo json_encode($payload);
    exit;
}

function saveUpload(string $field, string $folder, array $allowedTypes): ?string
{
    if (!isset($_FILES[$field]) || $_FILES[$field]['error'] === UPLOAD_ERR_NO_FILE) {
        return null;
    }

    if ($_FILES[$field]['error'] !== UPLOAD_ERR_OK) {
        respond(['success' => false, 'message' => 'The uploaded file could not be read.'], 400);
    }

    if ($_FILES[$field]['size'] > 10 * 1024 * 1024) {
        respond(['success' => false, 'message' => 'Each uploaded file must be 10 MB or smaller.'], 413);
    }

    $mimeType = (new finfo(FILEINFO_MIME_TYPE))->file($_FILES[$field]['tmp_name']);
    if (!in_array($mimeType, $allowedTypes, true)) {
        respond(['success' => false, 'message' => 'Invalid file type uploaded.'], 415);
    }

    $extension = strtolower(pathinfo($_FILES[$field]['name'], PATHINFO_EXTENSION));
    $filename = bin2hex(random_bytes(16)) . ($extension ? '.' . $extension : '');
    $directory = __DIR__ . '/../uploads/' . $folder;
    if (!is_dir($directory) && !mkdir($directory, 0755, true)) {
        respond(['success' => false, 'message' => 'Upload directory could not be created.'], 500);
    }

    if (!move_uploaded_file($_FILES[$field]['tmp_name'], $directory . '/' . $filename)) {
        respond(['success' => false, 'message' => 'The uploaded file could not be saved.'], 500);
    }

    return '../uploads/' . $folder . '/' . $filename;
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if (function_exists('isBlockedDownloadManager') && call_user_func('isBlockedDownloadManager')) {
        respond(['success' => false, 'message' => 'Content access is not available to download-manager clients.'], 403);
    }

    $statement = $pdo->query(
        'SELECT id, title, category, type, summary, image, pdf, pdf_name AS pdfName, created_at AS createdAt
         FROM posts ORDER BY created_at DESC, id DESC'
    );
    $posts = $statement->fetchAll();
    foreach ($posts as &$post) {
        if ($post['pdf']) {
            $post['pdf'] = '../api/download.php?id=' . (int) $post['id'];
        }
    }
    unset($post);
    respond(['success' => true, 'data' => $posts]);
}

if (($_SESSION['user_role'] ?? '') !== 'admin') {
    respond(['success' => false, 'message' => 'Administrator access is required.'], 403);
}

if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
    $payload = json_decode((string) file_get_contents('php://input'), true);
    $id = filter_var($payload['id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);

    if (!$id) {
        respond(['success' => false, 'message' => 'Invalid document.'], 422);
    }

    $statement = $pdo->prepare('SELECT image, pdf FROM posts WHERE id = :id LIMIT 1');
    $statement->execute([':id' => $id]);
    $post = $statement->fetch();
    if (!$post) {
        respond(['success' => false, 'message' => 'Document not found.'], 404);
    }

    $delete = $pdo->prepare('DELETE FROM posts WHERE id = :id');
    $delete->execute([':id' => $id]);

    foreach ([$post['image'], $post['pdf']] as $asset) {
        if (!is_string($asset) || !str_starts_with($asset, '../uploads/')) {
            continue;
        }

        $filePath = realpath(__DIR__ . '/' . $asset);
        $uploadRoot = realpath(__DIR__ . '/../uploads');
        if ($filePath && $uploadRoot && str_starts_with($filePath, $uploadRoot) && is_file($filePath)) {
            @unlink($filePath);
        }
    }

    respond(['success' => true, 'message' => 'Document deleted.']);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    respond(['success' => false, 'message' => 'Method not allowed.'], 405);
}

$title = trim((string) ($_POST['title'] ?? ''));
$category = trim((string) ($_POST['category'] ?? ''));
$type = trim((string) ($_POST['type'] ?? ''));
$summary = trim((string) ($_POST['summary'] ?? ''));
$imageUrl = trim((string) ($_POST['image_url'] ?? ''));
$pdfUrl = trim((string) ($_POST['pdf_url'] ?? ''));

if ($title === '' || $summary === '') {
    respond(['success' => false, 'message' => 'Title and summary are required.'], 422);
}

$image = saveUpload('image_file', 'images', ['image/jpeg', 'image/png', 'image/gif', 'image/webp']) ?? $imageUrl;
$pdf = saveUpload('pdf_file', 'pdfs', ['application/pdf']) ?? $pdfUrl;
$pdfName = isset($_FILES['pdf_file']) && $_FILES['pdf_file']['error'] === UPLOAD_ERR_OK
    ? basename((string) $_FILES['pdf_file']['name'])
    : ($pdfUrl !== '' ? basename(parse_url($pdfUrl, PHP_URL_PATH) ?: $title . '.pdf') : null);

$statement = $pdo->prepare(
    'INSERT INTO posts (title, category, type, summary, image, pdf, pdf_name)
     VALUES (:title, :category, :type, :summary, :image, :pdf, :pdf_name)'
);
$statement->execute([
    ':title' => $title,
    ':category' => $category,
    ':type' => $type,
    ':summary' => $summary,
    ':image' => $image,
    ':pdf' => $pdf,
    ':pdf_name' => $pdfName,
]);

respond(['success' => true, 'message' => 'Post published.', 'id' => $pdo->lastInsertId()], 201);
