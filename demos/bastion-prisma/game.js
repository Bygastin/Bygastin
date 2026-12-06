// Bastión Prisma: pantalla, controles, dibujo y sonido. La lógica está en sim.js.
(function () {
  'use strict';
  const TD = window.TD;
  const $ = id => document.getElementById(id);
  const SAVE_KEY = 'bastion-prisma-v1';

  // ---------- Guardado ----------
  const save = load();
  function load() {
    const def = { cores: 0, lab: {}, stars: TD.MAPS.map(() => 0), best: TD.MAPS.map(() => 0), sound: true, seenHelp: false };
    try {
      const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      if (!raw || typeof raw !== 'object') return def;
      const num = (v, max) => Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0;
      const lab = {};
      for (const l of TD.LAB) lab[l.id] = num(raw.lab && raw.lab[l.id], l.max);
      return { cores: num(raw.cores, 1e7), lab,
        stars: TD.MAPS.map((_, i) => num(raw.stars && raw.stars[i], 3)),
        best: TD.MAPS.map((_, i) => num(raw.best && raw.best[i], TD.MAX_WAVE)),
        sound: raw.sound !== false, seenHelp: !!raw.seenHelp };
    } catch (e) { return def; }
  }
  function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }

  // ---------- Elementos ----------
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k in el) el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : String(c));
    return el;
  }
  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 1800);
  }
  function show(id) {
    for (const s of document.querySelectorAll('.screen')) s.classList.toggle('hidden', s.id !== id);
    if (id === 'menu') renderMenu();
    if (id === 'lab') renderLab();
    if (id === 'help') renderHelp();
  }
  for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => { sfx('click'); show(b.dataset.go); };
  $('open-lab').onclick = () => { sfx('click'); show('lab'); };
  $('open-help').onclick = () => { sfx('click'); show('help'); };
  $('toggle-sound').onclick = () => { save.sound = !save.sound; persist(); renderMenu(); if (save.sound) sfx('click'); };

  // ---------- Sonido (sintetizado, sin archivos) ----------
  let actx = null;
  const lastSfx = {};
  function sfx(kind) {
    if (!save.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
    } catch (e) { return; }
    const now = actx.currentTime;
    const minGap = { laser: 0.07, sniper: 0.1, tesla: 0.1, cannon: 0.1, boom: 0.08, frost: 0.12, kill: 0.05, coin: 0.06 }[kind] || 0;
    if (lastSfx[kind] && now - lastSfx[kind] < minGap) return;
    lastSfx[kind] = now;
    const S = {
      click: [['triangle', 660, 880, 0.06, 0.08]],
      place: [['square', 220, 440, 0.09, 0.07], ['triangle', 660, 660, 0.08, 0.05]],
      upgrade: [['triangle', 440, 880, 0.18, 0.09], ['sine', 880, 1320, 0.2, 0.06]],
      sell: [['triangle', 600, 300, 0.12, 0.07]],
      laser: [['sawtooth', 1400, 700, 0.05, 0.025]],
      sniper: [['square', 900, 120, 0.12, 0.05]],
      tesla: [['sawtooth', 120, 900, 0.09, 0.035]],
      cannon: [['square', 160, 60, 0.08, 0.05]],
      boom: [['noise', 0, 0, 0.18, 0.12]],
      frost: [['sine', 1800, 1200, 0.1, 0.035]],
      kill: [['triangle', 520, 260, 0.06, 0.04]],
      leak: [['sawtooth', 200, 80, 0.3, 0.12]],
      wave: [['triangle', 330, 330, 0.12, 0.08], ['triangle', 495, 495, 0.18, 0.08]],
      win: [['triangle', 523, 523, 0.15, 0.1], ['triangle', 659, 659, 0.3, 0.1], ['triangle', 784, 1046, 0.5, 0.1]],
      lose: [['sawtooth', 300, 60, 0.8, 0.1]],
      coin: [['sine', 1200, 1600, 0.07, 0.04]]
    }[kind];
    if (!S) return;
    S.forEach(([type, f1, f2, dur, vol], i) => {
      const t0 = now + i * 0.06;
      const gain = actx.createGain();
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      gain.connect(actx.destination);
      if (type === 'noise') {
        const buf = actx.createBuffer(1, Math.floor(actx.sampleRate * dur), actx.sampleRate);
        const d = buf.getChannelData(0);
        for (let j = 0; j < d.length; j++) d[j] = (Math.random() * 2 - 1) * (1 - j / d.length);
        const src = actx.createBufferSource(); src.buffer = buf;
        const lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
        src.connect(lp); lp.connect(gain); src.start(t0);
      } else {
        const o = actx.createOscillator(); o.type = type;
        o.frequency.setValueAtTime(f1, t0); o.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t0 + dur);
        o.connect(gain); o.start(t0); o.stop(t0 + dur + 0.02);
      }
    });
  }

  // ---------- Menú ----------
  function starsEl(n) { return h('span', { class: 'stars' }, [0, 1, 2].map(i => h('span', { class: i < n ? '' : 'off', text: '★' }))); }
  function mapUnlocked(i) { return i === 0 || save.stars[i - 1] > 0; }

  function renderMenu() {
    $('menu-cores').textContent = save.cores;
    $('toggle-sound').textContent = save.sound ? '🔊 Sonido: sí' : '🔇 Sonido: no';
    $('maps').replaceChildren(...TD.MAPS.map((m, i) => {
      const cv = h('canvas', { width: 192, height: 118 });
      drawMiniMap(cv, i);
      const open = mapUnlocked(i);
      return h('button', { class: 'map-card', disabled: !open, onclick: () => { sfx('click'); startGame(i); } }, cv,
        h('div', {}, h('b', { text: m.name }), h('div', {}, starsEl(save.stars[i])),
          h('div', { class: 'meta', text: open ? (save.best[i] ? 'Récord: oleada ' + save.best[i] + '/' + TD.MAX_WAVE : 'Nuevo') + ' · dificultad ' + '◆'.repeat(i + 1)
            : '🔒 Ganá el mapa anterior para abrirlo' })));
    }));
  }

  function drawMiniMap(cv, i) {
    const g = TD.createGame(i, {});
    const c = cv.getContext('2d'), s = cv.width / g.cols;
    c.fillStyle = '#14163a'; c.fillRect(0, 0, cv.width, cv.height);
    c.strokeStyle = '#5ee7ff'; c.lineWidth = s * 0.55; c.lineJoin = 'round'; c.lineCap = 'round';
    c.beginPath(); g.path.pts.forEach(([x, y], k) => k ? c.lineTo(x * s, y * s) : c.moveTo(x * s, y * s)); c.stroke();
    const [ex, ey] = g.path.pts[g.path.pts.length - 1];
    c.fillStyle = '#d58bff'; c.beginPath(); c.arc(ex * s, ey * s, s * 0.6, 0, 7); c.fill();
  }

  function renderLab() {
    $('lab-cores').textContent = save.cores;
    $('lab-list').replaceChildren(...TD.LAB.map(l => {
      const lvl = save.lab[l.id] | 0, maxed = lvl >= l.max, cost = l.cost(lvl);
      return h('div', { class: 'lab-item' },
        h('div', {}, h('b', { text: l.name }), h('div', { class: 'd', text: l.desc }),
          h('div', { class: 'pips' }, Array.from({ length: l.max }, (_, k) => h('i', { class: k < lvl ? 'on' : '' })))),
        h('button', { class: 'btn ' + (maxed ? 'ghost' : 'primary'), disabled: maxed || save.cores < cost, onclick: () => {
          if (save.cores < cost || maxed) return;
          save.cores -= cost; save.lab[l.id] = lvl + 1; persist(); sfx('upgrade'); renderLab();
          toast(l.max === 1 ? '¡' + l.name + ' desbloqueada!' : l.name + ' nivel ' + (lvl + 1));
        } }, maxed ? (l.max === 1 ? 'Listo' : 'Máximo') : '◆ ' + cost));
    }));
  }

  function renderHelp() {
    const towers = TD.TOWER_ORDER.map(k => TD.TOWERS[k]);
    $('bestiary').replaceChildren(
      ...towers.map(t => h('div', { class: 'beast' }, h('b', { text: t.icon, style: 'color:' + t.color + ';font-size:18px' }), h('span', {}, h('b', { text: t.name }), ' — ' + t.desc))),
      ...Object.entries(TD.ENEMIES).filter(([k]) => k !== 'mite').map(([k, e]) => h('div', { class: 'beast' },
        h('i', { style: 'background:' + e.color }), h('span', {}, h('b', { text: e.name }), ' — ' + ({
          spark: 'común', dart: 'muy rápida', brute: 'blindada: usá el Riel o daño grande', mender: 'se cura sola',
          hive: 'al morir suelta crías', titan: 'jefe cada 10 oleadas, te quita 5 vidas' }[k])))));
  }

  // ---------- Partida ----------
  const cv = $('cv'), ctx = cv.getContext('2d');
  let G = null, view = { tile: 32, ox: 0, oy: 0, dpr: 1 };
  const ui = { arm: null, sel: null, hover: null, speed: 1, paused: false, fx: [], floats: [], shake: 0, time: 0 };

  function startGame(mapIndex) {
    const portrait = innerHeight > innerWidth * 1.05;
    G = TD.createGame(mapIndex, save.lab, { transpose: portrait });
    Object.assign(ui, { arm: null, sel: null, hover: null, speed: 1, paused: false, fx: [], floats: [], shake: 0, mapIndex });
    show('play');
    $('maxwave').textContent = TD.MAX_WAVE;
    $('speed').textContent = '×1';
    buildPalette();
    resize();
    renderPanel();
    updateHud();
    if (!save.seenHelp) { save.seenHelp = true; persist(); }
  }

  function resize() {
    if (!G) return;
    const st = $('stage').getBoundingClientRect();
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    const tile = Math.max(12, Math.floor(Math.min((st.width - 8) / G.cols, (st.height - 8) / G.rows)));
    cv.style.width = tile * G.cols + 'px'; cv.style.height = tile * G.rows + 'px';
    cv.width = Math.round(tile * G.cols * dpr); cv.height = Math.round(tile * G.rows * dpr);
    view = { tile, dpr };
    bgCache = null;
  }
  addEventListener('resize', resize);
  if (window.ResizeObserver) new ResizeObserver(() => resize()).observe($('stage'));

  // ---- Paleta de torres ----
  function buildPalette() {
    $('palette').replaceChildren(...TD.TOWER_ORDER.map(k => {
      const d = TD.TOWERS[k];
      const locked = !TD.isUnlocked(G, k);
      return h('button', { class: 'pal' + (locked ? ' locked' : ''), 'data-type': k, onclick: () => {
        if (locked) { toast('Se desbloquea en el laboratorio'); return; }
        sfx('click');
        ui.sel = null;
        ui.arm = ui.arm === k ? null : k;
        renderPanel(); refreshPalette();
      } },
        h('span', { class: 'ti', text: locked ? '🔒' : d.icon, style: 'color:' + d.color }),
        h('span', { class: 'nm', text: d.name }),
        h('span', { class: 'co', text: locked ? 'Lab' : '⬢ ' + d.cost }));
    }));
    refreshPalette();
  }
  function refreshPalette() {
    for (const b of $('palette').children) {
      const k = b.dataset.type, d = TD.TOWERS[k];
      b.classList.toggle('sel', ui.arm === k);
      if (TD.isUnlocked(G, k)) b.disabled = G.gold < d.cost && ui.arm !== k;
    }
    $('hint').textContent = ui.arm ? 'Tocá un lugar libre para poner ' + TD.TOWERS[ui.arm].name + ' · tocá la torre de nuevo para cancelar'
      : G.wave === 0 && !G.towers.length ? 'Elegí una torre de abajo y ponela cerca del camino' : '';
  }

  // ---- Panel de la torre elegida ----
  const fmt = v => (Math.round(v * 10) / 10).toLocaleString('es-AR');
  function renderPanel() {
    const t = ui.sel;
    $('palette').classList.toggle('hidden', !!t);
    $('panel').classList.toggle('hidden', !t);
    if (!t) return;
    const d = TD.TOWERS[t.type], s = TD.towerStats(G, t), up = TD.nextUpgrade(G, t);
    let next = null;
    if (up && up.kind === 'level') { t.level++; next = TD.towerStats(G, t); t.level--; }
    const stat = (label, key, unit = '') => h('span', {}, label + ' ' + fmt(s[key]) + unit,
      next && next[key] > s[key] + 1e-9 ? h('b', { class: 'up', text: ' → ' + fmt(next[key]) + unit }) : null);
    const extra = [];
    if (s.splash) extra.push(stat('Área', 'splash'));
    if (s.slow) extra.push(h('span', {}, 'Frena ' + Math.round(s.slow * 100) + '%'));
    if (s.chain) extra.push(stat('Saltos', 'chain'));
    if (s.multi > 1) extra.push(h('span', { text: s.multi + ' objetivos' }));
    if (s.pierce) extra.push(h('span', { text: 'Perfora blindaje' }));
    const modeIdx = TD.TARGET_MODES.findIndex(m => m[0] === t.mode);
    const title = d.name + (t.branch >= 0 ? ' · ' + d.branches[t.branch].name : ' · nivel ' + t.level);
    $('panel').replaceChildren(...[
      h('div', { class: 'top' },
        h('div', { class: 'ticon', text: d.icon, style: 'color:' + d.color }),
        h('div', { class: 'title' }, h('b', { text: title }), h('div', { class: 'muted', text: t.kills + ' derribados · ' + fmt(t.dmgDone) + ' de daño' })),
        h('button', { class: 'x', 'aria-label': 'Cerrar', onclick: () => { ui.sel = null; renderPanel(); refreshPalette(); } }, '✕')),
      h('div', { class: 'stats' }, stat('Daño', 'dmg'), stat('Disparos/s', 'rate'), stat('Alcance', 'range'), extra),
      up && up.kind === 'branch' ? h('div', { class: 'branches' }, up.options.map(o => h('button', { class: 'branch', disabled: G.gold < o.cost, onclick: () => {
        if (TD.upgradeTower(G, t, o.i)) { sfx('upgrade'); toast('¡' + o.name + '!'); renderPanel(); updateHud(); }
      } }, h('b', { text: '★ ' + o.name }), h('span', { text: o.desc }), h('span', { class: 'co', text: '⬢ ' + o.cost })))) : null,
      h('div', { class: 'acts' },
        up && up.kind === 'level' ? h('button', { class: 'btn primary', disabled: G.gold < up.cost, onclick: () => {
          if (TD.upgradeTower(G, t)) { sfx('upgrade'); renderPanel(); updateHud(); }
        } }, '⬆ Nivel ' + (t.level + 1) + ' ', h('span', { class: 'cost', text: '⬢ ' + up.cost })) : null,
        !up ? h('span', { class: 'muted', text: 'Mejorada al máximo ✓', style: 'align-self:center;flex:1 0 100%;white-space:nowrap' }) : null,
        h('button', { class: 'btn', onclick: () => {
          t.mode = TD.TARGET_MODES[(modeIdx + 1) % TD.TARGET_MODES.length][0]; sfx('click'); renderPanel();
        } }, '🎯 ' + TD.TARGET_MODES[modeIdx][1]),
        h('button', { class: 'btn ghost', onclick: () => {
          const v = TD.sellTower(G, t); sfx('sell'); addFloat(t.x, t.y, '+' + v, '#ffd36b'); ui.sel = null; renderPanel(); refreshPalette(); updateHud();
        } }, 'Vender ', h('span', { class: 'cost', text: '⬢ ' + TD.sellValue(t) })))].filter(Boolean));
  }

  // ---- HUD ----
  let lastHud = '';
  function updateHud() {
    if (!G) return;
    const key = [G.lives, G.gold, G.wave, TD.canCallWave(G), G.enemies.length > 0].join('|');
    if (key === lastHud) return;
    lastHud = key;
    $('lives').textContent = G.lives;
    $('gold').textContent = G.gold;
    $('wave').textContent = G.wave;
    const can = TD.canCallWave(G);
    const early = can && G.enemies.length > 0;
    $('next').disabled = !can;
    $('next').replaceChildren(G.wave === 0 ? '▶' : early ? '⏩' : '▶',
      h('span', { class: 'lbl', text: G.wave === 0 ? ' Empezar' : early ? ' +' + (10 + (G.wave + 1) * 2) : ' Oleada' }));
    $('next').classList.toggle('pulse', can && G.enemies.length === 0);
    $('next').classList.toggle('early', early);
    refreshPalette();
    if (ui.sel) renderPanel();
  }

  $('next').onclick = () => { if (G && TD.startWave(G)) { updateHud(); } };
  $('speed').onclick = () => { ui.speed = ui.speed === 1 ? 2 : ui.speed === 2 ? 3 : 1; $('speed').textContent = '×' + ui.speed; sfx('click'); };
  $('pause').onclick = () => pauseMenu();

  function modal(...content) { $('modal-card').replaceChildren(...content.filter(Boolean)); $('modal').classList.remove('hidden'); }
  function closeModal() { $('modal').classList.add('hidden'); }

  function pauseMenu() {
    if (!G || G.over) return;
    ui.paused = true; sfx('click');
    modal(h('div', { class: 'big-emoji', text: '⏸' }), h('h2', { text: 'Pausa' }),
      h('p', { class: 'muted', text: G.map.name + ' · oleada ' + G.wave + '/' + TD.MAX_WAVE }),
      h('button', { class: 'btn primary', onclick: () => { closeModal(); ui.paused = false; } }, 'Seguir jugando'),
      h('button', { class: 'btn', onclick: () => { save.sound = !save.sound; persist(); pauseMenu(); } }, save.sound ? '🔊 Sonido: sí' : '🔇 Sonido: no'),
      h('button', { class: 'btn ghost', onclick: () => { G.over = true; finish(true); } }, 'Abandonar (cobrás lo ganado)'));
  }

  function finish(abandoned) {
    const r = TD.rewards(G);
    const i = G.mapIndex;
    save.cores += r.cores;
    save.best[i] = Math.max(save.best[i], G.cleared);
    const unlockedNext = G.won && i + 1 < TD.MAPS.length && save.stars[i] === 0;
    save.stars[i] = Math.max(save.stars[i], r.stars);
    persist();
    ui.paused = true;
    modal(
      h('div', { class: 'big-emoji', text: G.won ? '🏆' : abandoned ? '🏳️' : '💥' }),
      h('h2', { text: G.won ? '¡Núcleo a salvo!' : abandoned ? 'Partida terminada' : 'El núcleo cayó' }),
      G.won ? starsEl(r.stars) : h('p', { class: 'muted', text: 'Llegaste a la oleada ' + G.wave + ' de ' + TD.MAX_WAVE }),
      h('div', { class: 'res' },
        h('div', {}, h('b', { text: '◆ ' + r.cores }), 'núcleos'),
        h('div', {}, h('b', { text: G.stats.kills }), 'derribados')),
      unlockedNext ? h('p', { text: '🔓 Se abrió ' + TD.MAPS[i + 1].name }) : null,
      h('button', { class: 'btn big', onclick: () => { closeModal(); show('lab'); } }, '🧪 Ir al laboratorio'),
      h('button', { class: 'btn primary', onclick: () => { closeModal(); startGame(i); } }, '↻ Jugar de nuevo'),
      h('button', { class: 'btn ghost', onclick: () => { closeModal(); G = null; show('menu'); } }, 'Menú'));
  }

  // ---- Toques y mouse ----
  function cellAt(ev) {
    const r = cv.getBoundingClientRect();
    const x = (ev.clientX - r.left) / view.tile, y = (ev.clientY - r.top) / view.tile;
    return { x, y, cx: Math.floor(x), cy: Math.floor(y) };
  }
  cv.addEventListener('pointerdown', ev => {
    if (!G || G.over || ui.paused) return;
    const p = cellAt(ev);
    const tower = G.towers.find(t => t.cx === p.cx && t.cy === p.cy);
    if (ui.arm) {
      if (tower) { ui.arm = null; ui.sel = tower; sfx('click'); renderPanel(); refreshPalette(); return; }
      const type = ui.arm;
      if (!TD.canPlace(G, p.cx, p.cy)) { toast('Ahí no se puede construir'); return; }
      if (G.gold < TD.TOWERS[type].cost) { toast('Falta oro'); ui.arm = null; refreshPalette(); return; }
      TD.placeTower(G, type, p.cx, p.cy);
      sfx('place');
      if (G.gold < TD.TOWERS[type].cost) ui.arm = null;
      updateHud(); refreshPalette();
      return;
    }
    ui.sel = tower || null;
    if (tower) sfx('click');
    renderPanel(); refreshPalette();
  });
  cv.addEventListener('pointermove', ev => { if (G && ev.pointerType === 'mouse') ui.hover = cellAt(ev); });
  cv.addEventListener('pointerleave', () => { ui.hover = null; });
  addEventListener('keydown', ev => {
    if (!G || $('play').classList.contains('hidden')) return;
    if (ev.key === 'Escape') { if (ui.arm || ui.sel) { ui.arm = null; ui.sel = null; renderPanel(); refreshPalette(); } else pauseMenu(); }
    else if (ev.key === ' ') { ev.preventDefault(); $('next').click(); }
    else if (/^[1-5]$/.test(ev.key)) { const b = $('palette').children[+ev.key - 1]; if (b && !ui.sel) b.click(); }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && G && !G.over && !ui.paused) pauseMenu(); });

  // ---------- Efectos ----------
  function addFloat(x, y, text, color) { ui.floats.push({ x, y, text, color, t: 0 }); }
  function handleEvents() {
    for (const e of G.events) {
      switch (e.k) {
        case 'laser': case 'sniper':
          ui.fx.push({ k: 'beam', x1: e.x1, y1: e.y1, x2: e.x2, y2: e.y2, c: e.c, w: e.k === 'sniper' ? 0.12 : 0.07, t: 0, life: e.k === 'sniper' ? 0.18 : 0.08 });
          sfx(e.k); break;
        case 'tesla': ui.fx.push({ k: 'bolt', pts: e.pts, t: 0, life: 0.14 }); sfx('tesla'); break;
        case 'boom': ui.fx.push({ k: 'ring', x: e.x, y: e.y, r: e.r, c: '#ffb347', t: 0, life: 0.3, fill: true }); ui.shake = Math.max(ui.shake, 0.06); sfx('boom'); break;
        case 'frost': ui.fx.push({ k: 'ring', x: e.x, y: e.y, r: e.r, c: '#a9c8ff', t: 0, life: 0.3 }); sfx('frost'); break;
        case 'aura': if (Math.random() < 0.3) ui.fx.push({ k: 'ring', x: e.x, y: e.y, r: e.r, c: '#a9c8ff', t: 0, life: 0.5, soft: true }); break;
        case 'kill': {
          const c = TD.ENEMIES[e.type].color;
          for (let i = 0; i < 7; i++) { const a = Math.random() * 7, v = 1 + Math.random() * 2; ui.fx.push({ k: 'spark', x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c, t: 0, life: 0.4 }); }
          addFloat(e.x, e.y, '+' + e.gold, '#ffd36b'); sfx('kill');
          if (e.type === 'titan') ui.shake = 0.3;
          break;
        }
        case 'leak': ui.shake = 0.25; ui.fx.push({ k: 'flash', t: 0, life: 0.35 }); sfx('leak'); break;
        case 'place': ui.fx.push({ k: 'ring', x: e.x, y: e.y, r: 0.8, c: '#5ee7ff', t: 0, life: 0.3 }); break;
        case 'upgrade': ui.fx.push({ k: 'ring', x: e.x, y: e.y, r: 1.1, c: '#d58bff', t: 0, life: 0.45 }); break;
        case 'wave': toast(e.n % 10 === 0 ? '⚠ Oleada ' + e.n + ': ¡viene un Titán!' : 'Oleada ' + e.n); sfx('wave'); break;
        case 'early': toast('Llamada anticipada: +' + e.v + ' de oro'); sfx('coin'); break;
        case 'clear': if (e.n < TD.MAX_WAVE) toast('Oleada ' + e.n + ' superada: +' + e.v + ' de oro'); sfx('coin'); break;
        case 'win': sfx('win'); setTimeout(() => finish(false), 700); break;
        case 'lose': sfx('lose'); setTimeout(() => finish(false), 900); break;
      }
    }
    G.events.length = 0;
  }

  // ---------- Dibujo ----------
  let bgCache = null;
  function drawBackground() {
    const T = view.tile * view.dpr;
    const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height;
    const b = c.getContext('2d');
    const grd = b.createLinearGradient(0, 0, c.width, c.height);
    grd.addColorStop(0, '#121437'); grd.addColorStop(1, '#0c0d26');
    b.fillStyle = grd; b.fillRect(0, 0, c.width, c.height);
    // casillas
    for (let x = 0; x < G.cols; x++) for (let y = 0; y < G.rows; y++) {
      if (G.path.cells.has(x + ',' + y)) continue;
      b.fillStyle = (x + y) % 2 ? 'rgba(120,130,255,0.045)' : 'rgba(120,130,255,0.075)';
      b.fillRect(x * T + 1, y * T + 1, T - 2, T - 2);
    }
    // camino
    const line = (w, col, blur) => {
      b.save(); b.strokeStyle = col; b.lineWidth = w; b.lineJoin = 'round'; b.lineCap = 'round';
      if (blur) { b.shadowColor = col; b.shadowBlur = blur; }
      b.beginPath(); G.path.pts.forEach(([x, y], i) => i ? b.lineTo(x * T, y * T) : b.moveTo(x * T, y * T)); b.stroke(); b.restore();
    };
    line(T * 0.98, '#1c2160'); line(T * 0.84, '#262c78'); line(T * 0.08, 'rgba(94,231,255,0.35)', T * 0.4);
    // rocas de cristal
    for (const r of G.blocked) {
      const [x, y] = r.split(',').map(Number), cx = (x + 0.5) * T, cy = (y + 0.5) * T;
      b.fillStyle = '#2a2470'; b.strokeStyle = '#6a5af0'; b.lineWidth = T * 0.04;
      for (const [dx, hgt, w] of [[-0.18, 0.62, 0.22], [0.12, 0.44, 0.2], [0, 0.78, 0.2]]) {
        b.beginPath(); b.moveTo(cx + (dx - w) * T, cy + 0.32 * T); b.lineTo(cx + dx * T, cy + (0.32 - hgt) * T); b.lineTo(cx + (dx + w) * T, cy + 0.32 * T); b.closePath(); b.fill(); b.stroke();
      }
    }
    // portal
    const [sx, sy] = G.path.pts[0], [nx, ny] = G.path.pts[1];
    const px = Math.max(0.5, Math.min(G.cols - 0.5, sx + Math.sign(nx - sx) * 0.9)), py = Math.max(0.5, Math.min(G.rows - 0.5, sy + Math.sign(ny - sy) * 0.9));
    b.save(); b.shadowColor = '#ff6b8a'; b.shadowBlur = T * 0.6; b.strokeStyle = '#ff6b8a'; b.lineWidth = T * 0.08;
    b.beginPath(); b.arc(px * T, py * T, T * 0.4, 0, 7); b.stroke(); b.restore();
    bgCache = c;
  }

  function drawCore(T) {
    const [x, y] = G.path.pts[G.path.pts.length - 1];
    const pulse = 1 + Math.sin(ui.time * 3) * 0.06, r = T * 0.55 * pulse;
    ctx.save(); ctx.translate(x * T, y * T);
    ctx.shadowColor = '#d58bff'; ctx.shadowBlur = T * 0.8;
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.4, '#d58bff'); grad.addColorStop(1, '#5a2fb8');
    ctx.fillStyle = grad; ctx.rotate(ui.time * 0.6);
    ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawTower(t, T) {
    const d = TD.TOWERS[t.type];
    const x = t.x * T, y = t.y * T;
    ctx.save(); ctx.translate(x, y);
    // base
    ctx.fillStyle = '#1b1f52'; ctx.strokeStyle = d.color; ctx.lineWidth = T * 0.05;
    const s = T * 0.4;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-s, -s, s * 2, s * 2, T * 0.12) : ctx.rect(-s, -s, s * 2, s * 2); ctx.fill(); ctx.stroke();
    if (t.branch >= 0) { ctx.shadowColor = d.color; ctx.shadowBlur = T * 0.35; }
    ctx.rotate(t.angle + Math.PI / 2);
    ctx.fillStyle = d.color; ctx.strokeStyle = d.color;
    const L = 0.26 + t.level * 0.04;
    switch (t.type) {
      case 'laser':
        ctx.beginPath(); ctx.moveTo(0, -T * (L + 0.08)); ctx.lineTo(T * 0.15, T * 0.1); ctx.lineTo(-T * 0.15, T * 0.1); ctx.closePath(); ctx.fill();
        if (t.branch === 1) { ctx.beginPath(); ctx.arc(0, 0, T * 0.22, 0, 7); ctx.lineWidth = T * 0.03; ctx.stroke(); }
        break;
      case 'cannon':
        ctx.beginPath(); ctx.arc(0, T * 0.04, T * 0.2, 0, 7); ctx.fill();
        ctx.fillRect(-T * 0.07, -T * (L + 0.06), T * 0.14, T * (L + 0.06));
        if (t.branch === 1) ctx.fillRect(-T * 0.17, -T * L, T * 0.07, T * L);
        break;
      case 'frost':
        ctx.lineWidth = T * 0.06; ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(0, -T * L); ctx.lineTo(0, T * L); ctx.stroke(); }
        break;
      case 'tesla':
        ctx.beginPath(); ctx.arc(0, 0, T * 0.14, 0, 7); ctx.fill();
        ctx.lineWidth = T * 0.04; ctx.beginPath(); ctx.arc(0, 0, T * (0.2 + 0.03 * Math.sin(ui.time * 10 + t.id)), 0, 7); ctx.stroke();
        break;
      case 'sniper':
        ctx.fillRect(-T * 0.045, -T * (L + 0.18), T * 0.09, T * (L + 0.18));
        ctx.beginPath(); ctx.moveTo(0, -T * 0.16); ctx.lineTo(T * 0.15, 0); ctx.lineTo(0, T * 0.16); ctx.lineTo(-T * 0.15, 0); ctx.closePath(); ctx.fill();
        break;
    }
    ctx.restore();
    // nivel
    ctx.fillStyle = t.branch >= 0 ? '#ffd36b' : '#eef0ff';
    for (let i = 0; i < (t.branch >= 0 ? 4 : t.level); i++) {
      ctx.beginPath(); ctx.arc(x - T * 0.24 + i * T * 0.16, y + T * 0.33, T * 0.045, 0, 7); ctx.fill();
    }
  }

  function drawEnemy(e, T) {
    const d = TD.ENEMIES[e.type];
    const x = e.x * T, y = e.y * T, r = d.size * T;
    ctx.save(); ctx.translate(x, y);
    const bob = Math.sin(ui.time * 8 + e.id) * T * 0.02;
    ctx.translate(0, bob);
    ctx.fillStyle = e.hitT > 0 ? '#ffffff' : d.color;
    ctx.shadowColor = d.color; ctx.shadowBlur = T * 0.25;
    ctx.beginPath();
    if (e.type === 'titan' || e.type === 'brute') {
      const n = e.type === 'titan' ? 6 : 4;
      ctx.rotate(e.type === 'titan' ? ui.time * 0.5 : Math.PI / 4);
      for (let i = 0; i < n; i++) { const a = i * Math.PI * 2 / n; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath();
    } else if (e.type === 'dart') {
      const seg = G.path.segs.find(s => e.dist <= s.start + s.l) || G.path.segs[G.path.segs.length - 1];
      ctx.rotate(Math.atan2(seg.by - seg.ay, seg.bx - seg.ax));
      ctx.moveTo(r * 1.3, 0); ctx.lineTo(-r, r * 0.8); ctx.lineTo(-r * 0.5, 0); ctx.lineTo(-r, -r * 0.8); ctx.closePath();
    } else if (e.type === 'hive') {
      for (let i = 0; i < 3; i++) { const a = i * 2.09 + ui.time; ctx.moveTo(Math.cos(a) * r * 0.45 + r * 0.55, Math.sin(a) * r * 0.45); ctx.arc(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45, r * 0.55, 0, 7); }
    } else {
      ctx.arc(0, 0, r, 0, 7);
    }
    ctx.fill();
    ctx.shadowBlur = 0;
    if (e.type === 'mender') { ctx.fillStyle = '#0a0b1e'; ctx.fillRect(-r * 0.15, -r * 0.55, r * 0.3, r * 1.1); ctx.fillRect(-r * 0.55, -r * 0.15, r * 1.1, r * 0.3); }
    if (e.slowT > 0) { ctx.strokeStyle = '#a9c8ff'; ctx.lineWidth = T * 0.04; ctx.beginPath(); ctx.arc(0, 0, r + T * 0.06, 0, 7); ctx.stroke(); }
    if (e.stunT > 0) { ctx.strokeStyle = '#d58bff'; ctx.setLineDash([T * 0.05, T * 0.05]); ctx.lineWidth = T * 0.04; ctx.beginPath(); ctx.arc(0, 0, r + T * 0.1, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
    ctx.restore();
    if (e.hp < e.maxHp) {
      const w = Math.max(T * 0.5, r * 2.2), hh = T * 0.07;
      ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(x - w / 2, y - r - T * 0.18, w, hh);
      ctx.fillStyle = e.hp / e.maxHp > 0.5 ? '#6dffb0' : e.hp / e.maxHp > 0.25 ? '#ffd36b' : '#ff5d73';
      ctx.fillRect(x - w / 2, y - r - T * 0.18, w * Math.max(0, e.hp / e.maxHp), hh);
    }
  }

  function rangeCircle(x, y, r, T, ok) {
    ctx.save();
    ctx.fillStyle = ok ? 'rgba(94,231,255,0.10)' : 'rgba(255,93,115,0.12)';
    ctx.strokeStyle = ok ? 'rgba(94,231,255,0.6)' : 'rgba(255,93,115,0.7)';
    ctx.lineWidth = T * 0.03; ctx.setLineDash([T * 0.12, T * 0.08]);
    ctx.beginPath(); ctx.arc(x * T, y * T, r * T, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore();
  }

  function draw(dt) {
    const T = view.tile * view.dpr;
    if (!bgCache) drawBackground();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (ui.shake > 0) { const m = ui.shake * T * 0.5; ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m); }
    ctx.drawImage(bgCache, 0, 0);
    drawCore(T);

    // vista previa al construir
    if (ui.arm && ui.hover) {
      const ok = TD.canPlace(G, ui.hover.cx, ui.hover.cy);
      const probe = { type: ui.arm, level: 1, branch: -1 };
      rangeCircle(ui.hover.cx + 0.5, ui.hover.cy + 0.5, TD.towerStats(G, probe).range, T, ok);
      ctx.fillStyle = ok ? 'rgba(94,231,255,.25)' : 'rgba(255,93,115,.25)';
      ctx.fillRect(ui.hover.cx * T, ui.hover.cy * T, T, T);
    } else if (ui.arm) {
      // en el celu: marcamos dónde se puede construir
      ctx.fillStyle = 'rgba(94,231,255,.08)';
      for (let x = 0; x < G.cols; x++) for (let y = 0; y < G.rows; y++) if (TD.canPlace(G, x, y)) ctx.fillRect(x * T + T * 0.1, y * T + T * 0.1, T * 0.8, T * 0.8);
    }
    if (ui.sel) rangeCircle(ui.sel.x, ui.sel.y, TD.towerStats(G, ui.sel).range, T, true);

    for (const t of G.towers) drawTower(t, T);
    for (const e of G.enemies) drawEnemy(e, T);

    for (const sh of G.shells) {
      const k = Math.min(1, sh.time / sh.flight), arc = Math.sin(k * Math.PI) * (sh.type === 'cannon' ? 0.6 : 0.2);
      ctx.fillStyle = sh.type === 'cannon' ? '#ffb347' : '#cfe0ff';
      ctx.beginPath(); ctx.arc(sh.x * T, (sh.y - arc) * T, T * (sh.type === 'cannon' ? 0.11 : 0.08), 0, 7); ctx.fill();
    }

    // efectos
    ctx.save(); ctx.lineCap = 'round';
    for (const f of ui.fx) {
      f.t += dt;
      const a = Math.max(0, 1 - f.t / f.life);
      ctx.globalAlpha = a;
      if (f.k === 'beam') {
        ctx.strokeStyle = f.c; ctx.lineWidth = f.w * T; ctx.shadowColor = f.c; ctx.shadowBlur = T * 0.3;
        ctx.beginPath(); ctx.moveTo(f.x1 * T, f.y1 * T); ctx.lineTo(f.x2 * T, f.y2 * T); ctx.stroke(); ctx.shadowBlur = 0;
      } else if (f.k === 'bolt') {
        ctx.strokeStyle = '#e6c2ff'; ctx.lineWidth = T * 0.05; ctx.shadowColor = '#d58bff'; ctx.shadowBlur = T * 0.4;
        ctx.beginPath();
        for (let i = 0; i < f.pts.length - 1; i++) {
          const [ax, ay] = f.pts[i], [bx, by] = f.pts[i + 1];
          if (!i) ctx.moveTo(ax * T, ay * T);
          for (let s = 1; s <= 4; s++) {
            const k = s / 4, j = s < 4 ? (Math.random() - 0.5) * 0.35 : 0;
            ctx.lineTo((ax + (bx - ax) * k + j) * T, (ay + (by - ay) * k + j) * T);
          }
        }
        ctx.stroke(); ctx.shadowBlur = 0;
      } else if (f.k === 'ring') {
        const r = f.r * T * (f.soft ? 1 : 0.4 + 0.6 * (f.t / f.life));
        ctx.strokeStyle = f.c; ctx.lineWidth = T * 0.06;
        if (f.fill) { ctx.fillStyle = f.c; ctx.globalAlpha = a * 0.35; ctx.beginPath(); ctx.arc(f.x * T, f.y * T, r, 0, 7); ctx.fill(); ctx.globalAlpha = a; }
        ctx.globalAlpha = f.soft ? a * 0.25 : a;
        ctx.beginPath(); ctx.arc(f.x * T, f.y * T, r, 0, 7); ctx.stroke();
      } else if (f.k === 'spark') {
        f.x += f.vx * dt; f.y += f.vy * dt;
        ctx.fillStyle = f.c; ctx.fillRect(f.x * T - T * 0.04, f.y * T - T * 0.04, T * 0.08, T * 0.08);
      } else if (f.k === 'flash') {
        ctx.globalAlpha = a * 0.25; ctx.fillStyle = '#ff5d73'; ctx.fillRect(0, 0, cv.width, cv.height);
      }
    }
    ctx.restore();
    ui.fx = ui.fx.filter(f => f.t < f.life);
    if (ui.fx.length > 400) ui.fx.splice(0, ui.fx.length - 400);

    ctx.save(); ctx.textAlign = 'center'; ctx.font = '800 ' + Math.round(T * 0.32) + 'px system-ui, sans-serif';
    for (const f of ui.floats) {
      f.t += dt;
      ctx.globalAlpha = Math.max(0, 1 - f.t / 0.8); ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x * T, (f.y - 0.3 - f.t * 0.8) * T);
    }
    ctx.restore();
    ui.floats = ui.floats.filter(f => f.t < 0.8);
    if (ui.floats.length > 60) ui.floats.splice(0, ui.floats.length - 60);
  }

  // ---------- Bucle principal ----------
  let last = performance.now(), acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (G && !$('play').classList.contains('hidden')) {
      ui.time += dt;
      if (!ui.paused && !G.over) {
        acc += dt * ui.speed;
        let steps = 0;
        while (acc >= 1 / 60 && steps < 12) { TD.step(G, 1 / 60); acc -= 1 / 60; steps++; }
        if (steps >= 12) acc = 0;
        ui.shake = Math.max(0, ui.shake - dt);
      }
      handleEvents();
      if (ui.sel && !G.towers.includes(ui.sel)) { ui.sel = null; renderPanel(); }
      updateHud();
      draw(ui.paused ? 0 : dt * Math.min(ui.speed, 2));
    }
    requestAnimationFrame(frame);
  }

  // ---------- Arranque ----------
  show('menu');
  requestAnimationFrame(frame);
  window.__bp = { get game() { return G; }, save };
})();
