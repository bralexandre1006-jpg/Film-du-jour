const $ = i => document.getElementById(i), mod = (a, n) => ((a % n) + n) % n, esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const calm = matchMedia('(prefers-reduced-motion: reduce)'), pause = ms => new Promise(r => setTimeout(r, calm.matches ? 0 : ms));
const dur = m => m ? `${m / 60 | 0} h ${String(m % 60).padStart(2, '0')}` : '', note = n => n.toFixed(1).replace('.', ','), jour = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const ic = (d, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24">${d}</svg>`;
const X = ic('<path d="m6 6 12 12M18 6 6 18"/>'), P = ic('<path d="M12 5v14M5 12h14"/>'), OK = ic('<path pathLength="1" d="m5 12.500 4.500 4.500L19 7.500"/>'), PLAY = ic('<path d="M7 4.500v15a1 1 0 0 0 1.500.9l12-7.500a1 1 0 0 0 0-1.800l-12-7.500A1 1 0 0 0 7 4.500z"/>', 'play'), RE = ic('<path d="M4 12a8 8 0 1 0 2.600-5.900M4 4.500V9h4.500"/>', 'turn'), BK = ic('<path d="M19 12H5M11 6l-6 6 6 6"/>', 'bk');
const RING = '<svg class="ring" viewBox="0 0 64 64" aria-hidden="true"><circle class="a" cx="32" cy="32" r="28"/><circle class="p" cx="32" cy="32" r="28" pathLength="1"/></svg>';
const MSG = { HORS_LIGNE: 'Pas de connexion internet', CLE: 'Cette clé ne marche pas', TROP: 'TMDB est saturé, réessaie dans un instant', INTROUVABLE: 'Introuvable', INDISPONIBLE: 'Service indisponible pour le moment', ZIP: 'Ce fichier n’est pas un export Letterboxd' };
const dire = e => MSG[e.message] || MSG.INDISPONIBLE;

/* ---------- données ---------- */
const S = { v: 1, list: [], films: {}, soir: null, vus: [], last: 0, son: true, lb: null, res: {} };
try { Object.assign(S, JSON.parse(localStorage.getItem('fdj.v1') || '{}')); } catch {}
let st;
const flush = () => { clearTimeout(st); st = 0; try { localStorage.setItem('fdj.v1', JSON.stringify(S)); } catch { toast('Sauvegarde impossible'); } };
const save = () => { if (!st) st = setTimeout(flush, 250); };
addEventListener('pagehide', flush);
const film = id => S.films[id], known = new Map();

async function call(f, ...a) {
  const r = await pc[f](...a);
  if (!r.e) return r.v;
  if (r.e === 'CLE' && f === 'tmdb') cle(1);
  throw new Error(r.e);
}
const okPath = p => /^\/[\w-]+\.(jpg|jpeg|png)$/.test(p || '') ? p : '';
const mini = m => { const f = { id: m.id, t: m.title || m.original_title || '?', y: +(m.release_date || '').slice(0, 4) || 0, b: okPath(m.backdrop_path), p: okPath(m.poster_path) }; known.set(f.id, f); return f; };
async function fiche(id) {
  if (S.films[id]) return S.films[id];
  const m = await call('tmdb', `movie/${id}`, { append_to_response: 'credits' });
  S.films[id] = { ...mini(m), m: m.runtime || 0, d: (m.credits?.crew || []).filter(c => c.job === 'Director').slice(0, 2).map(c => c.name).join(' et '), g: m.genres?.[0]?.name || '', n: m.vote_average || 0, syn: m.overview || '', c: '' };
  save();
  return S.films[id];
}
/* petite file : jamais plus de 5 demandes à la fois */
async function chaque(a, f) { let i = 0; const go = async () => { while (i < a.length) { const x = a[i++]; await f(x); } }; await Promise.all(Array.from({ length: Math.min(5, a.length) }, go)); }
const cleF = f => `${f.t.toLowerCase()}|${f.y}`;
async function trouve(x) {
  const k = cleF(x);
  if (S.res[k] === undefined) {
    const q = o => call('tmdb', 'search/movie', { query: x.t, ...o });
    let r = (await q(x.y ? { year: x.y } : {})).results;
    if (!r.length && x.y) r = (await q({})).results.filter(m => Math.abs(+(m.release_date || '').slice(0, 4) - x.y) <= 1);
    const best = r.find(m => [m.title, m.original_title].some(t => t?.toLowerCase() === x.t.toLowerCase())) || r[0];
    S.res[k] = best ? best.id : 0; save();
  }
  return S.res[k] ? fiche(S.res[k]) : null;
}

/* ---------- images ---------- */
const url = (p, s) => `https://image.tmdb.org/t/p/${s}${p}`;
/* sans image : affiche typographique */
const typo = (f, muet) => {
  const c = f.c || '#8b8f9c', w = f.t.split(' ').reduce((a, x) => { const l = a[a.length - 1]; if (l && (l + ' ' + x).length < 11) a[a.length - 1] = l + ' ' + x; else a.push(x); return a; }, []).slice(0, 6), z = Math.min(34, 190 / Math.max(...w.map(x => x.length)) * 1.25);
  return `<path fill="${c}" d="M0 0h400v260H0z"/><path fill="#000" opacity=".12" d="M200 262L60 0h280z"/><circle cx="200" cy="250" r="34" fill="#0B0B0D"/><circle cx="200" cy="250" r="12" fill="${c}"/>` + (muet ? '' : w.map((x, i) => `<text x="200" y="${100 + (i - (w.length - 1) / 2) * z}" text-anchor="middle" font-family="Outfit" font-weight="800" letter-spacing="-1" font-size="${z}" fill="#0B0B0D">${esc(x)}</text>`).join(''));
};
const dessin = (f, c = '', muet) => `<svg class="${c}" viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${typo(f, muet)}</svg>`;
const affiche = (f, s = 'w342', c = '') => f.p ? `<img class="${c}" src="${url(f.p, s)}" alt="" loading="lazy" decoding="async" data-f="${f.id}">` : dessin(f, c);
addEventListener('error', e => { const t = e.target, f = t.dataset?.f && (film(t.dataset.f) || known.get(+t.dataset.f)); if (f) t.outerHTML = dessin(f, t.className); else if (t.tagName === 'image') t.remove(); }, true);

/* couleur dominante vive de l'image, pour les boutons et la lumière */
async function couleur(f) {
  if (f.c || !(f.b || f.p)) return f.c;
  const i = new Image(); i.crossOrigin = 'anonymous'; i.src = url(f.b || f.p, f.b ? 'w300' : 'w154');
  try { await i.decode(); } catch { return ''; }
  const k = document.createElement('canvas'); k.width = 32; k.height = 20;
  const x = k.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0, 32, 20);
  const p = x.getImageData(0, 0, 32, 20).data, B = Array.from({ length: 18 }, () => [0, 0, 0, 0]);
  for (let j = 0; j < p.length; j += 4) {
    const [r, g, b] = [p[j] / 255, p[j + 1] / 255, p[j + 2] / 255], M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m;
    if (d < .06) continue;
    const s = d / (1 - Math.abs(2 * l - 1) || 1), h = (M === r ? mod((g - b) / d, 6) : M === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60, w = s * d * (1 - Math.abs(l - .5)), q = B[h / 20 | 0];
    q[0] += w; q[1] += w * h; q[2] += w * s;
  }
  const q = B.reduce((a, b) => b[0] > a[0] ? b : a);
  f.c = q[0] < 2 ? '#DADDE4' : `hsl(${Math.round(q[1] / q[0])} ${Math.round(Math.min(.95, Math.max(.6, q[2] / q[0] + .15)) * 100)}% 68%)`;
  save();
  return f.c;
}

/* ---------- roue ---------- */
/* LIM films au plus dans la roue, les derniers ajoutés. PARTS parts dessinées : au-delà, chaque part change de film en passant derrière */
const LIM = 300, PARTS = 16;
let deck = [], pris = [], but = null, W = [], G = [], step = 30, R = 0, busy = false, cur, view = 'roue', geo;
/* U : éventail (0 fermé, 1 ouvert) ; K : 1 quand un film a gagné. La part face au pointeur grossit, comme le Dock */
let U = calm.matches ? 1 : 0, K = 0, HI = -1;

function part(f, t = 'w780') {
  const { d, y, bord } = geo;
  if (!f) return `<path d="${d}" fill="rgba(255,255,255,.055)"/><path class="o" d="${d}"/>`;
  return `<g clip-path="url(#cw)"><svg x="-560" y="${-y}" width="440" height="${2 * y}" viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice">${typo(f, !!f.b)}</svg>${f.b ? `<image href="${url(f.b, t)}" x="-560" y="${-y}" width="440" height="${2 * y}" preserveAspectRatio="xMidYMid slice"/>` : ''}<path fill="url(#sh)" d="${d}"/><path class="c" fill="none" stroke-width="13" d="${bord}"/></g><path class="o" d="${d}"/>`;
}
const teinte = i => { const f = W[i], g = G[i]; if (f) couleur(f).then(c => { if (c && W[i] === f) { g.style.setProperty('--c', c); if (f === cur) document.body.style.setProperty('--film', c); } }); };
const face = () => Math.round(-R / step) || 0, rang = i => i + W.length * Math.round((face() - i) / W.length);
function build(vise = cur?.id) {
  const k0 = deck.length ? mod(face(), deck.length) : 0;
  deck = S.list.slice(-LIM).reverse().map(film).filter(Boolean);
  const f = deck, M = f.length, v = f.findIndex(x => x.id === vise), k = v < 0 ? Math.min(k0, Math.max(0, M - 1)) : v;
  W = M > PARTS ? Array(PARTS).fill(null) : Array.from({ length: M * Math.ceil(8 / (M || 8)) }, (_, i) => f[i % M]);
  if (!f.length) W = Array(12).fill(null);
  const N = W.length; step = 360 / N; R = -k * step;
  pris = W.map((_, i) => rang(i)); if (M > PARTS) W = pris.map(q => f[mod(q, M)]);
  const h = step / 2 * Math.PI / 180, ro = 533, ri = 196, pt = (q, a) => `${(-q * Math.cos(a)).toFixed(1)} ${(-q * Math.sin(a)).toFixed(1)}`, g = q => Math.max(.01, h - Math.asin(5 / q));
  const c = Math.min(24, ro * g(ro) * .4), e = Math.min(16, ri * g(ri) * .6), A = g(ro), B = g(ri);
  const d = `M${pt(ro, A - c / ro)}A${ro} ${ro} 0 0 0 ${pt(ro, c / ro - A)}Q${pt(ro, -A)} ${pt(ro - c, -g(ro - c))}L${pt(ri + e, -g(ri + e))}Q${pt(ri, -B)} ${pt(ri, e / ri - B)}A${ri} ${ri} 0 0 1 ${pt(ri, B - e / ri)}Q${pt(ri, B)} ${pt(ri + e, g(ri + e))}L${pt(ro - c, g(ro - c))}Q${pt(ro, A)} ${pt(ro, A - c / ro)}z`;
  geo = { d, y: Math.max(ro * Math.sin(h), 136), bord: `M${pt(ro, A)}A${ro} ${ro} 0 0 0 ${pt(ro, -A)}` };
  const Y = ro * Math.sin(h) + 4, pc = v => v / 10.8 + '%';
  $('rim').innerHTML = `<defs><clipPath id="cw"><path d="${d}"/></clipPath><radialGradient id="sh" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="533"><stop offset=".36" stop-opacity=".72"/><stop offset=".66" stop-opacity="0"/><stop offset=".9" stop-opacity="0"/><stop offset="1" stop-opacity=".35"/></radialGradient></defs>${f.length ? `<path class="fr" d="${d}"/>` : ''}`;
  $('wheel').innerHTML = W.map((f, i) => `<svg class="w" data-i="${i}" viewBox="-540 ${-Y} 350 ${2 * Y}" style="left:0;top:${pc(540 - Y)};width:${pc(350)};height:${pc(2 * Y)};transform-origin:${540 / 350 * 100}% 50%">${part(f)}</svg>`).join('');
  G = [...$('wheel').children]; G.forEach((g, i) => teinte(i));
  cur = undefined; turn(); show(); lead();
}
/* pendant le tirage, seules les parts d'arrivée chargent la grande image */
function releve() {
  W.forEach((_, i) => {
    const k = rang(i); if (k === pris[i]) return;
    const f = deck[mod(k, deck.length)], g = G[i], fin = but === null || Math.abs(k - but) <= PARTS / 2; pris[i] = k; W[i] = f;
    g.innerHTML = part(f, fin ? 'w780' : 'w300');
    if (f.c) g.style.setProperty('--c', f.c); else { g.style.removeProperty('--c'); if (fin) teinte(i); }
  });
}
function turn() {
  if (deck.length > PARTS) releve();
  G.forEach((g, i) => {
    const a = mod(R + i * step + 180, 360) - 180, n = W[i] ? Math.exp(-((a / step / .72) ** 2)) : 0, far = Math.exp(-((a / 80) ** 2)), hit = i === HI;
    g.style.transform = `rotate(${a * U}deg) scale(${(.79 + .21 * n) * (hit ? 1 + .07 * K : 1 - .16 * K)})`; g.style.opacity = (.3 + .7 * far) * (hit ? 1 : 1 - .93 * K); g.style.zIndex = U < 1 ? 99 - Math.round(Math.abs(a / step)) : '';
  });
  $('reel').style.transform = `rotate(${R}deg)`;
}
function tween(ms, fn, done) { const t0 = performance.now(), f = n => { const t = Math.min(1, Math.max(0, (n - t0) / ms)); fn(1 - Math.pow(1 - t, 4)); t < 1 ? requestAnimationFrame(f) : done && done(); }; requestAnimationFrame(f); }
const fan = () => calm.matches ? (U = 1, turn()) : tween(1700, t => { U = t; turn(); });
let at;
function amb(f) {
  clearTimeout(at);
  at = setTimeout(() => {
    const b = $('amb'); b.insertAdjacentHTML('beforeend', f?.b ? `<img src="${url(f.b, 'w300')}" alt="">` : f ? dessin(f, '', 1) : '<i></i>');
    const n = b.lastElementChild; n.getBoundingClientRect(); n.classList.add('on');
    [...b.children].slice(0, -1).forEach(o => { o.classList.remove('on'); setTimeout(() => o.remove(), 1300); });
  }, 260);
}
const idx = () => mod(face(), W.length), infos = f => [f.y || '', dur(f.m), f.d].filter(Boolean).join(', ');
function show() {
  const f = W[idx()] || null;
  if (f === cur) return;
  cur = f; amb(f);
  $('t').textContent = f ? f.t : 'Ta roue est vide'; $('t').className = f && f.t.length <= 13 ? '' : f && f.t.length > 34 ? 'l xl' : 'l';
  $('meta').textContent = f ? infos(f) : 'Ajoute les films que tu veux voir, elle choisira pour toi.';
  document.body.style.setProperty('--film', f?.c || '#FF5A5F');
}
function lead() {
  const n = deck.length;
  document.querySelectorAll('#hub > .i, #go .sw > .i').forEach(i => { i.outerHTML = n ? PLAY : P; });
  $('gt').textContent = busy ? 'Ça tourne' : n ? 'Lancer la roue' : 'Ajouter un film';
  $('lead').textContent = n ? 'Quel film ce soir ?' : 'Bienvenue';
  $('hint').textContent = !n ? 'ou Ctrl K' : n > PARTS ? `parmi ${n} films` : 'ou Espace';
}

let ac;
const beep = (f, v, l, d = 0) => { if (!S.son) return; try { ac = ac || new AudioContext(); const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + d; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + l); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + l); } catch {} };
let kick = 0;
const needle = () => { $('ptr').style.transform = `rotate(${kick}deg)`; };
function travel(to, ms, ease, done) {
  const from = R, t0 = performance.now(); let last = Math.floor(-R / step + .5), lt = t0;
  const f = now => {
    const t = Math.min(1, Math.max(0, (now - t0) / ms)); R = from + (to - from) * ease(t); turn(); if (ms > 2e3) document.body.style.setProperty('--p', ease(t));
    const k = Math.floor(-R / step + .5); kick *= Math.pow(.86, (now - lt) / 16); lt = Math.max(now, lt);
    if (k !== last) { kick = (to > from ? -1 : 1) * 20; last = k; beep(1150, .05, .04); show(); }
    needle();
    if (t < 1 || Math.abs(kick) > .3) requestAnimationFrame(f); else { kick = 0; needle(); show(); done && done(); }
  }; requestAnimationFrame(f);
}
/* tirage à chances égales ; renvoie le rang d'arrivée. Grande liste : le gagnant échange sa place avec le film prévu à l'arrivée */
function tirage(dir = 1) {
  const M = deck.length, p = M > 1 ? deck.filter(f => f.id !== S.last) : deck, f = p[Math.random() * p.length | 0], a = deck.indexOf(f), vise = face() - dir * 6 * W.length;
  S.last = f.id; save();
  if (M <= PARTS) return a + M * Math.round((vise - a) / M);
  const b = mod(vise, M); [deck[a], deck[b]] = [deck[b], deck[a]];
  return vise;
}
function spin(dir = 1) {
  if (busy || !deck.length || view !== 'roue') return;
  busy = true; document.body.classList.add('run'); $('wheel').classList.remove('won'); lead(); $('tip').style.opacity = 0;
  const k = tirage(dir), i = mod(k, W.length), jit = (Math.random() - .5) * .7 * step, to = -k * step + jit, f = deck[mod(k, deck.length)]; but = k;
  if (f.b) new Image().src = url(f.b, 'w1280');
  const end = () => {
    but = null;
    document.body.classList.remove('run'); $('wheel').classList.add('won');
    HI = i; if (calm.matches) { K = 1; turn(); } else tween(700, t => { K = t; turn(); });
    [523, 659, 784, 1047].forEach((n, j) => beep(n, .07, .5, j * .09));
    setTimeout(() => reveal(f), calm.matches ? 0 : 1000);
  };
  if (calm.matches) { R = to - jit; turn(); show(); end(); } else travel(to, 6400, t => 1 - Math.pow(1 - t, 4), () => travel(to - jit, 420, t => 1 - Math.pow(1 - t, 3), end));
}

