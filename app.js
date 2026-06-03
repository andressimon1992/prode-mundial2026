// ══════════════════════════════════════════════════════════
//  PRODE MUNDIAL 2026 — APP.JS
// ══════════════════════════════════════════════════════════

import {
  MUNDIAL, SCORING,
  getGroupMatches, calcGroupStandings,
  scoreMatch, calcPlayerScore,
  slug, avatarColor, initials
} from './data.js';

// ══════════════════════════════════════════════════════════
//  STORAGE
// ══════════════════════════════════════════════════════════
const DB_KEY = 'mundial2026_v2';

function loadDB() {
  try { return JSON.parse(localStorage.getItem(DB_KEY) || '{}'); }
  catch { return {}; }
}
function saveDB(db) { localStorage.setItem(DB_KEY, JSON.stringify(db)); }

function getTournaments() {
  const db = loadDB();
  if (!db.tournaments) db.tournaments = {};
  return db.tournaments;
}

function getTournament(tid) {
  const db = loadDB();
  return db.tournaments?.[tid] || null;
}

function saveTournament(tid, data) {
  const db = loadDB();
  if (!db.tournaments) db.tournaments = {};
  db.tournaments[tid] = data;
  saveDB(db);
}

function getProde(tid, username) {
  const t = getTournament(tid);
  return t?.prodes?.[slug(username)] || {
    groups: {}, knockout: {}, specials: {}, locked: false
  };
}

function saveProde(tid, username, prode) {
  const db = loadDB();
  const t = db.tournaments[tid];
  if (!t.prodes) t.prodes = {};
  t.prodes[slug(username)] = prode;
  saveDB(db);
}

function getRealResults(tid) {
  const t = getTournament(tid);
  return t?.realResults || { groups: {}, knockout: {}, specials: {} };
}

function saveRealResults(tid, results) {
  const db = loadDB();
  db.tournaments[tid].realResults = results;
  saveDB(db);
}

// ══════════════════════════════════════════════════════════
//  STATE
// ══════════════════════════════════════════════════════════
let state = {
  tid: null,
  username: null,
  isAdmin: false,
  prode: null,
  realResults: null,
  currentTab: 'prode',
};

// ══════════════════════════════════════════════════════════
//  SPLASH
// ══════════════════════════════════════════════════════════
document.getElementById('splash-enter').addEventListener('click', () => {
  document.getElementById('splash').classList.add('out');
  setTimeout(() => {
    document.getElementById('splash').classList.add('hidden');
    showView('login');
    renderLogin();
  }, 600);
});

// ══════════════════════════════════════════════════════════
//  VIEW MANAGER
// ══════════════════════════════════════════════════════════
function showView(id) {
  document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
  document.getElementById(id + '-view').classList.remove('hidden');
}

// ══════════════════════════════════════════════════════════
//  LOGIN
// ══════════════════════════════════════════════════════════
function renderLogin() {
  const tournaments = getTournaments();
  const list = document.getElementById('tournament-list');
  list.innerHTML = '';

  const entries = Object.entries(tournaments);
  if (entries.length === 0) {
    list.innerHTML = '<p style="font-size:0.8rem;color:var(--text3);text-align:center;padding:0.5rem 0">Todavía no hay torneos. ¡Creá el primero!</p>';
  }

  entries.forEach(([tid, t]) => {
    const players = Object.keys(t.prodes || {}).length;
    const el = document.createElement('div');
    el.className = 'tournament-item' + (state.tid === tid ? ' active' : '');
    el.innerHTML = `
      <div>
        <div class="tournament-item-name">🏆 ${t.name}</div>
        <div class="tournament-item-meta">${players} participante${players !== 1 ? 's' : ''}</div>
      </div>
      <div class="tournament-item-badge">${players > 0 ? 'Activo' : 'Nuevo'}</div>
    `;
    el.addEventListener('click', () => selectTournament(tid));
    list.appendChild(el);
  });

  // Reset user panel if no tournament selected
  if (!state.tid) {
    document.getElementById('user-panel').classList.add('hidden');
  }
}

document.getElementById('btn-new-tournament').addEventListener('click', () => {
  document.getElementById('new-tournament-form').classList.toggle('hidden');
  document.getElementById('tournament-name-inp').focus();
});

