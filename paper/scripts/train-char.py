"""A small character-level neural model, the same size as the letter tables, to see what a
neural model of that size would buy. Research only: floats, not bit-exact, not used by the site.

  python paper/scripts/train-char.py --books <dir> --sentences <eng_sentences.tsv>
      --hidden 256 --steps 30000 --out model.pt --test a.txt --test b.txt ...

Training data and cleaning follow scripts/build-model.mjs (books split into sentences, Tatoeba,
each message as written and lowercased); test lines are kept out of training. Messages are joined
with '\\n', which stands for "start of text". The model is a one-layer GRU over 96 symbols.
"""
import argparse, glob, math, os, random, re, time
import torch, torch.nn as nn

ap = argparse.ArgumentParser()
ap.add_argument('--books'); ap.add_argument('--sentences')
ap.add_argument('--hidden', type=int, default=256); ap.add_argument('--embed', type=int, default=64)
ap.add_argument('--steps', type=int, default=30000); ap.add_argument('--batch', type=int, default=64)
ap.add_argument('--seq', type=int, default=256); ap.add_argument('--lr', type=float, default=2e-3)
ap.add_argument('--out', default='char.pt'); ap.add_argument('--test', action='append', default=[])
ap.add_argument('--eval-only', action='store_true'); ap.add_argument('--threads', type=int, default=8)
ap.add_argument('--extra', action='append', default=[])  # more training text, one message per line
ap.add_argument('--resume-from', type=int, default=0)  # continue from the checkpoint in --out saved at this step
a = ap.parse_args()
torch.set_num_threads(a.threads)
torch.manual_seed(1); random.seed(1)
BUDGET = math.log2(43252003274489856000 - 636954190679126496)

norm = lambda x: re.sub(r'[^a-z0-9]', '', x.lower())
ok = lambda s: all(32 <= ord(c) <= 126 for c in s)
tests = []
for f in a.test:
    lines = [l.strip() for l in open(f, encoding='utf-8', errors='replace')]
    tests.append((f, [l for l in lines if l and ok(l)]))
banned = {norm(l) for _, ls in tests for l in ls}

def clean(t):
    t = re.sub('[\u2018\u2019`]', "'", t); t = re.sub('[\u201c\u201d]', '"', t)
    t = re.sub('[\u2014\u2013]', ' - ', t); t = t.replace('_', '')
    return re.sub(r'\s+', ' ', t)

def messages():
    if a.books:
        for f in sorted(glob.glob(os.path.join(a.books, '*.txt'))):
            t = open(f, encoding='utf-8', errors='replace').read()
            i, j = t.find('*** START OF'), t.find('*** END OF')
            if i >= 0: t = t[t.find('\n', i) + 1: j if j > i else None]
            for s in re.split(r'(?:(?<=[.!?])|(?<=[.!?]["\'])) ', clean(t)): yield s
    if a.sentences:
        for line in open(a.sentences, encoding='utf-8', errors='replace'):
            p = line.rstrip('\n').split('\t')
            if len(p) > 2: yield clean(p[2])
    for f in a.extra:
        for line in open(f, encoding='utf-8', errors='replace'): yield clean(line.strip())

V = 96  # 0 = start of text, 1..95 = ' '..'~'
enc = lambda s: [ord(c) - 31 for c in s]

class Char(nn.Module):
    def __init__(s):
        super().__init__()
        s.emb = nn.Embedding(V, a.embed); s.rnn = nn.GRU(a.embed, a.hidden, batch_first=True); s.out = nn.Linear(a.hidden, V)
    def forward(s, x, h=None):
        y, h = s.rnn(s.emb(x), h); return s.out(y), h

model = Char()
params = sum(p.numel() for p in model.parameters())
print(f'parameters {params} (about {params / 1024:.0f} KB at one byte each)', flush=True)

def evaluate(limit=None):
    model.eval(); res = []
    with torch.no_grad():
        for f, lines in tests:
            ls = lines[:limit] if limit else lines
            bits = chars = fit = front = 0
            for i in range(0, len(ls), 256):
                chunk = ls[i:i + 256]; L = max(len(s) for s in chunk)
                x = torch.zeros(len(chunk), L + 1, dtype=torch.long)
                for r, s in enumerate(chunk): x[r, 1:len(s) + 1] = torch.tensor(enc(s))
                logp = torch.log_softmax(model(x[:, :-1])[0], -1)
                c = -logp.gather(2, x[:, 1:, None])[..., 0] / math.log(2)
                for r, s in enumerate(chunk):
                    cum = c[r, :len(s)].cumsum(0).tolist(); tot = cum[-1]
                    bits += tot; chars += len(s); fit += (tot <= BUDGET or len(s) <= 9)
                    w = 0
                    for k in range(len(s)):
                        if k + 1 == len(s) or (s[k + 1] == ' ' and s[k] != ' '):
                            if cum[k] <= BUDGET or k + 1 <= 9: w += 1
                            else: break
                    front += w
            res.append(f'{os.path.basename(f)}: {bits / chars:.3f} b/ch, fit {100 * fit / len(ls):.2f}%, words {front / len(ls):.2f}')
    model.train(); return ' | '.join(res)

if a.eval_only:
    model.load_state_dict(torch.load(a.out)); print(evaluate(), flush=True); raise SystemExit

t0 = time.time(); buf = []
for m in messages():
    m = m.strip()
    if len(m) < 2 or len(m) > 140 or not ok(m) or norm(m) in banned: continue
    buf.append(m); buf.append(m.lower())
random.shuffle(buf)
data = torch.tensor([x for m in buf for x in [0] + enc(m)], dtype=torch.uint8)
print(f'training messages {len(buf)}, {len(data)} symbols, read in {time.time() - t0:.0f} s', flush=True)

opt = torch.optim.Adam(model.parameters(), lr=a.lr)
sched = torch.optim.lr_scheduler.OneCycleLR(opt, max_lr=a.lr, total_steps=a.steps, pct_start=0.05)
lossf = nn.CrossEntropyLoss()
if a.resume_from:  # weights from the checkpoint; the learning-rate schedule is moved to the same step
    model.load_state_dict(torch.load(a.out))
    import warnings; warnings.filterwarnings('ignore')
    for _ in range(a.resume_from): sched.step()
    print(f'resumed at step {a.resume_from}, lr {sched.get_last_lr()[0]:.2e}', flush=True)
t0 = time.time(); run = 0
for step in range(a.resume_from + 1, a.steps + 1):
    idx = torch.randint(0, len(data) - a.seq - 1, (a.batch,))
    x = torch.stack([data[i:i + a.seq + 1] for i in idx.tolist()]).long()
    logits, _ = model(x[:, :-1])
    loss = lossf(logits.reshape(-1, V), x[:, 1:].reshape(-1))
    opt.zero_grad(); loss.backward(); nn.utils.clip_grad_norm_(model.parameters(), 1.0); opt.step(); sched.step()
    run = 0.98 * run + 0.02 * loss.item() / math.log(2) if step > a.resume_from + 1 else loss.item() / math.log(2)
    if step % 500 == 0: print(f'step {step} train {run:.3f} b/ch, {time.time() - t0:.0f} s', flush=True)
    if step % 5000 == 0 or step == a.steps:
        torch.save(model.state_dict(), a.out); print('  eval (1000 each):', evaluate(1000), flush=True)
print('final:', evaluate(), flush=True)