/* ---------- plein écran ---------- */
let pos = null; /* null : gagnant de la roue ; sinon : fiche ouverte depuis la watchlist */
function reveal(f, e) {
  pos = e || null;
  const w = $('won').style;
  w.setProperty('--x', e ? e.clientX + 'px' : $('rig').getBoundingClientRect().left + 'px'); w.setProperty('--y', e ? e.clientY + 'px' : '56vh');
  document.body.style.setProperty('--film', f.c || '#FF5A5F'); couleur(f).then(c => { if (c) document.body.style.setProperty('--film', c); });
  $('art').innerHTML = f.b ? `<img class="art" src="${url(f.b, 'w1280')}" alt="" data-f="${f.id}">` : dessin(f, 'art', 1);
  if (f.b && innerWidth * devicePixelRatio > 1500) { const i = new Image(); i.src = url(f.b, 'original'); i.decode().then(() => { const a = $('art').firstElementChild; if (a?.dataset.f == f.id) a.src = i.src; }).catch(() => {}); }
  const li = [f.y, dur(f.m), f.g, f.d, f.n ? `${note(f.n)} sur TMDB` : ''].filter(Boolean), syn = f.syn.length > 340 ? f.syn.slice(0, 330).replace(/\s\S*$/, '') + '…' : f.syn;
  $('card').innerHTML = `<p class="k" style="--n:0">${e ? 'Dans ta watchlist' : 'Ton film du jour'}</p><h1 class="${f.t.length > 34 ? 'l xl' : f.t.length > 13 ? 'l' : ''}" style="--n:1">${esc(f.t)}</h1><ul style="--n:2">${li.map(x => `<li>${esc(x)}</li>`).join('')}</ul>${syn ? `<p class="syn" style="--n:3">${esc(syn)}</p>` : ''}<div class="acts" style="--n:4"><button class="go pri gl" id="yes">${OK}<span>Je le regarde ce soir</span></button>${e ? '' : `<button class="go sm gl" id="again">${RE}Relancer</button>`}<button class="go sm gl" id="back">${BK}Retour</button></div>`;
  $('won').classList.add('on');
  $('yes').onclick = async () => { const b = $('yes'); if (b.classList.contains('done')) return; b.classList.add('done'); b.lastChild.textContent = 'C’est noté'; await pause(750); S.soir = { id: f.id, d: jour() }; save(); hide(); soir(); if (view !== 'roue') go('roue'); toast('C’est noté pour ce soir'); };
  if ($('again')) $('again').onclick = async () => { hide(); await pause(1300); spin(); };
  $('back').onclick = hide;
}
function hide() {
  $('won').classList.remove('on');
  if (pos) { document.body.style.setProperty('--film', cur?.c || '#FF5A5F'); return; }
  $('wheel').classList.remove('won'); busy = false; K = 0; HI = -1; if (!calm.matches) U = 0; fan(); lead();
}