document.getElementById('btn-create-tournament').addEventListener('click', createTournament);
document.getElementById('tournament-name-inp').addEventListener('keydown', e => {
  if (e.key === 'Enter') createTournament();
});

function createTournament() {
  const name = document.getElementById('tournament-name-inp').value.trim();
  if (!name || name.length < 2) { showToast('Ingresá un nombre válido', 'err'); return; }
  const tid = slug(name) + '_' + Date.now();
  const t = {
    id: tid, name,
    createdAt: Date.now(),
    admin: 'Andrés Simón',
    users: [{ name: 'Andrés Simón', isAdmin: true }],
    prodes: {},
    realResults: { groups: {}, knockout: {}, specials: {} },
  };
  saveTournament(tid, t);
  document.getElementById('tournament-name-inp').value = '';
  document.getElementById('new-tournament-form').classList.add('hidden');
  renderLogin();
  selectTournament(tid);
  showToast('Torneo creado ✅');
}

function selectTournament(tid) {
  state.tid = tid;
  const t = getTournament(tid);
  document.getElementById('user-panel').classList.remove('hidden');
  document.getElementById('user-panel-label').textContent = `¿Quién sos? — ${t.name}`;
  renderUserGrid(t);
  // Highlight selected
  document.querySelectorAll('.tournament-item').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.tournament-item').forEach((el, i) => {
    if (Object.keys(getTournaments())[i] === tid) el.classList.add('active');
  });
}

function renderUserGrid(t) {
  const grid = document.getElementById('user-grid');
  grid.innerHTML = '';
  (t.users || []).forEach(u => {
    const prode = t.prodes?.[slug(u.name)] || {};
    const locked = prode.locked || false;
    const btn = document.createElement('button');
    btn.className = 'user-btn' + (u.isAdmin ? ' admin' : '');
    btn.innerHTML = `
      <div class="user-av" style="background:${avatarColor(u.name)}">${initials(u.name)}</div>
      <span>${u.name}</span>
      <span class="user-status ${locked ? 'sent' : 'pending'}">${locked ? '✅ Enviado' : '⏳ Pendiente'}</span>
    `;
    btn.addEventListener('click', () => loginAs(u.name, u.isAdmin));
    grid.appendChild(btn);
  });
}

document.getElementById('btn-add-user').addEventListener('click', () => {
  document.getElementById('new-user-form').classList.toggle('hidden');
  document.getElementById('new-name-inp').focus();
});

document.getElementById('btn-create-user').addEventListener('click', createUser);
document.getElementById('new-name-inp').addEventListener('keydown', e => {
  if (e.key === 'Enter') createUser();
});

function createUser() {
  const name = document.getElementById('new-name-inp').value.trim();
  if (!name || name.length < 2) { showToast('Ingresá un nombre válido', 'err'); return; }
  const t = getTournament(state.tid);
  if ((t.users || []).find(u => u.name.toLowerCase() === name.toLowerCase())) {
    showToast('Ese nombre ya existe', 'err'); return;
  }
  if (!t.users) t.users = [];
  t.users.push({ name, isAdmin: false });
  saveTournament(state.tid, t);
  document.getElementById('new-name-inp').value = '';
  document.getElementById('new-user-form').classList.add('hidden');
  renderUserGrid(t);
  showToast('¡Bienvenido/a!');
  setTimeout(() => loginAs(name, false), 400);
}

function loginAs(username, isAdmin) {
  state.username = username;
  state.isAdmin = isAdmin;
  state.prode = getProde(state.tid, username);
  state.realResults = getRealResults(state.tid);

  const t = getTournament(state.tid);
  document.getElementById('header-tournament-name').textContent = t.name;
  document.getElementById('header-username').textContent = username;
  const av = document.getElementById('header-avatar');
  av.textContent = initials(username);
  av.style.background = avatarColor(username);

  // Show/hide admin tab
  const tabRes = document.getElementById('tab-resultados');
  tabRes.style.display = isAdmin ? '' : 'none';

  showView('app');
  switchTab('prode');
  renderAll();
}

// ══════════════════════════════════════════════════════════
//  LOGOUT / BACK
// ══════════════════════════════════════════════════════════
document.getElementById('btn-logout').addEventListener('click', () => {
  state.username = null;
  state.prode = null;
  showView('login');
  renderLogin();
});
document.getElementById('btn-back-login').addEventListener('click', () => {
  state.username = null;
  state.prode = null;
  showView('login');
  renderLogin();
});

