// Writes src/engine/gru-model.js (base64 of engine/src/gru.sbn) so the browser reads the same bytes.
//   node scripts/gru-to-js.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const b = readFileSync(new URL('../engine/src/gru.sbn', import.meta.url));
const sha = createHash('sha256').update(b).digest('hex');
writeFileSync(new URL('../src/engine/gru-model.js', import.meta.url),
  `// engine/src/gru.sbn (integer GRU, 256 hidden units), base64. SHA-256 ${sha}\nexport default '${b.toString('base64')}';\n`);
console.log(`wrote src/engine/gru-model.js from ${b.length} bytes, SHA-256 ${sha}`);