/* attraper et lancer la roue à la souris */
{
  let d = null; const w = $('wheel');
  const ang = e => { const b = $('rig').getBoundingClientRect(); return Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2) * 180 / Math.PI; };
  const sur = e => { const b = $('rig').getBoundingClientRect(), q = Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2) / b.width * 2; return q > .34 && q < 1 ? mod(Math.round((ang(e) - 180 - R) / step), W.length) : -1; };
  w.onpointerdown = e => { if (busy) return; d = { a: ang(e), t: e.timeStamp, v: 0, sum: 0, g: sur(e) }; w.setPointerCapture(e.pointerId); w.classList.add('drag'); $('tip').style.opacity = 0; };
  w.onpointermove = e => {
    if (!d) { const g = !busy ? W[sur(e)] : null, t = $('tip'); t.style.opacity = g ? 1 : 0; if (g) { t.textContent = g.t; t.style.transform = `translate(${Math.min(e.clientX + 16, innerWidth - t.offsetWidth - 8)}px,${e.clientY + 16}px)`; } return; }
    const a = ang(e), x = mod(a - d.a + 180, 360) - 180, dt = Math.max(1, e.timeStamp - d.t); d.v = d.v * .6 + x / dt * 1000 * .4; d.a = a; d.t = e.timeStamp; d.sum += Math.abs(x);
    const o = idx(); R += x; turn(); if (idx() !== o) { beep(1150, .05, .04); show(); }
  };
  w.onpointerleave = () => { $('tip').style.opacity = 0; };
  w.onpointerup = w.onpointercancel = e => {
    if (!d) return; const q = d; d = null; w.classList.remove('drag');
    if (S.list.length && q.sum > 4 && Math.abs(q.v) > 90 && e.timeStamp - q.t < 90) return spin(Math.sign(q.v));
    const b = -(q.sum < 4 && q.g >= 0 ? rang(q.g) : face()) * step; busy = true; travel(b, calm.matches ? 1 : 600, t => 1 - Math.pow(1 - t, 3), () => { busy = false; });
  };
}

