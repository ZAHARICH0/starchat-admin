const DB = {
  get(key, def) { try { return JSON.parse(localStorage.getItem(key)) ?? def; } catch { return def; } },
  set(key, val) { localStorage.setItem(key, JSON.stringify(val)); }
};

let users = DB.get('sc_users', []);
let messages = DB.get('sc_messages', {});
let reports = DB.get('sc_reports', []);
let promocodes = DB.get('sc_promos', {});
let features = DB.get('sc_features', {
  stars: true, daily: true, promo: true, search: true, reports: true, sendStars: true
});
let adminPassword = DB.get('sc_admin_pass', null);

const save = () => {
  DB.set('sc_users', users);
  DB.set('sc_messages', messages);
  DB.set('sc_reports', reports);
  DB.set('sc_promos', promocodes);
  DB.set('sc_features', features);
};

const $ = id => document.getElementById(id);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function avatarHtml(user) {
  if (!user.avatar) return user.name[0]?.toUpperCase() || '?';
  if (user.avatar.startsWith('http')) return `<img src="${user.avatar}" style="width:100%;height:100%;object-fit:cover">`;
  return user.avatar;
}

// ===== Вход =====
if (adminPassword) {
  // Пароль уже есть — показываем форму входа
  $('setupPassForm').classList.remove('active');
  $('adminLoginForm').classList.add('active');
} else {
  // Первый запуск — показываем форму создания пароля
  $('setupPassForm').classList.add('active');
  $('adminLoginForm').classList.remove('active');
}

// Создание пароля при первом запуске
$('setupPassForm').onsubmit = e => {
  e.preventDefault();
  const p1 = $('setupPass1').value;
  const p2 = $('setupPass2').value;
  if (p1.length < 4) return alert('Пароль должен быть минимум 4 символа');
  if (p1 !== p2) return alert('❌ Пароли не совпадают');
  DB.set('sc_admin_pass', p1);
  adminPassword = p1;
  alert('✅ Пароль создан! Запиши его на бумажку — восстановить будет невозможно.');
  $('setupPassForm').classList.remove('active');
  $('adminLoginForm').classList.add('active');
  $('adminPass').focus();
};

// Обычный вход
$('adminLoginForm').onsubmit = e => {
  e.preventDefault();
  if (!adminPassword) {
    alert('Пароль не установлен. Перезагрузи страницу.');
    return;
  }
  if ($('adminPass').value === adminPassword) {
    $('adminLogin').classList.remove('active');
    $('adminMain').classList.add('active');
    renderAll();
  } else {
    alert('❌ Неверный пароль');
    $('adminPass').value = '';
  }
};

// ===== Навигация =====
document.querySelectorAll('.nav-btn').forEach(b => b.onclick = () => {
  document.querySelectorAll('.nav-btn').forEach(x => x.classList.remove('active'));
  document.querySelectorAll('.section').forEach(x => x.classList.remove('active'));
  b.classList.add('active');
  $(b.dataset.section + 'Section').classList.add('active');
});

// ===== Пользователи =====
function renderUsers() {
  const box = $('usersList');
  if (users.length === 0) { box.innerHTML = '<p style="color:var(--text-dim)">Пока нет пользователей</p>'; return; }
  box.innerHTML = '';
  users.forEach(u => {
    const item = document.createElement('div');
    item.className = 'admin-item';
    let badges = '';
    if (u.isAdmin) badges += '<span class="badge admin">ADMIN</span>';
    if (u.frozen) badges += '<span class="badge frozen">🧊 FROZEN</span>';
    if (u.verified) badges += '<span class="badge verified">✓ VERIFIED</span>';
    item.innerHTML = `
      <div class="avatar">${avatarHtml(u)}</div>
      <div class="info">
        <div class="name">${u.name} ${u.verified ? (u.verifiedIcon || '✅') : ''}</div>
        <div class="meta">@${u.username} · ⭐ ${u.stars} · ID: ${u.id}</div>
      </div>
      <div class="badges">${badges}</div>
      <button class="btn-secondary">✏️</button>
    `;
    item.querySelector('button').onclick = () => openEditUser(u.id);
    box.appendChild(item);
  });
}

let editingUserId = null;
function openEditUser(id) {
  editingUserId = id;
  const u = users.find(x => x.id === id);
  $('editUserInfo').innerHTML = `
    <div class="avatar">${avatarHtml(u)}</div>
    <div><b>${u.name}</b><br><small style="color:var(--text-dim)">@${u.username}</small></div>
  `;
  $('editName').value = u.name;
  $('editAvatar').value = u.avatar || '';
  $('editStars').value = u.stars;
  $('editUsername').value = u.username;
  openModal('editUserModal');
}

