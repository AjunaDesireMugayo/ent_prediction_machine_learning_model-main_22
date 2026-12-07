const AUTH_API = '../api/auth.php';

function authPageMessage(message, type = 'error') {
  const target = document.getElementById('authMessage');
  if (!target) return;
  target.textContent = message;
  target.className = `auth-page-message ${type}`;
}

let loginRole = 'user';

function setAdminOptionVisible(visible) {
  document.getElementById('adminLoginOption')?.classList.toggle('hidden', !visible);
}

function setAuthMode(mode) {
  const login = mode === 'login';
  document.getElementById('loginForm').classList.toggle('hidden', !login);
  document.getElementById('registerForm').classList.toggle('hidden', login);
  document.getElementById('authTitle').textContent = login
    ? (loginRole === 'admin' ? 'Administrator sign in' : 'Welcome back')
    : 'Create your account';
  document.getElementById('authIntro').textContent = login
    ? (loginRole === 'admin' ? 'Sign in to manage uploads, the public library, and the dashboard.' : 'Sign in to preview legal documents.')
    : 'Register for free access to legal document previews.';
  document.getElementById('memberLoginOption').classList.toggle('active', login && loginRole === 'user');
  document.getElementById('adminLoginOption').classList.toggle('active', login && loginRole === 'admin');
  history.replaceState(null, '', `auth.html#${login ? (loginRole === 'admin' ? 'admin-login' : 'login') : 'register'}`);
}

async function sendAuthRequest(action, payload) {
  let response;
  try {
    response = await fetch(`${AUTH_API}?action=${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(payload)
    });
  } catch (error) {
    throw new Error('Cannot connect to the server. Make sure Apache and MySQL are running.');
  }

  const result = await response.json();
  if (!response.ok || !result.success) throw new Error(result.message || 'Authentication failed.');
  return result;
}

document.addEventListener('DOMContentLoaded', () => {
  const mode = window.location.hash === '#register' ? 'register' : 'login';
  loginRole = window.location.hash === '#admin-login' ? 'admin' : 'user';
  setAdminOptionVisible(loginRole === 'admin');
  setAuthMode(mode);

  document.getElementById('showRegister').addEventListener('click', () => {
    loginRole = 'user';
    setAuthMode('register');
  });
  document.getElementById('showLogin').addEventListener('click', () => {
    loginRole = 'user';
    setAuthMode('login');
  });
  document.getElementById('memberLoginOption').addEventListener('click', (event) => {
    event.preventDefault();
    loginRole = 'user';
    setAuthMode('login');
  });
  document.getElementById('adminLoginOption').addEventListener('click', (event) => {
    event.preventDefault();
    loginRole = 'admin';
    setAuthMode('login');
  });

  document.getElementById('loginForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      const result = await sendAuthRequest('login', {
        email: document.getElementById('loginEmail').value,
        password: document.getElementById('loginPassword').value,
        expected_role: loginRole
      });

      if (result.user.role === 'admin') {
        window.location.replace('dashboard.html');
        return;
      }
      window.location.replace('index.html');
    } catch (error) {
      authPageMessage(error.message);
    }
  });

  document.getElementById('registerForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      await sendAuthRequest('register', {
        name: document.getElementById('registerName').value,
        email: document.getElementById('registerEmail').value,
        password: document.getElementById('registerPassword').value
      });

      document.getElementById('loginEmail').value = document.getElementById('registerEmail').value;
      document.getElementById('loginPassword').value = '';
      setAuthMode('login');
      authPageMessage('Registration successful. Sign in to continue.', 'success');
    } catch (error) {
      authPageMessage(error.message);
    }
  });
});