// ══════════════════════════════════════════════════════════
//  TABS
// ══════════════════════════════════════════════════════════
document.getElementById('app-nav').addEventListener('click', e => {
  const tab = e.target.closest('.nav-tab');
  if (!tab) return;
  switchTab(tab.dataset.tab);
});

function switchTab(id) {
  state.currentTab = id;
  document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.tab-section').forEach(s => s.classList.add('hidden'));
  document.querySelector(`.nav-tab[data-tab="${id}"]`)?.classList.add('active');
  document.getElementById('tab-' + id)?.classList.remove('hidden');

  const saveBar = document.getElementById('save-bar');
  saveBar.style.display = id === 'prode' ? 'flex' : 'none';

  if (id === 'tabla') renderTabla();
  if (id === 'bracket') renderBracket();
}

// ══════════════════════════════════════════════════════════
//  RENDER ALL
// ══════════════════════════════════════════════════════════
function renderAll() {
  renderProdeTab();
  updateProgress();
}

// ══════════════════════════════════════════════════════════
//  PRODE TAB
// ══════════════════════════════════════════════════════════
function renderProdeTab() {
  const locked = state.prode.locked;
  document.getElementById('prode-locked-banner').classList.toggle('hidden', !locked);
  document.getElementById('btn-save-prode').disabled = locked;
  document.getElementById('btn-lock-prode').disabled = locked;
  document.getElementById('btn-lock-prode').textContent = locked ? '🔒 Bloqueado' : '🔒 Enviar y Bloquear';

  renderGroupsGrid('groups-grid', state.prode.groups, locked, false);
  renderKnockoutSection('knockout-prode', state.prode.knockout, locked, false);
  renderSpecials('specials-grid', state.prode.specials, locked, false);
}

// ══════════════════════════════════════════════════════════
//  GROUPS GRID  (shared for prode + real results)
// ══════════════════════════════════════════════════════════
function renderGroupsGrid(containerId, groupsData, disabled, isReal) {
  const container = document.getElementById(containerId);
  container.innerHTML = '';

  Object.entries(MUNDIAL.groups).forEach(([letter, { teams }]) => {
    const card = document.createElement('div');
    card.className = 'group-card';

    // Header
    const head = document.createElement('div');
    head.className = 'group-card-head';
    head.innerHTML = `<span class="group-letter">GRUPO ${letter}</span>
      <span class="group-teams-mini">${teams.join(' · ')}</span>`;
    card.appendChild(head);

    // Matches
    const matches = getGroupMatches(teams);
    matches.forEach(({ home, away, key }) => {
      const saved = groupsData[key] || {};
      const row = document.createElement('div');
      row.className = 'match-row';
      row.innerHTML = `
        <div class="team-name home">${home}</div>
        <div class="score-pair">
          <input class="score-inp${isReal ? ' real' : ''}" type="number" min="0" max="30"
            value="${saved.h !== undefined ? saved.h : ''}"
            data-key="${key}" data-side="h"
            ${disabled ? 'disabled' : ''}>
          <span class="score-sep">-</span>
          <input class="score-inp${isReal ? ' real' : ''}" type="number" min="0" max="30"
            value="${saved.a !== undefined ? saved.a : ''}"
            data-key="${key}" data-side="a"
            ${disabled ? 'disabled' : ''}>
        </div>
        <div class="team-name away">${away}</div>
      `;
      row.querySelectorAll('.score-inp').forEach(inp => {
        inp.addEventListener('input', () => {
          const val = inp.value.trim();
          const num = val === '' ? undefined : parseInt(val);
          if (isReal) {
            if (!state.realResults.groups) state.realResults.groups = {};
            if (!state.realResults.groups[inp.dataset.key]) state.realResults.groups[inp.dataset.key] = {};
            state.realResults.groups[inp.dataset.key][inp.dataset.side] = num;
            // Auto-update standings display
            updateGroupStandings(letter, card, teams);
          } else {
            if (!state.prode.groups) state.prode.groups = {};
            if (!state.prode.groups[inp.dataset.key]) state.prode.groups[inp.dataset.key] = {};
            state.prode.groups[inp.dataset.key][inp.dataset.side] = num;
            markUnsaved();
            updateProgress();
          }
        });
      });
      card.appendChild(row);
    });

    // Standings mini table
    const standingsDiv = document.createElement('div');
    standingsDiv.className = 'group-standings';
    standingsDiv.id = `standings-${letter}-${containerId}`;
    card.appendChild(standingsDiv);

    container.appendChild(card);
    updateGroupStandings(letter, card, teams, isReal ? state.realResults.groups : groupsData, containerId);
  });
}

