import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

// Coluna em 3D: sacro, 5 lombares, 12 torácicas e 7 cervicais. O arquivo tem uma forma de vértebra por região
// (posição int16/8000, normal int8, triângulos uint16); tamanho, posição e curva de cada uma são calculados aqui.
type Bone = { group: THREE.Group; mat: THREE.MeshPhysicalMaterial; region: number; neutral: number; curl: number; order: number };
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);
const BONE = new THREE.Color("#f1ece2");
const LIT = new THREE.Color("#fffaf0");
const DIM = new THREE.Color("#5f7ba0");

async function shapes(url: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`coluna ${r.status}`);
  const buf = await r.arrayBuffer();
  const head = new Uint32Array(buf, 0, 8);
  let at = 32;
  return [0, 1, 2, 3].map((i) => {
    const v = head[i * 2], t = head[i * 2 + 1];
    const g = new THREE.BufferGeometry();
    const src = new Int16Array(buf, at, v * 3); at += v * 6;
    const pos = new Float32Array(v * 3); for (let k = 0; k < pos.length; k++) pos[k] = src[k] / 8000;
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    // o bloco de normais começa logo após as posições e pode ficar em endereço ímpar de 4 bytes
    const nor = new Int8Array(buf, at, v * 4); at += v * 4;
    const n = new Float32Array(v * 3); for (let k = 0; k < v; k++) for (let c = 0; c < 3; c++) n[k * 3 + c] = nor[k * 4 + c] / 127;
    g.setAttribute("normal", new THREE.BufferAttribute(n, 3));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf.slice(at, at + t * 6)), 1)); at += t * 6;
    at = Math.ceil(at / 4) * 4;
    return g;
  });
}

export type SpineScene = { setProgress: (p: number) => void; setPointer: (x: number, y: number) => void; setRoom: (bottom: number) => void; resize: () => void; run: (on: boolean) => void; dispose: () => void };

