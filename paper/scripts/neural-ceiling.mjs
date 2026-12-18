// What a cube would hold with a neural language model in place of the letter tables.
// Not bijective and not bit-exact (floats): an ideal-code estimate, the cost of each text being
// the sum of -log2 p over its tokens (one tokenisation, so a slight overestimate). The gap
// between ideal and exact coding is measured separately (engine/examples/gap.rs) and is tiny.
//
//   node paper/scripts/neural-ceiling.mjs <model id> <sentences.txt> [limit]
// Needs @huggingface/transformers installed where node can find it.
import { AutoTokenizer, AutoModelForCausalLM, Tensor } from '@huggingface/transformers';
import { readFileSync } from 'node:fs';

const [id, file, lim = '2000'] = process.argv.slice(2);
const BUDGET = Math.log2(43252003274489856000 - 636954190679126496); // 65.208
const tok = await AutoTokenizer.from_pretrained(id);
const model = await AutoModelForCausalLM.from_pretrained(id, { dtype: 'fp32' });
const bos = tok.bos_token_id ?? tok.eos_token_id ?? tok.model.tokens_to_ids?.get('<|endoftext|>');

const all = readFileSync(file, 'utf8').split(/\r?\n/).map((s) => s.trim()).filter((s) => s && /^[\x20-\x7e]+$/.test(s));
const step = Math.max(1, all.length / Number(lim));
const lines = [];
for (let i = 0; i < all.length && lines.length < Number(lim); i += step) lines.push(all[Math.floor(i)]);

let bits = 0, chars = 0, fit = 0, front = 0;
const t0 = Date.now();
for (const [n, s] of lines.entries()) {
  const ids = tok.encode(s, { add_special_tokens: false });
  const input = [bos, ...ids];
  const out = await model({ input_ids: new Tensor('int64', BigInt64Array.from(input.map(BigInt)), [1, input.length]), attention_mask: new Tensor('int64', BigInt64Array.from(input.map(() => 1n)), [1, input.length]) });
  const V = out.logits.dims[2];
  const L = out.logits.data;
  // per-token cost and the text length after each token
  let acc = 0, cum = [], ends = [];
  for (let t = 0; t < ids.length; t++) {
    const off = t * V;
    let m = -Infinity; for (let v = 0; v < V; v++) if (L[off + v] > m) m = L[off + v];
    let z = 0; for (let v = 0; v < V; v++) z += Math.exp(L[off + v] - m);
    acc += -((L[off + ids[t]] - m) - Math.log(z)) / Math.LN2;
    cum.push(acc);
    ends.push(tok.decode(ids.slice(0, t + 1)).length);
  }
  bits += acc; chars += s.length;
  if (s.length <= 9 || acc <= BUDGET) fit++;
  // whole words from the front that fit
  const wordEnds = []; for (let i = 0; i <= s.length; i++) if (i === s.length || (s[i] === ' ' && i > 0 && s[i - 1] !== ' ')) wordEnds.push(i);
  let k = 0;
  for (const [w, e] of wordEnds.entries()) {
    const t = ends.findIndex((x) => x >= e);
    const c = t < 0 ? acc : cum[t];
    if (e <= 9 || c <= BUDGET) k = w + 1; else break;
  }
  front += k;
  if ((n + 1) % 250 === 0) console.error(`${n + 1}/${lines.length} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
console.log(`${id} on ${file}: ${lines.length} texts, ${(bits / chars).toFixed(3)} bits/char, ${(BUDGET / (bits / chars)).toFixed(1)} chars per cube, fit ${(100 * fit / lines.length).toFixed(1)}%, words from the front ${(front / lines.length).toFixed(2)}`);
