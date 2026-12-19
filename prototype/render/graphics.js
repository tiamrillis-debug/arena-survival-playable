import * as THREE from 'three';
import {Sky} from 'three/addons/objects/Sky.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {Pass} from 'three/addons/postprocessing/Pass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {FXAAShader} from 'three/addons/shaders/FXAAShader.js';

// Etapa 1 do plano gráfico: céu físico, luz ambiente (IBL), neblina com
// perspectiva aérea, sombra que acompanha o jogador e pós-processamento.
// Tudo é escalonado por três presets para caber no orçamento do celular.

export const QUALITY_PRESETS = Object.freeze({
  low: {label: 'BAIXO', pixelRatio: {training: .75, map: .7}, shadows: false, shadowMapSize: 512, shadowRadius: 0, post: false, msaa: 0, fxaa: false, bloom: false, envMap: true},
  medium: {label: 'MÉDIO', pixelRatio: {training: 1.25, map: 1}, shadows: true, shadowMapSize: 1024, shadowRadius: 38, post: true, msaa: 0, fxaa: true, bloom: false, envMap: true},
  high: {label: 'ALTO', pixelRatio: {training: 1.65, map: 1.35}, shadows: true, shadowMapSize: 2048, shadowRadius: 60, post: true, msaa: 4, fxaa: false, bloom: true, envMap: true}
});
export const QUALITY_ORDER = ['auto', 'low', 'medium', 'high'];

// Ciclo de dia e noite do mapa: o jogador mora no servidor, então a hora corre.
// Um dia inteiro dura DAY_MINUTES minutos reais; o sol nasce às 6h no leste,
// passa ao sul ao meio-dia e se põe às 18h no oeste.
export const DAY_MINUTES = 48;
const DEFAULT_HOUR = 9;
const SUN_MAX_ELEVATION = 62;
// A luz e o céu são refeitos quando o sol anda mais que isto (graus).
const SKY_REFRESH_DEGREES = 2.5;
const SKY_GAIN = .52;
const NIGHT_FOG_COLOR = 0x080b12;
// Cor provisória até a amostragem do horizonte do céu, feita no primeiro uso do mapa.
const MAP_FOG_COLOR = 0xb3c3c6;
const MAP_FOG_DENSITY = .00045;