function updateGroupStandings(letter, card, teams, groupsData, containerId) {
  const divId = `standings-${letter}-${containerId}`;
  const div = card.querySelector(`#${divId}`) || card.querySelector('.group-standings');
  if (!div) return;

  const data = groupsData || {};
  const standings = calcGroupStandings(teams, data);

  div.innerHTML = `
    <div class="standings-row header">
      <span class="s-pos">#</span>
      <span class="s-name">Equipo</span>
      <span class="s-num">J</span>
      <span class="s-num">GD</span>
      <span class="s-num">GF</span>
      <span class="s-pts">Pts</span>
    </div>
    ${standings.map((s, i) => `
      <div class="standings-row ${i < 2 ? 'qualified' : i === 2 ? 'q3rd' : ''}">
        <span class="s-pos">${i + 1}</span>
        <span class="s-name">${s.name}</span>
        <span class="s-num">${s.played}</span>
        <span class="s-num">${s.gd > 0 ? '+' : ''}${s.gd}</span>
        <span class="s-num">${s.gf}</span>
        <span class="s-pts">${s.pts}</span>
      </div>
    `).join('')}
  `;
}

// ══════════════════════════════════════════════════════════
//  KNOCKOUT SECTION
// ══════════════════════════════════════════════════════════
const ROUNDS_CONFIG = [
  { id: 'r16', label: '⚡ Octavos de Final',  matches: 16 },
  { id: 'qf',  label: '🔥 Cuartos de Final',  matches: 8  },
  { id: 'sf',  label: '🌟 Semifinales',        matches: 4  },
  { id: '3rd', label: '🥉 Tercer Puesto',      matches: 2  },
  { id: 'fin', label: '🏆 Gran Final',         matches: 2  },
];

function renderKnockoutSection(containerId, koData, disabled, isReal) {
  const container = document.getElementById(containerId);
  container.innerHTML = '';

  // For real results tab, auto-fill R16 from group standings
  let autoR16 = isReal ? computeR16Teams() : null;

  ROUNDS_CONFIG.forEach(round => {
    const sec = document.createElement('div');
    sec.className = 'ko-section';
    sec.innerHTML = `<div class="ko-round-title">${round.label}</div>`;
    const grid = document.createElement('div');
    grid.className = 'ko-grid';

    for (let i = 0; i < round.matches; i++) {
      const saved = koData?.[round.id]?.[i] || {};
      const autoMatch = (round.id === 'r16' && autoR16) ? autoR16[i] : null;

      const t1 = saved.t1 !== undefined ? saved.t1 : (autoMatch?.t1 || '');
      const t2 = saved.t2 !== undefined ? saved.t2 : (autoMatch?.t2 || '');
      const isAutoFilled1 = !saved.t1 && autoMatch?.t1;
      const isAutoFilled2 = !saved.t2 && autoMatch?.t2;

      const card = document.createElement('div');
      card.className = 'ko-card';
      card.innerHTML = `
        <div class="ko-team-row">
          <input class="ko-team-inp${isAutoFilled1 ? ' auto-filled' : ''}" type="text"
            placeholder="${round.id === 'r16' ? 'Se completa automático' : 'Equipo'}"
            value="${t1}" data-round="${round.id}" data-idx="${i}" data-side="t1"
            ${disabled ? 'disabled' : ''}>
          <div class="score-pair">
            <input class="score-inp${isReal ? ' real' : ''}" type="number" min="0" max="30"
              value="${saved.h !== undefined ? saved.h : ''}"
              data-round="${round.id}" data-idx="${i}" data-side="h"
              ${disabled ? 'disabled' : ''}>
            <span class="score-sep">-</span>
            <input class="score-inp${isReal ? ' real' : ''}" type="number" min="0" max="30"
              value="${saved.a !== undefined ? saved.a : ''}"
              data-round="${round.id}" data-idx="${i}" data-side="a"
              ${disabled ? 'disabled' : ''}>
          </div>
        </div>
        <div class="ko-team-row">
          <input class="ko-team-inp${isAutoFilled2 ? ' auto-filled' : ''}" type="text"
            placeholder="${round.id === 'r16' ? 'Se completa automático' : 'Equipo'}"
            value="${t2}" data-round="${round.id}" data-idx="${i}" data-side="t2"
            ${disabled ? 'disabled' : ''}>
        </div>
      `;

      card.querySelectorAll('.ko-team-inp, .score-inp').forEach(inp => {
        inp.addEventListener('input', () => {
          const r = inp.dataset.round, idx = parseInt(inp.dataset.idx), side = inp.dataset.side;
          if (isReal) {
            if (!state.realResults.knockout) state.realResults.knockout = {};
            if (!state.realResults.knockout[r]) state.realResults.knockout[r] = {};
            if (!state.realResults.knockout[r][idx]) state.realResults.knockout[r][idx] = {};
            const val = inp.type === 'number'
              ? (inp.value.trim() === '' ? undefined : parseInt(inp.value))
              : inp.value;
            state.realResults.knockout[r][idx][side] = val;
          } else {
            if (!state.prode.knockout) state.prode.knockout = {};
            if (!state.prode.knockout[r]) state.prode.knockout[r] = {};
            if (!state.prode.knockout[r][idx]) state.prode.knockout[r][idx] = {};
            const val = inp.type === 'number'
              ? (inp.value.trim() === '' ? undefined : parseInt(inp.value))
              : inp.value;
            state.prode.knockout[r][idx][side] = val;
            markUnsaved();
            updateProgress();
          }
        });
      });

      grid.appendChild(card);
    }

    sec.appendChild(grid);
    container.appendChild(sec);
  });
}

