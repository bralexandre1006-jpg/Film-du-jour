const zlib = require('node:zlib');

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const txt = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m).trim();
const tag = (s, t) => { const m = s.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`)); return m ? txt(m[1]) : ''; };

/* flux public d'un profil : les derniers films vus, sans les séries ni les listes */
function rss(xml) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, s]) => ({
    id: +tag(s, 'tmdb:movieId') || 0, t: tag(s, 'letterboxd:filmTitle'), y: +tag(s, 'letterboxd:filmYear') || 0, d: tag(s, 'letterboxd:watchedDate'),
    n: +tag(s, 'letterboxd:memberRating') || 0, like: tag(s, 'letterboxd:memberLike') === 'Yes', re: tag(s, 'letterboxd:rewatch') === 'Yes'
  })).filter(f => f.id && f.t && f.d);
}

function files(b) {
  let e = b.length - 22;
  while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('ZIP');
  const out = {}, n = b.readUInt16LE(e + 10);
  for (let i = 0, p = b.readUInt32LE(e + 16); i < n; i++) {
    const how = b.readUInt16LE(p + 10), size = b.readUInt32LE(p + 20), nl = b.readUInt16LE(p + 28), at = b.readUInt32LE(p + 42);
    const name = b.toString('utf8', p + 46, p + 46 + nl), s = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28);
    if (/\.csv$/i.test(name) && !/(^|\/)(deleted|orphaned)\//.test(name)) {
      const raw = b.subarray(s, s + size);
      out[name] = (how ? zlib.inflateRawSync(raw, { maxOutputLength: 80e6 }) : raw).toString('utf8');
    }
    p += 46 + nl + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
  }
  return out;
}

function csv(s) {
  const rows = []; let row = [], c = '', q = false;
  s = s.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const x = s[i];
    if (q) { if (x === '"') { if (s[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; }
    else if (x === '"') q = true;
    else if (x === ',') { row.push(c); c = ''; }
    else if (x === '\n') { row.push(c); rows.push(row); row = []; c = ''; }
    else if (x !== '\r') c += x;
  }
  if (c || row.length) { row.push(c); rows.push(row); }
  const h = rows.shift() || [];
  return rows.filter(r => r.length > 1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i] ?? ''])));
}

const cle = (t, y) => `${t.toLowerCase()}|${y}`;

/* export ZIP du compte : tout ce que le flux public ne donne pas. L'adresse e-mail qu'il contient est ignorée */
function zip(buf) {
  let f;
  try { f = files(buf); } catch { throw new Error('ZIP'); }
  const pick = end => { const k = Object.keys(f).find(n => n === end) || Object.keys(f).find(n => n.endsWith('/' + end)); return k ? csv(f[k]) : []; };
  const film = r => ({ t: r.Name, y: +r.Year || 0 }), watched = pick('watched.csv'), ratings = pick('ratings.csv'), diary = pick('diary.csv'), profile = pick('profile.csv')[0] || {};
  if (!watched.length && !diary.length && !Object.keys(f).some(n => /watchlist\.csv$/.test(n))) throw new Error('ZIP');
  const notes = Array(10).fill(0), ans = {}, uri = {};
  ratings.forEach(r => { const i = Math.round(+r.Rating * 2) - 1; if (i >= 0 && i < 10) notes[i]++; });
  diary.forEach(r => { const y = (r['Watched Date'] || r.Date).slice(0, 4); if (y) ans[y] = (ans[y] || 0) + 1; });
  [...watched, ...ratings].forEach(r => { uri[r['Letterboxd URI']] = film(r); });
  return {
    user: profile.Username || '', vus: [...new Set(watched.map(r => cle(r.Name, r.Year)))], notes, ans, likes: pick('likes/films.csv').length,
    fav: (profile['Favorite Films'] || '').split(',').map(u => uri[u.trim()]).filter(Boolean).slice(0, 4),
    watchlist: pick('watchlist.csv').map(film).filter(x => x.t),
    fin: diary.map(r => r['Watched Date'] || r.Date).sort().pop() || ''
  };
}

module.exports = { rss, zip, csv, cle };
