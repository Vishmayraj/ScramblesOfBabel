"""Exports a trained char GRU (train-char.py) as an all-integer model file, "SBN1", for exact
inference in Rust (engine/examples/neural.rs). Research only.

  python paper/scripts/export-char.py model.pt out.bin --hidden 256 --embed 64

Integer plan (all shifts are floor shifts, all sums fit in 32 bits):
  hidden state h: Q12 (4096 = 1.0); gate inputs: Q8 (256 = 1.0), clamped to +-8
  each weight matrix: int8 with a power-of-two scale 2^-s (s stored)
  sigmoid, tanh: tables over Q8 inputs -2048..2047, outputs Q12
  output: logits Q8; a character's weight is EXP[max - logit], EXP[d] = round(2^20 exp(-d/256)), at least 1
The tables are computed here once and stored, so every program uses the same integers.

File: b"SBN1", u16 V, u16 E, u16 H, then tensors in order
  emb (V x E), w_ih (3H x E), w_hh (3H x H), w_out (V x H): each u8 shift + int8 data (row major)
  b_ih_q8 (3H), b_hh_q8 (3H), b_out_q8 (V): int32 little-endian
  SIG (4096 x i32), TANH (4096 x i32), EXP (4096 x i32)
"""
import argparse, math, struct
import torch

ap = argparse.ArgumentParser()
ap.add_argument('pt'); ap.add_argument('out')
ap.add_argument('--hidden', type=int, default=256); ap.add_argument('--embed', type=int, default=64)
a = ap.parse_args()
sd = torch.load(a.pt)
V, E, H = 96, a.embed, a.hidden

def q8(t):
    """int8 with the largest shift s such that max|t| * 2^s <= 127."""
    m = t.abs().max().item()
    s = max(0, min(15, math.floor(math.log2(127 / m)))) if m > 0 else 7
    q = torch.clamp(torch.round(t * 2 ** s), -127, 127).to(torch.int8)
    return s, q

out = bytearray(b'SBN1') + struct.pack('<HHH', V, E, H)
for name in ['emb.weight', 'rnn.weight_ih_l0', 'rnn.weight_hh_l0', 'out.weight']:
    s, q = q8(sd[name].float())
    out += struct.pack('<B', s) + bytes(x & 0xff for x in q.flatten().tolist())
    print(f'{name}: shape {tuple(sd[name].shape)}, shift {s}')
for name in ['rnn.bias_ih_l0', 'rnn.bias_hh_l0', 'out.bias']:
    b = torch.round(sd[name].float() * 256).to(torch.int32)
    out += struct.pack(f'<{b.numel()}i', *b.tolist())
sig = [round(4096 / (1 + math.exp(-(i - 2048) / 256))) for i in range(4096)]
tanh = [round(4096 * math.tanh((i - 2048) / 256)) for i in range(4096)]
exp = [max(1, round(2 ** 20 * math.exp(-d / 256))) for d in range(4096)]
for tab in (sig, tanh, exp): out += struct.pack(f'<{len(tab)}i', *tab)
open(a.out, 'wb').write(out)
print(f'wrote {a.out}, {len(out)} bytes')
