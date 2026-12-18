# Gera a textura própria de tecido (trama de lona/sarja) para estofados, cobertores,
# cortinas e tapetes: tecido_{diff,nor,arm}.jpg, 512 px, repetível (sem emendas).
# A cor vem da cor de vértice do móvel; a textura é clara e quase neutra.
# Uso: python3 textura_tecido.py <pasta de texturas>
import sys, os
import numpy as np
from PIL import Image

N = 512
dest = sys.argv[1] if len(sys.argv) > 1 else '.'
rng = np.random.default_rng(7)
y, x = np.mgrid[0:N, 0:N].astype(np.float32)


def ruido(oitavas, base):
    """Ruído de valor repetível (soma de oitavas)."""
    out = np.zeros((N, N), np.float32)
    amp, tot = 1.0, 0.0
    for o in range(oitavas):
        g = base * 2 ** o
        grade = rng.random((g, g)).astype(np.float32)
        gx, gy = x * g / N, y * g / N
        x0, y0 = np.floor(gx).astype(int), np.floor(gy).astype(int)
        fx, fy = gx - x0, gy - y0
        fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
        a = grade[y0 % g, x0 % g]; b = grade[y0 % g, (x0 + 1) % g]
        c = grade[(y0 + 1) % g, x0 % g]; d = grade[(y0 + 1) % g, (x0 + 1) % g]
        out += amp * ((a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy)
        tot += amp
        amp *= .5
    return out / tot


# trama: 128 fios por repetição nos dois sentidos, sarja (diagonal)
F = 64
u, v = x * F / N, y * F / N
fio_u = .5 + .5 * np.cos(2 * np.pi * u)
fio_v = .5 + .5 * np.cos(2 * np.pi * v)
cel = (np.floor(u) + np.floor(v)) % 4
por_cima = (cel < 2)
altura = np.where(por_cima, fio_v * (.6 + .4 * np.sin(np.pi * (u % 1))), fio_u * (.6 + .4 * np.sin(np.pi * (v % 1))))
manchas = ruido(5, 4)
fiapos = ruido(3, 64)
altura = altura * .8 + fiapos * .2

cor = .78 + .1 * altura - .14 * (manchas - .5) - .05 * (fiapos - .5)
cor = np.clip(cor, 0, 1)
diff = np.stack([cor * .98, cor * .96, cor * .93], -1)

# normal a partir da altura (diferenças com vizinhos, repetível)
k = 2.2
dx = (np.roll(altura, -1, 1) - np.roll(altura, 1, 1)) * k
dy = (np.roll(altura, -1, 0) - np.roll(altura, 1, 0)) * k
nz = np.ones_like(dx)
n = np.stack([-dx, dy, nz], -1)
n /= np.linalg.norm(n, axis=-1, keepdims=True)
nor = n * .5 + .5

ao = np.clip(.75 + .25 * altura, 0, 1)
rough = np.clip(.88 + .08 * (fiapos - .5), 0, 1)
arm = np.stack([ao, rough, np.zeros_like(ao)], -1)

os.makedirs(dest, exist_ok=True)
for nome, img in (('diff', diff), ('nor', nor), ('arm', arm)):
    Image.fromarray((img * 255).astype(np.uint8)).save(os.path.join(dest, f'tecido_{nome}.jpg'), quality=88)
print('ok', dest)
