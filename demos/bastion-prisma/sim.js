// Bastión Prisma: el motor del juego (sin pantalla). Todo se puede simular y probar con Node.
// Las coordenadas van en casillas: una torre en la casilla (3,4) tiene su centro en (3.5, 4.5).
(function (root) {
  'use strict';

  // ---------------- Torres ----------------
  // Tres niveles normales y, al final, una especialización a elegir entre dos.
  const TOWERS = {
    laser: {
      name: 'Láser', icon: '✦', color: '#5ee7ff', cost: 50, unlock: null,
      desc: 'Rápido y barato. Un objetivo por vez.',
      levels: [
        { dmg: 9, rate: 3.0, range: 2.6 },
        { dmg: 15, rate: 3.4, range: 2.9 },
        { dmg: 25, rate: 3.8, range: 3.2 }],
      upgrades: [45, 90],
      branches: [
        { name: 'Haz continuo', desc: 'Dispara más del doble de rápido.', cost: 190, mods: { rate: 2.2 } },
        { name: 'Prisma', desc: 'Divide el rayo: pega a 3 enemigos a la vez.', cost: 190, mods: { multi: 3, dmg: 1.15 } }]
    },
    cannon: {
      name: 'Cañón', icon: '●', color: '#ffb347', cost: 80, unlock: null,
      desc: 'Bala que explota y daña en área.',
      levels: [
        { dmg: 24, rate: 0.8, range: 2.5, splash: 0.9 },
        { dmg: 40, rate: 0.85, range: 2.7, splash: 1.0 },
        { dmg: 64, rate: 0.9, range: 2.9, splash: 1.15 }],
      upgrades: [70, 130],
      branches: [
        { name: 'Mortero pesado', desc: 'Más daño, más alcance y una explosión más grande.', cost: 240, mods: { dmg: 1.8, splash: 1.35, range: 1.35, rate: 0.85 } },
        { name: 'Artillería rápida', desc: 'Dispara el doble de rápido.', cost: 240, mods: { rate: 2.0 } }]
    },
    frost: {
      name: 'Escarcha', icon: '❄', color: '#a9c8ff', cost: 60, unlock: null,
      desc: 'Frena a los enemigos en un área chica.',
      levels: [
        { dmg: 3, rate: 1.2, range: 2.2, splash: 0.8, slow: 0.35 },
        { dmg: 5, rate: 1.3, range: 2.4, splash: 0.9, slow: 0.45 },
        { dmg: 8, rate: 1.4, range: 2.6, splash: 1.0, slow: 0.55 }],
      upgrades: [55, 100],
      branches: [
        { name: 'Ventisca', desc: 'Congela todo su alcance todo el tiempo.', cost: 200, mods: { aura: 1, slow: 1.15 } },
        { name: 'Fragilidad', desc: 'Lo que congela recibe +30% de daño de todas las torres.', cost: 200, mods: { fragile: 0.3 } }]
    },
    tesla: {
      name: 'Tesla', icon: 'ϟ', color: '#d58bff', cost: 110, unlock: 'tesla',
      desc: 'Un rayo que salta de enemigo en enemigo.',
      levels: [
        { dmg: 14, rate: 1.1, range: 2.3, chain: 3 },
        { dmg: 22, rate: 1.2, range: 2.5, chain: 4 },
        { dmg: 34, rate: 1.35, range: 2.7, chain: 5 }],
      upgrades: [90, 160],
      branches: [
        { name: 'Tormenta', desc: 'El rayo salta a 4 enemigos más.', cost: 260, mods: { chain: 4 } },
        { name: 'Sobrecarga', desc: 'Más daño y paraliza un instante.', cost: 260, mods: { dmg: 1.8, stun: 0.3 } }]
    },
    sniper: {
      name: 'Riel', icon: '◆', color: '#7dffa8', cost: 130, unlock: 'sniper',
      desc: 'Mucho alcance y atraviesa el blindaje.',
      levels: [
        { dmg: 60, rate: 0.45, range: 5.0, pierce: 1 },
        { dmg: 100, rate: 0.5, range: 5.6, pierce: 1 },
        { dmg: 165, rate: 0.55, range: 6.2, pierce: 1 }],
      upgrades: [110, 190],
      branches: [
        { name: 'Calibre', desc: 'El doble de daño por disparo.', cost: 280, mods: { dmg: 2.0 } },
        { name: 'Ráfaga', desc: 'Dispara más del doble de rápido.', cost: 280, mods: { rate: 2.2 } }]
    }
  };
  const TOWER_ORDER = ['laser', 'cannon', 'frost', 'tesla', 'sniper'];
  const TARGET_MODES = [['first', 'Primero'], ['last', 'Último'], ['strong', 'Más fuerte'], ['close', 'Más cerca']];

  // ---------------- Enemigos ----------------
  const ENEMIES = {
    spark:  { name: 'Chispa', hp: 30, speed: 1.05, armor: 0, reward: 4, color: '#ff6b8a', size: 0.22 },
    dart:   { name: 'Saeta', hp: 18, speed: 2.0, armor: 0, reward: 3, color: '#ffe066', size: 0.18 },
    brute:  { name: 'Coraza', hp: 75, speed: 0.7, armor: 4, reward: 8, color: '#9aa3b5', size: 0.3 },
    mender: { name: 'Musgo', hp: 60, speed: 0.9, armor: 0, reward: 7, color: '#6dffb0', size: 0.25, regen: 0.04 },
    hive:   { name: 'Colmena', hp: 55, speed: 0.85, armor: 1, reward: 6, color: '#ff9a3d', size: 0.27, split: 3 },
    mite:   { name: 'Cría', hp: 14, speed: 1.35, armor: 0, reward: 1, color: '#ffc27a', size: 0.14 },
    titan:  { name: 'Titán', hp: 650, speed: 0.5, armor: 6, reward: 120, color: '#ff4d6d', size: 0.42, boss: 1, slowResist: 0.5, leak: 5 }
  };

  // ---------------- Mapas ----------------
  // Puntos de paso del camino (en casillas, solo tramos rectos). El último es el núcleo.
  const MAPS = [
    { id: 'valle', name: 'Valle Prisma', diff: 1, cols: 18, rows: 11,
      path: [[-1, 2], [4, 2], [4, 8], [9, 8], [9, 3], [14, 3], [14, 7], [16, 7]],
      rocks: [[1, 6], [7, 5], [11, 9], [16, 1], [12, 0], [0, 9]] },
    { id: 'espiral', name: 'Espiral de Cuarzo', diff: 1.6, cols: 18, rows: 11,
      path: [[-1, 1], [16, 1], [16, 9], [2, 9], [2, 4], [12, 4], [12, 6], [6, 6]],
      rocks: [[0, 5], [8, 7], [14, 6], [17, 4], [9, 2]] },
    { id: 'cruce', name: 'Grieta del Eco', diff: 1.5, cols: 18, rows: 11,
      path: [[9, -1], [9, 2], [2, 2], [2, 8], [6, 8], [6, 5], [12, 5], [12, 8], [16, 8], [16, 2], [13, 2]],
      rocks: [[4, 4], [14, 5], [0, 0], [17, 10], [9, 9]] }
  ];
  const MAX_WAVE = 30;

  // ---------------- Laboratorio (mejoras permanentes) ----------------
  const LAB = [
    { id: 'gold', name: 'Capital inicial', desc: '+30 de oro al empezar', max: 5, cost: l => 4 + l * 4 },
    { id: 'power', name: 'Potencia', desc: '+6% de daño de todas las torres', max: 5, cost: l => 6 + l * 5 },
    { id: 'optics', name: 'Óptica', desc: '+5% de alcance', max: 4, cost: l => 6 + l * 5 },
    { id: 'engineer', name: 'Ingeniería', desc: '−6% en el costo de mejorar torres', max: 5, cost: l => 5 + l * 4 },
    { id: 'core', name: 'Núcleo reforzado', desc: '+3 vidas', max: 5, cost: l => 4 + l * 4 },
    { id: 'loot', name: 'Botín', desc: '+6% de oro por cada enemigo', max: 5, cost: l => 6 + l * 5 },
    { id: 'tesla', name: 'Torre Tesla', desc: 'Desbloquea la Tesla: rayos en cadena', max: 1, cost: () => 12 },
    { id: 'sniper', name: 'Torre Riel', desc: 'Desbloquea el Riel: largo alcance que perfora', max: 1, cost: () => 20 }
  ];

  // ---------------- Utilidades ----------------
  function buildPath(points, transpose) {
    const pts = points.map(([x, y]) => transpose ? [y + 0.5, x + 0.5] : [x + 0.5, y + 0.5]);
    const segs = [];
    let len = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      const l = Math.hypot(bx - ax, by - ay);
      segs.push({ ax, ay, bx, by, start: len, l });
      len += l;
    }
    const cells = new Set();
    for (const s of segs) {
      const steps = Math.round(s.l);
      for (let k = 0; k <= steps; k++) {
        const x = Math.floor(s.ax + (s.bx - s.ax) * k / steps), y = Math.floor(s.ay + (s.by - s.ay) * k / steps);
        cells.add(x + ',' + y);
      }
    }
    return { pts, segs, len, cells };
  }

  function pointAt(path, d) {
    if (d <= 0) return { x: path.pts[0][0], y: path.pts[0][1] };
    for (const s of path.segs) {
      if (d <= s.start + s.l) {
        const t = (d - s.start) / s.l;
        return { x: s.ax + (s.bx - s.ax) * t, y: s.ay + (s.by - s.ay) * t };
      }
    }
    const last = path.pts[path.pts.length - 1];
    return { x: last[0], y: last[1] };
  }

  // Cuánto crece la vida de los enemigos con cada oleada.
  const hpScale = (n, diff) => (1 + 0.28 * (n - 1) + 0.05 * (n - 1) * (n - 1)) * diff;

  // Qué sale en cada oleada: grupos con tipo, cantidad y separación.
  function waveGroups(n) {
    const g = [];
    const base = Math.round(6 + n * 1.1);
    g.push({ type: 'spark', count: base, gap: Math.max(0.45, 0.9 - n * 0.015) });
    if (n >= 3) g.push({ type: 'dart', count: Math.round(2 + n * 0.5), gap: 0.4 });
    if (n >= 5 && n % 2 === 1) g.push({ type: 'brute', count: Math.round(1 + n * 0.25), gap: 1.2 });
    if (n >= 7) g.push({ type: 'mender', count: Math.round(n * 0.22), gap: 1.0 });
    if (n >= 9 && n % 3 === 0) g.push({ type: 'hive', count: Math.round(n * 0.2), gap: 1.1 });
    if (n >= 12 && n % 2 === 0) g.push({ type: 'brute', count: Math.round(n * 0.2), gap: 1.0 });
    if (n % 10 === 0) g.push({ type: 'titan', count: n / 10, gap: 3 });
    return g;
  }

  // ---------------- Partida ----------------
  function labLevel(lab, id) { return Math.max(0, Math.min((LAB.find(l => l.id === id) || { max: 0 }).max, (lab && lab[id]) | 0)); }

  function createGame(mapIndex, lab, opts) {
    const map = MAPS[mapIndex];
    const transpose = !!(opts && opts.transpose);
    const cols = transpose ? map.rows : map.cols, rows = transpose ? map.cols : map.rows;
    const path = buildPath(map.path, transpose);
    const blocked = new Set(map.rocks.map(([x, y]) => transpose ? y + ',' + x : x + ',' + y));
    const L = id => labLevel(lab, id);
    return {
      mapIndex, map, cols, rows, path, blocked, transpose,
      mods: {
        dmg: 1 + 0.06 * L('power'), range: 1 + 0.05 * L('optics'),
        upg: 1 - 0.06 * L('engineer'), loot: 1 + 0.06 * L('loot')
      },
      unlocked: { tesla: L('tesla') > 0, sniper: L('sniper') > 0 },
      gold: 160 + 30 * L('gold'), lives: 20 + 3 * L('core'), maxLives: 20 + 3 * L('core'),
      wave: 0, cleared: 0, queue: [], clock: 0, pendingBonus: 0,
      towers: [], enemies: [], shells: [], events: [],
      over: false, won: false, nextId: 1,
      stats: { kills: 0, leaked: 0, goldEarned: 0 }
    };
  }

  const key = (x, y) => x + ',' + y;
  function canPlace(g, cx, cy) {
    return cx >= 0 && cy >= 0 && cx < g.cols && cy < g.rows && !g.path.cells.has(key(cx, cy)) &&
      !g.blocked.has(key(cx, cy)) && !g.towers.some(t => t.cx === cx && t.cy === cy);
  }
  function isUnlocked(g, type) { const u = TOWERS[type].unlock; return !u || g.unlocked[u]; }

  function placeTower(g, type, cx, cy) {
    const def = TOWERS[type];
    if (!def || g.over || !isUnlocked(g, type) || !canPlace(g, cx, cy) || g.gold < def.cost) return null;
    g.gold -= def.cost;
    const t = { id: g.nextId++, type, cx, cy, x: cx + 0.5, y: cy + 0.5, level: 1, branch: -1, cool: 0,
      mode: 'first', spent: def.cost, kills: 0, dmgDone: 0, angle: -Math.PI / 2 };
    g.towers.push(t);
    g.events.push({ k: 'place', x: t.x, y: t.y });
    return t;
  }

  function towerStats(g, t) {
    const def = TOWERS[t.type];
    const s = Object.assign({ multi: 1, chain: 0, splash: 0, slow: 0, aura: 0, fragile: 0, stun: 0, pierce: 0 }, def.levels[t.level - 1]);
    if (t.branch >= 0) {
      const m = def.branches[t.branch].mods;
      for (const [k, v] of Object.entries(m)) {
        if (k === 'multi' || k === 'aura' || k === 'fragile' || k === 'stun') s[k] = v;
        else if (k === 'chain') s.chain += v;
        else s[k] *= v;
      }
    }
    s.dmg *= g.mods.dmg;
    s.range *= g.mods.range;
    s.slow = Math.min(0.75, s.slow);
    return s;
  }

  // Qué se puede comprar ahora para esta torre: el próximo nivel o las dos especializaciones.
  function nextUpgrade(g, t) {
    const def = TOWERS[t.type];
    if (t.level < 3) return { kind: 'level', cost: Math.round(def.upgrades[t.level - 1] * g.mods.upg) };
    if (t.branch < 0) return { kind: 'branch', options: def.branches.map((b, i) => ({ i, name: b.name, desc: b.desc, cost: Math.round(b.cost * g.mods.upg) })) };
    return null;
  }

  function upgradeTower(g, t, branchIndex) {
    const up = nextUpgrade(g, t);
    if (!up || g.over) return false;
    let cost;
    if (up.kind === 'level') cost = up.cost;
    else { const o = up.options[branchIndex]; if (!o) return false; cost = o.cost; }
    if (g.gold < cost) return false;
    g.gold -= cost; t.spent += cost;
    if (up.kind === 'level') t.level++; else t.branch = branchIndex;
    g.events.push({ k: 'upgrade', x: t.x, y: t.y });
    return true;
  }

  const sellValue = t => Math.floor(t.spent * 0.7);
  function sellTower(g, t) {
    const i = g.towers.indexOf(t);
    if (i < 0) return 0;
    g.towers.splice(i, 1);
    const v = sellValue(t);
    g.gold += v;
    g.events.push({ k: 'sell', x: t.x, y: t.y, v });
    return v;
  }

  // Se puede llamar a la próxima oleada cuando la anterior ya terminó de salir.
  const canCallWave = g => !g.over && g.wave < MAX_WAVE && g.queue.length === 0;
  function startWave(g) {
    if (!canCallWave(g)) return false;
    const early = g.enemies.length > 0;
    g.wave++;
    let t = g.clock + 0.3;
    for (const grp of waveGroups(g.wave)) {
      for (let i = 0; i < grp.count; i++) { g.queue.push({ at: t, type: grp.type }); t += grp.gap; }
      t += 1.2;
    }
    g.queue.sort((a, b) => a.at - b.at);
    g.pendingBonus += 20 + g.wave * 3;
    if (early) {
      const bonus = 10 + g.wave * 2;
      g.gold += bonus; g.stats.goldEarned += bonus;
      g.events.push({ k: 'early', v: bonus });
    }
    g.events.push({ k: 'wave', n: g.wave });
    return true;
  }

  function spawn(g, type, dist, hpMul) {
    const d = ENEMIES[type];
    const hp = d.hp * hpMul;
    const p = pointAt(g.path, dist);
    const e = { id: g.nextId++, type, hp, maxHp: hp, armor: d.armor * (1 + g.wave * 0.03), speed: d.speed,
      dist, x: p.x, y: p.y, slowF: 0, slowT: 0, fragile: 0, stunT: 0, hitT: 0,
      reward: Math.round(d.reward * (1 + g.wave * 0.035)) };
    g.enemies.push(e);
    return e;
  }

  function damage(g, e, amount, tower, pierce) {
    if (e.hp <= 0) return;
    let dmg = pierce ? amount : Math.max(amount * 0.25, amount - e.armor);
    if (e.fragile > 0 && e.slowT > 0) dmg *= 1 + e.fragile;
    e.hp -= dmg; e.hitT = 0.12;
    if (tower) tower.dmgDone += dmg;
    if (e.hp <= 0) {
      const d = ENEMIES[e.type];
      const gold = Math.round(e.reward * g.mods.loot);
      g.gold += gold; g.stats.goldEarned += gold; g.stats.kills++;
      if (tower) tower.kills++;
      g.events.push({ k: 'kill', x: e.x, y: e.y, type: e.type, gold });
      if (d.split) {
        for (let i = 0; i < d.split; i++) {
          const m = spawn(g, 'mite', Math.max(0, e.dist - 0.25 * i), hpScale(g.wave, g.map.diff));
          m.reward = 1;
        }
      }
    }
  }

  function inRange(t, e, r) { const dx = e.x - t.x, dy = e.y - t.y; return dx * dx + dy * dy <= r * r; }

  function pickTargets(g, t, s, n) {
    const list = g.enemies.filter(e => e.hp > 0 && inRange(t, e, s.range));
    const by = {
      first: (a, b) => b.dist - a.dist, last: (a, b) => a.dist - b.dist,
      strong: (a, b) => b.hp - a.hp || b.dist - a.dist,
      close: (a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y)
    }[t.mode] || ((a, b) => b.dist - a.dist);
    return list.sort(by).slice(0, n);
  }

  function applySlow(e, s) {
    const resist = ENEMIES[e.type].slowResist || 0;
    const f = s.slow * (1 - resist);
    if (f >= e.slowF || e.slowT <= 0) { e.slowF = f; }
    e.slowT = Math.max(e.slowT, 1.6);
    if (s.fragile) e.fragile = Math.max(e.fragile, s.fragile);
  }

  function fire(g, t, s) {
    const def = TOWERS[t.type];
    if (t.type === 'frost' && s.aura) {
      // Ventisca: frena a todos los que estén en el alcance y les hace un poco de daño.
      let any = false;
      for (const e of g.enemies) if (e.hp > 0 && inRange(t, e, s.range)) { applySlow(e, s); damage(g, e, s.dmg, t); any = true; }
      if (any) g.events.push({ k: 'aura', x: t.x, y: t.y, r: s.range });
      return any;
    }
    const targets = pickTargets(g, t, s, s.multi);
    if (!targets.length) return false;
    const main = targets[0];
    t.angle = Math.atan2(main.y - t.y, main.x - t.x);
    if (t.type === 'laser' || t.type === 'sniper') {
      for (const e of targets) {
        g.events.push({ k: t.type, x1: t.x, y1: t.y, x2: e.x, y2: e.y, c: def.color });
        damage(g, e, s.dmg, t, s.pierce);
      }
    } else if (t.type === 'tesla') {
      const hit = [main];
      let cur = main;
      while (hit.length < s.chain) {
        let best = null, bd = 2.2 * 2.2;
        for (const e of g.enemies) {
          if (e.hp <= 0 || hit.includes(e)) continue;
          const d = (e.x - cur.x) ** 2 + (e.y - cur.y) ** 2;
          if (d < bd) { bd = d; best = e; }
        }
        if (!best) break;
        hit.push(best); cur = best;
      }
      const pts = [[t.x, t.y], ...hit.map(e => [e.x, e.y])];
      g.events.push({ k: 'tesla', pts });
      hit.forEach((e, i) => { damage(g, e, s.dmg * Math.pow(0.85, i), t); if (s.stun) e.stunT = Math.max(e.stunT, s.stun * (ENEMIES[e.type].boss ? 0.3 : 1)); });
    } else {
      // Cañón y escarcha: proyectil que viaja y explota donde va a estar el enemigo.
      const flight = t.type === 'cannon' ? 0.38 : 0.22;
      const ahead = pointAt(g.path, main.dist + main.speed * (1 - main.slowF) * flight * 0.9);
      g.shells.push({ t, x: t.x, y: t.y, tx: ahead.x, ty: ahead.y, time: 0, flight, s: Object.assign({}, s), type: t.type });
    }
    return true;
  }

  function explode(g, sh) {
    const s = sh.s;
    g.events.push({ k: sh.type === 'cannon' ? 'boom' : 'frost', x: sh.tx, y: sh.ty, r: s.splash });
    for (const e of g.enemies) {
      if (e.hp <= 0) continue;
      const d = Math.hypot(e.x - sh.tx, e.y - sh.ty);
      if (d > s.splash + ENEMIES[e.type].size) continue;
      if (sh.type === 'frost') applySlow(e, s);
      damage(g, e, s.dmg * (d < s.splash * 0.5 ? 1 : 0.7), sh.t, s.pierce);
    }
  }

  // Avanza la simulación "dt" segundos. Conviene llamarla con pasos chicos (1/60).
  function step(g, dt) {
    if (g.over) return;
    g.clock += dt;
    const hpMul = hpScale(g.wave, g.map.diff);
    while (g.queue.length && g.queue[0].at <= g.clock) spawn(g, g.queue.shift().type, 0, hpMul);

    for (const e of g.enemies) {
      if (e.hp <= 0) continue;
      const d = ENEMIES[e.type];
      if (d.regen) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * d.regen * dt);
      e.hitT = Math.max(0, e.hitT - dt);
      if (e.stunT > 0) { e.stunT -= dt; continue; }
      if (e.slowT > 0) { e.slowT -= dt; if (e.slowT <= 0) { e.slowF = 0; e.fragile = 0; } }
      e.dist += e.speed * (1 - e.slowF) * dt;
      const p = pointAt(g.path, e.dist);
      e.x = p.x; e.y = p.y;
      if (e.dist >= g.path.len) {
        e.hp = 0; e.leaked = true;
        const lost = d.leak || 1;
        g.lives = Math.max(0, g.lives - lost);
        g.stats.leaked++;
        g.events.push({ k: 'leak', x: e.x, y: e.y, lost });
      }
    }

    for (const t of g.towers) {
      t.cool -= dt;
      if (t.cool > 0) continue;
      const s = towerStats(g, t);
      if (fire(g, t, s)) t.cool += 1 / s.rate;
      else t.cool = 0;
    }

    for (const sh of g.shells) {
      sh.time += dt;
      const k = Math.min(1, sh.time / sh.flight);
      sh.x = sh.t.x + (sh.tx - sh.t.x) * k; sh.y = sh.t.y + (sh.ty - sh.t.y) * k;
      if (k >= 1) { explode(g, sh); sh.done = true; }
    }
    g.shells = g.shells.filter(sh => !sh.done);
    g.enemies = g.enemies.filter(e => e.hp > 0);

    if (g.lives <= 0) { g.over = true; g.won = false; g.events.push({ k: 'lose' }); return; }
    if (g.queue.length === 0 && g.enemies.length === 0 && g.wave > g.cleared) {
      g.cleared = g.wave;
      if (g.pendingBonus) { g.gold += g.pendingBonus; g.stats.goldEarned += g.pendingBonus; g.events.push({ k: 'clear', v: g.pendingBonus, n: g.wave }); g.pendingBonus = 0; }
      if (g.wave >= MAX_WAVE) { g.over = true; g.won = true; g.events.push({ k: 'win' }); }
    }
  }

  // Resultado de la partida para el laboratorio: núcleos ganados y estrellas.
  function rewards(g) {
    let cores = 0;
    for (let n = 1; n <= g.cleared; n++) cores += 1 + Math.floor(n / 10);
    cores = Math.round(cores * (1 + 0.25 * g.mapIndex));
    if (g.won) cores += 15 + 10 * g.mapIndex;
    const stars = !g.won ? 0 : g.lives >= g.maxLives * 0.9 ? 3 : g.lives >= g.maxLives * 0.5 ? 2 : 1;
    return { cores, stars };
  }

  const api = { TOWERS, TOWER_ORDER, TARGET_MODES, ENEMIES, MAPS, LAB, MAX_WAVE,
    createGame, step, canPlace, isUnlocked, placeTower, towerStats, nextUpgrade, upgradeTower,
    sellTower, sellValue, canCallWave, startWave, rewards, waveGroups, hpScale, pointAt, labLevel };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TD = api;
})(typeof window !== 'undefined' ? window : globalThis);
