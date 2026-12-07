<?php

declare(strict_types=1);

require __DIR__ . '/config.php';
session_start();

if (($_SESSION['user_role'] ?? '') !== 'admin') {
    http_response_code(403);
    echo json_encode(['success' => false, 'message' => 'Administrator access is required.']);
    exit;
}

function dashboardRespond(array $payload, int $status = 200): never
{
    http_response_code($status);
    echo json_encode($payload);
    exit;
}

$total = (int) $pdo->query('SELECT COUNT(*) FROM posts')->fetchColumn();
$withPdf = (int) $pdo->query("SELECT COUNT(*) FROM posts WHERE pdf IS NOT NULL AND pdf <> ''")->fetchColumn();
$withImage = (int) $pdo->query("SELECT COUNT(*) FROM posts WHERE image IS NOT NULL AND image <> ''")->fetchColumn();

$categoryRows = $pdo->query(
    'SELECT category AS name, COUNT(*) AS count
     FROM posts GROUP BY category ORDER BY count DESC, name ASC'
)->fetchAll();

$typeRows = $pdo->query(
    'SELECT type AS name, COUNT(*) AS count
     FROM posts GROUP BY type ORDER BY count DESC, name ASC'
)->fetchAll();

$recentRows = $pdo->query(
    'SELECT title, category, type, created_at AS createdAt
     FROM posts ORDER BY created_at DESC, id DESC LIMIT 6'
)->fetchAll();

$monthRows = $pdo->query(
    "SELECT DATE_FORMAT(created_at, '%Y-%m') AS month, COUNT(*) AS count
     FROM posts GROUP BY month ORDER BY month DESC LIMIT 6"
)->fetchAll();

$completion = $total > 0 ? [
    'pdf' => (int) round(($withPdf / $total) * 100),
    'image' => (int) round(($withImage / $total) * 100),
] : ['pdf' => 0, 'image' => 0];

dashboardRespond([
    'success' => true,
    'data' => [
        'totals' => [
            'posts' => $total,
            'pdfs' => $withPdf,
            'images' => $withImage,
            'categories' => count($categoryRows),
        ],
        'completion' => $completion,
        'categories' => $categoryRows,
        'types' => $typeRows,
        'recent' => $recentRows,
        'monthly' => $monthRows,
    ],
]);
