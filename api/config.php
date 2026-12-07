<?php

declare(strict_types=1);

$host = '127.0.0.1';
$dbName = 'legalhub';
$dbUser = 'root';
$dbPassword = '';

try {
    $pdo = new PDO(
        "mysql:host=$host;dbname=$dbName;charset=utf8mb4",
        $dbUser,
        $dbPassword,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]
    );
} catch (PDOException $exception) {
    http_response_code(500);
    header('Content-Type: application/json');
    echo json_encode(['success' => false, 'message' => 'Database connection failed. Create the legalhub database first.']);
    exit;
}

function isBlockedDownloadManager(): bool
{
    $userAgent = strtolower((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''));
    if ($userAgent === '') {
        return false;
    }

    return preg_match(
        '/internet download manager|\bidm\b|free download manager|\bfdm\b|jdownloader|aria2|eagleget|flashget|orbit downloader|motrix|uget|downthemall|download accelerator/i',
        $userAgent
    ) === 1;
}

header('Content-Type: application/json; charset=utf-8');
