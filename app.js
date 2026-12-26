const tg = window.Telegram?.WebApp;
if (tg) {
  tg.ready();
  tg.expand();
}

const API_URL = "https://alongside-gas-keenly.ngrok-free.dev";

const screens = {
  welcome: document.getElementById('screen-welcome'),
  register: document.getElementById('screen-register'),
  profile: document.getElementById('screen-profile'),
};

function showScreen(name) {
  Object.values(screens).forEach(s => s.classList.remove('active'));
  screens[name].classList.add('active');
  if (name === 'register') initRegisterScreen();
}

function getUserId() {
  const tgUser = tg?.initDataUnsafe?.user;
  return tgUser?.id ? String(tgUser.id) : "unknown";
}

async function apiRegister(profile) {
  const resp = await fetch(`${API_URL}/api/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ user_id: getUserId(), ...profile }),
  });
  return resp.json();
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
  };
  reader.readAsDataURL(file);
});

// --- Регистрация ---
document.getElementById('register-form').addEventListener('submit', async (e) => {
  e.preventDefault();

  const usernameInput = document.getElementById('reg-username');
  const nickInput = document.getElementById('reg-bot');
  let username = usernameInput.value.trim().replace(/^@/, '').toLowerCase();
  let botNick = nickInput.value.trim().replace(/^@/, '');

  if (!username) { alert('Введи username'); return; }
  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    alert('Username: только латиница, цифры и _, от 3 до 20 символов');
    return;
  }
  if (!botNick) { alert('Введите ник'); return; }

  const profile = {
    username,
    botNick,
    avatar: window._pendingAvatar || null,
  };

  const result = await apiRegister(profile);
  if (!result.ok) {
    alert(result.error === 'username_taken'
      ? 'Такой username уже занят. Попробуй другой'
      : 'Ошибка регистрации');
    return;
  }

  window._pendingAvatar = null;
  renderProfile(result.profile);
  showScreen('profile');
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
  document.getElementById('profile-meta').textContent = avatarSrc
    ? 'Аватар установлен ✅'
    : 'Аватар не установлен';

  const tiles = [];
  if (data.botNick) tiles.push({ icon: '🤖', label: data.botNick });
  if (data.username) tiles.push({ icon: '👤', label: '@' + data.username });
  if (avatarSrc) tiles.push({ icon: '🖼️', label: 'Аватар' });
  tiles.push({ icon: '✨', label: 'Скоро тут будет контент' });

  document.getElementById('profile-grid').innerHTML = tiles
    .map(t => `
      <div class="tt-tile">
        <span class="tt-tile-icon">${t.icon}</span>
        <span class="tt-tile-label">${escapeHtml(t.label)}</span>
      </div>
    `)
    .join('');
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// --- Кнопки профиля ---
document.getElementById('btn-edit').addEventListener('click', async () => {
  const profile = await apiGetProfile();
  if (!profile) return;

  document.getElementById('reg-username').value = profile.username || '';
  document.getElementById('reg-bot').value = profile.botNick || '';
  document.getElementById('reg-username').readOnly = true;
  window._pendingAvatar = null;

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

document.getElementById('btn-share').addEventListener('click', async () => {
  const profile = await apiGetProfile();
  if (!profile) return;
  const text = `Мой профиль в Ближе: @${profile.username}`;
  if (tg) {
    tg.openTelegramLink(`https://t.me/share/url?url=https://t.me/&text=${encodeURIComponent(text)}`);
  } else {
    alert(text);
  }
});

document.getElementById('btn-logout').addEventListener('click', () => {
  showScreen('welcome');
});

// --- Старт ---
document.getElementById('btn-start').addEventListener('click', async () => {
  const profile = await apiGetProfile();
  if (profile && profile.username) {
    renderProfile(profile);
    showScreen('profile');
  } else {
    showScreen('register');
  }
});

// --- Загрузка ---
window.addEventListener('load', async () => {
  const profile = await apiGetProfile();
  if (profile && profile.username) {
    renderProfile(profile);
    showScreen('profile');
  } else {
    showScreen('welcome');
  }
});