// Geometria-base do relevo em coordenadas lógicas da ilha (metros; norte = +Z).
// As cristas são formas largas e contínuas. Os picos variam sua silhueta sem ruído
// aleatório, e as zonas baixas protegem assentamentos, pista e áreas de construção.
export const MOUNTAIN_CHAINS = [
  {
    id: 'serra-do-vigia',
    width: 560,
    baseHeight: 58,
    spine: [[600, 6600], [1300, 7100], [2200, 7450], [3150, 7900], [4100, 8350], [5100, 8450]],
    peaks: [
      {x: 1000, z: 6750, height: 112, rx: 370, rz: 430},
      {x: 1780, z: 7200, height: 158, rx: 430, rz: 500},
      {x: 2650, z: 7700, height: 205, rx: 470, rz: 520},
      {x: 3650, z: 8150, height: 162, rx: 430, rz: 470},
      {x: 4630, z: 8400, height: 138, rx: 430, rz: 480}
    ]
  },
  {
    id: 'crista-norte',
    width: 540,
    baseHeight: 48,
    spine: [[2100, 8850], [3050, 9250], [4200, 9450], [5350, 9250], [6500, 8900], [7400, 8350]],
    peaks: [
      {x: 2200, z: 8880, height: 112, rx: 390, rz: 440},
      {x: 3250, z: 9210, height: 150, rx: 430, rz: 470},
      {x: 4300, z: 9360, height: 190, rx: 470, rz: 490},
      {x: 5350, z: 9140, height: 164, rx: 450, rz: 470},
      {x: 6400, z: 8780, height: 150, rx: 440, rz: 480},
      {x: 7250, z: 8300, height: 112, rx: 390, rz: 430}
    ]
  },
  {
    id: 'serra-do-cedro',
    width: 590,
    baseHeight: 54,
    spine: [[6950, 6400], [7600, 7050], [8200, 7700], [8700, 8350], [9250, 8950], [9700, 9200]],
    peaks: [
      {x: 7100, z: 6500, height: 112, rx: 400, rz: 450},
      {x: 7750, z: 7150, height: 138, rx: 430, rz: 490},
      {x: 8300, z: 7800, height: 160, rx: 450, rz: 500},
      {x: 8830, z: 8460, height: 190, rx: 460, rz: 520},
      {x: 9400, z: 9010, height: 142, rx: 420, rz: 470}
    ]
  },
  {
    id: 'contrafortes-centrais',
    width: 660,
    baseHeight: 38,
    spine: [[500, 4700], [1350, 5100], [2300, 5650], [3250, 6250], [4200, 6800], [5000, 7000]],
    peaks: [
      {x: 900, z: 4850, height: 76, rx: 380, rz: 430},
      {x: 1750, z: 5400, height: 108, rx: 430, rz: 480},
      {x: 2700, z: 5950, height: 132, rx: 460, rz: 500},
      {x: 3650, z: 6500, height: 116, rx: 430, rz: 470},
      {x: 4550, z: 6900, height: 98, rx: 410, rz: 450}
    ]
  },
  {
    id: 'colinas-do-leste',
    width: 500,
    baseHeight: 24,
    spine: [[7600, 3900], [8200, 4400], [8750, 5000], [9300, 5600]],
    peaks: [
      {x: 7700, z: 3950, height: 58, rx: 350, rz: 390},
      {x: 8250, z: 4450, height: 72, rx: 370, rz: 410},
      {x: 8800, z: 5000, height: 78, rx: 390, rz: 430},
      {x: 9300, z: 5550, height: 64, rx: 350, rz: 400}
    ]
  },
  {
    id: 'colinas-da-ilha-sul',
    width: 520,
    baseHeight: 18,
    spine: [[3400, 2250], [4400, 2450], [5600, 2550], [6800, 2550], [7700, 2200]],
    peaks: [
      {x: 3600, z: 2200, height: 46, rx: 380, rz: 360},
      {x: 4550, z: 2350, height: 58, rx: 420, rz: 380},
      {x: 5700, z: 2450, height: 54, rx: 420, rz: 380},
      {x: 6800, z: 2500, height: 50, rx: 400, rz: 370},
      {x: 7550, z: 2250, height: 42, rx: 370, rz: 350}
    ]
  }
];

// Zonas de assentamento, infraestrutura e agricultura que não devem virar encostas.
export const MOUNTAIN_LOWLANDS = [
  {id: 'porto-das-conchas', x: 1500, z: 1200, radius: 460, strength: .92},
  {id: 'vila-do-farol', x: 1700, z: 8500, radius: 470, strength: .9},
  {id: 'campo-dourado', x: 2300, z: 4200, radius: 520, strength: .9},
  {id: 'santa-aurora', x: 4700, z: 5600, radius: 560, strength: .94},
  {id: 'ponte-velha', x: 5100, z: 3900, radius: 360, strength: .82},
  {id: 'patio-ferroviario', x: 6800, z: 5700, radius: 450, strength: .88},
  {id: 'aeroporto-da-enseada', x: 8300, z: 6500, radius: 680, strength: .98},
  {id: 'estacao-verde', x: 7900, z: 2600, radius: 430, strength: .85},
  {id: 'reservatorio-limoeiro', x: 6800, z: 1500, radius: 400, strength: .8},
  {id: 'pedreira-norte', x: 4200, z: 8500, radius: 320, strength: .68}
];

const smoothstep = (a, b, value) => {
  const t = Math.max(0, Math.min(1, (value - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function distanceToPolyline(x, z, points) {
  let best = Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, az] = points[i], [bx, bz] = points[i + 1];
    const vx = bx - ax, vz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1)));
    best = Math.min(best, Math.hypot(x - ax - vx * t, z - az - vz * t));
  }
  return best;
}

function lowlandFactor(x, z) {
  let factor = 1;
  for (const zone of MOUNTAIN_LOWLANDS) {
    const distance = Math.hypot(x - zone.x, z - zone.z);
    const protectedCore = 1 - smoothstep(zone.radius * .58, zone.radius, distance);
    factor *= 1 - zone.strength * protectedCore;
  }
  return factor;
}

/** Returns the mountain-and-hill elevation contribution in meters. */
export function mountainHeightAt(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z) || x < 0 || x > 10000 || z < 0 || z > 10000) return 0;
  const clearing = lowlandFactor(x, z);
  let highest = 0;
  for (const chain of MOUNTAIN_CHAINS) {
    const distance = distanceToPolyline(x, z, chain.spine);
    const ridge = chain.baseHeight * Math.exp(-.5 * (distance / chain.width) ** 2);
    let peak = 0;
    for (const summit of chain.peaks) {
      const nx = (x - summit.x) / summit.rx, nz = (z - summit.z) / summit.rz;
      peak = Math.max(peak, summit.height * Math.exp(-.5 * (nx * nx + nz * nz)));
    }
    highest = Math.max(highest, (ridge + peak) * clearing);
  }
  return highest;
}