export async function createSpine(canvas: HTMLCanvasElement, still: boolean): Promise<SpineScene> {
  const [lumbar, thoracic, cervical, sacrum] = await shapes("/brand/coluna.bin");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.04);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.42;
  const key = new THREE.DirectionalLight("#fff1d6", 3.1); key.position.set(6, 9, 8);
  const rim = new THREE.DirectionalLight("#7fb0ff", 3.4); rim.position.set(-8, 4, -7);
  const fill = new THREE.DirectionalLight("#dfeaff", 0.5); fill.position.set(-6, -2, 8);
  scene.add(key, rim, fill);
  const camera = new THREE.PerspectiveCamera(26, 1, 1, 600);
  const root = new THREE.Group(); scene.add(root);

  const gold = new THREE.MeshPhysicalMaterial({ color: "#d9a94a", metalness: 1, roughness: 0.24, clearcoat: 0.5, clearcoatRoughness: 0.2, envMapIntensity: 2.6 });
  // disco entre as vértebras, de borda arredondada
  const profile = Array.from({ length: 13 }, (_, i) => { const a = (i / 12 - 0.5) * Math.PI; return new THREE.Vector2(0.9 + 0.1 * Math.cos(a), 0.5 * Math.sin(a)); });
  const rounded = new THREE.LatheGeometry([new THREE.Vector2(0, -0.5), ...profile, new THREE.Vector2(0, 0.5)], 56); rounded.scale(1, 1, 0.76);

  const bones: Bone[] = [];
  const material = () => new THREE.MeshPhysicalMaterial({ color: BONE.clone(), roughness: 0.42, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.32, sheen: 0.3, sheenColor: new THREE.Color("#ffe6bd") });
  const sacMat = material();
  const sac = new THREE.Mesh(sacrum, sacMat); sac.position.y = -0.42; sac.rotation.x = -0.18; root.add(sac);

  let parent: THREE.Object3D = root;
  let rise = 0;
  const total = 24;
  for (let i = 0; i < total; i++) {
    const region = i < 5 ? 0 : i < 17 ? 1 : 2;
    const local = region === 0 ? i / 4 : region === 1 ? (i - 5) / 11 : (i - 17) / 6;
    const size = region === 0 ? mix(1, 0.94, local) : region === 1 ? mix(1.02, 0.74, local) : mix(0.84, 0.72, local);
    const half = (region === 0 ? 0.46 : region === 1 ? 0.44 : 0.34) * size;
    const gap = region === 0 ? 0.24 : region === 1 ? 0.15 : 0.13;
    const joint = new THREE.Group(); joint.position.y = i === 0 ? gap / 2 : rise; parent.add(joint);
    const d = new THREE.Mesh(rounded, gold);
    const w = (region === 0 ? 1.0 : region === 1 ? 0.83 : 0.68) * size;
    d.scale.set(w, gap * 1.12, w); joint.add(d);
    const mat = material();
    const m = new THREE.Mesh(region === 0 ? lumbar : region === 1 ? thoracic : cervical, mat);
    m.scale.setScalar(size); m.position.y = gap / 2 + half; joint.add(m);
    rise = gap / 2 + half * 2 + (i === 4 ? 0.075 : i === 16 ? 0.065 : gap / 2);
    // curvas naturais (lordose, cifose, lordose) e flexão da coluna enrolada; rotação positiva = para a frente
    const neutral = region === 0 ? mix(-0.13, -0.075, local) : region === 1 ? mix(0.02, 0.085, Math.sin(local * Math.PI)) : mix(-0.03, -0.075, local);
    const curl = region === 0 ? 0.17 : region === 1 ? 0.125 : 0.15;
    bones.push({ group: joint, mat, region, neutral, curl, order: i / (total - 1) });
    parent = joint;
  }

  let progress = 0, shown = still ? 0 : -1, px = 0, py = 0, tx = 0, ty = 0, last = 0, space = 0, free = 0, raf = 0, on = false, w = 1, h = 1;
  const box = new THREE.Vector3(), low = new THREE.Vector3(), high = new THREE.Vector3(), tmp = new THREE.Vector3();
  const look = new THREE.Vector3(), eye = new THREE.Vector3();
  let first = true;

  const draw = (time: number) => {
    if (shown < 0) shown = progress;
    // amortecimento por tempo, igual em telas de 60 ou 120 Hz
    const dt = Math.min(0.1, Math.max(0, (time - last) / 1000)); last = time;
    const ease = (rate: number) => (still || first ? 1 : 1 - Math.exp(-dt * rate));
    shown += (progress - shown) * ease(10);
    px += (tx - px) * ease(3); py += (ty - py) * ease(3);
    const p = clamp(shown);
    const roll = clamp((p - 0.06) / 0.72);
    const breath = still ? 0 : Math.sin(time / 1700) * 0.0035;
    root.rotation.set(0.12 * (1 - roll), 0, 0);
    bones.forEach((b) => {
      // cada vértebra só começa quando a de baixo já saiu: é o "vértebra por vértebra"
      const t = smooth(clamp((roll * 1.32 - b.order) / 0.32));
      b.group.rotation.x = mix(b.curl, b.neutral, t) + (b.region === 1 ? breath : -breath * 0.6);
      // três regiões em destaque, uma de cada vez; no começo e no fim, todas acesas
      const focus = p < 0.12 || p > 0.82 ? -1 : p < 0.34 ? 0 : p < 0.6 ? 1 : 2;
      const goal = focus === -1 ? BONE : focus === b.region ? LIT : DIM;
      b.mat.color.lerp(goal, ease(8));
    });
    sacMat.color.lerp(p < 0.12 || p > 0.82 ? BONE : DIM, ease(8));
    root.updateMatrixWorld(true);
    // enquadra a coluna inteira, qualquer que seja a curva, no espaço reservado para ela
    low.set(1e9, 1e9, 1e9); high.set(-1e9, -1e9, -1e9);
    tmp.set(0, -2.9, -0.6); low.min(tmp); high.max(tmp);
    bones.forEach((b) => { b.group.getWorldPosition(tmp); low.min(tmp); high.max(tmp); });
    box.addVectors(low, high).multiplyScalar(0.5);
    const wide = w >= 1024;
    space += ((free || h * 0.55) - space) * ease(8);
    const top = 84, bottom = Math.max(top + 90, space - 14);
    const az = mix(1.18, 0.72, smooth(roll)) + px * 0.22 + (still ? 0 : Math.sin(time / 5200) * 0.03);
    const tall = high.y - low.y + (wide ? 2.6 : 2.1), deep = (high.z - low.z) * Math.sin(az) + 3.4;
    const fov = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = Math.max(tall / (2 * fov * (wide ? 0.84 : (bottom - top) / h)), deep / (2 * fov * camera.aspect * (wide ? 0.48 : 0.86)));
    eye.set(Math.sin(az) * dist, box.y + dist * (0.1 + py * 0.05), Math.cos(az) * dist);
    look.lerp(box, ease(8));
    camera.position.lerp(eye.add(tmp.set(look.x, 0, look.z)), ease(8));
    camera.lookAt(look);
    // no computador, a coluna fica à direita do texto; no celular, acima dele
    camera.setViewOffset(w, h, wide ? -w * 0.23 : 0, wide ? -h * 0.035 : h / 2 - (top + bottom) / 2, w, h);
    renderer.render(scene, camera);
    first = false;
  };
  const loop = (t: number) => { draw(t); raf = on ? requestAnimationFrame(loop) : 0; };
  const resize = () => {
    w = canvas.clientWidth || 1; h = canvas.clientHeight || 1;
    renderer.setPixelRatio(Math.min(devicePixelRatio, w < 768 ? 2 : 1.75));
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    if (!on) draw(performance.now());
  };
  resize();
  return {
    setProgress: (v) => { progress = v; if (still) draw(0); },
    setPointer: (x, y) => { tx = x; ty = y; },
    setRoom: (v) => { free = v; if (still) draw(0); },
    resize,
    run: (v) => { if (still) return; if (v && !on) { on = true; raf = requestAnimationFrame(loop); } else if (!v) { on = false; cancelAnimationFrame(raf); } },
    dispose: () => {
      on = false; cancelAnimationFrame(raf);
      [lumbar, thoracic, cervical, sacrum, rounded].forEach((g) => g.dispose());
      bones.forEach((b) => b.mat.dispose()); sacMat.dispose(); gold.dispose(); env.dispose(); pmrem.dispose(); room.dispose(); renderer.dispose();
    },
  };
}
