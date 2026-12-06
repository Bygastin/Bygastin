// Pruebas del motor: node --test demos/bastion-prisma/test/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const TD = require('../sim.js');

const run = (g, secs) => { for (let i = 0; i < secs * 60; i++) TD.step(g, 1 / 60); };
const spot = g => { for (let y = 0; y < g.rows; y++) for (let x = 0; x < g.cols; x++) if (TD.canPlace(g, x, y)) return [x, y]; };

test('los caminos de todos los mapas son válidos, también en vertical', () => {
  TD.MAPS.forEach((m, i) => {
    for (const transpose of [false, true]) {
      const g = TD.createGame(i, {}, { transpose });
      for (const s of g.path.segs) assert.ok(s.ax === s.bx || s.ay === s.by, m.id + ': solo tramos rectos');
      const end = g.path.pts[g.path.pts.length - 1];
      assert.ok(end[0] > 0 && end[1] > 0 && end[0] < g.cols && end[1] < g.rows, m.id + ': el núcleo está dentro');
      for (const r of g.blocked) assert.ok(!g.path.cells.has(r), m.id + ': hay una roca en el camino ' + r);
      // el camino no se pisa a sí mismo: cada casilla aparece una sola vez a lo largo del recorrido
      let count = 0;
      for (const s of g.path.segs) count += Math.round(s.l);
      assert.strictEqual(g.path.cells.size, count + 1, m.id + ': el camino se cruza');
    }
  });
});

test('comprar, mejorar, especializar y vender', () => {
  const g = TD.createGame(0, {});
  g.gold = 1000;
  const [x, y] = spot(g);
  const t = TD.placeTower(g, 'laser', x, y);
  assert.ok(t);
  assert.strictEqual(TD.placeTower(g, 'laser', x, y), null, 'no se apilan torres');
  const base = TD.towerStats(g, t).dmg;
  assert.ok(TD.upgradeTower(g, t));
  assert.ok(TD.upgradeTower(g, t));
  assert.strictEqual(t.level, 3);
  assert.ok(TD.towerStats(g, t).dmg > base);
  const up = TD.nextUpgrade(g, t);
  assert.strictEqual(up.kind, 'branch');
  assert.ok(TD.upgradeTower(g, t, 1));
  assert.strictEqual(TD.towerStats(g, t).multi, 3);
  assert.strictEqual(TD.nextUpgrade(g, t), null, 'no hay más mejoras');
  assert.strictEqual(t.spent, 50 + 45 + 90 + 190);
  const before = g.gold;
  assert.strictEqual(TD.sellTower(g, t), Math.floor(t.spent * 0.7));
  assert.strictEqual(g.gold, before + Math.floor(t.spent * 0.7));
  assert.ok(TD.canPlace(g, x, y));
});

test('no se puede gastar más oro del que hay ni usar torres bloqueadas', () => {
  const g = TD.createGame(0, {});
  g.gold = 40;
  const [x, y] = spot(g);
  assert.strictEqual(TD.placeTower(g, 'laser', x, y), null);
  g.gold = 1000;
  assert.strictEqual(TD.placeTower(g, 'tesla', x, y), null, 'la Tesla se desbloquea en el laboratorio');
  const g2 = TD.createGame(0, { tesla: 1 });
  g2.gold = 1000;
  assert.ok(TD.placeTower(g2, 'tesla', x, y));
});

test('el laboratorio cambia la partida', () => {
  const a = TD.createGame(0, {}), b = TD.createGame(0, { gold: 2, core: 1, power: 5, engineer: 5, optics: 99 });
  assert.strictEqual(b.gold, a.gold + 60);
  assert.strictEqual(b.lives, a.lives + 3);
  assert.ok(Math.abs(b.mods.dmg - 1.3) < 1e-9);
  assert.ok(Math.abs(b.mods.range - 1.2) < 1e-9, 'el nivel se recorta al máximo');
  b.gold = a.gold = 1000;
  const [x, y] = spot(a);
  const ta = TD.placeTower(a, 'laser', x, y), tb = TD.placeTower(b, 'laser', x, y);
  assert.ok(TD.nextUpgrade(b, tb).cost < TD.nextUpgrade(a, ta).cost);
});

