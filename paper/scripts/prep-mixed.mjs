// Training text from the out-of-domain corpora, for a mixed-domain model. Lines that appear in
// any test file (compared lowercased, letters and digits only) are left out.
//   node paper/scripts/prep-mixed.mjs <dir with the downloads> <out dir> <test.txt>...
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const [src, out, ...testFiles] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const rd = (f, enc = 'utf8') => readFileSync(path.join(src, f), enc);
const unxml = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, d) => String.fromCharCode(+d)).replace(/&amp;/g, '&');
const norm = (x) => x.toLowerCase().replace(/[^a-z0-9]/g, '');
const banned = new Set(testFiles.flatMap((f) => readFileSync(f, 'utf8').split(/\r?\n/).map((l) => norm(l.trim())).filter(Boolean)));

function save(name, lines, max) {
  const seen = new Set();
  const u = [];
  for (let l of lines) {
    l = (l ?? '').replace(/\s+/g, ' ').trim();
    if (!l || !/^[\x20-\x7e]+$/.test(l) || seen.has(l) || banned.has(norm(l))) continue;
    seen.add(l); u.push(l);
  }
  const step = Math.max(1, u.length / max);
  const pick = [];
  for (let i = 0; i < u.length && pick.length < max; i += step) pick.push(u[Math.floor(i)]);
  writeFileSync(path.join(out, `${name}.txt`), pick.join('\n') + '\n');
  console.log(name, u.length, '->', pick.length);
}

save('sms-uci', rd('sms/SMSSpamCollection').split('\n').filter((l) => l.startsWith('ham\t')).map((l) => l.slice(4)), 1e6);
save('sms-nus', [...rd('nus/smsCorpus_en_2015.03.09_all.xml').matchAll(/<text>([\s\S]*?)<\/text>/g)].map((m) => unxml(m[1])), 1e6);
save('headlines', rd('news/newsCorpora.csv').split('\n').map((l) => l.split('\t')[1]), 300000);
const mv = 'movie/cornell movie-dialogs corpus/';
save('movie-lines', rd(mv + 'movie_lines.txt', 'latin1').split('\n').map((l) => l.split(' +++$+++ ')[4]), 1e6);
save('tweets', rd('tweets/training.1600000.processed.noemoticon.csv', 'latin1').split('\n').map((l) => { const m = l.match(/^"[^"]*","[^"]*","[^"]*","[^"]*","[^"]*","(.*)"\s*$/); return m ? unxml(m[1].replace(/""/g, '"')) : ''; }), 300000);
