// Build the Rust engine for the web (wasm) and as a native binary.
// Needs: rustup target wasm32-unknown-unknown, wasm-bindgen-cli 0.2.130 (matches Cargo.toml).
// Output: public/engine/babel.js + babel_bg.wasm (committed, so `npm run dev` works without Rust),
//         engine/target/release/babel(.exe)
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const engine = path.join(root, 'engine');
const out = path.join(root, 'public', 'engine');
const run = (cmd, args) => {
  console.log('+', cmd, args.join(' '));
  execFileSync(cmd, args, { cwd: engine, stdio: 'inherit' });
};

run('cargo', ['build', '--release', '--lib', '--features', 'wasm', '--target', 'wasm32-unknown-unknown']);
run('wasm-bindgen', ['--target', 'web', '--no-typescript', '--out-dir', out,
  path.join(engine, 'target', 'wasm32-unknown-unknown', 'release', 'babel.wasm')]);
if (!process.argv.includes('--wasm-only')) run('cargo', ['build', '--release', '--bin', 'babel']);
console.log('engine built ->', out);
