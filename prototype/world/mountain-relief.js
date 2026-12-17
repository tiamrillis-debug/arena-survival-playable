// Geometria-base do relevo em coordenadas lógicas da ilha (metros; norte = +Z).
// As cristas são estreitas; cumes assimétricos e passes mantêm uma silhueta legível
// sem transformar a ilha inteira numa elevação contínua.
export const MOUNTAIN_CHAINS = [
  {
    id: 'serra-do-vigia', category: 'high', seed: 11, width: 320, baseHeight: 54, roughness: .07,
    spine: [[600, 6600], [1300, 7100], [2200, 7450], [3150, 7900], [4100, 8350], [5100, 8450]],
    peaks: [
      {x: 1000, z: 6750, height: 225, rx: 240, rz: 300},
      {x: 1780, z: 7200, height: 290, rx: 270, rz: 330},
      {x: 2650, z: 7700, height: 360, rx: 290, rz: 360},
      {x: 3650, z: 8150, height: 310, rx: 270, rz: 330},
      {x: 4630, z: 8400, height: 255, rx: 250, rz: 310}
    ]
  },
  {
    id: 'crista-norte', category: 'high', seed: 23, width: 310, baseHeight: 60, roughness: .08,
    spine: [[2100, 8850], [3050, 9250], [4200, 9450], [5350, 9250], [6500, 8900], [7400, 8350]],
    peaks: [
      {x: 2200, z: 8880, height: 230, rx: 250, rz: 300},
      {x: 3250, z: 9210, height: 280, rx: 270, rz: 320},
      {x: 4300, z: 9360, height: 340, rx: 295, rz: 345},
      {x: 5350, z: 9140, height: 360, rx: 300, rz: 350},
      {x: 6400, z: 8780, height: 305, rx: 285, rz: 335},
      {x: 7250, z: 8300, height: 235, rx: 250, rz: 300}
    ]
  },
  {
    id: 'serra-do-cedro', category: 'high', seed: 37, width: 335, baseHeight: 56, roughness: .075,
    spine: [[6950, 6400], [7600, 7050], [8200, 7700], [8700, 8350], [9250, 8950], [9700, 9200]],
    peaks: [
      {x: 7100, z: 6500, height: 215, rx: 250, rz: 305},
      {x: 7750, z: 7150, height: 260, rx: 270, rz: 320},
      {x: 8300, z: 7800, height: 305, rx: 285, rz: 345},
      {x: 8830, z: 8460, height: 350, rx: 300, rz: 360},
      {x: 9400, z: 9010, height: 245, rx: 260, rz: 315}
    ]
  },
  {
    id: 'contrafortes-centrais', category: 'intermediate', seed: 47, width: 380, baseHeight: 36, roughness: .065,
    spine: [[500, 4700], [1350, 5100], [2300, 5650], [3250, 6250], [4200, 6800], [5000, 7000]],
    peaks: [
      {x: 900, z: 4850, height: 118, rx: 245, rz: 295},
      {x: 1750, z: 5400, height: 160, rx: 275, rz: 320},
      {x: 2700, z: 5950, height: 205, rx: 295, rz: 340},
      {x: 3650, z: 6500, height: 185, rx: 285, rz: 330},
      {x: 4550, z: 6900, height: 145, rx: 265, rz: 305}
    ]
  },
  {
    id: 'colinas-do-leste', category: 'rocky-outcrops', seed: 59, width: 300, baseHeight: 22, roughness: .09,
    spine: [[7600, 3900], [8200, 4400], [8750, 5000], [9300, 5600]],
    peaks: [
      {x: 7700, z: 3950, height: 82, rx: 220, rz: 260},
      {x: 8250, z: 4450, height: 105, rx: 240, rz: 275},
      {x: 8800, z: 5000, height: 118, rx: 250, rz: 290},
      {x: 9300, z: 5550, height: 92, rx: 225, rz: 265}
    ]
  },
  {
    id: 'colinas-da-ilha-sul', category: 'intermediate', seed: 71, width: 305, baseHeight: 15, roughness: .07,
    spine: [[3000, 800], [3600, 950], [4600, 1080], [5700, 1050], [6700, 800]],
    peaks: [
      {x: 3050, z: 820, height: 66, rx: 235, rz: 225},
      {x: 3650, z: 930, height: 84, rx: 255, rz: 240},
      {x: 4700, z: 1030, height: 80, rx: 255, rz: 240},
      {x: 5750, z: 1000, height: 76, rx: 245, rz: 235},
      {x: 6550, z: 820, height: 62, rx: 225, rz: 220}
    ]
  }
];

// Elevações de grande escala: formam maciços/planaltos largos que definem a
// paisagem inteira. As cristas e cimos abaixo acrescentam detalhe sobre essas
// massas, em vez de serem a única fonte de relevo.
export const BROAD_UPLANDS = [
  {id: 'maciço-da-serra-do-vigia', x: 3150, z: 7600, rx: 1900, rz: 1650, height: 112, seed: 13},
  {id: 'planalto-dos-contrafortes', x: 6500, z: 5050, rx: 2050, rz: 1650, height: 86, seed: 29},
  {id: 'colinas-da-ilha-meridional', x: 5250, z: 820, rx: 2050, rz: 690, height: 54, seed: 41},
  {id: 'dorso-da-ilha-do-sudeste', x: 8750, z: 1620, rx: 1250, rz: 850, height: 76, seed: 53}
];