// ══════════════════════════════════════════════════════════
//  AUTO-COMPUTE R16 FROM GROUP RESULTS
// ══════════════════════════════════════════════════════════
function computeR16Teams() {
  // Get standings for all groups
  const groupStandings = {};
  Object.entries(MUNDIAL.groups).forEach(([letter, { teams }]) => {
    groupStandings[letter] = calcGroupStandings(teams, state.realResults.groups || {});
  });

  // Best 3rd place calculation
  const thirds = Object.entries(groupStandings).map(([letter, standings]) => ({
    name: standings[2]?.name || '',
    pts: standings[2]?.pts || 0,
    gd: standings[2]?.gd || 0,
    gf: standings[2]?.gf || 0,
    group: letter,
  })).filter(t => t.name).sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf);

  const best8thirds = thirds.slice(0, 8).map(t => t.name);

  // Build the 16 matches
  // Format: 1A vs 2B, 1C vs 2D, 1E vs 2F, 1G vs 2H, 1I vs 2J, 1K vs 2L,
  //         2A vs 1B, 2C vs 1D, 2E vs 1F, 2G vs 1H, 2I vs 1J, 2K vs 1L,
  //         then 4 matches with best 3rd place teams
  const get = (letter, pos) => groupStandings[letter]?.[pos]?.name || '';

  const r16 = [
    { t1: get('A', 0), t2: get('B', 1) },
    { t1: get('C', 0), t2: get('D', 1) },
    { t1: get('E', 0), t2: get('F', 1) },
    { t1: get('G', 0), t2: get('H', 1) },
    { t1: get('I', 0), t2: get('J', 1) },
    { t1: get('K', 0), t2: get('L', 1) },
    { t1: get('A', 1), t2: get('B', 0) },
    { t1: get('C', 1), t2: get('D', 0) },
    { t1: get('E', 1), t2: get('F', 0) },
    { t1: get('G', 1), t2: get('H', 0) },
    { t1: get('I', 1), t2: get('J', 0) },
    { t1: get('K', 1), t2: get('L', 0) },
    { t1: best8thirds[0] || '', t2: best8thirds[1] || '' },
    { t1: best8thirds[2] || '', t2: best8thirds[3] || '' },
    { t1: best8thirds[4] || '', t2: best8thirds[5] || '' },
    { t1: best8thirds[6] || '', t2: best8thirds[7] || '' },
  ];

  return r16;
}