// Correção de cor original: contraste, saturação, lift/gain e vinheta.
const GradeShader = {
  name: 'ArenaGradeShader',
  uniforms: {
    tDiffuse: {value: null},
    uContrast: {value: 1.06},
    uSaturation: {value: 1.04},
    uLift: {value: new THREE.Vector3(0, 0, 0)},
    uGain: {value: new THREE.Vector3(1, 1, 1)},
    uVignette: {value: .26}
  },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform float uContrast,uSaturation,uVignette;uniform vec3 uLift,uGain;varying vec2 vUv;
    void main(){vec4 c=texture2D(tDiffuse,vUv);vec3 col=c.rgb;
      col=col*uGain+uLift*(1.0-col);
      float l=dot(col,vec3(.2126,.7152,.0722));col=mix(vec3(l),col,uSaturation);
      col=(col-.5)*uContrast+.5;
      vec2 d=vUv-.5;float v=1.0-uVignette*smoothstep(.18,.62,dot(d,d)*1.6);col*=v;
      gl_FragColor=vec4(clamp(col,0.0,1.0),c.a);}`
};

const GRADES = {
  training: {contrast: 1.08, saturation: .96, lift: [.012, .012, .02], gain: [1.02, 1, .97], vignette: .32},
  map: {contrast: 1.07, saturation: .94, lift: [.008, .01, .018], gain: [1.03, 1.01, .97], vignette: .22},
  // Noite: menos saturação, sombras azuladas e vinheta mais forte.
  night: {contrast: 1.06, saturation: .55, lift: [.002, .005, .012], gain: [.86, .94, 1.1], vignette: .4}
};
const blendGrade = (a, b, t) => ({
  contrast: a.contrast + (b.contrast - a.contrast) * t, saturation: a.saturation + (b.saturation - a.saturation) * t,
  lift: a.lift.map((v, i) => v + (b.lift[i] - v) * t), gain: a.gain.map((v, i) => v + (b.gain[i] - v) * t),
  vignette: a.vignette + (b.vignette - a.vignette) * t
});

// O shader do céu é calibrado para exposição 0,5; este ganho mantém o céu
// coerente com a exposição 1,0 usada no resto da cena.
function addSkyGain(material, gain) {
  material.uniforms.skyGain = {value: gain};
  material.fragmentShader = material.fragmentShader
    .replace('uniform vec3 up;', 'uniform vec3 up;\nuniform float skyGain;')
    .replace('gl_FragColor = vec4( retColor, 1.0 );', 'gl_FragColor = vec4( retColor * skyGain, 1.0 );');
  material.needsUpdate = true;
}

export function resolveQuality(mode) {
  if (mode && mode !== 'auto' && QUALITY_PRESETS[mode]) return mode;
  const coarse = matchMedia('(pointer:coarse)').matches;
  // No celular o AUTO fica no BAIXO (era o preset efetivo do padrao) e so
  // ajusta a resolucao interna; RAM/nucleos nao medem a GPU do aparelho.
  // Quem quiser mais qualidade escolhe MEDIO/ALTO explicitamente no botao.
  if (coarse) return 'low';
  return 'high';
}

export function createGraphics({renderer, scene, camera, sun, hemi}) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  // Com pós-processamento há várias passadas por quadro; o painel F3 soma todas.
  renderer.info.autoReset = false;
  const trainingLight = {
    sunColor: sun.color.clone(), sunIntensity: sun.intensity, sunPosition: sun.position.clone(),
    hemiSky: hemi.color.clone(), hemiGround: hemi.groundColor.clone(), hemiIntensity: hemi.intensity,
    shadow: {left: sun.shadow.camera.left, right: sun.shadow.camera.right, top: sun.shadow.camera.top, bottom: sun.shadow.camera.bottom, near: sun.shadow.camera.near, far: sun.shadow.camera.far}
  };

  // Céu físico: segue a câmera e fica dentro do plano distante (3200 m).
  const sky = new Sky();
  sky.name = 'céu físico';
  sky.scale.setScalar(3000);
  sky.frustumCulled = false;
  sky.visible = false;
  const skyUniforms = sky.material.uniforms;
  skyUniforms.turbidity.value = 3.4;
  skyUniforms.rayleigh.value = 1.7;
  skyUniforms.mieCoefficient.value = .004;
  skyUniforms.mieDirectionalG.value = .8;
  addSkyGain(sky.material, SKY_GAIN);
  // Hora do dia (0-24) e direção do sol para essa hora.
  let hour = DEFAULT_HOUR, daySpeed = 1, lastTick = performance.now(), lastSkyHour = null;
  const sunDirection = new THREE.Vector3();
  const sunAngles = h => {
    const dayPhase = ((h - 6) / 12) * Math.PI; // 0 no nascer, π no pôr
    return {elevation: SUN_MAX_ELEVATION * Math.sin(dayPhase), azimuth: 90 - ((h - 6) / 12) * 180};
  };
  const directionFor = (h, target) => {
    const {elevation, azimuth} = sunAngles(h);
    return target.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - elevation), THREE.MathUtils.degToRad(azimuth));
  };
  directionFor(hour, sunDirection);
  skyUniforms.sunPosition.value.copy(sunDirection);
  scene.add(sky);

  // Estrelas: só aparecem à noite; acompanham a câmera como o céu.
  const stars = (() => {
    const count = 1400, positions = new Float32Array(count * 3), v = new THREE.Vector3();
    let seed = 7; const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < count; i++) {
      v.set(rand() * 2 - 1, rand() * .95 + .05, rand() * 2 - 1).normalize().multiplyScalar(2600);
      positions.set([v.x, v.y, v.z], i * 3);
    }
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const points = new THREE.Points(geometry, new THREE.PointsMaterial({color: 0xdfe8ff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false}));
    points.name = 'estrelas'; points.frustumCulled = false; points.visible = false;
    return points;
  })();
  scene.add(stars);

  let mapEnv = null, roomEnv = null;
  const mapEnvironment = (rebuild = false) => {
    if (mapEnv && !rebuild) return mapEnv;
    if (mapEnv) { mapEnv.dispose(); mapEnv = null; }
    const envScene = new THREE.Scene(), envSky = new Sky();
    envSky.scale.setScalar(100);
    addSkyGain(envSky.material, skyUniforms.skyGain.value);
    for (const key of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG']) envSky.material.uniforms[key].value = skyUniforms[key].value;
    envSky.material.uniforms.sunPosition.value.copy(sunDirection);
    envScene.add(envSky);
    // Chão neutro para que a metade inferior do ambiente não reflita céu.
    const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 24), new THREE.MeshBasicMaterial({color: new THREE.Color(0x46503a).multiplyScalar(Math.max(.06, skyUniforms.skyGain.value / SKY_GAIN))}));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -2; envScene.add(ground);
    mapEnv = pmrem.fromScene(envScene, .02, .1, 200).texture;
    envSky.geometry.dispose(); envSky.material.dispose(); ground.geometry.dispose(); ground.material.dispose();
    return mapEnv;
  };
  // Amostra a cor do céu logo acima do horizonte, longe do sol, para a neblina
  // se fundir ao céu sem faixa visível.
  let horizonColor = null;
  const sampleHorizon = (rebuild = false) => {
    if (horizonColor && !rebuild) return horizonColor;
    const target = new THREE.WebGLRenderTarget(8, 8);
    const probeScene = new THREE.Scene(), probeSky = new Sky(), probeCam = new THREE.PerspectiveCamera(10, 1, .1, 1000);
    addSkyGain(probeSky.material, SKY_GAIN);
    for (const key of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG']) probeSky.material.uniforms[key].value = skyUniforms[key].value;
    probeSky.material.uniforms.sunPosition.value.copy(sunDirection);
    probeSky.scale.setScalar(500); probeScene.add(probeSky);
    const sum = new THREE.Vector3(), pixel = new Uint8Array(4), previousTarget = renderer.getRenderTarget(), previousToneMapping = renderer.toneMapping;
    let count = 0;
    renderer.toneMapping = THREE.NoToneMapping;
    for (const offset of [90, 135, 180, 225, 270]) {
      const azimuth = THREE.MathUtils.degToRad(sunAngles(hour).azimuth + offset);
      probeCam.lookAt(new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(87), azimuth));
      renderer.setRenderTarget(target); renderer.render(probeScene, probeCam);
      renderer.readRenderTargetPixels(target, 4, 4, 1, 1, pixel);
      if (pixel[0] + pixel[1] + pixel[2] > 30) { sum.x += pixel[0] / 255; sum.y += pixel[1] / 255; sum.z += pixel[2] / 255; count++; }
    }
    renderer.setRenderTarget(previousTarget); renderer.toneMapping = previousToneMapping;
    target.dispose(); probeSky.geometry.dispose(); probeSky.material.dispose();
    horizonColor = count ? new THREE.Color(sum.x / count, sum.y / count, sum.z / count) : new THREE.Color(NIGHT_FOG_COLOR);
    return horizonColor;
  };
  const roomEnvironment = () => roomEnv || (roomEnv = pmrem.fromScene(new RoomEnvironment(renderer), .04).texture);

  let quality = 'medium', preset = QUALITY_PRESETS.medium, mode = 'training';
  let adaptiveScale = 1, slowFrames = 0, fastFrames = 0, lastShadowX = NaN, lastShadowY = NaN, lastShadowZ = NaN, lastShadowHour = NaN;
  let composer = null, gradePass = null, fxaaPass = null, bloomPass = null;
  // Cena por cima do mundo (mãos e arma em primeira pessoa): depth limpo, FOV próprio.
  let overlay = null;
  const renderOverlay = () => {
    if (!overlay || overlay.visible === false) return;
    overlay.beforeRender?.();
    const autoClear = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate;
    renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
    renderer.clearDepth();
    renderer.render(overlay.scene, overlay.camera);
    renderer.autoClear = autoClear; renderer.shadowMap.autoUpdate = shadows;
  };
  class OverlayPass extends Pass {
    constructor() { super(); this.needsSwap = false; }
    render(r, writeBuffer, readBuffer) { r.setRenderTarget(this.renderToScreen ? null : readBuffer); renderOverlay(); }
  }
  const snap = new THREE.Vector3(), lightOffset = new THREE.Vector3(), lightDirection = new THREE.Vector3(0, 1, 0);

  const disposeComposer = () => {
    if (!composer) return;
    composer.renderTarget1.dispose(); composer.renderTarget2.dispose();
    for (const pass of composer.passes) pass.dispose?.();
    composer = gradePass = fxaaPass = bloomPass = null;
  };

  const buildComposer = () => {
    disposeComposer();
    if (!preset.post) return;
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const target = new THREE.WebGLRenderTarget(size.x, size.y, {type: THREE.HalfFloatType, samples: preset.msaa});
    composer = new EffectComposer(renderer, target);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new OverlayPass());
    if (preset.bloom) {
      bloomPass = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), .16, .45, .92);
      composer.addPass(bloomPass);
    }
    composer.addPass(new OutputPass());
    gradePass = new ShaderPass(GradeShader);
    composer.addPass(gradePass);
    if (preset.fxaa) { fxaaPass = new ShaderPass(FXAAShader); composer.addPass(fxaaPass); }
    applyGrade();
    resize();
  };

  const applyGrade = () => {
    if (!gradePass) return;
    const g = mode === 'training' ? GRADES.training : blendGrade(GRADES.map, GRADES.night, nightFactor), u = gradePass.uniforms;
    u.uContrast.value = g.contrast; u.uSaturation.value = g.saturation; u.uLift.value.set(...g.lift); u.uGain.value.set(...g.gain); u.uVignette.value = g.vignette;
  };

  const applyShadowFrustum = () => {
    const cam = sun.shadow.camera;
    if (mode === 'training') Object.assign(cam, trainingLight.shadow);
    else { const r = preset.shadowRadius || 40; cam.left = -r; cam.right = r; cam.top = r; cam.bottom = -r; cam.near = 1; cam.far = 600; }
    cam.updateProjectionMatrix();
    if (sun.shadow.mapSize.x !== preset.shadowMapSize) {
      sun.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
      sun.shadow.map?.dispose(); sun.shadow.map = null;
    }
    sun.shadow.bias = mode === 'training' ? -.0004 : -.0006;
    sun.shadow.normalBias = mode === 'training' ? .02 : .06;
  };

  const applyEnvIntensity = () => {
    const intensity = mode === 'training' ? .32 : .08 + .77 * (1 - nightFactor);
    scene.traverse(object => {
      const list = Array.isArray(object.material) ? object.material : object.material ? [object.material] : [];
      // Superfícies muito ásperas (terreno, reboco) refletem pouco o ambiente.
      for (const material of list) if (material.isMeshStandardMaterial && material.userData.keepEnvIntensity !== true) material.envMapIntensity = intensity * (material.roughness > .85 ? .55 : 1);
    });
  };

  // Luz do mapa para a hora atual. A luz direta muda a cada quadro (barato);
  // céu do ambiente (IBL) e cor da neblina só quando o sol anda o bastante.
  const moonDirection = new THREE.Vector3(), daySun = new THREE.Color(0xffeed6), lowSun = new THREE.Color(0xff9a52), moonColor = new THREE.Color(0x8aa4d6);
  const dayHemiSky = new THREE.Color(0xc4d6e4), dayHemiGround = new THREE.Color(0x4d4a39), nightHemiSky = new THREE.Color(0x1c2840), nightHemiGround = new THREE.Color(0x07090a);
  const fogTarget = new THREE.Color(), nightFog = new THREE.Color(NIGHT_FOG_COLOR);
  let nightFactor = 0, mapFogDensity = MAP_FOG_DENSITY, lastEnvNightFactor = -1;
  // Mapas menores (o do Blender) usam neblina mais densa para esconder a borda e poupar o celular.
  function setMapFogDensity(value) { mapFogDensity = Number(value) > 0 ? Number(value) : MAP_FOG_DENSITY; if (mode === 'map' && scene.fog?.isFogExp2) scene.fog.density = mapFogDensity; }
  function applyDayNight(force) {
    directionFor(hour, sunDirection);
    skyUniforms.sunPosition.value.copy(sunDirection);
    const elevation = sunAngles(hour).elevation;
    const day = THREE.MathUtils.smoothstep(elevation, -6, 10);       // 0 noite, 1 dia
    const golden = 1 - THREE.MathUtils.smoothstep(elevation, 4, 24); // luz alaranjada perto do horizonte
    nightFactor = 1 - day;
    if (force || Math.abs(nightFactor - lastEnvNightFactor) >= .05) { lastEnvNightFactor = nightFactor; applyEnvIntensity(); }
    // Sol de dia; lua (oposta ao sol, um pouco mais alta) à noite.
    moonDirection.copy(sunDirection).negate(); moonDirection.y = Math.max(.35, moonDirection.y); moonDirection.normalize();
    const useSun = elevation > -3;
    lightDirection.copy(useSun ? sunDirection : moonDirection);
    if (useSun) { sun.color.copy(daySun).lerp(lowSun, golden * .85); sun.intensity = 2.8 * THREE.MathUtils.smoothstep(elevation, -3, 8); }
    else { sun.color.copy(moonColor); sun.intensity = .025 * THREE.MathUtils.smoothstep(-elevation, 3, 12); }
    hemi.color.copy(nightHemiSky).lerp(dayHemiSky, day); hemi.groundColor.copy(nightHemiGround).lerp(dayHemiGround, day);
    // Noite escura de verdade: só a lua fraca e o céu quase sem luz; a lanterna passa a fazer diferença.
    hemi.intensity = .015 + .765 * day;
    renderer.toneMappingExposure = 1 - .78 * nightFactor;
    // O céu físico ainda brilha avermelhado com o sol abaixo do horizonte; à noite ele quase apaga.
    skyUniforms.skyGain.value = SKY_GAIN * (1 - .95 * THREE.MathUtils.smoothstep(nightFactor, .15, .95));
    stars.visible = nightFactor > .05; stars.material.opacity = nightFactor * .9;
    if (force || lastSkyHour === null || Math.abs(sunAngleDelta(hour, lastSkyHour)) > SKY_REFRESH_DEGREES) {
      lastSkyHour = hour;
      if (preset.envMap) scene.environment = mapEnvironment(true);
      try { fogTarget.copy(sampleHorizon(true)); } catch (error) { fogTarget.set(MAP_FOG_COLOR); }
      // À noite o horizonte amostrado fica preto; a neblina vira um azul-escuro.
      fogTarget.lerp(nightFog, THREE.MathUtils.smoothstep(nightFactor, .3, .9));
      if (scene.fog) { if (force) scene.fog.color.copy(fogTarget); }
      applyGrade();
    }
    // A cor da neblina chega aos poucos para não piscar a cada troca do céu.
    if (scene.fog && !force) scene.fog.color.lerp(fogTarget, .02);
  }
  const sunAngleDelta = (a, b) => ((a - b + 36) % 24 - 12) * 15; // graus de rotação do sol entre duas horas

  function setTimeOfDay(value) { hour = ((Number(value) % 24) + 24) % 24; if (mode === 'map') applyDayNight(true); }
  const clockLabel = () => `${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.floor((hour % 1) * 60)).padStart(2, '0')}`;

  function setMode(nextMode) {
    mode = nextMode === 'build' ? 'map' : nextMode === 'map' ? 'map' : 'training';
    const outdoor = mode === 'map';
    sky.visible = outdoor;
    if (outdoor) {
      scene.background = null;
      scene.fog = new THREE.FogExp2(new THREE.Color(MAP_FOG_COLOR), mapFogDensity);
      applyDayNight(true);
    } else {
      scene.environment = preset.envMap ? roomEnvironment() : null;
      sun.color.copy(trainingLight.sunColor); sun.intensity = trainingLight.sunIntensity; sun.position.copy(trainingLight.sunPosition);
      sun.target.position.set(0, 0, 0); sun.target.updateMatrixWorld();
      hemi.color.copy(trainingLight.hemiSky); hemi.groundColor.copy(trainingLight.hemiGround); hemi.intensity = trainingLight.hemiIntensity;
      renderer.toneMappingExposure = 1.15;
    }
    applyShadowFrustum();
    renderer.shadowMap.needsUpdate = true;
    applyEnvIntensity();
    applyGrade();
    applyResolution();
  }

  function setQuality(requested) {
    quality = QUALITY_ORDER.includes(requested) ? requested : 'auto';
    preset = QUALITY_PRESETS[resolveQuality(quality)];
    renderer.shadowMap.enabled = preset.shadows;
    // Sombra sob demanda: so redesenha quando a camera da sombra se move (update()).
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    sun.castShadow = preset.shadows;
    scene.traverse(object => { if (object.material) { const list = Array.isArray(object.material) ? object.material : [object.material]; list.forEach(m => { m.needsUpdate = true; }); } });
    applyShadowFrustum();
    if (scene.environment) scene.environment = preset.envMap ? (mode === 'map' ? mapEnvironment() : roomEnvironment()) : null;
    applyResolution(false);
    buildComposer();
    return preset;
  }

  function applyResolution(rebuild = true) {
    const ratio = preset.pixelRatio[mode === 'map' ? 'map' : 'training'] * (quality === 'auto' && mode === 'map' ? adaptiveScale : 1);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, ratio));
    renderer.setSize(innerWidth, innerHeight);
    if (rebuild) resize();
  }

  function resize() {
    renderer.setSize(innerWidth, innerHeight);
    if (!composer) return;
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(innerWidth, innerHeight);
    if (fxaaPass) { const pr = renderer.getPixelRatio(); fxaaPass.material.uniforms.resolution.value.set(1 / (innerWidth * pr), 1 / (innerHeight * pr)); }
  }

  // A sombra do sol acompanha o jogador no mapa; a posição é ajustada à grade
  // de texels do shadow map para a borda das sombras não tremer ao andar.
  function update() {
    const now = performance.now(), dt = Math.min(.25, (now - lastTick) / 1000); lastTick = now;
    hour = (hour + dt * daySpeed * 24 / (DAY_MINUTES * 60)) % 24;
    if (mode !== 'map') return;
    applyDayNight(false);
    sky.position.copy(camera.position);
    stars.position.copy(camera.position);
    if (preset.shadows) {
      const r = preset.shadowRadius, texel = (2 * r) / preset.shadowMapSize;
      snap.set(Math.round(camera.position.x / texel) * texel, Math.round(camera.position.y / texel) * texel, Math.round(camera.position.z / texel) * texel);
    } else snap.copy(camera.position);
    const shadowMoved = snap.x !== lastShadowX || snap.y !== lastShadowY || snap.z !== lastShadowZ || Math.abs(hour - lastShadowHour) > .02;
    if (shadowMoved) {
      lastShadowX = snap.x; lastShadowY = snap.y; lastShadowZ = snap.z; lastShadowHour = hour;
      lightOffset.copy(lightDirection).multiplyScalar(300);
      sun.position.copy(snap).add(lightOffset);
      sun.target.position.copy(snap);
      sun.target.updateMatrixWorld();
      renderer.shadowMap.needsUpdate = true;
    }
  }

  let pipelineWarningShown = false, shadowFrame = 0;
  function render() {
    renderer.info.reset();
    const renderStart = performance.now();
    try {
      update();
      // Shadow map em quadros alternados: metade do custo, sombra nao congela.
      if (preset.shadows && (shadowFrame++ % 2 === 0)) renderer.shadowMap.needsUpdate = true;
      if (composer) composer.render(); else { renderer.render(scene, camera); renderOverlay(); }
      if (quality === 'auto' && mode === 'map') {
        const elapsed = performance.now() - renderStart;
        if (elapsed > 24) { slowFrames++; fastFrames = 0; } else if (elapsed < 15) { fastFrames++; slowFrames = Math.max(0, slowFrames - 1); } else { slowFrames = Math.max(0, slowFrames - 1); fastFrames = Math.max(0, fastFrames - 1); }
        if (slowFrames >= 45 && adaptiveScale > .78) { adaptiveScale = Math.max(.78, adaptiveScale - .05); slowFrames = 0; applyResolution(); }
        else if (fastFrames >= 180 && adaptiveScale < 1) { adaptiveScale = Math.min(1, adaptiveScale + .025); fastFrames = 0; applyResolution(); }
      }
    } catch (error) {
      // Um erro em céu/IBL/pós-processamento não pode deixar o jogo inteiro
      // com um canvas preto. Desliga o pipeline opcional e renderiza a cena
      // principal diretamente; o jogo continua jogável em qualidade reduzida.
      if (!pipelineWarningShown) {
        pipelineWarningShown = true;
        console.error('[graphics] fallback para renderização direta', error);
      }
      disposeComposer();
      renderer.setRenderTarget(null);
      renderer.autoClear = true;
      renderer.clear();
      renderer.render(scene, camera);
      renderOverlay();
    }
  }

  // overlay: {scene, camera, visible?, beforeRender?()} ou null.
  function setOverlay(value) { overlay = value; }

  if (!sun.target.parent) scene.add(sun.target);
  return {
    setMode, setQuality, resize, render, applyResolution, setOverlay, lights: {sun, hemi}, setTimeOfDay, setMapFogDensity,
    get timeOfDay() { return hour; }, get clockLabel() { return clockLabel(); }, get isNight() { return nightFactor > .5; }, get daylight() { return .12 + .88 * (1 - nightFactor); },
    get daySpeed() { return daySpeed; }, set daySpeed(v) { daySpeed = Math.max(0, Number(v) || 0); },
    get quality() { return quality; },
    get presetName() { return resolveQuality(quality); },
    get presetLabel() { return preset.label; }, get adaptiveScale() { return adaptiveScale; }
  };
}
