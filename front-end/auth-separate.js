const AUTH_ENDPOINT = '../api/auth.php';

function showAuthMessage(message, type = 'error') {
  const target = document.getElementById('authMessage');
  if (!target) return;
  target.textContent = message;
  target.className = `auth-page-message ${type}`;
}

async function requestAuth(action, payload) {
  let response;
  try {
    response = await fetch(`${AUTH_ENDPOINT}?action=${action}`, {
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
  const role = document.body.dataset.authRole;
  const isAdmin = role === 'admin';
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');

  if (window.location.hash === '#register' && !isAdmin) {
    loginForm.classList.add('hidden');
    registerForm.classList.remove('hidden');
    document.getElementById('authTitle').textContent = 'Create your account';
    document.getElementById('authIntro').textContent = 'Register for free access to legal document previews.';
  }

  document.getElementById('showRegister')?.addEventListener('click', () => {
    loginForm.classList.add('hidden');
    registerForm.classList.remove('hidden');
    document.getElementById('authTitle').textContent = 'Create your account';
    document.getElementById('authIntro').textContent = 'Register for free access to legal document previews.';
  });

  document.getElementById('showLogin')?.addEventListener('click', () => {
    registerForm.classList.add('hidden');
    loginForm.classList.remove('hidden');
    document.getElementById('authTitle').textContent = 'Welcome back';
  });

  loginForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      const result = await requestAuth('login', {
        email: document.getElementById('loginEmail').value,
        password: document.getElementById('loginPassword').value,
        expected_role: isAdmin ? 'admin' : 'user'
      });
      window.location.replace(result.user.role === 'admin' ? 'admin.html' : 'index.html');
    } catch (error) {
      showAuthMessage(error.message);
    }
  });

  registerForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      await requestAuth('register', {
        name: document.getElementById('registerName').value,
        email: document.getElementById('registerEmail').value,
        password: document.getElementById('registerPassword').value
      });
      registerForm.classList.add('hidden');
      loginForm.classList.remove('hidden');
      document.getElementById('loginEmail').value = document.getElementById('registerEmail').value;
      document.getElementById('authTitle').textContent = 'Welcome back';
      showAuthMessage('Registration successful. Sign in to continue.', 'success');
    } catch (error) {
      showAuthMessage(error.message);
    }
  });
});