/* ---------- film du soir ---------- */
function soir() {
  const f = S.soir && film(S.soir.id);
  $('soir').innerHTML = f ? `<div class="gl"><div class="po">${affiche(f, 'w154')}</div><div><small>${S.soir.d === jour() ? 'Ce soir' : 'À finir'}</small><b>${esc(f.t)}</b></div><button class="go sm gl" id="seen">${OK}Vu</button></div>` : '';
  if (f) $('seen').onclick = () => {
    if (busy) return;
    S.soir = null; S.list = S.list.filter(id => id !== f.id); S.vus.unshift({ id: f.id, d: jour() }); save(); build(); soir();
    toast(`${f.t} quitte la roue`, null, `<a href="https://letterboxd.com/tmdb/${f.id}" target="_blank">Noter sur Letterboxd</a>`);
  };
}

/* ---------- watchlist ---------- */
function compte() { const n = S.list.length, m = S.list.reduce((a, id) => a + (film(id)?.m || 0), 0), h = Math.round(m / 60); $('lc').textContent = n ? `${n} film${n > 1 ? 's' : ''} à voir, ${h} heure${h > 1 ? 's' : ''} de cinéma` : 'Aucun film pour le moment'; }
function grid() {
  compte();
  $('grid').innerHTML = `<div class="f" style="--n:0"><button class="po add" id="plus">${P}Ajouter un film</button></div>` + S.list.map(film).filter(Boolean).reverse().map((f, i) => `<div class="f" data-id="${f.id}" style="--n:${Math.min(i + 1, 16)}"><button class="po link" aria-label="Fiche de ${esc(f.t)}">${affiche(f)}</button><button class="rm gl" aria-label="Retirer ${esc(f.t)}">${X}</button><b>${esc(f.t)}</b><small>${[f.y || '', dur(f.m)].filter(Boolean).join(', ')}</small></div>`).join('');
  $('plus').onclick = () => pal(1);
}
$('grid').onclick = e => {
  const c = e.target.closest('[data-id]'); if (!c) return;
  const f = film(c.dataset.id);
  if (e.target.closest('.link')) return reveal(f, e.clientX ? e : { clientX: c.getBoundingClientRect().left + 90, clientY: c.getBoundingClientRect().top + 130 });
  if (!e.target.closest('.rm')) return;
  const i = S.list.indexOf(f.id); S.list.splice(i, 1); save(); build(); compte();
  c.style.opacity = 0; c.style.transform = 'scale(.9)'; setTimeout(() => c.remove(), 250);
  toast(`${f.t} retiré`, () => { S.list.splice(i, 0, f.id); save(); build(); grid(); });
};
async function ajoute(ids) {
  const n = ids.filter(id => !S.list.includes(id)); if (!n.length) return 0;
  S.list.push(...n);
  save(); if (busy) await new Promise(r => { const t = setInterval(() => { if (!busy) { clearInterval(t); r(); } }, 200); });
  build(n.at(-1)); if (view === 'liste') grid();
  return n.length;
}

