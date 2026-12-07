const baseCategories = [
  { name: 'Civil Law', icon: 'landmark', document_count: 18, image: '../uploads/images/civic law 1.jpg' },
  { name: 'Criminal Law', icon: 'gavel', document_count: 12, image: '../uploads/images/criminal law.jfif' },
  { name: 'Constitution', icon: 'shield-alt', document_count: 9, image: '../uploads/images/constitutional rights.jpg' },
  { name: 'Labour Law', icon: 'briefcase', document_count: 15, image: '../uploads/images/labour law.jfif' },
  { name: 'Tax Law', icon: 'file-invoice-dollar', document_count: 10, image: '../uploads/images/tax law.jfif' },
  { name: 'Family Law', icon: 'users', document_count: 8, image: '../uploads/images/family law.jfif' }
];

const defaultImage = '../uploads/images/top page image.jfif';

function getPostImage(item) {
  const image = String(item.image || '');
  if (
    image.startsWith('../uploads/images/') ||
    image.startsWith('/law/uploads/') ||
    /^https?:\/\//i.test(image)
  ) return image;

  const category = baseCategories.find((entry) => entry.name.toLowerCase() === String(item.category || '').toLowerCase());
  return category?.image || defaultImage;
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Recently published' : date.toLocaleDateString();
}

function updateLibraryStats(posts) {
  const totalDocs = document.getElementById('totalDocs');
  const liveCount = document.getElementById('liveCount');

  if (totalDocs) totalDocs.textContent = posts.length;
  if (liveCount) liveCount.textContent = posts.length === 0 ? '0' : `${posts.length}+`;
}

function categorySlug(category) {
  return String(category || 'other').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function libraryCategoryId(category) {
  return `library-${categorySlug(category)}`;
}

const API_URL = '../api/posts.php';
const AUTH_URL = '../api/auth.php';
const MESSAGES_URL = '../api/messages.php';
let currentUser = null;
let publicPostsCache = [];

async function getPosts() {
  const response = await fetch(API_URL);
  const result = await response.json();
  if (!response.ok || !result.success) throw new Error(result.message || 'Unable to load posts.');
  return result.data;
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));
}

function getReaderUrl(pdfUrl) {
  return `pdf-viewer.html?document=${encodeURIComponent(`${pdfUrl}${pdfUrl.includes('?') ? '&' : '?'}inline=1`)}`;
}

function resizeImageFile(file) {
  const maxWidth = 1600;
  const maxHeight = 1000;

  return new Promise((resolve) => {
    const sourceUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(sourceUrl);
      const scale = Math.min(1, maxWidth / image.naturalWidth, maxHeight / image.naturalHeight);
      if (scale === 1) {
        resolve(file);
        return;
      }

      const canvas = document.createElement('canvas');
      canvas.width = Math.round(image.naturalWidth * scale);
      canvas.height = Math.round(image.naturalHeight * scale);
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);

      canvas.toBlob((blob) => {
        if (!blob) {
          resolve(file);
          return;
        }

        const extension = blob.type === 'image/png' ? 'png' : 'jpg';
        const filename = `${file.name.replace(/\.[^.]+$/, '')}.${extension}`;
        resolve(new File([blob], filename, { type: blob.type, lastModified: Date.now() }));
      }, file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.88);
    };

    image.onerror = () => {
      URL.revokeObjectURL(sourceUrl);
      resolve(file);
    };
    image.src = sourceUrl;
  });
}

function showMessage(message) {
  const container = document.getElementById('messageContainer');
  if (!container) return;

  container.innerHTML = `<div class="notice">${escapeHtml(message)}</div>`;
}

function showAuth(mode = 'login') {
  const modal = document.getElementById('authModal');
  if (!modal) return;
  modal.classList.remove('hidden');
  document.getElementById('loginForm').classList.toggle('hidden', mode !== 'login');
  document.getElementById('registerForm').classList.toggle('hidden', mode !== 'register');
  document.getElementById('authTitle').textContent = mode === 'login' ? 'Welcome back' : 'Create your account';
  document.getElementById('authIntro').textContent = mode === 'login'
    ? 'Log in to preview documents. Admin accounts go to the admin page.'
    : 'Register for free access to legal document previews.';
}

function closeAuth() {
  document.getElementById('authModal')?.classList.add('hidden');
}