function openModal(id) { $(id).classList.add('active'); }
function closeModal(id) { $(id).classList.remove('active'); }
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('.modal').classList.remove('active'));
document.querySelectorAll('.modal').forEach(m => m.onclick = e => { if (e.target === m) m.classList.remove('active'); });

$('saveUser').onclick = () => {
  const u = users.find(x => x.id === editingUserId);
  if (!u) return;
  const newName = $('editName').value.trim();
  const newUsername = $('editUsername').value.trim().toLowerCase();
  if (newName) u.name = newName;
  if (newUsername && newUsername !== u.username) {
    if (users.some(x => x.username === newUsername && x.id !== u.id)) return alert('Юзернейм занят');
    u.username = newUsername;
  }
  u.avatar = $('editAvatar').value.trim();
  u.stars = Math.max(0, parseInt($('editStars').value) || 0);
  save();
  renderUsers();
  closeModal('editUserModal');
};

$('toggleFreeze').onclick = () => {
  const u = users.find(x => x.id === editingUserId);
  u.frozen = !u.frozen;
  save();
  renderUsers();
  alert(u.frozen ? '🧊 Пользователь заморожен' : '✅ Пользователь разблокирован');
};

$('toggleVerify').onclick = () => {
  $('verifyIcon').value = '✅';
  $('verifyReason').value = '';
  openModal('verifyModal');
};

$('confirmVerify').onclick = () => {
  const u = users.find(x => x.id === editingUserId);
  u.verified = true;
  u.verifiedIcon = $('verifyIcon').value.trim() || '✅';
  u.verifiedReason = $('verifyReason').value.trim();
  save();
  renderUsers();
  closeModal('verifyModal');
  closeModal('editUserModal');
};

$('removeVerify').onclick = () => {
  const u = users.find(x => x.id === editingUserId);
  u.verified = false;
  u.verifiedIcon = '';
  u.verifiedReason = '';
  save();
  renderUsers();
};

$('toggleAdmin').onclick = () => {
  const u = users.find(x => x.id === editingUserId);
  u.isAdmin = !u.isAdmin;
  save();
  renderUsers();
  alert(u.isAdmin ? '🛡️ Админка выдана' : '❌ Админка снята');
};

$('deleteUser').onclick = () => {
  if (!confirm('Удалить пользователя и все его сообщения?')) return;
  users = users.filter(x => x.id !== editingUserId);
  Object.keys(messages).forEach(k => {
    messages[k] = messages[k].filter(m => m.from !== editingUserId);
    if (messages[k].length === 0) delete messages[k];
  });
  users.forEach(u => { if (u.chats) u.chats = u.chats.filter(id => id !== editingUserId); });
  save();
  renderUsers();
  closeModal('editUserModal');
};

// ===== Жалобы =====
function renderReports() {
  const box = $('reportsList');
  $('reportsCount').textContent = reports.filter(r => !r.resolved).length || '';
  if (reports.length === 0) { box.innerHTML = '<p style="color:var(--text-dim)">Жалоб нет</p>'; return; }
  box.innerHTML = '';
  reports.slice().reverse().forEach(r => {
    const from = users.find(u => u.id === r.from);
    const item = document.createElement('div');
    item.className = 'admin-item';
    item.innerHTML = `
      <div class="info">
        <div class="name">⚠️ Жалоба на <b>${r.targetName}</b></div>
        <div class="meta">От: ${from ? from.name : 'удалён'} · ${r.reason} · ${new Date(r.time).toLocaleString('ru')}</div>
        <div style="margin-top:6px">${r.text || '<i>без описания</i>'}</div>
      </div>
      <button class="btn-secondary">${r.resolved ? '✅ Рассмотрено' : 'Отметить'}</button>
      <button class="btn-danger">🗑️</button>
    `;
    const btns = item.querySelectorAll('button');
    btns[0].onclick = () => { r.resolved = !r.resolved; save(); renderReports(); };
    btns[1].onclick = () => { if (confirm('Удалить жалобу?')) { reports = reports.filter(x => x.id !== r.id); save(); renderReports(); } };
    box.appendChild(item);
  });
}

