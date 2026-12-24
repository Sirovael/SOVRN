const { execFile } = require('child_process');
// The installed app brings its own yt-dlp; the system one is only used when that is missing.
const YTDLP = (() => { const p = require('path').join(process.resourcesPath || '', 'bin', 'yt-dlp' + (process.platform === 'win32' ? '.exe' : '')); try { return require('fs').existsSync(p) ? p : 'yt-dlp'; } catch (e) { return 'yt-dlp'; } })();
const SOURCES = ['All', 'YouTube', 'YouTube Music', 'SoundCloud', 'Deezer', 'Apple Music', 'Audius'];
const UA = { 'User-Agent': 'Mozilla/5.0' };
async function getJson(url) {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(8000) });
  return r.json();
}
function findAll(o, key, out = []) {
  if (!o || typeof o !== 'object') return out;
  if (o[key]) out.push(o[key]);
  for (const k in o) findAll(o[k], key, out);
  return out;
}
async function ytm(query, limit = 15) {
  const r = await fetch('https://music.youtube.com/youtubei/v1/search?prettyPrint=false', {
    method: 'POST', signal: AbortSignal.timeout(10000),
    headers: { 'Content-Type': 'application/json', 'User-Agent': UA['User-Agent'], Origin: 'https://music.youtube.com' },
    body: JSON.stringify({ context: { client: { clientName: 'WEB_REMIX', clientVersion: '1.20241111.01.00', hl: 'en' } },
      query, params: 'EgWKAQIIAWoKEAkQBRADEAoQEA==' })
  });
  const items = findAll(await r.json(), 'musicResponsiveListItemRenderer');
  const out = [];
  for (const it of items) {
    const cols = it.flexColumns || [];
    const runs = c => ((cols[c] || {}).musicResponsiveListItemFlexColumnRenderer || {}).text?.runs || [];
    const t = runs(0)[0];
    const id = it.playlistItemData?.videoId || t?.navigationEndpoint?.watchEndpoint?.videoId;
    if (!id) continue;
    const artists = runs(1).filter(x => x.navigationEndpoint?.browseEndpoint?.browseEndpointContextSupportedConfigs?.browseEndpointContextMusicConfig?.pageType === 'MUSIC_PAGE_TYPE_ARTIST').map(x => x.text);
    const th = it.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
    out.push({ title: t.text, artist: (artists.length ? artists : [runs(1)[0]?.text || '']).join(', '),
      url: 'https://www.youtube.com/watch?v=' + id, source: 'YouTube Music', thumb: th.length ? th[th.length - 1].url : '',
      album: (runs(1).find(x => x.navigationEndpoint?.browseEndpoint?.browseEndpointContextSupportedConfigs?.browseEndpointContextMusicConfig?.pageType === 'MUSIC_PAGE_TYPE_ALBUM') || {}).text || '',
      duration: (() => { const m = (runs(1).slice(-1)[0]?.text || '').match(/^(?:(\d+):)?(\d+):(\d+)$/); return m ? (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3] : 0; })() });
    if (out.length >= limit) break;
  }
  return out;
}
async function resolved(raw, source) {
  const urls = await Promise.all(raw.map(r => ytm(r.artist + ' ' + r.title, 1).then(x => x[0]?.url || '').catch(() => '')));
  return raw.map((r, i) => ({ ...r, url: urls[i], source })).filter(r => r.url);
}
function soundcloud(query) {
  return new Promise(ok => execFile(YTDLP, ['--flat-playlist', '--playlist-end', '15', '-J', 'scsearch15:' + query],
    { timeout: 60000, maxBuffer: 1 << 25, windowsHide: true }, (err, out) => {
      try {
        ok(JSON.parse(out).entries.map(e => ({ title: e.title || '', artist: e.uploader || '', url: e.url || e.webpage_url,
          source: 'SoundCloud', duration: e.duration || 0, thumb: e.thumbnail || (e.thumbnails || [{}]).slice(-1)[0].url || '' })).filter(e => e.url));
      } catch (x) { ok([]); }
    }));
}
function youtube(query) {
  return new Promise(ok => execFile(YTDLP, ['--flat-playlist', '--no-warnings', '-J', 'ytsearch15:' + query],
    { timeout: 60000, maxBuffer: 1 << 25, windowsHide: true }, (err, out) => {
      try {
        ok(JSON.parse(out).entries.map(e => ({ title: e.title || '', artist: e.channel || e.uploader || '',
          url: 'https://www.youtube.com/watch?v=' + e.id, source: 'YouTube', duration: e.duration || 0,
          thumb: (e.thumbnails || [{}]).slice(-1)[0].url || 'https://i.ytimg.com/vi/' + e.id + '/hqdefault.jpg' })).filter(e => e.url));
      } catch (x) { ok([]); }
    }));
}
async function searchOne(query, source) {
  const q = encodeURIComponent(query);
  if (source === 'YouTube') return youtube(query);
  if (source === 'YouTube Music') return ytm(query);
  if (source === 'SoundCloud') return soundcloud(query);
  if (source === 'Deezer') {
    const d = (await getJson('https://api.deezer.com/search?q=' + q + '&limit=15')).data || [];
    return resolved(d.map(x => ({ title: x.title, artist: x.artist.name, thumb: x.album.cover_medium || '', album: x.album.title || '', albumId: x.album.id || 0, duration: x.duration || 0 })), source);
  }
  if (source === 'Apple Music') {
    const d = (await getJson('https://itunes.apple.com/search?term=' + q + '&entity=song&limit=15')).results || [];
    return resolved(d.map(x => ({ title: x.trackName || '', artist: x.artistName || '', thumb: (x.artworkUrl100 || '').replace('100x100', '300x300'), album: x.collectionName || '', albumId: x.collectionId || 0, year: (x.releaseDate || '').slice(0, 4), duration: Math.round((x.trackTimeMillis || 0) / 1000) })), source);
  }
  if (source === 'Audius') {
    const d = (await getJson('https://api.audius.co/v1/tracks/search?query=' + q + '&app_name=sovrn')).data || [];
    return d.slice(0, 15).map(x => ({ title: x.title, artist: x.user.name, url: 'https://api.audius.co/v1/tracks/' + x.id + '/stream?app_name=sovrn',
      source, thumb: (x.artwork || {})['480x480'] || '', duration: x.duration || 0, year: (x.release_date || '').slice(0, 4), genre: x.genre || '' }));
  }
  return [];
}
async function search(query, source) {
  if (source !== 'All') return searchOne(query, source);
  const lists = await Promise.all(SOURCES.slice(1).map(n => searchOne(query, n).catch(() => [])));
  const out = [], seen = new Set();
  for (let k = 0; k < 15; k++) for (const l of lists) if (k < l.length) {
    const key = (l[k].title + '|' + l[k].artist).toLowerCase();
    if (!seen.has(key)) { seen.add(key); out.push(l[k]); }
  }
  return out;
}
module.exports = { search, SOURCES };
