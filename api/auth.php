<?php

declare(strict_types=1);

require __DIR__ . '/config.php';

session_start();

function authRespond(array $payload, int $status = 200): never
{
    http_response_code($status);
    echo json_encode($payload);
    exit;
}

function currentUser(): ?array
{
    return isset($_SESSION['user_id'])
        ? ['id' => $_SESSION['user_id'], 'name' => $_SESSION['user_name'], 'email' => $_SESSION['user_email'], 'role' => $_SESSION['user_role']]
        : null;
}

$action = $_GET['action'] ?? '';

if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'me') {
    authRespond(['success' => true, 'user' => currentUser()]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    authRespond(['success' => false, 'message' => 'Method not allowed.'], 405);
}

$input = json_decode(file_get_contents('php://input'), true) ?: [];

if ($action === 'create_admin') {
    if (($_SESSION['user_role'] ?? '') !== 'admin') {
        authRespond(['success' => false, 'message' => 'Only an existing administrator can create another administrator.'], 403);
    }

    $name = trim((string) ($input['name'] ?? ''));
    $email = strtolower(trim((string) ($input['email'] ?? '')));
    $password = (string) ($input['password'] ?? '');

    if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 8) {
        authRespond(['success' => false, 'message' => 'Enter a name, valid email, and password of at least 8 characters.'], 422);
    }

    $check = $pdo->prepare('SELECT id FROM users WHERE email = :email LIMIT 1');
    $check->execute([':email' => $email]);
    if ($check->fetch()) {
        authRespond(['success' => false, 'message' => 'An account with that email already exists.'], 409);
    }

    $statement = $pdo->prepare('INSERT INTO users (name, email, password_hash, role) VALUES (:name, :email, :password_hash, :role)');
    $statement->execute([
        ':name' => $name,
        ':email' => $email,
        ':password_hash' => password_hash($password, PASSWORD_DEFAULT),
        ':role' => 'admin',
    ]);

    authRespond(['success' => true, 'message' => 'Administrator account created.'], 201);
}

if ($action === 'promote_admin') {
    if (($_SESSION['user_role'] ?? '') !== 'admin') {
        authRespond(['success' => false, 'message' => 'Only an existing administrator can promote accounts.'], 403);
    }

    $email = strtolower(trim((string) ($input['email'] ?? '')));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        authRespond(['success' => false, 'message' => 'Enter a valid user email address.'], 422);
    }

    $statement = $pdo->prepare('UPDATE users SET role = :role WHERE email = :email AND role = :user_role');
    $statement->execute([':role' => 'admin', ':email' => $email, ':user_role' => 'user']);
    if ($statement->rowCount() === 0) {
        authRespond(['success' => false, 'message' => 'No normal user account was found with that email.'], 404);
    }

    authRespond(['success' => true, 'message' => 'User promoted to administrator.']);
}

if ($action === 'register') {
    $name = trim((string) ($input['name'] ?? ''));
    $email = strtolower(trim((string) ($input['email'] ?? '')));
    $password = (string) ($input['password'] ?? '');

    if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 8) {
        authRespond(['success' => false, 'message' => 'Enter a name, valid email, and password of at least 8 characters.'], 422);
    }

    $check = $pdo->prepare('SELECT id FROM users WHERE email = :email LIMIT 1');
    $check->execute([':email' => $email]);
    if ($check->fetch()) {
        authRespond(['success' => false, 'message' => 'An account with that email already exists.'], 409);
    }

    $statement = $pdo->prepare('INSERT INTO users (name, email, password_hash, role) VALUES (:name, :email, :password_hash, :role)');
    $statement->execute([
        ':name' => $name,
        ':email' => $email,
        ':password_hash' => password_hash($password, PASSWORD_DEFAULT),
        ':role' => 'user',
    ]);

    authRespond([
        'success' => true,
        'message' => 'Registration successful. Please log in to continue.',
        'user' => null,
    ], 201);
}

if ($action === 'login') {
    $email = strtolower(trim((string) ($input['email'] ?? '')));
    $password = (string) ($input['password'] ?? '');
    $expectedRole = ($input['expected_role'] ?? 'user') === 'admin' ? 'admin' : 'user';

    $statement = $pdo->prepare('SELECT id, name, email, password_hash, role FROM users WHERE email = :email LIMIT 1');
    $statement->execute([':email' => $email]);
    $user = $statement->fetch();

    if (!$user || !password_verify($password, $user['password_hash'])) {
        authRespond(['success' => false, 'message' => 'Invalid email or password.'], 401);
    }

    if ($user['role'] !== $expectedRole) {
        authRespond([
            'success' => false,
            'message' => $expectedRole === 'admin'
                ? 'This account is not an administrator account.'
                : 'Administrator accounts must use Administrator login.'
        ], 403);
    }

    session_regenerate_id(true);
    $_SESSION['user_id'] = (int) $user['id'];
    $_SESSION['user_name'] = $user['name'];
    $_SESSION['user_email'] = $user['email'];
    $_SESSION['user_role'] = $user['role'];
    authRespond(['success' => true, 'user' => currentUser()]);
}

if ($action === 'logout') {
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
    }
    session_destroy();
    authRespond(['success' => true]);
}

authRespond(['success' => false, 'message' => 'Unknown authentication action.'], 400);