// ===== Промокоды =====
function renderPromos() {
  const box = $('promosList');
  const keys = Object.keys(promocodes);
  if (keys.length === 0) { box.innerHTML = '<p style="color:var(--text-dim)">Промокодов нет</p>'; return; }
  box.innerHTML = '';
  keys.forEach(k => {
    const p = promocodes[k];
    const item = document.createElement('div');
    item.className = 'admin-item';
    item.innerHTML = `
      <div class="info">
        <div class="name">🎟️ <code>${k}</code></div>
        <div class="meta">⭐ ${p.stars} · Осталось активаций: ${p.usesLeft} · Использовали: ${(p.usedBy || []).length}</div>
      </div>
      <button class="btn-danger">🗑️</button>
    `;
    item.querySelector('button').onclick = () => {
      if (confirm('Удалить промокод?')) { delete promocodes[k]; save(); renderPromos(); }
    };
    box.appendChild(item);
  });
}

$('newPromoForm').onsubmit = e => {
  e.preventDefault();
  const code = $('newPromoCode').value.trim().toUpperCase();
  const stars = parseInt($('newPromoStars').value);
  const uses = parseInt($('newPromoUses').value);
  if (!code || !stars || !uses) return;
  promocodes[code] = { stars, usesLeft: uses, usedBy: [] };
  save();
  renderPromos();
  e.target.reset();
};

// ===== Функции =====
const featureLabels = {
  stars: ['⭐ Звёзды', 'Показывать и начислять звёзды'],
  daily: ['🎁 Ежедневный подарок', 'Возможность получать ежедневные звёзды'],
  promo: ['🎟️ Промокоды', 'Активация промокодов'],
  search: ['🔍 Поиск людей', 'Поиск по имени и юзернейму'],
  reports: ['⚠️ Жалобы', 'Возможность жаловаться на пользователей'],
  sendStars: ['💸 Передача звёзд', 'Отправка звёзд другим пользователям']
};
function renderFeatures() {
  const box = $('featuresList');
  box.innerHTML = '';
  Object.keys(featureLabels).forEach(key => {
    const [title, desc] = featureLabels[key];
    const card = document.createElement('div');
    card.className = 'feature-card';
    card.innerHTML = `
      <div>
        <div style="font-weight:600">${title}</div>
        <div style="color:var(--text-dim);font-size:13px;margin-top:4px">${desc}</div>
      </div>
      <div class="toggle ${features[key] ? 'on' : ''}" data-key="${key}"></div>
    `;
    card.querySelector('.toggle').onclick = (e) => {
      features[key] = !features[key];
      e.currentTarget.classList.toggle('on');
      save();
    };
    box.appendChild(card);
  });
}

// ===== Данные =====
$('exportBtn').onclick = () => {
  const data = { users, messages, reports, promocodes, features, exportedAt: new Date().toISOString() };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `starchat-backup-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
};

$('importFile').onchange = e => {
  const file = e.target.files[0];
  if (!file) return;
  if (!confirm('Импорт перезапишет ВСЕ текущие данные. Продолжить?')) return;
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      const data = JSON.parse(ev.target.result);
      if (data.users) users = data.users;
      if (data.messages) messages = data.messages;
      if (data.reports) reports = data.reports;
      if (data.promocodes) promocodes = data.promocodes;
      if (data.features) features = data.features;
      save();
      renderAll();
      alert('✅ Данные импортированы!');
    } catch (err) { alert('❌ Ошибка чтения файла: ' + err.message); }
  };
  reader.readAsText(file);
};

$('clearBtn').onclick = () => {
  if (!confirm('Удалить ВСЕ данные мессенджера? Это необратимо!')) return;
  if (!confirm('Точно-точно?')) return;
  localStorage.removeItem('sc_users');
  localStorage.removeItem('sc_messages');
  localStorage.removeItem('sc_reports');
  localStorage.removeItem('sc_promos');
  users = []; messages = {}; reports = []; promocodes = {};
  renderAll();
};

// ===== Пароль =====
$('changePassForm').onsubmit = e => {
  e.preventDefault();
  if (!adminPassword) return alert('Пароль ещё не установлен');
  if ($('oldPass').value !== adminPassword) return alert('Старый пароль неверен');
  const newP = $('newPass').value;
  if (newP.length < 4) return alert('Минимум 4 символа');
  adminPassword = newP;
  DB.set('sc_admin_pass', adminPassword);
  e.target.reset();
  alert('✅ Пароль изменён. Запиши новый на бумажку!');
};

// ===== Рендер всего =====
function renderAll() {
  renderUsers();
  renderReports();
  renderPromos();
  renderFeatures();
}
renderAll();

// Автообновление при изменениях из мессенджера
window.addEventListener('storage', e => {
  if (e.key && e.key.startsWith('sc_')) {
    users = DB.get('sc_users', []);
    messages = DB.get('sc_messages', {});
    reports = DB.get('sc_reports', []);
    promocodes = DB.get('sc_promos', {});
    features = DB.get('sc_features', features);
    renderAll();
  }
});