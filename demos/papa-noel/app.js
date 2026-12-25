(function () {
  'use strict';
  const R = window.Ruta;
  const $ = (id) => document.getElementById(id);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FLY = calm ? 0 : 800;
  const DEMO_MS = 7000, LOAD_MAX = 4000;
  const GREETINGS = ['¡Jo, jo, jo! ¡Feliz Navidad!', '¿Te portaste bien? Ya sé la respuesta.', 'Si dejás galletitas, que sean dos. Rodolfo también quiere.'];

  let mode = 'live';   // live | demo | pick
  let index = null;    // parada visible; -1 = casa
  let zoom = 5;
  let place = null;
  let demoTimer = 0, greet = 0, trip = 0;
  let current = R.whereIs(Date.now());

  const hour = new Intl.DateTimeFormat('es', { weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

  /* Se crea un iframe nuevo cada vez: así no se llena el historial del navegador. */
  function showMap(p) {
    const f = document.createElement('iframe');
    f.title = 'Google Maps: ' + p.name + ', ' + p.country;
    f.tabIndex = -1;
    f.src = R.embedUrl(p, zoom);
    const loaded = new Promise((ok) => f.addEventListener('load', ok, { once: true }));
    $('frames').append(f);
    return Promise.race([loaded, wait(LOAD_MAX)]).then(() => {
      if (!f.isConnected) return;
      while (f.previousSibling) f.previousSibling.remove();
      f.classList.add('on');
    });
  }

  async function travel(i) {
    if (i === index) return;
    const first = index === null;
    const id = ++trip;
    index = i;
    place = i < 0 ? R.HOME : current.trip.stops[i];
    $('place').textContent = place.name;
    $('country').textContent = place.country;
    $('open').href = R.mapsUrl(place);
    markStop();
    const flyer = $('flyer');
    flyer.classList.remove('enter');
    flyer.classList.add('away');
    const map = showMap(place);
    await Promise.all([map, wait(first ? 0 : FLY)]);
    if (id !== trip) return;
    $('line').textContent = place.line;
    flyer.classList.replace('away', 'enter');
    void flyer.offsetWidth;
    flyer.classList.remove('enter');
  }

  function markStop() {
    const box = $('stops');
    box.querySelectorAll('button').forEach((b, i) => {
      if (i !== index) return b.removeAttribute('aria-current');
      b.setAttribute('aria-current', 'location');
      box.scrollTop += b.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 2 + 22;
    });
  }

  function render() {
    const eta = R.countdown(current.nextAt - Date.now());
    $('status').textContent =
      mode === 'demo' ? 'Viaje simulado, a toda velocidad.' :
      mode === 'pick' ? (current.index < 0 ? 'Estás viendo una parada del viaje. Ahora mismo está en su casa.' : `Estás viendo otra parada. Ahora mismo está en ${current.place.name}.`) :
      current.index < 0 ? `Está descansando. Sale de viaje en ${eta}.` :
      current.next === R.HOME ? `Vuelve a su casa en ${eta}.` :
      `Está acá ahora. En ${eta} llega a ${current.next.name}.`;
    $('play').textContent = mode === 'demo' ? 'Pausar el viaje' : 'Ver el viaje completo';
    $('live').hidden = mode === 'live';
  }

  function setMode(m) {
    clearTimeout(demoTimer);
    mode = m;
    render();
  }

  function goLive() { setMode('live'); travel(current.index); }

  function demoStep(i) {
    travel(i);
    demoTimer = setTimeout(() => (i + 1 < current.trip.stops.length ? demoStep(i + 1) : goLive()), DEMO_MS);
  }

  function buildStops() {
    $('stops').replaceChildren(...current.trip.stops.map((s, i) => {
      const li = document.createElement('li'), b = document.createElement('button'), n = document.createElement('span'), t = document.createElement('time');
      n.textContent = s.name;
      t.textContent = hour.format(s.at);
      t.dateTime = new Date(s.at).toISOString();
      b.append(n, t);
      b.addEventListener('click', () => { setMode('pick'); travel(i); });
      li.append(b);
      return li;
    }));
  }

  function tick() {
    const before = current;
    current = R.whereIs(Date.now());
    if (before.trip.start !== current.trip.start) { buildStops(); markStop(); }
    if (mode === 'live') travel(current.index);
    render();
  }

  function changeZoom(d) {
    zoom = Math.min(13, Math.max(3, zoom + d));
    $('in').disabled = zoom === 13;
    $('out').disabled = zoom === 3;
    showMap(place);
  }

  $('play').addEventListener('click', () => {
    if (mode === 'demo') return setMode('pick');
    const from = mode === 'pick' && index >= 0 && index + 1 < current.trip.stops.length ? index : 0;
    setMode('demo');
    demoStep(from);
  });
  $('live').addEventListener('click', goLive);
  $('in').addEventListener('click', () => changeZoom(2));
  $('out').addEventListener('click', () => changeZoom(-2));
  $('santa').addEventListener('click', () => {
    $('line').textContent = GREETINGS[greet++ % GREETINGS.length];
    const f = $('flyer');
    f.classList.remove('wave');
    void f.offsetWidth;
    f.classList.add('wave');
  });

  buildStops();
  goLive();
  setInterval(tick, 5000);
})();