function updateAuthLinks() {
  const loginLink = document.getElementById('loginLink');
  const registerLink = document.getElementById('registerLink');
  const adminWorkspaceLink = document.getElementById('adminWorkspaceLink');
  const dashboardWorkspaceLink = document.getElementById('dashboardWorkspaceLink');
  const memberMessageForm = document.getElementById('memberMessageForm');
  const memberMessageLogin = document.getElementById('memberMessageLogin');
  const messageLauncher = document.getElementById('openMemberMessage');
  if (!loginLink || !registerLink) return;

  const isAdmin = currentUser?.role === 'admin';
  adminWorkspaceLink?.classList.toggle('hidden', !isAdmin);
  dashboardWorkspaceLink?.classList.toggle('hidden', !isAdmin);
  memberMessageForm?.classList.toggle('hidden', !currentUser || isAdmin);
  memberMessageLogin?.classList.toggle('hidden', Boolean(currentUser) && !isAdmin);
  messageLauncher?.classList.toggle('hidden', isAdmin);

  if (currentUser) {
    loginLink.textContent = `Hi, ${currentUser.name}`;
    loginLink.removeAttribute('href');
    registerLink.textContent = 'Log out';
    registerLink.href = '#logout';
  } else {
    loginLink.textContent = 'Login';
    loginLink.href = 'user-login.html';
    registerLink.textContent = 'Register';
    registerLink.href = 'user-login.html#register';
  }
}

function setupMemberMessages() {
  const form = document.getElementById('memberMessageForm');
  const panel = document.getElementById('contact');
  const launcher = document.getElementById('openMemberMessage');
  const closeButton = document.getElementById('closeMemberMessage');
  const notice = document.getElementById('memberMessageNotice');
  let noticeTimer;

  launcher?.addEventListener('click', () => {
    panel?.classList.add('is-open');
    panel?.querySelector('input, textarea, a')?.focus();
  });
  closeButton?.addEventListener('click', () => panel?.classList.remove('is-open'));

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('button');
    if (button) button.disabled = true;

    try {
      const response = await fetch(MESSAGES_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          subject: document.getElementById('memberMessageSubject').value.trim(),
          body: document.getElementById('memberMessageBody').value.trim()
        })
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || 'Unable to send your message.');
      form.reset();
      panel?.classList.remove('is-open');
      notice?.classList.remove('hidden');
      clearTimeout(noticeTimer);
      noticeTimer = setTimeout(() => notice?.classList.add('hidden'), 4000);
    } catch (error) {
      showMessage(error.message);
    } finally {
      if (button) button.disabled = false;
    }
  });
}