/* ---------- recherche ---------- */
let rq = 0, rt;
async function res() {
  const q = $('q').value.trim(), k = ++rq; let r;
  try { r = (await call('tmdb', q ? 'search/movie' : 'trending/movie/week', q ? { query: q } : {})).results.map(mini); } catch (e) { if (k === rq) $('res').innerHTML = `<p>${esc(dire(e))}.</p>`; return; }
  if (k !== rq) return;
  $('res').scrollTop = 0;
  $('res').innerHTML = (q ? '' : '<p>Populaires cette semaine</p>') + (r.map(f => { const o = S.list.includes(f.id); return `<button class="r" data-a="${f.id}" aria-label="${o ? 'Déjà dans la roue' : 'Ajouter'} : ${esc(f.t)}">${affiche(f, 'w92', 't')}<span>${esc(f.t)}<small>${f.y || ''}</small></span><em class="${o ? 'ok' : ''}">${o ? OK : P}</em></button>`; }).join('') || '<p>Aucun film trouvé.</p>');
}
async function pal(o) {
  if (o && busy) return;
  if (o && !await call('cle')) return cle(1, 1);
  $('pal').classList.toggle('on', !!o);
  if (o) { $('q').value = ''; $('res').innerHTML = ''; res(); setTimeout(() => $('q').focus(), 60); } else $('q').blur();
}
$('q').oninput = () => { clearTimeout(rt); rt = setTimeout(res, 220); };
$('q').onkeydown = e => { if (e.key === 'Enter') { const b = $('res').querySelector('.r'); if (b && $('q').value.trim()) b.click(); } };
$('pal').onclick = async e => {
  if (e.target === $('pal')) return pal(0);
  const b = e.target.closest('[data-a]'), id = +b?.dataset.a; if (!b || b.classList.contains('wait') || S.list.includes(id)) return;
  const m = b.querySelector('em'); b.classList.add('wait');
  try { const f = await fiche(id); await ajoute([id]); m.className = 'ok'; m.innerHTML = OK; toast(`${f.t} est dans la roue`); } catch (x) { toast(dire(x)); }
  b.classList.remove('wait');
};

