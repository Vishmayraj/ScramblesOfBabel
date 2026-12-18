// Turns the downloaded out-of-domain corpora into one message per line, deduplicated, at most
// 20,000 lines each (evenly spaced, so the sample is fixed).
//   node paper/scripts/prep-ood.mjs <dir with the downloads> <out dir>
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const [src, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const rd = (f, enc = 'utf8') => readFileSync(path.join(src, f), enc);
const unxml = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, d) => String.fromCharCode(+d)).replace(/&amp;/g, '&');

function save(name, lines, max = 20000) {
  const seen = new Set();
  const u = [];
  for (let l of lines) {
    l = (l ?? '').replace(/\s+/g, ' ').trim();
    if (l && !seen.has(l)) { seen.add(l); u.push(l); }
  }
  const step = Math.max(1, u.length / max);
  const pick = [];
  for (let i = 0; i < u.length && pick.length < max; i += step) pick.push(u[Math.floor(i)]);
  writeFileSync(path.join(out, `${name}.txt`), pick.join('\n') + '\n');
  console.log(name, u.length, '->', pick.length);
}

save('sms-uci', rd('sms/SMSSpamCollection').split('\n').filter((l) => l.startsWith('ham\t')).map((l) => l.slice(4)));
save('sms-nus', [...rd('nus/smsCorpus_en_2015.03.09_all.xml').matchAll(/<text>([\s\S]*?)<\/text>/g)].map((m) => unxml(m[1])));
save('headlines', rd('news/newsCorpora.csv').split('\n').map((l) => l.split('\t')[1]));
const mv = 'movie/cornell movie-dialogs corpus/';
save('movie-lines', rd(mv + 'movie_lines.txt', 'latin1').split('\n').map((l) => l.split(' +++$+++ ')[4]));
save('movie-titles', rd(mv + 'movie_titles_metadata.txt', 'latin1').split('\n').map((l) => l.split(' +++$+++ ')[1]));
save('tweets', rd('tweets/training.1600000.processed.noemoticon.csv', 'latin1').split('\n').map((l) => { const m = l.match(/^"[^"]*","[^"]*","[^"]*","[^"]*","[^"]*","(.*)"\s*$/); return m ? unxml(m[1].replace(/""/g, '"')) : ''; }));
save('names', rd('firstnames.txt').split('\n'));
save('passwords', rd('pw.txt').split('\n'));
save('french', rd('fra.tsv').split('\n').map((l) => l.split('\t')[2]));
save('german', rd('deu.tsv').split('\n').map((l) => l.split('\t')[2]));
