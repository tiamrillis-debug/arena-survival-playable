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

// Hora padrão provisória do mapa: meio da tarde, céu limpo com leve bruma.
const MAP_SUN = {elevation: 34, azimuth: 218};
const SKY_GAIN = .52;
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
  map: {contrast: 1.07, saturation: .94, lift: [.008, .01, .018], gain: [1.03, 1.01, .97], vignette: .22}
};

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
  const memory = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 8;
  if (coarse) return memory <= 3 || cores <= 4 ? 'low' : 'medium';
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
  const sunDirection = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - MAP_SUN.elevation), THREE.MathUtils.degToRad(MAP_SUN.azimuth));
  skyUniforms.sunPosition.value.copy(sunDirection);
  scene.add(sky);

  let mapEnv = null, roomEnv = null;
  const mapEnvironment = () => {
    if (mapEnv) return mapEnv;
    const envScene = new THREE.Scene(), envSky = new Sky();
    envSky.scale.setScalar(100);
    addSkyGain(envSky.material, SKY_GAIN);
    for (const key of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG']) envSky.material.uniforms[key].value = skyUniforms[key].value;
    envSky.material.uniforms.sunPosition.value.copy(sunDirection);
    envScene.add(envSky);
    // Chão neutro para que a metade inferior do ambiente não reflita céu.
    const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 24), new THREE.MeshBasicMaterial({color: 0x46503a}));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -2; envScene.add(ground);
    mapEnv = pmrem.fromScene(envScene, .02, .1, 200).texture;
    envSky.geometry.dispose(); envSky.material.dispose(); ground.geometry.dispose(); ground.material.dispose();
    return mapEnv;
  };
  // Amostra a cor do céu logo acima do horizonte, longe do sol, para a neblina
  // se fundir ao céu sem faixa visível.
  let horizonColor = null;
  const sampleHorizon = () => {
    if (horizonColor) return horizonColor;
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
      const azimuth = THREE.MathUtils.degToRad(MAP_SUN.azimuth + offset);
      probeCam.lookAt(new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(87), azimuth));
      renderer.setRenderTarget(target); renderer.render(probeScene, probeCam);
      renderer.readRenderTargetPixels(target, 4, 4, 1, 1, pixel);
      if (pixel[0] + pixel[1] + pixel[2] > 30) { sum.x += pixel[0] / 255; sum.y += pixel[1] / 255; sum.z += pixel[2] / 255; count++; }
    }
    renderer.setRenderTarget(previousTarget); renderer.toneMapping = previousToneMapping;
    target.dispose(); probeSky.geometry.dispose(); probeSky.material.dispose();
    horizonColor = count ? new THREE.Color(sum.x / count, sum.y / count, sum.z / count) : new THREE.Color(MAP_FOG_COLOR);
    return horizonColor;
  };
  const roomEnvironment = () => roomEnv || (roomEnv = pmrem.fromScene(new RoomEnvironment(renderer), .04).texture);

  let quality = 'medium', preset = QUALITY_PRESETS.medium, mode = 'training';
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
  const snap = new THREE.Vector3(), lightOffset = new THREE.Vector3();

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
    const g = mode === 'training' ? GRADES.training : GRADES.map, u = gradePass.uniforms;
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
    const intensity = mode === 'training' ? .32 : .85;
    scene.traverse(object => {
      const list = Array.isArray(object.material) ? object.material : object.material ? [object.material] : [];
      // Superfícies muito ásperas (terreno, reboco) refletem pouco o ambiente.
      for (const material of list) if (material.isMeshStandardMaterial && material.userData.keepEnvIntensity !== true) material.envMapIntensity = intensity * (material.roughness > .85 ? .55 : 1);
    });
  };

  function setMode(nextMode) {
    mode = nextMode === 'build' ? 'map' : nextMode === 'map' ? 'map' : 'training';
    const outdoor = mode === 'map';
    sky.visible = outdoor;
    if (outdoor) {
      scene.background = null;
      let fogColor = new THREE.Color(MAP_FOG_COLOR);
      try { fogColor = sampleHorizon(); } catch (error) { console.warn('Amostra do horizonte indisponível', error); }
      scene.fog = new THREE.FogExp2(fogColor, MAP_FOG_DENSITY);
      scene.environment = preset.envMap ? mapEnvironment() : null;
      sun.color.set(0xffeed6); sun.intensity = 2.8;
      hemi.color.set(0xc4d6e4); hemi.groundColor.set(0x4d4a39); hemi.intensity = .78;
      renderer.toneMappingExposure = 1.0;
    } else {
      scene.environment = preset.envMap ? roomEnvironment() : null;
      sun.color.copy(trainingLight.sunColor); sun.intensity = trainingLight.sunIntensity; sun.position.copy(trainingLight.sunPosition);
      sun.target.position.set(0, 0, 0); sun.target.updateMatrixWorld();
      hemi.color.copy(trainingLight.hemiSky); hemi.groundColor.copy(trainingLight.hemiGround); hemi.intensity = trainingLight.hemiIntensity;
      renderer.toneMappingExposure = 1.15;
    }
    applyShadowFrustum();
    applyEnvIntensity();
    applyGrade();
    applyResolution();
  }

  function setQuality(requested) {
    quality = QUALITY_ORDER.includes(requested) ? requested : 'auto';
    preset = QUALITY_PRESETS[resolveQuality(quality)];
    renderer.shadowMap.enabled = preset.shadows;
    sun.castShadow = preset.shadows;
    scene.traverse(object => { if (object.material) { const list = Array.isArray(object.material) ? object.material : [object.material]; list.forEach(m => { m.needsUpdate = true; }); } });
    applyShadowFrustum();
    if (scene.environment) scene.environment = preset.envMap ? (mode === 'map' ? mapEnvironment() : roomEnvironment()) : null;
    applyResolution(false);
    buildComposer();
    return preset;
  }

  function applyResolution(rebuild = true) {
    const ratio = preset.pixelRatio[mode === 'map' ? 'map' : 'training'];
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
    if (mode !== 'map') return;
    sky.position.copy(camera.position);
    if (!preset.shadows) return;
    const r = preset.shadowRadius, texel = (2 * r) / preset.shadowMapSize;
    snap.set(Math.round(camera.position.x / texel) * texel, Math.round(camera.position.y / texel) * texel, Math.round(camera.position.z / texel) * texel);
    lightOffset.copy(sunDirection).multiplyScalar(300);
    sun.position.copy(snap).add(lightOffset);
    sun.target.position.copy(snap);
    sun.target.updateMatrixWorld();
  }

  function render() {
    renderer.info.reset();
    update();
    if (composer) composer.render(); else { renderer.render(scene, camera); renderOverlay(); }
  }

  // overlay: {scene, camera, visible?, beforeRender?()} ou null.
  function setOverlay(value) { overlay = value; }

  if (!sun.target.parent) scene.add(sun.target);
  return {
    setMode, setQuality, resize, render, applyResolution, setOverlay, lights: {sun, hemi},
    get quality() { return quality; },
    get presetName() { return resolveQuality(quality); },
    get presetLabel() { return preset.label; }
  };
}
