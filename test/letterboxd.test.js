const test = require('node:test'), assert = require('node:assert'), zlib = require('node:zlib'), { rss, zip, csv } = require('../letterboxd');

const pack = files => {
  const parts = [], dir = []; let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const n = Buffer.from(name), d = zlib.deflateRawSync(Buffer.from(text)), h = Buffer.alloc(30), c = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50); h.writeUInt16LE(8, 8); h.writeUInt32LE(d.length, 18); h.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50); c.writeUInt16LE(8, 10); c.writeUInt32LE(d.length, 20); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(at, 42);
    parts.push(h, n, d); dir.push(c, n); at += 30 + n.length + d.length;
  }
  const z = Buffer.concat(dir), e = Buffer.alloc(22), k = Object.keys(files).length;
  e.writeUInt32LE(0x06054b50); e.writeUInt16LE(k, 8); e.writeUInt16LE(k, 10); e.writeUInt32LE(z.length, 12); e.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, z, e]);
};
module.exports = { pack };

test('flux : garde les films, ignore séries et listes', () => {
  const item = s => `<item>${s}</item>`;
  const r = rss(item('<letterboxd:watchedDate>2026-12-28</letterboxd:watchedDate><letterboxd:rewatch>No</letterboxd:rewatch><letterboxd:filmTitle>Fast &amp; Furious</letterboxd:filmTitle><letterboxd:filmYear>2009</letterboxd:filmYear><letterboxd:memberRating>3.5</letterboxd:memberRating><letterboxd:memberLike>Yes</letterboxd:memberLike><tmdb:movieId>13804</tmdb:movieId>') + item('<title>Ma liste</title>') + item('<letterboxd:watchedDate>2026-01-01</letterboxd:watchedDate><letterboxd:filmTitle>Série</letterboxd:filmTitle><tmdb:tvId>4</tmdb:tvId>'));
  assert.deepEqual(r, [{ id: 13804, t: 'Fast & Furious', y: 2009, d: '2026-12-28', n: 3.5, like: true, re: false }]);
});

test('csv : guillemets, virgules et retours à la ligne', () => {
  assert.deepEqual(csv('\uFEFFName,Year\r\n"Le bon, la brute ""et"" le truand",1966\r\n"a\nb",1\r\n'), [{ Name: 'Le bon, la brute "et" le truand', Year: '1966' }, { Name: 'a\nb', Year: '1' }]);
});

test('export : favoris, notes, années et watchlist, sans e-mail', () => {
  const r = zip(pack({
    'profile.csv': 'Date Joined,Username,Email Address,Favorite Films\n2020-01-01,alexx,a@b.c,"https://boxd.it/1, https://boxd.it/2"\n',
    'watched.csv': 'Date,Name,Year,Letterboxd URI\n2026-01-01,Heat,1995,https://boxd.it/1\n2026-01-02,Her,2013,https://boxd.it/2\n',
    'ratings.csv': 'Date,Name,Year,Letterboxd URI,Rating\n2026-01-01,Heat,1995,https://boxd.it/1,4.5\n',
    'diary.csv': 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n2026-01-03,Her,2013,https://boxd.it/x,,,,2025-12-31\n',
    'watchlist.csv': 'Date,Name,Year,Letterboxd URI\n2026-01-01,Seven,1995,https://boxd.it/3\n', 'likes/films.csv': 'Date,Name,Year,Letterboxd URI\n2026-01-01,Heat,1995,https://boxd.it/1\n',
    'deleted/watchlist.csv': 'Date,Name,Year,Letterboxd URI\n'
  }));
  assert.equal(r.user, 'alexx'); assert.equal(r.vus.length, 2); assert.equal(r.notes[8], 1); assert.deepEqual(r.ans, { 2025: 1 }); assert.equal(r.likes, 1);
  assert.deepEqual(r.fav.map(x => x.t), ['Heat', 'Her']); assert.deepEqual(r.watchlist, [{ t: 'Seven', y: 1995 }]); assert.ok(!JSON.stringify(r).includes('a@b.c'));
});

test('fichier étranger refusé', () => { assert.throws(() => zip(Buffer.from('pas un zip')), /ZIP/); assert.throws(() => zip(pack({ 'x.csv': 'a,b\n1,2' })), /ZIP/); });