/* ---------- clé TMDB ---------- */
let suite = 0;
function cle(o, s) { $('cle').classList.toggle('on', !!o); suite = s; $('ce').textContent = ''; if (o) { $('pal').classList.remove('on'); $('ck').value = ''; setTimeout(() => $('ck').focus(), 60); } }
$('cle').onclick = e => { if (e.target === $('cle')) cle(0); };
$('cle').querySelector('form').onsubmit = async e => {
  e.preventDefault(); const f = e.currentTarget; if (f.classList.contains('att')) return;
  f.classList.add('att'); $('ce').textContent = '';
  try { await call('cle', $('ck').value); const s = suite; cle(0); toast('TMDB est branché'); if (s) pal(1); } catch (x) { $('ce').textContent = dire(x) + '.'; }
  f.classList.remove('att');
};

/* ---------- profil Letterboxd ---------- */
const stars = n => `<span class="st" role="img" aria-label="${note(n)} sur 5">${'★'.repeat(n)}${n % 1 ? '½' : ''}</span>`;
const quand = d => new Date(d + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
const uniq = a => [...new Map(a.map(x => [x.id, x])).values()];
const recents = () => { const r = S.lb.rss; return uniq([...S.vus.filter(v => !r.some(x => x.id === v.id && x.d >= v.d)), ...r]).slice(0, 12); };
const mieux = () => uniq(S.lb.rss.filter(x => x.n)).sort((a, b) => b.n - a.n).slice(0, 4);
const manque = () => (S.lb.exp?.watchlist || []).filter(x => { const id = S.res[cleF(x)]; return id !== 0 && !(id && (S.list.includes(id) || S.vus.some(v => v.id === id))); });
/* charge les films affichés ; hors ligne, le profil s'ouvre quand même */
async function prepare() {
  const e = S.lb.exp;
  try { await chaque([...recents(), ...mieux()], x => fiche(x.id).catch(m => { if (m.message !== 'INTROUVABLE') throw m; })); if (e) await chaque([...e.fav, ...manque().slice(0, 5)], trouve); } catch {}
}
async function synchro() { S.lb.rss = await call('rss', S.lb.user); S.lb.at = Date.now(); save(); await prepare(); }

function lier() {
  const el = $('profil');
  el.innerHTML = `<div id="link"><form><h1>Lie ton Letterboxd</h1><p>Entre juste ton pseudo, sans mot de passe. Tes derniers films et tes notes arrivent ici.</p><label class="gl"><input id="user" aria-label="Pseudo Letterboxd" placeholder="Ton pseudo" maxlength="30" autocomplete="off" spellcheck="false"><button class="go pri gl">Lier</button></label><p class="err" id="ue" role="alert"></p></form><svg id="dots" viewBox="0 0 500 200" aria-hidden="true"><circle class="c0" style="--n:0;--from:-120px" cx="100" cy="100" r="98" fill="#FF8000"/><circle class="c2" style="--n:2;--from:120px" cx="400" cy="100" r="98" fill="#40BCF4"/><circle class="c1" style="--n:1;--from:0px" cx="250" cy="100" r="98" fill="#00E054"/><path class="x" fill="#fff" d="M175 37a98 98 0 0 1 0 126a98 98 0 0 1 0-126zM325 37a98 98 0 0 1 0 126a98 98 0 0 1 0-126z"/></svg></div>`;
  el.querySelector('form').onsubmit = async e => {
    e.preventDefault(); const u = $('user').value.trim().replace(/^@|^.*letterboxd\.com\/|\/$/g, ''), l = $('link'); if (!u) return $('user').focus();
    if (l.classList.contains('join')) return;
    if (!await call('cle')) return cle(1);
    l.classList.add('join'); $('ue').textContent = '';
    try { const [r] = await Promise.all([call('rss', u), pause(1050)]); S.lb = { user: u, rss: r, at: Date.now(), exp: null }; save(); await prepare(); el.scrollTop = 0; profil(); }
    catch (x) { l.classList.remove('join'); $('ue').textContent = x.message === 'INTROUVABLE' ? 'Aucun profil Letterboxd public à ce pseudo.' : dire(x) + '.'; }
  };
}
function chiffres() {
  const { rss, exp: e } = S.lb, an = String(new Date().getFullYear()), H = e ? [...e.notes] : Array(10).fill(0), vus = new Set(e?.vus), neuf = e ? uniq(rss).filter(x => !vus.has(cleF(x))) : uniq(rss);
  neuf.forEach(x => { if (x.n) H[x.n * 2 - 1]++; });
  const nb = H.reduce((a, b) => a + b, 0), moy = nb ? note(H.reduce((a, b, i) => a + b * (i + 1) / 2, 0) / nb) : '–', like = neuf.filter(x => x.like).length;
  return { H, nums: e ? [[vus.size + neuf.length, 'films vus'], [(e.ans[an] || 0) + rss.filter(x => x.d > e.fin && x.d.startsWith(an)).length, 'cette année'], [moy, 'note moyenne'], [e.likes + like, 'coups de cœur']] : [[neuf.length, 'derniers films'], [rss.filter(x => x.d.startsWith(jour().slice(0, 7))).length, 'ce mois-ci'], [moy, 'note moyenne'], [like, 'coups de cœur']] };
}
function profil() {
  if (!S.lb) return lier();
  const el = $('profil'), u = S.lb.user, e = S.lb.exp, { H, nums } = chiffres(), mx = Math.max(1, ...H), miss = manque(), fav = e?.fav.map(x => film(S.res[cleF(x)])).filter(Boolean) || [], top = fav.length ? fav : mieux().map(x => film(x.id)).filter(Boolean);
  const bande = !e ? `<div class="imp" style="--n:3"><p><b>Complète ton profil</b>Dépose ton export Letterboxd pour retrouver tes favoris, toutes tes notes et ta watchlist.</p><a href="https://letterboxd.com/settings/data/" target="_blank">Le télécharger</a><button class="go pri gl" id="exp">${P}Choisir le ZIP</button></div>`
    : miss.length ? `<div class="imp" style="--n:3"><div class="fan">${miss.map(x => film(S.res[cleF(x)])).filter(Boolean).slice(0, 5).map((f, i) => `<div class="po" style="--k:${i}">${affiche(f, 'w154')}</div>`).join('')}</div><p><b>${miss.length} film${miss.length > 1 ? 's' : ''} de ta watchlist Letterboxd</b>Pas encore dans la roue</p><button class="go pri gl" id="imp">${P}<span>Ajouter à la roue</span></button></div>` : '<div style="height:44px"></div>';
  el.innerHTML = `<div id="me"><div class="top"><div class="ava" aria-hidden="true">${esc(u[0].toUpperCase())}</div><div><h1>${esc(u)}</h1><p>letterboxd.com/${esc(u.toLowerCase())}</p></div><div class="acts"><button class="go sm gl" id="sync">${RE}Synchroniser</button><button class="go sm gl" id="un">Délier</button></div></div>
  <div class="nums" style="--n:1">${nums.map(x => `<div><b>${x[0]}</b><span>${x[1]}</span></div>`).join('')}</div>
  <div class="two" style="--n:2"><div><h2>${fav.length ? 'Films favoris' : 'Mieux notés récemment'}</h2><div class="fav">${top.map(f => `<div class="po" role="img" aria-label="${esc(f.t)}">${affiche(f)}</div>`).join('')}</div></div><div><h2>Mes notes</h2><div class="bars">${H.map((n, i) => `<i style="--h:${n / mx * 100};--k:${i}" title="${note((i + 1) / 2)} étoile${i > 2 ? 's' : ''} : ${n} film${n > 1 ? 's' : ''}"></i>`).join('')}</div><div class="ends"><span class="st" role="img" aria-label="Une demi-étoile">½</span><span class="st" role="img" aria-label="Cinq étoiles">★★★★★</span></div></div></div>
  ${bande}<h2 style="--n:4">Vus récemment</h2><div class="rec" style="--n:4">${recents().map(x => { const f = film(x.id) || { id: x.id, t: x.t || '?', y: x.y }; return `<div class="f"><div class="po">${affiche(f)}</div><b>${esc(f.t)}</b><small>${quand(x.d)}</small><div>${x.n ? stars(x.n) : x.t ? '' : `<a href="https://letterboxd.com/tmdb/${x.id}" target="_blank">Noter</a>`}</div></div>`; }).join('')}</div>
  <footer><span class="by">Créé par <b>Alexx</b></span>${e ? '<button id="exp">Mettre à jour l’export</button>' : ''}<button id="ch">Changer la clé TMDB</button></footer></div>`;
  $('un').onclick = () => { const a = S.lb; S.lb = null; save(); el.scrollTop = 0; profil(); toast('Compte délié', () => { S.lb = a; save(); profil(); }); };
  $('sync').onclick = async x => {
    const b = x.currentTarget; if (b.classList.contains('att')) return; b.classList.add('att');
    const a = calm.matches ? null : b.querySelector('.i').animate([{ rotate: '0deg' }, { rotate: '-360deg' }], { duration: 800, iterations: Infinity });
    try { await Promise.all([synchro(), pause(700)]); if (S.lb) { profil(); toast('Profil à jour'); } } catch (m) { toast(dire(m)); }
    a?.cancel(); b.classList.remove('att');
  };
  $('ch').onclick = () => cle(1); $('exp').onclick = () => importe();
  if ($('imp')) $('imp').onclick = async x => {
    const b = x.currentTarget; if (b.classList.contains('att')) return; b.classList.add('att');
    const t = b.querySelector('span'), ids = []; let n = 0;
    try { await chaque(miss, async y => { const f = await trouve(y); if (f) ids.push(f.id); t.textContent = `${++n} sur ${miss.length}`; }); } catch (m) { toast(dire(m)); }
    const k = await ajoute(ids); if (k) toast(`${k} film${k > 1 ? 's' : ''} dans la roue`); if (view === 'profil' && S.lb) profil();
  };
}
async function importe(file) {
  let e; try { e = await call('zip', file); } catch (x) { return toast(dire(x)); }
  if (!e) return;
  if (!await call('cle')) return cle(1);
  toast('Lecture de ton export…');
  if (!S.lb && e.user) { S.lb = { user: e.user, rss: [], at: 0, exp: e }; try { S.lb.rss = await call('rss', e.user); S.lb.at = Date.now(); } catch {} }
  if (!S.lb) return toast('Lie d’abord ton pseudo');
  S.lb.exp = e; save(); await prepare(); if (busy) return; go('profil'); toast('Export ajouté à ton profil');
}
let dg = 0;
addEventListener('dragenter', e => { if (e.dataTransfer?.types.includes('Files')) { dg++; document.body.classList.add('drop'); } });
addEventListener('dragleave', () => { if (dg && !--dg) document.body.classList.remove('drop'); });
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); dg = 0; document.body.classList.remove('drop'); const f = e.dataTransfer.files[0]; if (f) importe(f); });