async function authRequest(action, payload = {}) {
  let response;
  try {
    response = await fetch(`${AUTH_URL}?action=${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(payload)
    });
  } catch (error) {
    throw new Error('Cannot connect to the server. Open this page through http://localhost/law/front-end/index.html with Apache running.');
  }

  let result;
  try {
    result = await response.json();
  } catch (error) {
    throw new Error('The server returned an invalid response. Check that Apache and MySQL are running.');
  }

  if (!response.ok || !result.success) throw new Error(result.message || 'Authentication failed.');
  return result;
}

function setupAuth() {
  const loginLink = document.getElementById('loginLink');
  const registerLink = document.getElementById('registerLink');
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  if (!loginLink || !registerLink) return;

  fetch(`${AUTH_URL}?action=me`)
    .then((response) => response.json())
    .then((result) => {
      currentUser = result.user;
      updateAuthLinks();
    })
    .catch(() => showMessage('Authentication is unavailable. Open the site through XAMPP Apache.'));

  loginLink.addEventListener('click', (event) => {
    if (currentUser) return;
    if (!document.getElementById('authModal')) return;
    event.preventDefault();
    showAuth('login');
  });

  registerLink.addEventListener('click', async (event) => {
    if (!currentUser) {
      if (!document.getElementById('authModal')) return;
      event.preventDefault();
      showAuth('register');
      return;
    }

    event.preventDefault();
    try {
      await authRequest('logout');
      currentUser = null;
      updateAuthLinks();
      showMessage('You have been logged out.');
    } catch (error) {
      showMessage(error.message);
    }
  });

  document.getElementById('closeAuth')?.addEventListener('click', closeAuth);
  document.getElementById('showRegister')?.addEventListener('click', () => showAuth('register'));
  document.getElementById('showLogin')?.addEventListener('click', () => showAuth('login'));
  document.getElementById('authModal')?.addEventListener('click', (event) => {
    if (event.target.id === 'authModal') closeAuth();
  });

  loginForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      const result = await authRequest('login', {
        email: document.getElementById('loginEmail').value,
        password: document.getElementById('loginPassword').value
      });
      currentUser = result.user;
      updateAuthLinks();
      closeAuth();
      if (currentUser.role === 'admin') {
        window.location.href = 'dashboard.html';
        return;
      }
      showMessage('You are logged in. You can now preview documents.');
    } catch (error) {
      showMessage(error.message);
    }
  });

  registerForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    try {
      await authRequest('register', {
        name: document.getElementById('registerName').value,
        email: document.getElementById('registerEmail').value,
        password: document.getElementById('registerPassword').value
      });
      currentUser = null;
      updateAuthLinks();
      document.getElementById('loginEmail').value = document.getElementById('registerEmail').value;
      document.getElementById('loginPassword').value = '';
      showAuth('login');
      showMessage('Registration successful. Please log in to continue.');
    } catch (error) {
      showMessage(error.message);
    }
  });

  document.addEventListener('click', (event) => {
    const downloadLink = event.target.closest('.download-link');
    if (downloadLink && !currentUser) {
      event.preventDefault();
      window.location.href = 'user-login.html';
    }
  });

  if (window.location.hash === '#login') showAuth('login');
  if (window.location.hash === '#register') showAuth('register');
}

async function setupAdminAccess() {
  const response = await fetch(`${AUTH_URL}?action=me`);
  const result = await response.json();

  if (result.user && result.user.role !== 'admin') {
    // A signed-in regular user has no business here — send them back to the public page.
    sessionStorage.setItem('legalhubNotice', 'That workspace is for administrators only.');
    window.location.replace('index.html');
    return false;
  }

  if (!result.user) {
    // Not signed in at all — invite them to sign in as an admin.
    window.location.replace('admin-login.html');
    return false;
  }

  return true;
}

function setupAdminLogout(buttonId) {
  document.getElementById(buttonId)?.addEventListener('click', async (event) => {
    event.preventDefault();
    try {
      await authRequest('logout');
    } catch (error) {
      // Even if the request fails, still send the admin back to the public page.
    }
    window.location.href = 'index.html';
  });
}

function renderCategories(categories = baseCategories) {
  const target = document.getElementById('categoriesGrid');
  if (!target) return;

  target.innerHTML = categories.length
    ? categories.map((category) => `
    <a class="category-card" href="#${libraryCategoryId(category.name)}">
      <img src="${escapeHtml(category.image || defaultImage)}" alt="${escapeHtml(category.name)}" />
      <div class="category-card-content">
        <div class="category-icon"><i class="fas fa-${category.icon || 'folder'}"></i></div>
        <h3>${escapeHtml(category.name)}</h3>
        <small>${category.document_count} documents</small>
      </div>
    </a>
  `).join('')
    : '<p class="library-empty">No matching categories found.</p>';
}

function renderFeaturedPosts(posts) {
  const target = document.getElementById('featuredGrid');
  if (!target) return;

  const featured = posts.slice(0, 3);
  target.innerHTML = featured.length ? featured.map((item) => `
    <article class="feature-card">
      <img src="${escapeHtml(getPostImage(item))}" alt="${escapeHtml(item.title)}" />
      <div class="feature-card-content">
        <div class="meta-row">
          <span class="tag">${escapeHtml(item.type)}</span>
          <span>${formatDate(item.createdAt)}</span>
        </div>
        <h3>${escapeHtml(item.title)}</h3>
        <p>${escapeHtml(item.summary)}</p>
        <div class="action-row">
          <a href="#${libraryCategoryId(item.category)}" class="button outline"><i class="fas fa-book-open"></i> Read in library</a>
        </div>
      </div>
    </article>
  `).join('') : '<p class="library-empty">No featured documents match your search.</p>';
}

function renderPublicPosts(posts) {
  const target = document.getElementById('publicPosts');
  if (!target) return;

  if (posts.length === 0) {
    target.innerHTML = '<p class="library-empty">No public documents match your search.</p>';
    return;
  }

  const groups = baseCategories.map((category) => ({
    name: category.name,
    posts: posts.filter((item) => String(item.category || '').toLowerCase() === category.name.toLowerCase())
  }));
  const knownCategories = new Set(baseCategories.map((category) => category.name.toLowerCase()));
  posts.forEach((item) => {
    const category = String(item.category || 'Other');
    if (!knownCategories.has(category.toLowerCase()) && !groups.some((group) => group.name.toLowerCase() === category.toLowerCase())) {
      groups.push({ name: category, posts: posts.filter((entry) => String(entry.category || 'Other').toLowerCase() === category.toLowerCase()) });
    }
  });

  target.innerHTML = groups.map((group) => `
    <section class="library-category-group" id="${libraryCategoryId(group.name)}">
      <div class="library-category-heading">
        <h3><i class="fas fa-folder-open"></i> ${escapeHtml(group.name)}</h3>
        <span>${group.posts.length} document${group.posts.length === 1 ? '' : 's'}</span>
      </div>
      ${group.posts.length
        ? `<div class="library-category-grid">${group.posts.map((item) => `
            <article class="public-card">
              <img src="${escapeHtml(getPostImage(item))}" alt="${escapeHtml(item.title)}" />
              <div class="public-card-content">
                <div class="meta-row">
                  <span class="tag">${escapeHtml(item.category)}</span>
                  <span>${escapeHtml(item.type)}</span>
                </div>
                <h3>${escapeHtml(item.title)}</h3>
                <p>${escapeHtml(item.summary)}</p>
                <div class="action-row">
                  ${item.pdf
                    ? `<a href="${escapeHtml(getReaderUrl(item.pdf))}" class="button download-link"><i class="fas fa-book-open"></i> Preview PDF</a>`
                    : '<span class="text-muted"><i class="fas fa-file-lines"></i> Public summary</span>'}
                </div>
              </div>
            </article>
          `).join('')}</div>`
        : '<p class="library-empty">No public documents in this category yet.</p>'}
    </section>
  `).join('');

}

function renderUploads(posts) {
  const target = document.getElementById('recentUploads');
  if (!target) return;

  const query = document.getElementById('uploadSearch')?.value.trim().toLowerCase() || '';
  const filteredPosts = posts.filter((item) => `${item.title} ${item.category} ${item.type}`.toLowerCase().includes(query));
  const count = document.getElementById('uploadCount');
  if (count) count.textContent = posts.length;

  target.innerHTML = filteredPosts.length ? filteredPosts.map((item) => `
    <div class="upload-item" data-upload-id="${Number(item.id)}">
      <img src="${escapeHtml(getPostImage(item))}" alt="${escapeHtml(item.title)}" />
      <div class="upload-item-info">
        <h4>${escapeHtml(item.title)}</h4>
        <p>${escapeHtml(item.category)} · ${escapeHtml(item.type)}</p>
      </div>
      <button type="button" class="icon-button delete-upload" data-post-id="${Number(item.id)}" aria-label="Delete ${escapeHtml(item.title)}" title="Delete document">
        <i class="fas fa-trash-can" aria-hidden="true"></i>
      </button>
    </div>
  `).join('') : '<p class="dashboard-empty">No matching documents.</p>';
}

async function deletePost(postId, button) {
  if (!window.confirm('Delete this document from the public library? This cannot be undone.')) return;

  button.disabled = true;
  button.innerHTML = '<i class="fas fa-spinner fa-spin" aria-hidden="true"></i>';
  try {
    const response = await fetch(API_URL, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ id: postId })
    });
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || 'Unable to delete document.');
    const posts = await getPosts();
    renderUploads(posts);
    showMessage('The document was deleted from the public library.');
  } catch (error) {
    button.disabled = false;
    button.innerHTML = '<i class="fas fa-trash-can" aria-hidden="true"></i>';
    showMessage(error.message);
  }
}

function renderAdminMessages(messages = []) {
  const target = document.getElementById('adminMessageList');
  if (!target) return;

  target.innerHTML = messages.length
    ? messages.map((message) => `
      <article class="admin-message ${message.status === 'unread' ? 'is-unread' : ''}" data-message-id="${message.id}" role="button" tabindex="0" aria-expanded="false">
        <div class="admin-message-heading"><strong>${escapeHtml(message.subject)}</strong><span class="admin-message-status">${message.status === 'unread' ? 'New' : 'Read'}</span><time>${new Date(message.created_at).toLocaleString()}</time></div>
        <p class="admin-message-sender">${escapeHtml(message.sender_name)} · ${escapeHtml(message.sender_email)}</p>
        <p class="admin-message-body">${escapeHtml(message.body)}</p>
      </article>
    `).join('')
    : '<p class="dashboard-empty">No messages yet.</p>';

  target.querySelectorAll('.admin-message').forEach((messageCard) => {
    const expandMessage = () => {
      const isExpanded = messageCard.classList.toggle('is-expanded');
      messageCard.setAttribute('aria-expanded', String(isExpanded));
      if (isExpanded && messageCard.classList.contains('is-unread')) {
        markAdminMessageRead(messageCard).catch((error) => showMessage(error.message));
      }
    };
    messageCard.addEventListener('click', expandMessage);
    messageCard.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        expandMessage();
      }
    });
  });
}

async function markAdminMessageRead(messageCard) {
  const response = await fetch(`${MESSAGES_URL}?action=mark_read`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ id: messageCard.dataset.messageId })
  });
  const result = await response.json();
  if (!response.ok || !result.success) throw new Error(result.message || 'Unable to mark message as read.');
  messageCard.classList.remove('is-unread');
  messageCard.querySelector('.admin-message-status').textContent = 'Read';
}

async function loadAdminMessages() {
  const response = await fetch(`${MESSAGES_URL}?action=inbox`, { credentials: 'same-origin' });
  const result = await response.json();
  if (!response.ok || !result.success) throw new Error(result.message || 'Unable to load member messages.');
  renderAdminMessages(result.messages);
}

function setupAdminPanel() {
  const form = document.getElementById('adminForm');
  const imageUpload = document.getElementById('imageUpload');
  const imagePreview = document.getElementById('imagePreview');
  const pdfUpload = document.getElementById('pdfUpload');
  const imageStatus = document.getElementById('imageStatus');
  const pdfStatus = document.getElementById('pdfStatus');
  const submitButton = form?.querySelector('.submit-btn');
  const adminAccountForm = document.getElementById('adminAccountForm');
  const promoteAdminForm = document.getElementById('promoteAdminForm');
  let uploadedPdf = '';
  let uploadedPdfName = '';
  let preparedImage = null;

  document.getElementById('uploadSearch')?.addEventListener('input', async () => {
    renderUploads(await getPosts());
  });

  document.getElementById('recentUploads')?.addEventListener('click', (event) => {
    const button = event.target.closest('.delete-upload');
    if (button) deletePost(Number(button.dataset.postId), button);
  });

  imageUpload?.addEventListener('change', async (event) => {
    const [file] = event.target.files;
    if (!file) return;

    preparedImage = null;
    if (imageStatus) imageStatus.textContent = `${file.name} is ready to upload.`;
    preparedImage = await resizeImageFile(file);

    const reader = new FileReader();
    reader.onload = (e) => {
      imagePreview.innerHTML = `<img src="${e.target.result}" alt="Preview" />`;
      imagePreview.classList.remove('hidden');
      document.getElementById('postImage').value = e.target.result;
    };
    reader.readAsDataURL(file);
  });

  pdfUpload?.addEventListener('change', (event) => {
    const [file] = event.target.files;
    if (!file) return;

    uploadedPdfName = file.name;
    const reader = new FileReader();
    reader.onload = (e) => {
      uploadedPdf = e.target.result;
      if (pdfStatus) pdfStatus.textContent = `${file.name} is ready to publish.`;
    };
    reader.readAsDataURL(file);
  });

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();

    const title = document.getElementById('postTitle').value.trim();
    const category = document.getElementById('postCategory').value;
    const type = document.getElementById('postType').value;
    const summary = document.getElementById('postSummary').value.trim();
    if (!title || !summary) {
      showMessage('Please complete the title and summary before publishing.');
      return;
    }

    const formData = new FormData();
    formData.append('title', title);
    formData.append('category', category);
    formData.append('type', type);
    formData.append('summary', summary);
    formData.append('image_url', document.getElementById('postImage').value.trim());
    formData.append('pdf_url', document.getElementById('postPdf').value.trim());
    if (imageUpload.files[0]) {
      preparedImage = preparedImage || await resizeImageFile(imageUpload.files[0]);
      formData.append('image_file', preparedImage);
    }
    if (pdfUpload.files[0]) formData.append('pdf_file', pdfUpload.files[0]);

    try {
      if (submitButton) {
        submitButton.disabled = true;
        submitButton.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Publishing...';
      }
      const response = await fetch(API_URL, { method: 'POST', body: formData });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || 'Publishing failed.');

      renderUploads(await getPosts());
      form.reset();
      preparedImage = null;
      imagePreview.classList.add('hidden');
      imagePreview.innerHTML = '';
      if (imageStatus) imageStatus.textContent = '';
      uploadedPdf = '';
      uploadedPdfName = '';
      if (pdfStatus) pdfStatus.textContent = '';
      showMessage('Your legal post has been published and is now visible to the public.');
    } catch (error) {
      showMessage(error.message);
    } finally {
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.innerHTML = '<i class="fas fa-cloud-arrow-up"></i> Publish to public library';
      }
    }
  });

  adminAccountForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = adminAccountForm.querySelector('button');
    if (button) button.disabled = true;

    try {
      const response = await fetch(`${AUTH_URL}?action=create_admin`, {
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
      if (!response.ok || !result.success) throw new Error(result.message || 'Unable to create administrator.');
      adminAccountForm.reset();
      showMessage('Administrator account created. They can now use Admin login.');
    } catch (error) {
      showMessage(error.message);
    } finally {
      if (button) button.disabled = false;
    }
  });

  promoteAdminForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = promoteAdminForm.querySelector('button');
    if (button) button.disabled = true;

    try {
      const response = await fetch(`${AUTH_URL}?action=promote_admin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ email: document.getElementById('promoteAdminEmail').value.trim() })
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || 'Unable to promote user.');
      promoteAdminForm.reset();
      showMessage('User promoted to administrator. They can now use Admin login.');
    } catch (error) {
      showMessage(error.message);
    } finally {
      if (button) button.disabled = false;
    }
  });
}

