const tg = window.Telegram?.WebApp;
if (tg) {
  tg.ready();
  tg.expand();
}

const API_URL = "https://blizhe-server.onrender.com";

const screens = {
  welcome: document.getElementById('screen-welcome'),
  register: document.getElementById('screen-register'),
  profile: document.getElementById('screen-profile'),
};

const loader = document.getElementById('loader');
const toast = document.getElementById('toast');

function showLoader() { loader.classList.remove('hidden'); }
function hideLoader() { loader.classList.add('hidden'); }

let toastTimeout;
function showToast(text) {
  toast.textContent = text;
  toast.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove('show'), 3000);
}

function showScreen(name) {
  Object.values(screens).forEach(s => s.classList.remove('active'));
  screens[name].classList.add('active');
  if (name === 'register') initRegisterScreen();
}

function getUserId() {
  const tgUser = tg?.initDataUnsafe?.user;
  return tgUser?.id ? String(tgUser.id) : "unknown";
}

// --- Тема ---
const THEME_KEY = 'blizhe_theme';

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  document.querySelectorAll('#btn-theme, #btn-theme-reg')
    .forEach(btn => btn.textContent = theme === 'dark' ? '☀️' : '🌙');
  localStorage.setItem(THEME_KEY, theme);
}

function initTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  applyTheme(saved || (tg?.colorScheme === 'dark' ? 'dark' : 'light'));
}

initTheme();

document.getElementById('btn-theme').addEventListener('click', () => {
  const cur = document.documentElement.getAttribute('data-theme');
  applyTheme(cur === 'dark' ? 'light' : 'dark');
});

document.getElementById('btn-theme-reg').addEventListener('click', () => {
  const cur = document.documentElement.getAttribute('data-theme');
  applyTheme(cur === 'dark' ? 'light' : 'dark');
});

async function apiRegister(profile) {
  showLoader();
  try {
    const resp = await fetch(`${API_URL}/api/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user_id: getUserId(), ...profile }),
    });
    return await resp.json();
  } finally {
    hideLoader();
  }
}

async function apiGetProfile() {
  try {
    const resp = await fetch(`${API_URL}/api/profile/${getUserId()}`);
    if (!resp.ok) return null;
    const data = await resp.json();
    return data.profile || null;
  } catch {
    return null;
  }
}

// --- Username из Telegram + превью ---
function initRegisterScreen() {
  const tgUser = tg?.initDataUnsafe?.user;
  const input = document.getElementById('reg-username');
  const hint = document.getElementById('username-hint');

  if (tgUser && tgUser.username) {
    input.value = tgUser.username;
    input.readOnly = true;
    hint.textContent = 'Взято из Telegram ✅';
    hint.className = 'hint success';
  } else {
    input.value = '';
    input.readOnly = false;
    input.placeholder = 'Придумай username';
    hint.textContent = 'У тебя нет username в Telegram — придумай свой';
    hint.className = 'hint error';
  }

  const preview = document.getElementById('avatar-preview');
  if (!preview.querySelector('img')) {
    preview.textContent = (input.value || '?').charAt(0).toUpperCase();
  }
}

document.getElementById('btn-back-register').addEventListener('click', () => {
  showScreen('welcome');
});

// Счётчик символов bio
const bioInput = document.getElementById('reg-bio');
const bioCounter = document.getElementById('bio-counter');
bioInput.addEventListener('input', () => {
  bioCounter.textContent = `${bioInput.value.length}/160`;
});

// --- Аватар ---
document.getElementById('btn-upload-avatar').addEventListener('click', () => {
  document.getElementById('avatar-file').click();
});

document.getElementById('avatar-file').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (ev) => {
    const dataUrl = ev.target.result;
    const preview = document.getElementById('avatar-preview');
    preview.innerHTML = `<img src="${dataUrl}" alt="avatar">`;
    window._pendingAvatar = dataUrl;
    showToast('Аватар выбран ✅');
  };
  reader.readAsDataURL(file);
});

// --- Регистрация ---
document.getElementById('register-form').addEventListener('submit', async (e) => {
  e.preventDefault();

  const usernameInput = document.getElementById('reg-username');
  const nickInput = document.getElementById('reg-bot');
  const bioVal = document.getElementById('reg-bio').value.trim().slice(0, 160);
  let username = usernameInput.value.trim().replace(/^@/, '').toLowerCase();
  let botNick = nickInput.value.trim().replace(/^@/, '');

  if (!username) { showToast('Введи username'); return; }
  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    showToast('Username: латиница, цифры и _, 3–20 символов');
    return;
  }
  if (!botNick) { showToast('Введите ник'); return; }

  const profile = { username, botNick, bio: bioVal, avatar: window._pendingAvatar || null };

  const result = await apiRegister(profile);
  if (!result.ok) {
    showToast(result.error === 'username_taken'
      ? 'Такой username уже занят'
      : 'Ошибка регистрации');
    return;
  }

  window._pendingAvatar = null;
  renderProfile(result.profile);
  showScreen('profile');
  showToast('Профиль сохранён 🎉');
});

// --- Профиль ---
function renderProfile(data) {
  const avatarEl = document.getElementById('profile-avatar');
  const avatarSrc = data.avatar
    ? (data.avatar.startsWith('http') || data.avatar.startsWith('/') ? API_URL + data.avatar : data.avatar)
    : null;

  if (avatarSrc) {
    avatarEl.innerHTML = `<img src="${avatarSrc}" alt="avatar">`;
  } else {
    avatarEl.textContent = (data.username || '?').charAt(0).toUpperCase();
  }

  document.getElementById('profile-name').textContent = data.botNick || '—';
  document.getElementById('profile-username').textContent = data.username ? '@' + data.username : '—';
  document.getElementById('profile-bio').textContent = data.bio || '';
}

// --- Редактирование ---
document.getElementById('btn-edit').addEventListener('click', async () => {
  const profile = await apiGetProfile();
  if (!profile) { showToast('Профиль не найден'); return; }

  document.getElementById('reg-username').value = profile.username || '';
  document.getElementById('reg-bot').value = profile.botNick || '';
  document.getElementById('reg-bio').value = profile.bio || '';
  document.getElementById('reg-username').readOnly = true;
  window._pendingAvatar = null;

  document.getElementById('bio-counter').textContent = `${(profile.bio || '').length}/160`;

  const preview = document.getElementById('avatar-preview');
  if (profile.avatar) {
    const src = profile.avatar.startsWith('http') || profile.avatar.startsWith('/')
      ? API_URL + profile.avatar
      : profile.avatar;
    preview.innerHTML = `<img src="${src}" alt="avatar">`;
  } else {
    preview.textContent = (profile.username || '?').charAt(0).toUpperCase();
  }

  showScreen('register');
});

document.getElementById('btn-logout').addEventListener('click', () => {
  showScreen('welcome');
  showToast('Вы вышли из профиля');
});

// --- Старт ---
document.getElementById('btn-start').addEventListener('click', async () => {
  showLoader();
  const profile = await apiGetProfile();
  hideLoader();
  if (profile && profile.username) {
    renderProfile(profile);
    showScreen('profile');
  } else {
    showScreen('register');
  }
});

// --- Загрузка ---
window.addEventListener('load', async () => {
  showLoader();
  const profile = await apiGetProfile();
  hideLoader();
  if (profile && profile.username) {
    renderProfile(profile);
    showScreen('profile');
  } else {
    showScreen('welcome');
  }
});