// ══════════════════════════════════════════════════════════
//  SPECIALS
// ══════════════════════════════════════════════════════════
const SPECIALS_CONFIG = [
  { id: 'champion',   label: '🏆 Campeón del Mundo',  pts: 10 },
  { id: 'runnerUp',   label: '🥇 Subcampeón',          pts: 5  },
  { id: 'topScorer',  label: '👟 Goleador del Torneo', pts: 5  },
  { id: 'bestKeeper', label: '🧤 Mejor Arquero',       pts: 3  },
];

function renderSpecials(containerId, specialsData, disabled, isReal) {
  const container = document.getElementById(containerId);
  container.innerHTML = '';
  SPECIALS_CONFIG.forEach(sp => {
    const val = specialsData?.[sp.id] || '';
    const card = document.createElement('div');
    card.className = 'special-card';
    card.innerHTML = `
      <div class="special-lbl">
        ${sp.label}
        <span class="special-pts">+${sp.pts} pts</span>
      </div>
      <input class="special-inp" type="text" placeholder="Tu pronóstico..."
        value="${val}" data-id="${sp.id}" ${disabled ? 'disabled' : ''}>
    `;
    card.querySelector('.special-inp').addEventListener('input', inp => {
      if (isReal) {
        if (!state.realResults.specials) state.realResults.specials = {};
        state.realResults.specials[sp.id] = inp.target.value;
      } else {
        if (!state.prode.specials) state.prode.specials = {};
        state.prode.specials[sp.id] = inp.target.value;
        markUnsaved();
        updateProgress();
      }
    });
    container.appendChild(card);
  });
}

// ══════════════════════════════════════════════════════════
//  RESULTADOS REALES TAB
// ══════════════════════════════════════════════════════════
function renderResultadosTab() {
  state.realResults = getRealResults(state.tid);
  renderGroupsGrid('real-groups-grid', state.realResults.groups || {}, false, true);
  renderKnockoutSection('real-knockout', state.realResults.knockout || {}, false, true);
  renderSpecials('real-specials-grid', state.realResults.specials || {}, false, true);
}

document.getElementById('btn-save-real').addEventListener('click', () => {
  saveRealResults(state.tid, state.realResults);
  showToast('Resultados guardados ✅');
  // Re-render R16 with auto teams
  renderResultadosTab();
});

document.getElementById('btn-recalc').addEventListener('click', () => {
  recalcAllScores();
  showToast('Puntos recalculados 🔄');
  if (state.currentTab === 'tabla') renderTabla();
});

function recalcAllScores() {
  const t = getTournament(state.tid);
  const real = getRealResults(state.tid);
  const db = loadDB();

  (t.users || []).forEach(u => {
    const prode = t.prodes?.[slug(u.name)];
    if (!prode) return;
    const score = calcPlayerScore(prode, real);
    db.tournaments[state.tid].prodes[slug(u.name)].score = score;
  });
  saveDB(db);
}

