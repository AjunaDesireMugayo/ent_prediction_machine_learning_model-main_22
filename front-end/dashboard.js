const DASHBOARD_API = '../api/dashboard.php';
const AUTH_API = '../api/auth.php?action=me';

function dashboardEscape(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[character]));
}

function showDashboardMessage(message) {
  const target = document.getElementById('dashboardMessage');
  if (target) target.innerHTML = `<div class="notice">${dashboardEscape(message)}</div>`;
}

function renderDashboard(data) {
  const { totals, completion, categories, types, recent, monthly } = data;
  document.getElementById('totalPosts').textContent = totals.posts;
  document.getElementById('totalCategories').textContent = totals.categories;
  document.getElementById('totalPdfs').textContent = totals.pdfs;
  document.getElementById('totalImages').textContent = totals.images;

  const maxCategory = Math.max(...categories.map((item) => Number(item.count)), 1);
  document.getElementById('categoryProgress').innerHTML = categories.length
    ? categories.map((item) => {
        const percentage = Math.round((Number(item.count) / maxCategory) * 100);
        return `<div class="progress-item"><div><span>${dashboardEscape(item.name)}</span><strong>${item.count}</strong></div><div class="progress-track"><span style="width: ${percentage}%"></span></div></div>`;
      }).join('')
    : '<p class="dashboard-empty">No books have been published yet.</p>';

  document.getElementById('pdfProgressLabel').textContent = `${completion.pdf}%`;
  document.getElementById('imageProgressLabel').textContent = `${completion.image}%`;
  document.getElementById('pdfProgressBar').style.width = `${completion.pdf}%`;
  document.getElementById('imageProgressBar').style.width = `${completion.image}%`;

  document.getElementById('typeSummary').innerHTML = types.length
    ? types.map((item) => `<span class="type-pill"><b>${item.count}</b> ${dashboardEscape(item.name)}</span>`).join('')
    : '<p class="dashboard-empty">No document types yet.</p>';

  document.getElementById('recentBooks').innerHTML = recent.length
    ? recent.map((item) => `<div class="recent-book"><span class="recent-book-icon"><i class="fas fa-book-open"></i></span><div><strong>${dashboardEscape(item.title)}</strong><span>${dashboardEscape(item.category)} · ${dashboardEscape(item.type)}</span></div><time>${new Date(item.createdAt).toLocaleDateString()}</time></div>`).join('')
    : '<p class="dashboard-empty">No recent additions.</p>';

  const maxMonthly = Math.max(...monthly.map((item) => Number(item.count)), 1);
  document.getElementById('monthlyProgress').innerHTML = monthly.length
    ? monthly.map((item) => `<div class="month-row"><span>${dashboardEscape(item.month)}</span><div class="progress-track"><span style="width: ${(Number(item.count) / maxMonthly) * 100}%"></span></div><strong>${item.count}</strong></div>`).join('')
    : '<p class="dashboard-empty">No monthly activity yet.</p>';
}

async function loadDashboard() {
  const response = await fetch(DASHBOARD_API);
  const result = await response.json();
  if (!response.ok || !result.success) throw new Error(result.message || 'Unable to load dashboard data.');
  renderDashboard(result.data);
}

async function checkDashboardAccess() {
  const response = await fetch(AUTH_API, { credentials: 'same-origin' });
  const result = await response.json();

  if (result.user && result.user.role !== 'admin') {
    // A signed-in regular user has no business here — send them back to the public page.
    sessionStorage.setItem('legalhubNotice', 'That workspace is for administrators only.');
    window.location.replace('index.html');
    return false;
  }

  if (!result.user) {
    window.location.replace('admin-login.html');
    return false;
  }

  return true;
}

async function logoutFromDashboard() {
  try {
    await fetch('../api/auth.php?action=logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({})
    });
  } catch (error) {
    // Even if the request fails, still send the admin back to the public page.
  }
  window.location.href = 'index.html';
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('refreshDashboard')?.addEventListener('click', () => {
    loadDashboard().catch((error) => showDashboardMessage(error.message));
  });
  document.getElementById('dashboardLogout')?.addEventListener('click', (event) => {
    event.preventDefault();
    logoutFromDashboard();
  });
  checkDashboardAccess()
    .then((allowed) => {
      if (allowed) return loadDashboard();
      return null;
    })
    .catch(() => window.location.replace('admin-login.html'));
});