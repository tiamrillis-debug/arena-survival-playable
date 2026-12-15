#!/usr/bin/env python3
"""Gera as texturas procedurais do terreno (originais, sem fonte externa).

Todas são periódicas (tileable) porque o ruído é sintetizado no domínio da
frequência. Uso: python3 scripts/generate-terrain-textures.py
Saída: prototype/assets/terrain/*.jpg e *.png
"""
import os
import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), '..', 'prototype', 'assets', 'terrain')
N = 512
rng = np.random.default_rng(20261215)


def spectral(n, beta, fmin=1, fmax=None, aniso=(1.0, 1.0)):
    fy = np.fft.fftfreq(n)[:, None] * n * aniso[0]
    fx = np.fft.fftfreq(n)[None, :] * n * aniso[1]
    f = np.sqrt(fx * fx + fy * fy)
    amp = np.where(f < fmin, 0, 1 / np.maximum(f, 1) ** beta)
    if fmax:
        amp = amp * np.exp(-(f / fmax) ** 2)
    phase = rng.uniform(0, 2 * np.pi, (n, n))
    field = np.real(np.fft.ifft2(amp * np.exp(1j * phase)))
    field -= field.min()
    return field / field.max()


def cells(n, count, radius):
    """Pedrinhas: discos suaves periódicos."""
    out = np.zeros((n, n))
    yy, xx = np.mgrid[0:n, 0:n]
    for _ in range(count):
        cx, cy, r = rng.uniform(0, n), rng.uniform(0, n), rng.uniform(radius * .4, radius)
        dx = np.minimum(abs(xx - cx), n - abs(xx - cx))
        dy = np.minimum(abs(yy - cy), n - abs(yy - cy))
        d = np.sqrt(dx * dx + dy * dy) / r
        out = np.maximum(out, np.clip(1 - d * d, 0, 1) * rng.uniform(.5, 1))
    return out


def colorize(t, stops):
    t = np.clip(t, 0, 1)
    xs = [s[0] for s in stops]
    rgb = np.stack([np.interp(t, xs, [s[1][c] for s in stops]) for c in range(3)], -1)
    return rgb


def save_rgb(name, rgb, quality=88):
    Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).save(os.path.join(OUT, name), quality=quality, optimize=True)


