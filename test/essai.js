/* node test/essai.js [exécutable] : ouvre le logiciel, remplace TMDB et Letterboxd par des réponses d'essai et vérifie chaque page */
const { _electron } = require('playwright-core'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), assert = require('node:assert');
const root = path.join(__dirname, '..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'film-')), out = path.join(root, 'dist/essai'), exe = process.argv[2] && path.resolve(process.argv[2]);
const B = [
  [157336, 'Interstellar', 2014, 169, 'Christopher Nolan', 'Science-Fiction', 8.5, 'rAiYTfKGqDCRIIqo664sY9XZIvQ', 'gEU2QniE6E77NI6lCU6MxlNBvIx'], [550, 'Fight Club', 1999, 139, 'David Fincher', 'Drame', 8.4, 'hZkgoQYus5vegHoetLkCJzb17zJ', 'pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK'],
  [680, 'Pulp Fiction', 1994, 154, 'Quentin Tarantino', 'Thriller', 8.5, 'suaEOtk1N1sgg2MTM7oZd2cfVp3', 'd5iIlFn5s0ImszYzBPb8JPIfbXD'], [603, 'Matrix', 1999, 136, 'Lana Wachowski', 'Action', 8.2, 'fNG7i7RqMErkcqhohV2a6cV1Ehy', 'f89U3ADr1oiB1s9GkdPOEpXUk5H'],
  [496243, 'Parasite', 2019, 133, 'Bong Joon-ho', 'Comédie', 8.5, 'TU9NIjwzjoKPwQHoHshkFcQUCG', '7IiTTgloJzvGI1TAYymCfbfl3vT'], [238, 'Le Parrain', 1972, 175, 'Francis Ford Coppola', 'Drame', 8.7, 'tmU7GeKVybMWFButWEGl2M4GeiP', '3bhkrj58Vtu7enYsRolD1fZdja1'],
  [27205, 'Inception', 2010, 148, 'Christopher Nolan', 'Action', 8.4, 's3TBrRGB1iav7gFOCNx3H31MoES', 'edv5CZvWj09upOsy2Y6IwDhK8bt'], [155, 'The Dark Knight : Le Chevalier noir', 2008, 152, 'Christopher Nolan', 'Drame', 8.5, 'nMKdUUepR0i5zn0y1T4CsSB5chy', 'qJ2tW6WMUDux911r6m7haRef0WH'],
  [9001, 'Film <b>sans</b> image & "piégé"', 2020, 0, '', '', 0, '', '']
].map(([id, title, y, runtime, d, g, vote_average, b, p]) => ({ id, title, original_title: title, release_date: y + '-01-01', runtime, credits: { crew: d ? [{ job: 'Director', name: d }] : [] }, genres: g ? [{ name: g }] : [], vote_average, backdrop_path: b && `/${b}.jpg`, poster_path: p && `/${p}.jpg`, overview: 'Résumé d’essai du film, assez long pour occuper deux lignes et vérifier la mise en page de la fiche en plein écran.' }));
for (let i = 1; i <= 20; i++) B.push({ ...B[i % 8], id: 5000 + i, title: `Essai ${i}`, original_title: `Essai ${i}` });

const launch = async () => {
  const app = await _electron.launch({ ...(exe ? { executablePath: exe } : { args: [root] }), args: [...(exe ? [] : [root]), ...(process.platform === 'linux' ? ['--no-sandbox'] : [])], env: { ...process.env, FILM_DATA: path.join(dir, 'data') } });
  const p = await app.firstWindow(); p.setDefaultTimeout(15000); await p.waitForSelector('body.pret', { state: 'attached' });
  if (!launch.vu) { launch.vu = 1; const r = await p.evaluate(() => pc.cle('0123456789abcdef0123456789abcdef')); assert.equal(r.e, 'CLE'); const s = await p.evaluate(() => pc.tmdb('../secret')); assert.equal(s.e, 'INDISPONIBLE');
    if (process.env.CLE_FOURNIE) { const v = await p.evaluate(() => pc.tmdb('movie/157336')); assert.equal(v.v?.title, 'Interstellar', 'clé fournie refusée : ' + v.e); console.log('Clé fournie acceptée par TMDB'); } }
  await app.evaluate(({ ipcMain, BrowserWindow }, B) => {
    let cle = false; const rep = (n, f) => { ipcMain.removeHandler(n); ipcMain.handle(n, async (e, ...a) => { try { return { v: f(...a) }; } catch (x) { return { e: x.message }; } }); };
    rep('cle', k => { if (k === undefined) return cle || !!global.cleOk; if (k !== 'bonne-cle-de-test-000000') throw new Error('CLE'); return cle = global.cleOk = true; });
    rep('tmdb', (p, q = {}) => { if (p.startsWith('movie/')) { const m = B.find(x => x.id === +p.slice(6)); if (!m) throw new Error('INTROUVABLE'); return m; } const s = (q.query || '').toLowerCase(); return { results: B.filter(x => x.title.toLowerCase().includes(s)).slice(0, 20) }; });
    const jour = k => new Date(Date.now() - k * 864e5).toISOString().slice(0, 10);
    rep('rss', u => { if (u !== 'alexx') throw new Error('INTROUVABLE'); return [[680, 5], [550, 4.5], [603, 4], [238, 5], [155, 3.5], [27205, 0]].map(([id, n], i) => ({ id, t: B.find(x => x.id === id).title, y: +B.find(x => x.id === id).release_date.slice(0, 4), d: jour(i * 3 + 1), n, like: n > 4, re: false })); });
    BrowserWindow.getAllWindows()[0].setContentSize(1440, 900);
  }, B);
  return [app, p];
};
(async () => {
  setTimeout(() => { console.error('Essai trop long'); process.exit(1); }, 110000).unref();
  fs.mkdirSync(out, { recursive: true }); const errors = [], shot = (p, n) => p.screenshot({ path: path.join(out, n + '.png') });
  let [app, p] = await launch(); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await p.waitForTimeout(2300); await shot(p, '1-vide');
  await p.click('#go'); await p.waitForSelector('#cle.on'); await p.waitForTimeout(500); await shot(p, '2-cle');
  await p.fill('#ck', 'mauvaise'); await p.click('#cle .go'); await p.waitForFunction(() => document.querySelector('#ce').textContent); assert.match(await p.textContent('#ce'), /ne marche pas/);
  await p.fill('#ck', 'bonne-cle-de-test-000000'); await p.click('#cle .go'); await p.waitForSelector('#pal.on .r');
  for (let i = 0; i < 9; i++) { await p.click(`#res [data-a="${B[i].id}"]`); await p.waitForSelector(`#res [data-a="${B[i].id}"] .ok`); }
  await p.waitForTimeout(500); await shot(p, '3-recherche'); await p.keyboard.press('Escape');
  assert.equal(await p.locator('#wheel .w').count(), 9); await p.waitForTimeout(1500); await shot(p, '4-roue');
  await p.mouse.move(400, 700); await p.keyboard.press('Space'); await p.waitForTimeout(1500); await shot(p, '5-tirage'); await p.waitForSelector('#won.on', { timeout: 20000 }); assert.equal(await p.textContent('#card h1'), await p.textContent('#t')); await p.waitForTimeout(2800); await shot(p, '6-gagnant');
  await p.click('#yes'); await p.waitForSelector('#seen'); await p.waitForTimeout(2000);
  await p.click('[data-v=liste]'); await p.waitForTimeout(1500); await shot(p, '7-watchlist'); assert.equal(await p.locator('#grid b b').count(), 0);
  const un = p.locator('#grid [data-id="9001"]'); await un.hover(); await un.locator('.rm').click(); await p.click('#toast button'); await p.waitForSelector('#grid [data-id="9001"]');
  await p.click('#grid [data-id="550"] .link'); await p.waitForSelector('#won.on'); await p.waitForTimeout(900); await p.click('#back'); await p.waitForTimeout(700);
  await p.click('[data-v=profil]'); await p.waitForTimeout(1500); await shot(p, '8-lier'); await p.fill('#user', 'personne'); await p.click('#link .go'); await p.waitForFunction(() => document.querySelector('#ue').textContent);
  await p.fill('#user', 'alexx'); await p.click('#link .go'); await p.waitForSelector('#me'); await p.waitForTimeout(1800); await shot(p, '9-profil');
  await app.evaluate(({ ipcMain }) => { ipcMain.removeHandler('zip'); ipcMain.handle('zip', () => ({ v: { user: 'alexx', vus: ['pulp fiction|1994', 'heat|1995'], notes: [4, 9, 14, 27, 45, 83, 104, 72, 34, 20], ans: { [new Date().getFullYear()]: 86 }, likes: 97, fav: [{ t: 'Le Parrain', y: 1972 }, { t: 'Matrix', y: 1999 }, { t: 'Inception', y: 2010 }, { t: 'Interstellar', y: 2014 }], watchlist: Array.from({ length: 20 }, (_, i) => ({ t: `Essai ${i + 1}`, y: 1999 })), fin: '2020-01-01' } })); });
  await p.click('#exp'); await p.waitForSelector('#imp'); await p.waitForTimeout(1500); await shot(p, '10-export'); await p.click('#imp'); await p.waitForFunction(() => JSON.parse(localStorage.getItem('fdj.v1')).list.length === 29);
  await p.click('[data-v=roue]'); assert.equal(await p.locator('#wheel .w').count(), 16); await p.waitForTimeout(4000); await shot(p, '11-grande-liste');
  await p.click('#seen'); await p.waitForTimeout(400); await app.close();
  [app, p] = await launch(); p.on('pageerror', e => errors.push(e.message)); const s = await p.evaluate(() => JSON.parse(localStorage.getItem('fdj.v1')));
  assert.equal(s.list.length, 28); assert.equal(s.vus.length, 1); assert.equal(s.lb.user, 'alexx');
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1000, 640)); await p.waitForTimeout(2600); await shot(p, '12-petite-fenetre');
  /* grande liste : 300 films au plus, les plus récents, tous tirables ; un vrai tirage affiche bien le gagnant */
  const tir = await p.evaluate(() => {
    const m = [...S.list]; for (let i = 1; i <= 320; i++) { const f = film(m[i % m.length]); S.films[70000 + i] = { ...f, id: 70000 + i, t: `Film ${i}` }; } S.list = Array.from({ length: 320 }, (_, i) => 70001 + i); build();
    const vus = new Set(); let faux = 0; for (let i = 0; i < 6000; i++) { const k = tirage(); const f = deck[mod(k, deck.length)]; vus.add(f.id); if (f.id !== S.last) faux++; }
    return { n: deck.length, uniques: new Set(deck).size, vus: vus.size, min: Math.min(...vus), faux, parts: G.length };
  }); assert.deepEqual(tir, { n: 300, uniques: 300, vus: 300, min: 70021, faux: 0, parts: 16 });
  await p.evaluate(() => { window.ms = []; const t = turn; turn = () => { const a = performance.now(); t(); ms.push(performance.now() - a); }; });
  await p.mouse.move(300, 560); await p.keyboard.press('Space'); await p.waitForSelector('#won.on', { timeout: 20000 });
  const g = await p.evaluate(() => ({ carte: document.querySelector('#card h1').textContent, titre: document.querySelector('#t').textContent, part: W[HI].t, tire: film(S.last).t, ms: ms.sort((a, b) => a - b) }));
  assert.ok(g.carte === g.titre && g.carte === g.part && g.carte === g.tire, JSON.stringify({ ...g, ms: 0 })); console.log(`Tirage parmi 300 : ${g.ms[g.ms.length >> 1].toFixed(2)} ms par image, ${g.ms.at(-1).toFixed(1)} ms au pire`);
  await p.click('#back'); await p.waitForTimeout(2600); await shot(p, '13-300-films');
  await app.close(); assert.deepEqual(errors, []); console.log('Essai réussi'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
