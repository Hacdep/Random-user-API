let allUsers = [];
let favorites = JSON.parse(localStorage.getItem('rux_favs') || '[]');
let currentView = 'grid';
let currentTab = 'all';
let currentModal = null;

const natFlags = {
  US: '🇺🇸', GB: '🇬🇧', CA: '🇨🇦', AU: '🇦🇺',
  DE: '🇩🇪', FR: '🇫🇷', ES: '🇪🇸', BR: '🇧🇷',
  NO: '🇳🇴', NL: '🇳🇱', FI: '🇫🇮', DK: '🇩🇰',
  CH: '🇨🇭', MX: '🇲🇽', IR: '🇮🇷', NZ: '🇳🇿', TR: '🇹🇷'
};

function getFlag(nat) {
  return natFlags[nat] || '🌍';
}

// ─── API dan foydalanuvchilar yuklash ───────────────────────────────────────
async function fetchUsers() {
  const btn = document.getElementById('fetch-btn');
  const icon = document.getElementById('fetch-icon');
  const count = document.getElementById('count-select').value;
  const gender = document.getElementById('filter-gender').value;
  const nat = document.getElementById('filter-nat').value;

  btn.disabled = true;
  icon.innerHTML = '<span class="spin">⟳</span>';
  showLoading();

  let url = `https://randomuser.me/api/?results=${count}&noinfo`;
  if (gender) url += `&gender=${gender}`;
  if (nat) url += `&nat=${nat}`;

  try {
    const res = await fetch(url);
    const data = await res.json();
    allUsers = data.results.map(u => ({ ...u, _id: u.login.uuid }));
    updateStats();
    renderUsers();
    showToast('success', `✓ ${allUsers.length} ta foydalanuvchi yuklandi`);
  } catch (e) {
    document.getElementById('content-area').innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">⚠️</div>
        <div class="empty-text">API bilan bog'lanishda xato. Internet aloqasini tekshiring.</div>
      </div>`;
    showToast('warning', '✗ Yuklashda xato yuz berdi');
  }

  btn.disabled = false;
  icon.textContent = '⚡';
}

// ─── Skeleton loading ───────────────────────────────────────────────────────
function showLoading() {
  const count = parseInt(document.getElementById('count-select').value);
  let html = '<div class="loading-cards">';
  for (let i = 0; i < Math.min(count, 6); i++) {
    html += `
      <div class="skeleton-card">
        <div class="sk-cover"></div>
        <div class="sk-body">
          <div class="sk-line"></div>
          <div class="sk-line sk-short"></div>
          <div class="sk-line"></div>
        </div>
      </div>`;
  }
  html += '</div>';
  document.getElementById('content-area').innerHTML = html;
}

// ─── Filtrlash ──────────────────────────────────────────────────────────────
function getFilteredUsers() {
  const q = document.getElementById('search-input').value.toLowerCase();
  const gender = document.getElementById('filter-gender').value;
  const nat = document.getElementById('filter-nat').value;

  let users = currentTab === 'favorites'
    ? allUsers.filter(u => favorites.includes(u._id))
    : allUsers;

  return users.filter(u => {
    const fullName = `${u.name.first} ${u.name.last}`.toLowerCase();
    const matchQ = !q || fullName.includes(q) || u.email.includes(q) || u.location.city.toLowerCase().includes(q);
    const matchG = !gender || u.gender === gender;
    const matchN = !nat || u.nat === nat;
    return matchQ && matchG && matchN;
  });
}

function filterUsers() {
  renderUsers();
}

// ─── Render ─────────────────────────────────────────────────────────────────
function renderUsers() {
  const users = getFilteredUsers();
  const area = document.getElementById('content-area');

  document.getElementById('tab-all-count').textContent = allUsers.length;
  document.getElementById('tab-fav-count').textContent = favorites.length;

  if (!users.length) {
    const msg = currentTab === 'favorites' && !favorites.length
      ? "Hali sevimli foydalanuvchi yo'q. ⭐ belgisini bosing!"
      : "Hech narsa topilmadi. Qidiruv so'rovini o'zgartiring.";
    area.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">${currentTab === 'favorites' ? '⭐' : '🔍'}</div>
        <div class="empty-text">${msg}</div>
      </div>`;
    return;
  }

  if (currentView === 'grid') {
    area.innerHTML = `<div class="grid-view">${users.map(u => cardHTML(u)).join('')}</div>`;
  } else {
    area.innerHTML = `<div class="list-view">${users.map(u => rowHTML(u)).join('')}</div>`;
  }
}

// ─── Card HTML ───────────────────────────────────────────────────────────────
function cardHTML(u) {
  const isFav = favorites.includes(u._id);
  const coverColors = {
    male: 'linear-gradient(135deg,#0d1a3e,#1a2d5a)',
    female: 'linear-gradient(135deg,#2a0d2e,#4a1040)'
  };
  return `
  <div class="user-card ${isFav ? 'favorited' : ''}" onclick="openModal('${u._id}')">
    <div class="card-cover">
      <div class="card-cover-bg" style="background:${coverColors[u.gender] || coverColors.male}"></div>
      <div class="gender-badge gender-${u.gender}">${u.gender === 'male' ? '♂ Erkak' : '♀ Ayol'}</div>
      <button class="fav-btn ${isFav ? 'active' : ''}" onclick="toggleFav(event,'${u._id}')">${isFav ? '⭐' : '☆'}</button>
      <div class="card-avatar"><img src="${u.picture.large}" alt="" loading="lazy"></div>
    </div>
    <div class="card-body">
      <div class="card-name">${u.name.first} ${u.name.last}</div>
      <div class="card-username">@${u.login.username}</div>
      <div class="card-info">
        <div class="info-row"><span class="info-icon">📧</span><span class="info-text">${u.email}</span></div>
        <div class="info-row"><span class="info-icon">📍</span><span class="info-text">${u.location.city}, ${u.location.country}</span></div>
        <div class="info-row"><span class="info-icon">📱</span><span class="info-text">${u.phone}</span></div>
      </div>
    </div>
    <div class="card-footer">
      <div style="display:flex;align-items:center;gap:6px;">
        <span class="nat-flag">${getFlag(u.nat)}</span>
        <span class="nat-code">${u.nat}</span>
      </div>
      <div class="age-badge">${u.dob.age} yosh</div>
    </div>
  </div>`;
}