// ══════════════════════════════════════════════════════════
//  TABLA
// ══════════════════════════════════════════════════════════
function renderTabla() {
  const container = document.getElementById('tabla-view');
  const t = getTournament(state.tid);
  if (!t) return;

  const real = getRealResults(state.tid);
  const rows = (t.users || []).map(u => {
    const prode = t.prodes?.[slug(u.name)] || {};
    const score = calcPlayerScore(prode, real);
    return { name: u.name, locked: prode.locked || false, score, isAdmin: u.isAdmin };
  }).sort((a, b) => b.score.total - a.score.total);

  const posLabels = ['🥇', '🥈', '🥉'];

  const card = document.createElement('div');
  card.className = 'tabla-card';
  card.innerHTML = `
    <div class="tabla-row th">
      <div>#</div>
      <div>Jugador</div>
      <div style="text-align:center">Grupos</div>
      <div style="text-align:center">Knockout</div>
      <div style="text-align:center">Especiales</div>
      <div style="text-align:center">Total</div>
    </div>
  `;

  if (rows.length === 0) {
    card.innerHTML += `<div class="empty-state"><span class="big">🏟️</span>Todavía no hay participantes en este torneo.</div>`;
  }

  rows.forEach((r, i) => {
    const posClass = i === 0 ? 'gold' : i === 1 ? 'silver' : i === 2 ? 'bronze' : '';
    const pos = posLabels[i] || (i + 1);
    const row = document.createElement('div');
    row.className = 'tabla-row';
    row.style.cursor = 'pointer';
    row.innerHTML = `
      <div class="t-pos ${posClass}">${pos}</div>
      <div class="t-user">
        <div class="t-av" style="background:${avatarColor(r.name)}">${initials(r.name)}</div>
        <div>
          <div class="t-name">${r.name}${r.isAdmin ? ' <span style="font-size:0.65rem;color:var(--gold)">★</span>' : ''}</div>
          <div class="t-sub">${r.locked ? '✅ Prode enviado' : '⏳ Pendiente'}</div>
        </div>
      </div>
      <div class="t-pts">${r.score.grupos}</div>
      <div class="t-pts">${r.score.knockout}</div>
      <div class="t-pts">${r.score.especiales}</div>
      <div class="t-total">${r.score.total}</div>
    `;

    // Expandable detail chips
    let detailOpen = false;
    row.addEventListener('click', () => {
      detailOpen = !detailOpen;
      const existing = row.nextElementSibling;
      if (existing?.classList.contains('t-detail-row')) {
        existing.remove();
      } else if (r.score.detail?.length > 0) {
        const detail = document.createElement('div');
        detail.className = 'tabla-row t-detail-row';
        detail.style.background = 'rgba(255,255,255,0.02)';
        detail.style.gridColumn = '1/-1';
        detail.innerHTML = `<div class="t-row-detail" style="grid-column:1/-1;padding:0.5rem 1rem 0.75rem">
          ${r.score.detail.map(d => `<span class="detail-chip">+${d.pts}pts ${d.key}</span>`).join('')}
        </div>`;
        row.after(detail);
      }
    });

    card.appendChild(row);
  });

  container.innerHTML = '';
  container.appendChild(card);
}

// ══════════════════════════════════════════════════════════
//  BRACKET
// ══════════════════════════════════════════════════════════
function renderBracket() {
  const container = document.getElementById('bracket-view');
  const real = getRealResults(state.tid);
  const ko = real.knockout || {};

  // Auto-compute R16
  const r16Auto = computeR16Teams();

  const rounds = [
    { id: 'r16', label: 'Octavos',  count: 16 },
    { id: 'qf',  label: 'Cuartos',  count: 8  },
    { id: 'sf',  label: 'Semis',    count: 4  },
    { id: 'fin', label: 'Final',    count: 2  },
  ];

  // Compute winners from real results
  function getWinner(roundId, idx) {
    const m = ko[roundId]?.[idx];
    if (!m || m.h === undefined || m.a === undefined) return null;
    if (m.h > m.a) return m.t1 || '?';
    if (m.h < m.a) return m.t2 || '?';
    return null; // draw — needs penalties (show both)
  }

  const wrap = document.createElement('div');
  wrap.className = 'bracket-container';
  const roundsDiv = document.createElement('div');
  roundsDiv.className = 'bracket-rounds';

  rounds.forEach(round => {
    const col = document.createElement('div');
    col.className = 'bracket-round';
    col.innerHTML = `<div class="bracket-round-title">${round.label}</div>`;

    for (let i = 0; i < round.count; i++) {
      const saved = ko[round.id]?.[i] || {};
      const auto = round.id === 'r16' ? r16Auto[i] : null;
      const t1 = saved.t1 || auto?.t1 || '';
      const t2 = saved.t2 || auto?.t2 || '';
      const winner = getWinner(round.id, i);

      const matchDiv = document.createElement('div');
      matchDiv.className = 'bracket-match';

      const scoreH = saved.h !== undefined ? saved.h : '';
      const scoreA = saved.a !== undefined ? saved.a : '';

      [{ name: t1, score: scoreH }, { name: t2, score: scoreA }].forEach(({ name, score }) => {
        const isWinner = winner && name && winner === name;
        const isTbd = !name;
        const teamDiv = document.createElement('div');
        teamDiv.className = 'bracket-team' + (isWinner ? ' winner' : '') + (isTbd ? ' tbd' : '');
        teamDiv.innerHTML = `
          <span>${name || 'Por definir'}</span>
          ${score !== '' ? `<span class="bracket-team-score${!isWinner && winner ? ' loser' : ''}">${score}</span>` : ''}
        `;
        matchDiv.appendChild(teamDiv);
      });

      col.appendChild(matchDiv);
    }

    roundsDiv.appendChild(col);
  });

  wrap.appendChild(roundsDiv);
  container.innerHTML = '';
  container.appendChild(wrap);
}