// Passes deliberados entre cristas: preservam rotas naturais e recortam vales
// profundos sem abrir mão de picos altos nas formações principais.
export const MOUNTAIN_PASSES = [
  {id: 'corredor-central-de-varzea', x: 6100, z: 7550, radius: 520, strength: .68},
  {id: 'colo-dos-contrafortes', x: 3150, z: 6500, radius: 360, strength: .56},
  {id: 'vale-das-colinas-do-leste', x: 7700, z: 5600, radius: 420, strength: .62}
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
  {id: 'reservatorio-limoeiro', x: 6000, z: 450, radius: 400, strength: .8},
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

export function mountainLowlandFactorAt(x, z) {
  let factor = 1;
  for (const zone of MOUNTAIN_LOWLANDS) {
    const distance = Math.hypot(x - zone.x, z - zone.z);
    const protectedCore = 1 - smoothstep(zone.radius * .58, zone.radius, distance);
    factor *= 1 - zone.strength * protectedCore;
  }
  return factor;
}

function passFactor(x, z) {
  let factor = 1;
  for (const pass of MOUNTAIN_PASSES) {
    const distance = Math.hypot(x - pass.x, z - pass.z);
    const corridor = 1 - smoothstep(pass.radius * .45, pass.radius, distance);
    factor *= 1 - pass.strength * corridor;
  }
  return factor;
}

/** Returns the mountain-and-hill elevation contribution in meters. */
export function mountainHeightAt(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z) || x < 0 || x > 10000 || z < 0 || z > 10000) return 0;
  const clearing = mountainLowlandFactorAt(x, z);
  let highest = 0;
  for (const mass of BROAD_UPLANDS) {
    const nx = (x - mass.x) / mass.rx, nz = (z - mass.z) / mass.rz;
    const theta = Math.atan2(nz, nx), phase = mass.seed * .31;
    const warp = 1 + .09 * Math.sin(3 * theta + phase) + .045 * Math.sin(5 * theta - phase * .7);
    const r2 = (nx * nx + nz * nz) / (warp * warp);
    const broadBase = Math.exp(-.5 * r2 / 2.6) * .42;
    const raisedCore = Math.exp(-.5 * r2) * .58;
    const rolling = 1 + .045 * Math.sin(x * .0028 + z * .0017 + phase) + .025 * Math.cos(z * .0031 - x * .0019);
    highest = Math.max(highest, mass.height * (broadBase + raisedCore) * rolling);
  }
  for (const chain of MOUNTAIN_CHAINS) {
    const distance = distanceToPolyline(x, z, chain.spine);
    const phase = chain.seed * .37;
    const ridgeWaves = .55 * Math.sin((x + chain.seed * 19) * .012 + z * .006 + phase) + .45 * Math.cos((z - chain.seed * 13) * .015 - x * .004 - phase * .7);
    const ridge = chain.baseHeight * Math.exp(-.5 * (distance / chain.width) ** 2) * (1 + chain.roughness * ridgeWaves);
    let peak = 0;
    for (const summit of chain.peaks) {
      const nx = (x - summit.x) / summit.rx, nz = (z - summit.z) / summit.rz;
      const theta = Math.atan2(nz, nx), summitPhase = summit.x * .0021 - summit.z * .0013;
      const warpedRadius = Math.hypot(nx, nz) * (1 + .14 * Math.sin(3 * theta + summitPhase) + .075 * Math.sin(5 * theta - summitPhase * .7) + .035 * Math.sin(7 * theta + summitPhase * 1.3));
      // Núcleo arredondado com flancos fortes; dois ombros laterais quebram o
      // perfil radial perfeito e formam contrafortes/afloramentos secundários.
      const profile = Math.exp(-1.7 * Math.pow(Math.max(0, warpedRadius), 1.35));
      const localVariation = 1 + .04 * Math.sin(x * .015 + z * .011 + summitPhase) + .025 * Math.sin(x * .027 - z * .019 - summitPhase);
      const spurX = nx * Math.cos(summitPhase) + nz * Math.sin(summitPhase);
      const spurZ = -nx * Math.sin(summitPhase) + nz * Math.cos(summitPhase);
      const spurA = .30 * Math.exp(-.5 * (((spurX - .72) / .44) ** 2 + ((spurZ + .28) / .56) ** 2));
      const spurB = .23 * Math.exp(-.5 * (((spurX + .55) / .5) ** 2 + ((spurZ - .42) / .5) ** 2));
      peak = Math.max(peak, summit.height * profile * localVariation, summit.height * spurA * localVariation, summit.height * spurB * localVariation);
    }
    highest = Math.max(highest, ridge + peak);
  }
  return highest * passFactor(x, z) * clearing;
}