// ─── Row HTML ────────────────────────────────────────────────────────────────
function rowHTML(u) {
  const isFav = favorites.includes(u._id);
  return `
  <div class="user-row ${isFav ? 'favorited' : ''}" onclick="openModal('${u._id}')">
    <div class="row-avatar"><img src="${u.picture.medium}" alt="" loading="lazy"></div>
    <div class="row-info">
      <div class="row-name">${u.name.first} ${u.name.last}</div>
      <div class="row-sub">@${u.login.username} · ${u.email}</div>
    </div>
    <div class="row-meta">
      <span>${getFlag(u.nat)} ${u.location.city}</span>
      <span>${u.dob.age} yosh</span>
      <span style="color:${u.gender === 'male' ? 'var(--accent)' : 'var(--accent3)'};">${u.gender === 'male' ? '♂' : '♀'}</span>
    </div>
    <button class="row-fav ${isFav ? 'active' : ''}" onclick="toggleFav(event,'${u._id}')">${isFav ? '⭐' : '☆'}</button>
  </div>`;
}

// ─── Modal ───────────────────────────────────────────────────────────────────
function openModal(id) {
  const u = allUsers.find(x => x._id === id);
  if (!u) return;
  currentModal = u;
  const isFav = favorites.includes(u._id);

  document.getElementById('m-title').textContent = `${u.name.first} ${u.name.last}`;
  document.getElementById('m-nat').textContent = `${getFlag(u.nat)} ${u.nat} · ${u.gender === 'male' ? 'Erkak' : 'Ayol'}`;
  document.getElementById('m-photo').src = u.picture.large;
  document.getElementById('m-name').textContent = `${u.name.title} ${u.name.first} ${u.name.last}`;
  document.getElementById('m-username').textContent = `@${u.login.username}`;
  document.getElementById('m-email').textContent = u.email;
  document.getElementById('m-phone').textContent = u.phone;

  const dob = new Date(u.dob.date);
  document.getElementById('m-dob').textContent = `${dob.toLocaleDateString('uz-UZ')} (${u.dob.age} yosh)`;
  document.getElementById('m-address').textContent = `${u.location.street.number} ${u.location.street.name}`;
  document.getElementById('m-city').textContent = `${u.location.city}, ${u.location.state}, ${u.location.country}`;
  document.getElementById('m-uuid').textContent = u.login.uuid;

  const favBtn = document.getElementById('m-fav-btn');
  favBtn.textContent = isFav ? "⭐ Sevimlilardan olib tashlash" : "☆ Sevimliga qo'sh";
  favBtn.style.color = isFav ? 'var(--gold)' : '';

  document.getElementById('modal').classList.add('open');
}

function closeModal(e) {
  if (!e || e.target === document.getElementById('modal')) {
    document.getElementById('modal').classList.remove('open');
    currentModal = null;
  }
}

function toggleFavModal() {
  if (!currentModal) return;
  toggleFavById(currentModal._id);
  const isFav = favorites.includes(currentModal._id);
  const favBtn = document.getElementById('m-fav-btn');
  favBtn.textContent = isFav ? "⭐ Sevimlilardan olib tashlash" : "☆ Sevimliga qo'sh";
  favBtn.style.color = isFav ? 'var(--gold)' : '';
  renderUsers();
}

// ─── Sevimlilar ──────────────────────────────────────────────────────────────
function toggleFav(e, id) {
  e.stopPropagation();
  toggleFavById(id);
  renderUsers();
}

function toggleFavById(id) {
  const idx = favorites.indexOf(id);
  if (idx === -1) {
    favorites.push(id);
    showToast('success', "⭐ Sevimlilarga qo'shildi");
  } else {
    favorites.splice(idx, 1);
    showToast('warning', 'Sevimlilardan olib tashlandi');
  }
  try { localStorage.setItem('rux_favs', JSON.stringify(favorites)); } catch (e) {}
  updateStats();
}

// ─── UI yordamchi funksiyalar ────────────────────────────────────────────────
function updateStats() {
  document.getElementById('stat-loaded').textContent = allUsers.length;
  document.getElementById('stat-fav').textContent = favorites.length;
  document.getElementById('tab-fav-count').textContent = favorites.length;
  document.getElementById('tab-all-count').textContent = allUsers.length;
}

function switchTab(tab) {
  currentTab = tab;
  document.querySelectorAll('.tab').forEach((t, i) => {
    t.classList.toggle('active', (i === 0 && tab === 'all') || (i === 1 && tab === 'favorites'));
  });
  renderUsers();
}

function setView(v) {
  currentView = v;
  document.getElementById('vt-grid').classList.toggle('active', v === 'grid');
  document.getElementById('vt-list').classList.toggle('active', v === 'list');
  renderUsers();
}

function showToast(type, msg) {
  const c = document.getElementById('toast-container');
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.textContent = msg;
  c.appendChild(t);
  setTimeout(() => { t.remove(); }, 3000);
}

// ─── Ishga tushirish ─────────────────────────────────────────────────────────
fetchUsers();
