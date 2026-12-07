const ADMIN_AUTH_ENDPOINT = '../api/auth.php?action=create_admin';

async function checkAdminRegistrationAccess() {
  const response = await fetch('../api/auth.php?action=me', { credentials: 'same-origin' });
  const result = await response.json();
  if (!result.user || result.user.role !== 'admin') {
    window.location.replace('admin-login.html');
    return false;
  }
  return true;
}

function showAdminRegisterMessage(message, type = 'error') {
  const target = document.getElementById('authMessage');
  if (!target) return;
  target.textContent = message;
  target.className = `auth-page-message ${type}`;
}

document.addEventListener('DOMContentLoaded', () => {
  checkAdminRegistrationAccess().then((allowed) => {
    if (!allowed) return;
    document.getElementById('adminRegisterForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = event.currentTarget.querySelector('button');
    button.disabled = true;

    try {
      const response = await fetch(ADMIN_AUTH_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          name: document.getElementById('adminName').value.trim(),
          email: document.getElementById('adminEmail').value.trim(),
          password: document.getElementById('adminPassword').value
        })
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || 'Administrator registration failed.');
      event.currentTarget.reset();
      showAdminRegisterMessage('Administrator registered successfully. They can now use Admin login.', 'success');
    } catch (error) {
      showAdminRegisterMessage(error.message);
    } finally {
      button.disabled = false;
    }
    });
  }).catch(() => window.location.replace('admin-login.html'));
});
