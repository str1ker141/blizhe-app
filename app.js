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

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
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

  const bioEl = document.getElementById('profile-bio');
  bioEl.textContent = data.bio || '';
  bioEl.parentElement.style.display = data.bio ? 'block' : 'none';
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

// ===== ВКЛАДКИ ПРОФИЛЯ =====
const tabContents = {
  grid: document.getElementById('tab-grid'),
  likes: document.getElementById('tab-likes'),
  private: document.getElementById('tab-private'),
};

document.querySelectorAll('.tt-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tt-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');

    Object.values(tabContents).forEach(c => c.style.display = 'none');
    const key = tab.dataset.tab;
    if (tabContents[key]) {
      tabContents[key].style.display = 'flex';
      tabContents[key].style.flexDirection = 'column';
      tabContents[key].style.flex = '1';
      tabContents[key].style.minHeight = '0';
    }
  });
});

// ===== АНКЕТА ПАРЫ =====
const PAIR_KEY = 'blizhe_pair';

function loadPair() {
  try { return JSON.parse(localStorage.getItem(PAIR_KEY)) || {}; }
  catch { return {}; }
}

function savePair(data) {
  localStorage.setItem(PAIR_KEY, JSON.stringify(data));
}

function fillPairForm() {
  const p = loadPair();
  document.getElementById('pair-duration').value = p.duration || '';
  document.getElementById('pair-movies').value = p.movies || '';
  document.getElementById('pair-games').value = p.games || '';
}

function hidePairFormIfFilled() {
  const p = loadPair();
  if (p.duration && p.movies && p.games) {
    document.getElementById('pair-form').style.display = 'none';
    document.getElementById('assistant-chat').style.display = 'flex';
  }
}

document.getElementById('btn-save-pair').addEventListener('click', () => {
  const duration = document.getElementById('pair-duration').value.trim();
  const movies = document.getElementById('pair-movies').value.trim();
  const games = document.getElementById('pair-games').value.trim();

  if (!duration || !movies || !games) {
    showToast('Заполни все поля анкеты 🙏');
    return;
  }

  savePair({ duration, movies, games });
  document.getElementById('pair-form').style.display = 'none';
  document.getElementById('assistant-chat').style.display = 'flex';
  showToast('Анкета сохранена ✅');
  assistantStart();
});

// ===== ЧАТ С ЛЮБОВНЫМ КУРАТОРОМ =====
const chatMessages = document.getElementById('chat-messages');
const chatInput = document.getElementById('chat-input');

function addMessage(text, who = 'assistant') {
  const div = document.createElement('div');
  div.className = `chat-msg ${who}`;

  let html = escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/^-\s?(.+)$/gm, '• $1')
    .replace(/^\*\s?(.+)$/gm, '• $1')
    .replace(/\n/g, '<br>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');

  div.innerHTML = html;
  chatMessages.appendChild(div);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  return div;
}

function showTyping() {
  const typing = document.createElement('div');
  typing.className = 'chat-msg assistant typing';
  typing.innerHTML = '<span></span><span></span><span></span>';
  chatMessages.appendChild(typing);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  return typing;
}

function removeTyping(el) {
  if (el && el.parentNode) el.parentNode.removeChild(el);
}

async function askAgent(message) {
  const resp = await fetch(`${API_URL}/api/agent`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message }),
  });
  const data = await resp.json();
  return data.reply || 'Не удалось получить ответ 😔';
}

function assistantStart() {
  chatMessages.innerHTML = '';
  addMessage('Привет! Я твой любовный куратор 💞 Напиши /help, чтобы увидеть команды.', 'assistant');
}

document.getElementById('btn-chat-send').addEventListener('click', sendChat);
chatInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') sendChat();
});

// --- Категории фильмов и игр ---
const MOVIE_GENRES = ['🎭 Комедии', '💔 Драмы', '🚀 Фантастика', '👻 Ужасы', '💕 Романтика', '🌸 Аниме'];
const GAME_GENRES = ['🤝 Кооп', '⚔️ Соревновательные', '🧩 Головоломки', '📖 Сюжетные', '👻 Хорроры'];
const YEAR_OPTIONS = [
  { label: '🆕 Новый (в этом году)', query: '2026' },
  { label: '📅 Средний (1–3 года назад)', query: '2022–2025' },
  { label: '🎞️ Старый (более 5 лет назад)', query: 'до 2021' },
];