test('el blindaje reduce el daño y el Riel lo atraviesa', () => {
  const shot = type => {
    const g = TD.createGame(0, { sniper: 1 });
    TD.startWave(g);
    g.queue = [{ at: 0, type: 'brute' }];
    run(g, 0.05);
    g.enemies[0].hp = g.enemies[0].maxHp = 1e6;
    g.gold = 1000;
    const [px, py] = [...g.path.cells][1].split(',').map(Number);
    const near = [[px, py - 1], [px, py + 1], [px - 1, py], [px + 1, py]].find(([x, y]) => TD.canPlace(g, x, y));
    const t = TD.placeTower(g, type, near[0], near[1]);
    run(g, 1 / 60);
    return { done: t.dmgDone, dmg: TD.towerStats(g, t).dmg, armor: g.enemies[0].armor };
  };
  const laser = shot('laser'), rail = shot('sniper');
  assert.ok(laser.armor > 0);
  assert.ok(Math.abs(laser.done - Math.max(laser.dmg * 0.25, laser.dmg - laser.armor)) < 1e-6, 'el láser pierde daño contra el blindaje');
  assert.ok(Math.abs(rail.done - rail.dmg) < 1e-6, 'el Riel pega completo');
});

test('la escarcha frena y la colmena se divide al morir', () => {
  const g = TD.createGame(0, {});
  TD.startWave(g);
  g.queue = [{ at: 0, type: 'hive' }];
  run(g, 0.1);
  const e = g.enemies[0];
  const speedBefore = e.speed * (1 - e.slowF);
  g.gold = 1000;
  // ponemos una escarcha justo al lado del camino
  const cells = [...g.path.cells].map(c => c.split(',').map(Number));
  const [px, py] = cells[2];
  const near = [[px, py - 1], [px, py + 1], [px - 1, py], [px + 1, py]].find(([x, y]) => TD.canPlace(g, x, y));
  TD.placeTower(g, 'frost', near[0], near[1]);
  run(g, 3);
  assert.ok(g.enemies[0].slowT > 0 && g.enemies[0].speed * (1 - g.enemies[0].slowF) < speedBefore, 'quedó frenado');
  g.enemies[0].hp = 0.001;
  const n = g.enemies.length;
  const t = g.towers[0];
  t.cool = 0;
  run(g, 1);
  assert.ok(g.enemies.filter(x => x.type === 'mite').length >= 1 || g.enemies.length >= n, 'salen crías');
});

test('si un enemigo llega al núcleo se pierden vidas, y con cero se pierde', () => {
  const g = TD.createGame(0, {});
  TD.startWave(g);
  run(g, 60);
  assert.ok(g.lives < g.maxLives);
  g.lives = 1;
  TD.startWave(g);
  run(g, 80);
  assert.ok(g.over && !g.won);
});

test('llamar antes a la oleada da oro extra y al limpiarla se cobra el bono', () => {
  const g = TD.createGame(0, {});
  TD.startWave(g);
  run(g, 15);
  assert.ok(TD.canCallWave(g));
  const gold = g.gold;
  assert.ok(g.enemies.length > 0);
  TD.startWave(g);
  assert.ok(g.gold > gold, 'bono por llamada anticipada');
  assert.ok(g.events.some(e => e.k === 'early'));
});

test('un buen jugador con algo de laboratorio gana el primer mapa', () => {
  const lab = { gold: 2, power: 2, optics: 1, engineer: 2, core: 2, loot: 2, tesla: 1 };
  const g = TD.createGame(0, lab);
  const cov = (x, y) => [...g.path.cells].filter(c => { const [a, b] = c.split(',').map(Number); return Math.hypot(a - x, b - y) <= 2.6; }).length;
  const spots = [];
  for (let x = 0; x < g.cols; x++) for (let y = 0; y < g.rows; y++) if (TD.canPlace(g, x, y)) spots.push([x, y, cov(x, y)]);
  spots.sort((a, b) => b[2] - a[2]);
  const plan = ['laser', 'cannon', 'laser', 'frost', 'cannon', 'tesla'];
  let i = 0;
  const think = () => {
    for (let k = 0; k < 20; k++) {
      const type = plan[i % plan.length], s = spots.find(p => TD.canPlace(g, p[0], p[1]));
      if (s && g.towers.length < 4 + g.wave / 2) { if (TD.placeTower(g, type, s[0], s[1])) { i++; continue; } break; }
      const up = g.towers.map(t => [t, TD.nextUpgrade(g, t)]).filter(x => x[1])
        .sort((a, b) => (a[1].cost || a[1].options[0].cost) - (b[1].cost || b[1].options[0].cost))[0];
      if (up && TD.upgradeTower(g, up[0], up[0].id % 2)) continue;
      break;
    }
  };
  while (!g.over) {
    think();
    if (TD.canCallWave(g) && !g.enemies.length) TD.startWave(g);
    run(g, 0.5);
    g.events.length = 0;
  }
  assert.ok(g.won, 'perdió en la oleada ' + g.wave);
  const r = TD.rewards(g);
  assert.ok(r.stars >= 1 && r.cores > 30);
});