function setupSectionSearches() {
  const featuredSearch = document.getElementById('featuredSearch');
  const categorySearch = document.getElementById('categorySearch');
  const librarySearch = document.getElementById('librarySearch');

  featuredSearch?.addEventListener('input', () => {
    const query = featuredSearch.value.trim().toLowerCase();
    const filtered = publicPostsCache.filter((item) => `${item.title} ${item.category} ${item.type} ${item.summary}`.toLowerCase().includes(query));
    renderFeaturedPosts(filtered);
  });

  categorySearch?.addEventListener('input', () => {
    const query = categorySearch.value.trim().toLowerCase();
    renderCategories(baseCategories.filter((category) => category.name.toLowerCase().includes(query)));
  });

  librarySearch?.addEventListener('input', () => {
    const query = librarySearch.value.trim().toLowerCase();
    const filtered = publicPostsCache.filter((item) => `${item.title} ${item.category} ${item.type} ${item.summary}`.toLowerCase().includes(query));
    renderPublicPosts(filtered);
  });
}

async function renderPage() {
  const posts = await getPosts();
  publicPostsCache = posts;
  baseCategories.forEach((category) => {
    category.document_count = posts.filter(
      (item) => String(item.category || '').toLowerCase() === category.name.toLowerCase()
    ).length;
  });
  updateLibraryStats(posts);
  renderCategories();
  renderFeaturedPosts(posts);
  renderPublicPosts(posts);
  renderUploads(posts);
}

document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('publicPage')) {
    setupAuth();
    setupMemberMessages();
    renderCategories();
    renderPage().catch((error) => showMessage(error.message));
    setupSectionSearches();

    const notice = sessionStorage.getItem('legalhubNotice');
    if (notice) {
      sessionStorage.removeItem('legalhubNotice');
      showMessage(notice);
    }
  }

  if (document.getElementById('adminPage')) {
    setupAdminAccess().then((allowed) => {
      if (!allowed) return;
      getPosts().then(renderUploads).catch((error) => showMessage(error.message));
      loadAdminMessages().catch((error) => showMessage(error.message));
      setupAdminPanel();
      setupAdminLogout('adminLogout');
    }).catch(() => window.location.replace('admin-login.html'));
  }

});