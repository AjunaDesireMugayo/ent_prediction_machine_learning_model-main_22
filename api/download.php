<?php

declare(strict_types=1);

require __DIR__ . '/config.php';

// session_start() defaults to sending "Cache-Control: no-store, no-cache, must-revalidate"
// and "Pragma: no-cache". Browsers often refuse to preview a file served with those
// headers (especially inside an <iframe> or over HTTPS) and fall back to downloading it
// instead - even though Content-Disposition below says "inline". Switching the cache
// limiter avoids that side effect.
session_cache_limiter('private_no_expire');
session_start();

function denyDownload(int $status, string $message): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['success' => false, 'message' => $message]);
    exit;
}

if (!isset($_SESSION['user_id'])) {
    denyDownload(401, 'Please register or log in to preview documents.');
}

$id = filter_input(INPUT_GET, 'id', FILTER_VALIDATE_INT);
if (!$id) {
    denyDownload(400, 'Invalid document.');
}

// This endpoint only ever hands out bytes to the in-page previewer's own fetch() call,
// never to a plain link click, a download manager, curl, or a browser tab typed in by hand.
// Two things a generic tool won't have: the custom header the previewer sends, and a fresh
// one-time token minted just before the fetch. Both are required below.
if (($_SERVER['HTTP_X_LEGALHUB_PREVIEW'] ?? '') !== '1') {
    denyDownload(403, 'This document can only be opened through the LegalHub preview.');
}

$token = (string) ($_GET['token'] ?? '');
$tokenData = $_SESSION['preview_tokens'][$token] ?? null;

if (
    $token === '' ||
    !$tokenData ||
    $tokenData['used'] === true ||
    $tokenData['post_id'] !== $id ||
    $tokenData['expires'] < time()
) {
    unset($_SESSION['preview_tokens'][$token]);
    denyDownload(403, 'This preview link has expired. Please reopen the document.');
}

// Burn the token immediately so the exact same request can't be replayed even a second later.
$_SESSION['preview_tokens'][$token]['used'] = true;

$statement = $pdo->prepare('SELECT pdf, pdf_name FROM posts WHERE id = :id LIMIT 1');
$statement->execute([':id' => $id]);
$post = $statement->fetch();

if (!$post || !$post['pdf']) {
    denyDownload(404, 'Document not found.');
}

$pdf = (string) $post['pdf'];
$filename = basename((string) ($post['pdf_name'] ?: 'legal-document.pdf'));

if (str_starts_with($pdf, '../uploads/')) {
    $filePath = realpath(__DIR__ . '/' . $pdf);
    $uploadRoot = realpath(__DIR__ . '/../uploads');
    if (!$filePath || !$uploadRoot || !str_starts_with($filePath, $uploadRoot) || !is_file($filePath)) {
        denyDownload(404, 'Document file not found.');
    }

    // Belt-and-suspenders: make sure no earlier no-cache/pragma header survives to this point.
    header_remove('Pragma');
    // Explicitly no-store now: this response is only ever meant to be consumed once, in
    // memory, by pdf.js - it should never be written to any cache (browser, proxy, or disk).
    header('Cache-Control: no-store');
    header('Content-Type: application/pdf');
    // Always "inline": nothing should ever prompt a Save dialog through this endpoint.
    header('Content-Disposition: inline; filename="' . addslashes($filename) . '"');
    header('Content-Length: ' . filesize($filePath));
    header('X-Content-Type-Options: nosniff');
    readfile($filePath);
    exit;
}

if (filter_var($pdf, FILTER_VALIDATE_URL)) {
    // An externally-hosted PDF can't be protected by our token/header check once the
    // browser leaves our origin, so proxy it through here instead of redirecting to it -
    // that way the same checks above still apply to every request for this document.
    $context = stream_context_create(['http' => ['timeout' => 15, 'ignore_errors' => true]]);
    $remoteBytes = @file_get_contents($pdf, false, $context);
    if ($remoteBytes === false) {
        denyDownload(502, 'The document source could not be reached.');
    }

    header_remove('Pragma');
    header('Cache-Control: no-store');
    header('Content-Type: application/pdf');
    header('Content-Disposition: inline; filename="' . addslashes($filename) . '"');
    header('Content-Length: ' . strlen($remoteBytes));
    header('X-Content-Type-Options: nosniff');
    echo $remoteBytes;
    exit;
}

denyDownload(404, 'Document not found.');