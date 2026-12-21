import { createHash } from 'node:crypto';
import { get, put, BlobPreconditionFailedError, BlobError } from '@vercel/blob';

const path = 'rankings/v1.json';
const storage = { access: 'private' };
const sort = (a, b) => b.score - a.score || a.time - b.time;
const top = records => [...records].sort(sort).slice(0, 10).map(({name, score}) => ({name, score}));

async function load() {
  const result = await get(path, {...storage, useCache: false});
  if (!result) return {records: []};
  return {etag: result.blob.etag, records: await new Response(result.stream).json()};
}

export default async function handler(req, res) {
  const origin = req.headers.origin;
  // Pi widgets are deliberately sandboxed with an opaque origin.
  if (origin && origin !== 'null' && origin !== 'https://ram4-dev.github.io') return res.status(403).end();
  if (origin) res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Max-Age', '600');
    return res.status(204).end();
  }
  try {
    if (req.method === 'GET') return res.json({rows: top((await load()).records)});
    if (req.method !== 'POST') return res.status(405).end();
    if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) return res.status(415).end();
    const { name: raw, score, player } = req.body ?? {};
    if (typeof raw !== 'string' || raw.length > 120 || typeof player !== 'string' || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(player) || !Number.isSafeInteger(score) || score < 1 || score > 100000) return res.status(400).json({error:'Puntaje o nombre inválido.'});
    const name = raw.normalize('NFC').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').trim().replace(/\s+/g, ' ');
    if (!name || name.length > 24) return res.status(400).json({error:'Elegí un nombre de hasta 24 caracteres.'});
    const id = createHash('sha256').update(player).digest('hex');
    for (let attempt = 0; attempt < 4; attempt++) {
      const {records, etag} = await load();
      const previous = records.find(r => r.id === id);
      if (previous && previous.score >= score && previous.name === name) return res.json({score:previous.score, rows:top(records)});
      const time = Date.now();
      if (previous && time - previous.updated < 4000) return res.status(429).json({error:'Esperá unos segundos y volvé a intentar.'});
      const kept = Math.max(previous?.score ?? 0, score);
      const next = [...records.filter(r => r.id !== id), {id, name, score:kept, time:kept === previous?.score ? previous.time : time, updated: time}].sort(sort).slice(0, 500);
      try {
        await put(path, JSON.stringify(next), {...storage, contentType:'application/json', ...(etag ? {ifMatch:etag} : {allowOverwrite:false})});
        return res.json({score:kept, rows:top(next)});
      } catch (e) {
        if (!(e instanceof BlobPreconditionFailedError || !etag && e instanceof BlobError && /already exists/i.test(e.message))) throw e;
      }
    }
    return res.status(503).json({error:'El ranking está ocupado. Intentá de nuevo.'});
  } catch (error) {
    console.error('Ranking storage error:', error.name);
    return res.status(503).json({error:'El ranking no está disponible por el momento.'});
  }
}
