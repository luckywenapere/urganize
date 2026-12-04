// A stand-in for the AI model, for filming only (issue #1526). The local app's
// assistant calls it like the real gateway (OpenAI-style chat completions).
// Asked to pitch, it proposes the real pitch_song tool, which the app turns into
// its own approval card; after approval it writes the closing line. No real AI,
// no spend, nothing leaves the machine. Start it before the app:
//   node tools/promo-kit/ai-standin.mjs
// and start the app with CHAPPI_API_BASE=http://127.0.0.1:4555/v1.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { DEMO_RELEASE, WORK } from './lib.mjs';

// The curator being filmed, read on every call (run.mjs rewrites it per curator).
const current = () => {
  try {
    return JSON.parse(fs.readFileSync(path.join(WORK, 'current.json'), 'utf8'));
  } catch {
    return { name: 'Soundwave Spotlight', playlistId: '' };
  }
};
const SONG_URL = 'https://studio.urganize.app/song/harmattan-gold';

const reply = (res, message) => {
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(JSON.stringify({
    id: 'standin', object: 'chat.completion', created: (Date.now() / 1000) | 0, model: 'openai/gpt-4o-mini',
    choices: [{ index: 0, finish_reason: message.tool_calls ? 'tool_calls' : 'stop', message }],
    usage: { prompt_tokens: 900, completion_tokens: 40, total_tokens: 940 },
  }));
};

http.createServer((req, res) => {
  let body = '';
  req.on('data', (d) => { body += d; });
  req.on('end', () => {
    let request = {};
    try { request = JSON.parse(body); } catch {}
    const messages = request.messages || [];
    const last = messages[messages.length - 1] || {};
    const text = typeof last.content === 'string' ? last.content : JSON.stringify(last.content || '');
    const tools = request.tools || [];
    const cur = current();
    if (last.role === 'user' && /pitch/i.test(text) && tools.some((t) => t.function?.name === 'pitch_song')) {
      return reply(res, {
        role: 'assistant', content: null,
        tool_calls: [{ id: 'call_pitch', type: 'function', function: { name: 'pitch_song', arguments: JSON.stringify({
          releaseId: DEMO_RELEASE, playlistId: cur.playlistId, songTitle: 'Harmattan Gold', songUrl: SONG_URL,
          note: 'Tobi wrote Harmattan Gold in Jos, the week the dust came in. A slow Afropop love song.',
        }) } }],
      });
    }
    if (last.role === 'tool' && /PROPOSED/.test(text)) {
      return reply(res, { role: 'assistant', content: `Ready to go. Tap Send pitch and ${cur.name} gets Harmattan Gold.` });
    }
    if (/pitched|approved|sent|confirm/i.test(text) || last.role === 'tool') {
      return reply(res, { role: 'assistant', content: `Done. ${cur.name} has Harmattan Gold now. You will see their answer under Answers.` });
    }
    return reply(res, { role: 'assistant', content: 'Tell me which song and which curator, and I will pitch it.' });
  });
}).listen(4555, '127.0.0.1', () => console.log('stand-in AI on 127.0.0.1:4555'));