// ══════════════════════════════════════════════════════════
//  SAVE / LOCK PRODE
// ══════════════════════════════════════════════════════════
document.getElementById('btn-save-prode').addEventListener('click', () => {
  saveProde(state.tid, state.username, state.prode);
  const st = document.getElementById('save-status');
  st.textContent = '✅ Guardado'; st.className = 'save-status saved';
  showToast('Prode guardado ✅');
});

document.getElementById('btn-lock-prode').addEventListener('click', () => {
  showModal(
    '¿Querés bloquear y enviar tu prode? Esta acción no se puede deshacer.',
    () => {
      state.prode.locked = true;
      saveProde(state.tid, state.username, state.prode);
      renderProdeTab();
      const st = document.getElementById('save-status');
      st.textContent = '🔒 Prode enviado y bloqueado'; st.className = 'save-status locked';
      showToast('¡Prode enviado! 🔒');
      // Update user locked status in tournament
      const db = loadDB();
      const userEntry = db.tournaments[state.tid].users.find(u => u.name === state.username);
      if (userEntry) userEntry.locked = true;
      saveDB(db);
    }
  );
});

// ══════════════════════════════════════════════════════════
//  PROGRESS
// ══════════════════════════════════════════════════════════
function updateProgress() {
  let total = 0, filled = 0;

  // Groups
  Object.entries(MUNDIAL.groups).forEach(([letter, { teams }]) => {
    const n = getGroupMatches(teams).length;
    total += n * 2;
    for (let i = 0; i < n; i++) {
      const matches = getGroupMatches(teams);
      const k = matches[i].key;
      const s = state.prode.groups?.[k] || {};
      if (s.h !== undefined) filled++;
      if (s.a !== undefined) filled++;
    }
  });

  // Knockout (team names)
  ROUNDS_CONFIG.forEach(r => {
    total += r.matches * 2;
    for (let i = 0; i < r.matches; i++) {
      const s = state.prode.knockout?.[r.id]?.[i] || {};
      if (s.t1) filled++;
      if (s.t2) filled++;
    }
  });

  // Specials
  total += SPECIALS_CONFIG.length;
  SPECIALS_CONFIG.forEach(sp => { if (state.prode.specials?.[sp.id]) filled++; });

  const pct = total > 0 ? Math.round(filled / total * 100) : 0;
  document.getElementById('prode-progress').style.width = pct + '%';
  document.getElementById('prode-progress-label').textContent = pct + '%';
  document.getElementById('mini-progress-fill').style.width = pct + '%';

  const st = document.getElementById('save-status');
  if (!st.textContent.includes('Guardado') && !st.textContent.includes('Bloqueado')) {
    st.textContent = `Completado: ${pct}%`; st.className = 'save-status';
  }
}

function markUnsaved() {
  const st = document.getElementById('save-status');
  st.textContent = 'Cambios sin guardar...'; st.className = 'save-status';
}

// ══════════════════════════════════════════════════════════
//  RESULTADOS TAB INIT (on tab click)
// ══════════════════════════════════════════════════════════
document.querySelector('.nav-tab[data-tab="resultados"]').addEventListener('click', () => {
  if (state.isAdmin) renderResultadosTab();
});

// ══════════════════════════════════════════════════════════
//  TOAST
// ══════════════════════════════════════════════════════════
let toastTimer;
function showToast(msg, type = '') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'toast show' + (type ? ' ' + type : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3000);
}

// ══════════════════════════════════════════════════════════
//  MODAL
// ══════════════════════════════════════════════════════════
let modalCallback = null;
function showModal(msg, onConfirm) {
  document.getElementById('modal-msg').textContent = msg;
  document.getElementById('modal-overlay').classList.remove('hidden');
  modalCallback = onConfirm;
}
document.getElementById('modal-confirm').addEventListener('click', () => {
  document.getElementById('modal-overlay').classList.add('hidden');
  modalCallback?.();
});
document.getElementById('modal-cancel').addEventListener('click', () => {
  document.getElementById('modal-overlay').classList.add('hidden');
});
document.getElementById('modal-overlay').addEventListener('click', e => {
  if (e.target === document.getElementById('modal-overlay'))
    document.getElementById('modal-overlay').classList.add('hidden');
});