/* ---------- navigation ---------- */
function go(v) {
  if (busy) return; view = v; document.querySelectorAll('.v').forEach(s => s.classList.toggle('on', s.id === v));
  [...$('nav').querySelectorAll('button')].forEach((b, i) => { const o = b.dataset.v === v; b.classList.toggle('on', o); if (o) $('nav').style.setProperty('--i', i); });
  if (v === 'liste') grid(); if (v === 'profil') profil();
}
let tt;
function toast(s, undo, html = '') {
  const t = $('toast'); t.textContent = s;
  if (undo) { const b = document.createElement('button'); b.textContent = 'Annuler'; b.onclick = () => { undo(); t.classList.remove('on'); }; t.append(b); }
  if (html) t.insertAdjacentHTML('beforeend', html);
  t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), undo || html ? 7000 : 3600);
}
$('hub').innerHTML = RING + PLAY; $('go').innerHTML = `<span class="sw">${RING}${PLAY}</span><span id="gt"></span>`;
$('go').onclick = $('hub').onclick = () => S.list.length ? spin() : pal(1);
$('find').onclick = () => pal(1);
$('nav').onclick = e => { const b = e.target.closest('button'); if (b) go(b.dataset.v); };
document.querySelector('.win').onclick = e => { const b = e.target.closest('button'); if (b) pc.win(b.dataset.w); };
const son = () => $('snd').setAttribute('aria-pressed', S.son);
$('snd').onclick = () => { S.son = !S.son; save(); son(); };
addEventListener('pointermove', e => {
  if (!calm.matches && view === 'roue') { const z = $('rig').style; z.setProperty('--ty', (e.clientX / innerWidth - .5) * 7 + 'deg'); z.setProperty('--tx', (.5 - e.clientY / innerHeight) * 6 + 'deg'); }
  const b = e.target.closest?.('button.gl'); if (b) { const q = b.getBoundingClientRect(); b.style.setProperty('--mx', e.clientX - q.left + 'px'); b.style.setProperty('--my', e.clientY - q.top + 'px'); }
});
addEventListener('keydown', e => {
  const on = i => $(i).classList.contains('on');
  if (e.ctrlKey && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!on('won')) pal(1); }
  else if (e.key === 'Escape') { if (on('cle')) cle(0); else if (on('pal')) pal(0); else if (on('won')) hide(); }
  else if (e.code === 'Space' && !on('won') && !on('pal') && !on('cle') && !e.target.closest?.('input,button,a')) { e.preventDefault(); spin(); }
});

son(); build(S.list.length > PARTS ? S.list.slice(-LIM)[Math.random() * Math.min(LIM, S.list.length) | 0] : S.list.at(-1)); soir(); setTimeout(fan, calm.matches ? 0 : 350); document.body.classList.add('pret');
if (S.lb && Date.now() - S.lb.at > 36e5) synchro().then(() => { if (view === 'profil') profil(); }).catch(() => {});