const RAVE_TEXT = [
  '🎬 Для совместного просмотра рекомендую приложение Rave:',
  '',
  '1. Откройте [rave.io](https://rave.io/ru) на компьютере или скачайте приложение из Google Play / RuStore на Android.',
  '2. Зарегистрируйтесь — по почте или через соцсети.',
  '3. Создайте комнату и выберите, что смотрите: YouTube, VK Видео и другие.',
  '4. Скопируйте ссылку-приглашение и отправьте друзьям.',
  '5. Смотрите вместе — видео синхронизировано у всех.',
  '',
  '⚠️ На iPhone приложение недоступно — Apple удалила Rave из App Store, остаётся только браузер на сайте.',
].join('\n');

let chatState = { mode: 'idle', genre: null, raveShown: false };

function addOptions(options) {
  const row = document.createElement('div');
  row.className = 'chat-options';
  options.forEach(opt => {
    const btn = document.createElement('button');
    btn.className = 'chat-option';
    btn.textContent = typeof opt === 'string' ? opt : opt.label;
    btn.addEventListener('click', () => {
      document.querySelectorAll('.chat-options').forEach(el => el.remove());
      const value = typeof opt === 'string' ? opt.replace(/^[^\s]+\s/, '') : opt.query;
      chatInput.value = value;
      sendChat();
    });
    row.appendChild(btn);
  });
  chatMessages.appendChild(row);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

async function handleCommand(text) {
  const lower = text.toLowerCase().trim();

  if (lower === '/help') {
    const helpText = [
      '📋 Команды:',
      '1. /help — список команд',
      '2. /games — идеи игр для пары',
      '3. /movies — идеи фильмов',
      '4. /questions — вопросы для сближения',
      '5. /date — идеи для свидания',
      '6. /reset — очистить чат',
      '',
      '💞 А ещё просто пиши мне — я любовный куратор.',
    ].join('\n');

    addMessage(helpText, 'assistant');
    return true;
  }

  if (lower === '/reset') {
    chatMessages.innerHTML = '';
    addMessage('Чат очищен ✨ Давай начнём заново.', 'assistant');
    return true;
  }

  if (lower === '/movies' || lower === 'фильмы') {
    if (!chatState.raveShown) {
      addMessage(RAVE_TEXT, 'assistant');
      chatState.raveShown = true;
      setTimeout(() => {
        addMessage('Теперь выбери категорию фильмов 🎬', 'assistant');
        addOptions(MOVIE_GENRES);
        chatState.mode = 'choose_movie_genre';
      }, 1500);
    } else {
      addMessage('Выбери категорию фильмов 🎬', 'assistant');
      addOptions(MOVIE_GENRES);
      chatState.mode = 'choose_movie_genre';
    }
    return true;
  }

  if (lower === '/games' || lower === 'игры' || lower === 'во что поиграть') {
    addMessage('Выбери жанр игр 🎮', 'assistant');
    addOptions(GAME_GENRES);
    chatState.mode = 'choose_game_genre';
    return true;
  }

  if (chatState.mode === 'choose_movie_genre') {
    const genre = MOVIE_GENRES.find(g => {
      const clean = g.replace(/^[^\s]+\s/, '').toLowerCase();
      return clean === lower || lower.includes(clean);
    });
    if (genre) {
      chatState.genre = genre.replace(/^[^\s]+\s/, '');
      chatState.mode = 'choose_movie_year';
      addMessage(`Жанр: ${chatState.genre}. Теперь выбери возраст фильма 📅`, 'assistant');
      addOptions(YEAR_OPTIONS);
      return true;
    }
    addMessage('Не понял категорию 😅 Напиши /movies, чтобы выбрать заново.', 'assistant');
    return true;
  }

  if (chatState.mode === 'choose_movie_year') {
    const yearOpt = YEAR_OPTIONS.find(y => {
      const clean = y.label.replace(/^[^\s]+\s/, '').toLowerCase();
      return clean === lower || lower.includes(clean) || y.query === lower;
    });
    if (yearOpt) {
      chatState.mode = 'idle';
      const genre = chatState.genre;
      chatState.genre = null;
      const typing = showTyping();
      try {
        const reply = await askAgent(
          `Подбери 6-7 фильмов в жанре «${genre}», ${yearOpt.label.toLowerCase()}, ` +
          `для просмотра вдвоём. Оформи НУМЕРОВАННЫМ списком (1., 2., 3. ...). ` +
          `Для каждого фильма: название, год и оценка IMDb со звёздочкой (например: ⭐ 8.5). ` +
          `Без вступлений и лишних слов.`
        );
        removeTyping(typing);
        addMessage(reply, 'assistant');
      } catch {
        removeTyping(typing);
        addMessage('Не удалось получить ответ 😔 Попробуй позже.', 'assistant');
      }
      return true;
    }
    addMessage('Не понял выбор 😅 Выбери один из кнопок выше.', 'assistant');
    return true;
  }

  if (chatState.mode === 'choose_game_genre') {
    const genre = GAME_GENRES.find(g => {
      const clean = g.replace(/^[^\s]+\s/, '').toLowerCase();
      return clean === lower || lower.includes(clean);
    });
    if (genre) {
      chatState.mode = 'idle';
      const cleanGenre = genre.replace(/^[^\s]+\s/, '');
      const typing = showTyping();
      try {
        const reply = await askAgent(
          `Подбери 6-7 игр в жанре «${cleanGenre}» для игры вдвоём. ` +
          `Оформи НУМЕРОВАННЫМ списком (1., 2., 3. ...). Без вступлений.`
        );
        removeTyping(typing);
        addMessage(reply, 'assistant');
      } catch {
        removeTyping(typing);
        addMessage('Не удалось получить ответ 😔 Попробуй позже.', 'assistant');
      }
      return true;
    }
    addMessage('Не понял жанр 😅 Напиши /games, чтобы выбрать заново.', 'assistant');
    return true;
  }

  return false;
}

async function sendChat() {
  const text = chatInput.value.trim();
  if (!text) return;

  addMessage(text, 'user');
  chatInput.value = '';
  chatInput.focus();

  const handled = await handleCommand(text);
  if (handled) return;

  const typing = showTyping();
  try {
    const reply = await askAgent(text);
    removeTyping(typing);
    addMessage(reply, 'assistant');
  } catch {
    removeTyping(typing);
    addMessage('Не удалось получить ответ 😔 Попробуй позже.', 'assistant');
  }
}

// ===== ФОТО НА ДОСКЕ =====
const PHOTO_KEY = 'blizhe_photos';
const MAX_PHOTO_WIDTH = 800;
const JPEG_QUALITY = 0.7;

function loadPhotos() {
  try { return JSON.parse(localStorage.getItem(PHOTO_KEY)) || {}; }
  catch { return {}; }
}

function savePhotos(obj) {
  localStorage.setItem(PHOTO_KEY, JSON.stringify(obj));
}

function compressImage(file, maxWidth = MAX_PHOTO_WIDTH, quality = JPEG_QUALITY) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let w = img.width;
        let h = img.height;

        if (w > maxWidth) {
          h = Math.round(h * maxWidth / w);
          w = maxWidth;
        }

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function renderPhotos() {
  const photos = loadPhotos();
  document.querySelectorAll('.polaroid').forEach(el => {
    const slot = el.dataset.slot;
    const photoBox = el.querySelector('.polaroid-photo');
    const src = photos[slot];

    photoBox.classList.remove('empty');
    el.classList.remove('has-photo');

    if (src) {
      photoBox.innerHTML = `<img src="${src}" alt="photo">`;
      el.classList.add('has-photo');
    } else {
      photoBox.innerHTML = '';
      photoBox.classList.add('empty');
    }
  });
}

document.querySelectorAll('.polaroid').forEach(el => {
  el.addEventListener('click', () => {
    const slot = el.dataset.slot;
    const photos = loadPhotos();
    const src = photos[slot];

    if (src) {
      const lightbox = document.getElementById('lightbox');
      const img = document.getElementById('lightbox-img');
      img.src = src;
      lightbox.classList.add('show');
    } else {
      const input = document.getElementById('photo-file');
      input.dataset.slot = slot;
      input.click();
    }
  });
});

document.getElementById('photo-file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  const slot = e.target.dataset.slot;
  if (!file || slot === undefined) return;

  showToast('Сжимаю фото...');

  try {
    const compressed = await compressImage(file);
    const photos = loadPhotos();
    photos[slot] = compressed;
    savePhotos(photos);
    renderPhotos();
    showToast('Фото добавлено ✅');
  } catch (err) {
    showToast('Не удалось обработать фото 😔');
  }

  e.target.value = '';
});

document.getElementById('lightbox-close').addEventListener('click', () => {
  document.getElementById('lightbox').classList.remove('show');
});

document.getElementById('lightbox').addEventListener('click', (e) => {
  if (e.target.id === 'lightbox') {
    document.getElementById('lightbox').classList.remove('show');
  }
});

renderPhotos();

// При загрузке
fillPairForm();
hidePairFormIfFilled();
if (loadPair().duration) assistantStart();