def normal_from_height(h, strength):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.stack([-gx, -gy, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return (n * .5 + .5) * 255


os.makedirs(OUT, exist_ok=True)

# Grama: tufos alongados em várias direções, manchas secas e variação de tom.
blades = sum(spectral(N, 1.1, 40, 220, aniso=(a, 1 / a)) for a in (3.2, .32, 1.7))
blades = (blades - blades.min()) / np.ptp(blades)
patch = spectral(N, 2.4, 1, 18)
dry = np.clip((spectral(N, 2.0, 2, 30) - .55) * 3, 0, 1)
g = blades * .65 + patch * .35
grass = colorize(g, [(0, (34, 46, 22)), (.45, (64, 82, 38)), (.75, (96, 110, 52)), (1, (132, 138, 74))])
grass = grass * (1 - dry[..., None] * .45) + colorize(g, [(0, (70, 62, 36)), (1, (150, 136, 88))]) * dry[..., None] * .45
save_rgb('grass_albedo.jpg', grass)
grass_h = blades * .7 + patch * .3

# Terra batida: grão fino, torrões e pedrinhas.
fine = spectral(N, 1.3, 30, 240)
clods = spectral(N, 1.9, 4, 60)
pebbles = cells(N, 260, 7)
d = fine * .35 + clods * .65
dirt = colorize(d, [(0, (58, 44, 30)), (.5, (98, 78, 54)), (1, (138, 114, 82))])
dirt = dirt * (1 - pebbles[..., None] * .5) + np.array([150, 140, 124]) * pebbles[..., None] * .5
save_rgb('dirt_albedo.jpg', dirt)
dirt_h = clods * .6 + fine * .2 + pebbles * .6

# Rocha: camadas e fissuras (ruído com crista).
ridge = 1 - np.abs(spectral(N, 1.6, 3, 90) * 2 - 1)
strata = spectral(N, 1.8, 2, 40, aniso=(.25, 4))
grain = spectral(N, 1.0, 60, 256)
r = ridge * .45 + strata * .35 + grain * .2
rock = colorize(r, [(0, (54, 52, 48)), (.5, (104, 100, 92)), (.8, (138, 132, 120)), (1, (168, 160, 146))])
save_rgb('rock_albedo.jpg', rock)
rock_h = ridge * .7 + strata * .3

# Areia: grão fino e leves marcas de vento.
ripples = spectral(N, 1.6, 8, 40, aniso=(6, .2))
sgrain = spectral(N, .8, 80, 256)
s = ripples * .15 + sgrain * .85
sand = colorize(s, [(0, (150, 132, 98)), (.5, (186, 168, 130)), (1, (214, 198, 160))])
save_rgb('sand_albedo.jpg', sand)

# Normal de detalhe compartilhada por todas as camadas.
detail_h = grass_h * .4 + dirt_h * .3 + rock_h * .3
save_rgb('detail_normal.jpg', normal_from_height(detail_h, 2.2), quality=92)

# Variação macro: três ruídos de baixa frequência (R, G, B) para quebrar repetição.
M = 256
macro = np.stack([spectral(M, 2.2, 1, 10), spectral(M, 2.0, 2, 16), spectral(M, 1.6, 3, 30)], -1) * 255
Image.fromarray(macro.astype(np.uint8)).save(os.path.join(OUT, 'macro_noise.png'), optimize=True)
print('ok', sorted(os.listdir(OUT)))

# Asfalto gasto: agregado fino, manchas e remendos claros.
agg = spectral(N, .7, 90, 256)
stains = spectral(N, 2.2, 2, 24)
a = agg * .55 + stains * .45
asphalt = colorize(a, [(0, (38, 38, 36)), (.5, (66, 66, 62)), (1, (104, 102, 96))])
save_rgb('asphalt_albedo.jpg', asphalt)
print('asfalto ok')

# Tufo de grama para cartões cruzados (alpha): lâminas finas e curvas,
# base escura e ponta clara, com algumas lâminas secas.
from PIL import ImageDraw
W, H = 256, 256
tuft = Image.new('RGBA', (W * 2, H * 2), (0, 0, 0, 0))
draw = ImageDraw.Draw(tuft)
for i in range(150):
    x0 = rng.normal(W, W * .38)
    height = rng.uniform(.45, .98) * H * 2
    lean = rng.normal(0, .35)
    width = rng.uniform(3, 7)
    dry = rng.random() < .16
    base = np.array((56, 70, 30) if not dry else (110, 96, 58), float)
    tip = np.array((128, 146, 72) if not dry else (184, 168, 112), float)
    shade = rng.uniform(.75, 1.15)
    steps = 12
    pts_l, pts_r = [], []
    for s_ in range(steps + 1):
        t = s_ / steps
        y = H * 2 - t * height
        x = x0 + lean * height * t * t
        w = width * (1 - t) ** .8
        pts_l.append((x - w, y)); pts_r.append((x + w, y))
    for s_ in range(steps):
        t = (s_ + .5) / steps
        col = tuple(int(c) for c in np.clip((base * (1 - t) + tip * t) * shade, 0, 255)) + (255,)
        draw.polygon([pts_l[s_], pts_r[s_], pts_r[s_ + 1], pts_l[s_ + 1]], fill=col)
tuft = tuft.resize((W, H), Image.LANCZOS)
# Sangra a cor para os pixels transparentes, evitando borda escura no mipmap.
arr = np.array(tuft).astype(float)
alpha = arr[..., 3:4] / 255
mean = (arr[..., :3] * alpha).sum((0, 1)) / max(alpha.sum(), 1)
arr[..., :3] = arr[..., :3] * alpha + mean * (1 - alpha)
Image.fromarray(arr.astype(np.uint8), 'RGBA').save(os.path.join(OUT, 'grass_tuft.png'), optimize=True)
print('tufo ok')
