import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { BOX, GAVEL_DOWN, ICONS, LID, OWL, PAL } from './pixels';

// Turns the pixel maps into solid toys made of small blocks. All of them share one hidden WebGL canvas and copy
// their picture out of it, and nothing is drawn while everything is at rest.

export type Model = 'owl' | 'box' | keyof typeof ICONS;
export type Options = { model: Model; pad: number; follow: 'page' | 'host'; drag: boolean };
export type Handle = { swap(model: Model): void; hop(): void; burst(power?: number): void; slam(): void; act(a: { raise?: boolean; lid?: number; rattle?: boolean }): void; dispose(): void };

type Depth = Record<string, [front: number, back: number]>;
type Part = { map: string[]; depth: Depth; rest: [number, number]; name?: string; at?: [x: number, y: number, z: number]; pivot?: [number, number] };
type Shape = { parts: Part[]; w: number; h: number; mid: [number, number]; rest: [number, number] };

const robe = Array(5).fill(OWL[OWL.length - 1]);
const SHAPES: Record<string, Shape> = {
  owl: {
    w: 46, h: 34, mid: [8.5, 5], rest: [0.08, -0.3],
    parts: [
      { map: [...OWL.map((r) => r.replaceAll('K', 'E')), ...robe], rest: [3, -4], depth: { W: [4, -6], w: [4.7, -6], B: [2, -4], b: [2.4, -4], E: [2.7, 0], Y: [5.6, 0], y: [5, 0], C: [4, -3], R: [4.4, -5], r: [5, -5] } },
      { name: 'pupils', map: ['KK......KK', 'KK......KK'], at: [7, 9, 0], rest: [3.5, 2], depth: {} },
      { name: 'lids', map: Array(5).fill('BBBBBB..BBBBBB'), at: [5, 7, 0], rest: [3.9, 2], depth: {} },
      { name: 'gavel', map: GAVEL_DOWN, at: [-13, 13, 5], rest: [2.6, -2.6], pivot: [12, 4], depth: { b: [0.9, -0.9], m: [2.2, -2.2], Y: [3.2, -3.2] } },
    ],
  },
  box: {
    w: 27, h: 20, mid: [12, 8], rest: [0.42, -0.55],
    parts: [{ map: BOX, at: [0, 4, 0], rest: [7, -7], depth: { p: [7.6, 0], W: [7.3, 0], K: [8.2, 0] } }, { name: 'lid', map: LID, at: [0, -1, 0], rest: [8.2, -8.2], pivot: [23, 5], depth: {} }],
  },
};
const shape = (m: Model): Shape => SHAPES[m] ?? { w: 15, h: 15, mid: [6, 6], rest: [0.28, -0.55], parts: [{ map: ICONS[m], rest: [2, -2], depth: { K: [1.5, -1.5], Y: [2.8, -2.8] } }] };

const block = new RoundedBoxGeometry(1, 1, 1, 2, 0.09);
let gl: THREE.WebGLRenderer | null = null;
const awake = new Set<Toy>();
let frame = 0, last = 0;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

function loop(now: number) {
  const dt = Math.min(0.04, (now - last) / 1000 || 0.016);
  last = now;
  for (const toy of awake) if (!toy.step(dt)) awake.delete(toy);
  frame = awake.size ? requestAnimationFrame(loop) : 0;
}
function wake(toy: Toy) {
  if (toy.gone) return;
  awake.add(toy);
  if (!frame) { last = performance.now(); frame = requestAnimationFrame(loop); }
}

/** A value on a spring: it overshoots, then settles. */
class Spring {
  v = 0; to: number;
  constructor(public x: number, private k = 150, private c = 11) { this.to = x; }
  step(dt: number) { this.v += (this.k * (this.to - this.x) - this.c * this.v) * dt; this.x += this.v * dt; }
  get still() { return Math.abs(this.v) < 0.004 && Math.abs(this.to - this.x) < 0.0015; }
  rest() { this.x = this.to; this.v = 0; }
}

type Blocks = { mesh: THREE.InstancedMesh; home: THREE.Vector3[]; size: number[]; fling: THREE.Vector3[] };
const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler();

class Toy {
  gone = false;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(24, 1, 1, 400);
  private root = new THREE.Group();
  private blocks: Blocks[] = [];
  private named: Record<string, THREE.Group> = {};
  private s = { x: new Spring(0), y: new Spring(0), up: new Spring(0, 220, 12), burst: new Spring(0, 85, 10), lid: new Spring(0, 130, 9), gavel: new Spring(0, 260, 14), tilt: new Spring(0, 260, 9) };
  private shape!: Shape;
  private shown = 0; private rattling = false; private visible = true; private look = [0, 0];
  private ctx: CanvasRenderingContext2D;
  private stop = new AbortController();
  private watchers: { disconnect(): void }[] = [];
  private blink: ReturnType<typeof setInterval> | undefined;

  constructor(private canvas: HTMLCanvasElement, private o: Options) {
    gl ??= new THREE.WebGLRenderer({ alpha: true, antialias: true });
    gl.shadowMap.enabled = true;
    this.ctx = canvas.getContext('2d')!;
    const sun = new THREE.DirectionalLight('#fff6ea', 3.1);
    sun.position.set(-14, 26, 30); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.18; sun.shadow.radius = 3;
    Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 });
    const rim = new THREE.DirectionalLight('#7fb4ff', 1.6);
    rim.position.set(24, 4, -14);
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#8fa3c8', 1.35), sun, rim, this.root);
    this.build(o.model);
    this.s.x.rest(); this.s.y.rest();
    if (!calm.matches) { this.s.burst.x = 1.1; this.s.y.x -= 2.4; }
    this.listen();
    this.fit();
  }

  private build(model: Model) {
    this.blocks.forEach((b) => { b.mesh.dispose(); (b.mesh.material as THREE.Material).dispose(); });
    this.root.clear(); this.blocks = []; this.named = {};
    const sh = this.shape = shape(model);
    for (const part of sh.parts) {
      const cells = part.map.flatMap((row, y) => [...row].flatMap((ch, x) => (ch === '.' ? [] : [{ x, y, ch }])));
      const mesh = new THREE.InstancedMesh(block, new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0 }), cells.length);
      mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
      const [ax, ay, az] = part.at ?? [0, 0, 0], [px, py] = part.pivot ?? [0, 0];
      const b: Blocks = { mesh, home: [], size: [], fling: [] };
      cells.forEach(({ x, y, ch }, i) => {
        const [front, back] = part.depth[ch] ?? part.rest;
        b.home.push(new THREE.Vector3(x - px, py - y, (front + back) / 2)); b.size.push(front - back);
        b.fling.push(new THREE.Vector3(x - part.map[0].length / 2 + Math.random() * 6 - 3, part.map.length / 2 - y + Math.random() * 8 - 3, Math.random() * 16 - 5).multiplyScalar(0.9));
        mesh.setColorAt(i, new THREE.Color(PAL[ch]));
      });
      const g = new THREE.Group();
      g.position.set(ax + px - sh.mid[0], sh.mid[1] - ay - py, az);
      g.add(mesh); this.root.add(g); this.blocks.push(b);
      if (part.name) { this.named[part.name] = g; g.userData.x = g.position.x; g.userData.y = g.position.y; }
    }
    if (this.named.lids) this.named.lids.visible = false;
    [this.s.x.to, this.s.y.to] = sh.rest;
    this.shown = 0;
  }

  private listen() {
    const on = { signal: this.stop.signal, passive: true } as const, host = this.canvas.closest<HTMLElement>('[data-host]') ?? this.canvas;
    const aim = (e: PointerEvent, el: Element, much: number) => {
      const r = el.getBoundingClientRect(), x = (e.clientX - r.x - r.width / 2) / Math.max(r.width, innerWidth * (this.o.follow === 'page' ? 0.5 : 0)), y = (e.clientY - r.y - r.height / 2) / Math.max(r.height, innerHeight * (this.o.follow === 'page' ? 0.5 : 0));
      const cap = (n: number) => Math.max(-1, Math.min(1, n));
      this.s.y.to = cap(x) * much; this.s.x.to = this.shape.rest[0] + cap(y) * much * 0.45; this.look = [cap(x * 2), cap(y * 2)];
      wake(this);
    };
    let held: { x: number; y: number; moved: number } | null = null;
    if (calm.matches) return this.watch();
    if (this.o.follow === 'page') addEventListener('pointermove', (e) => { if (!held && this.visible) aim(e, this.canvas, 0.62); }, on);
    else {
      host.addEventListener('pointermove', (e) => { if (!held) aim(e, host, 1.5); }, on);
      host.addEventListener('pointerenter', () => { this.s.up.v += 16; wake(this); }, on);
      host.addEventListener('pointerleave', () => { if (!held) this.settle(); }, on);
    }
    if (this.o.drag) {
      this.canvas.addEventListener('pointerdown', (e) => { held = { x: e.clientX, y: e.clientY, moved: 0 }; this.canvas.setPointerCapture(e.pointerId); }, on);
      this.canvas.addEventListener('pointermove', (e) => {
        if (!held) return;
        const dx = e.clientX - held.x, dy = e.clientY - held.y;
        held = { x: e.clientX, y: e.clientY, moved: held.moved + Math.abs(dx) + Math.abs(dy) };
        this.s.y.to += dx * 0.014; this.s.x.to = Math.max(-1.1, Math.min(1.1, this.s.x.to + dy * 0.01));
        wake(this);
      }, on);
      const drop = () => { if (!held) return; if (held.moved > 6) this.canvas.dataset.dragged = '1'; held = null; this.settle(); };
      this.canvas.addEventListener('pointerup', drop, on); this.canvas.addEventListener('pointercancel', drop, on);
      // A drag is not a click, so the owl isn't poked by accident.
      this.canvas.addEventListener('click', (e) => { if (this.canvas.dataset.dragged) { delete this.canvas.dataset.dragged; e.stopPropagation(); e.preventDefault(); } }, { signal: this.stop.signal });
    }
    if (this.o.model === 'owl') this.blink = setInterval(() => {
      if (!this.visible || document.hidden || !this.named.lids) return;
      this.named.lids.visible = true; wake(this);
      setTimeout(() => { if (this.named.lids) this.named.lids.visible = false; wake(this); }, 130);
    }, 3800);
    this.watch();
  }
  private watch() {
    const ro = new ResizeObserver(() => this.fit());
    ro.observe(this.canvas);
    const io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (this.visible) wake(this); });
    io.observe(this.canvas);
    this.watchers = [ro, io];
  }
  /** Goes back to its resting angle the short way round, after any number of spins. */
  private settle() {
    const turns = Math.round(this.s.y.x / (Math.PI * 2)) * Math.PI * 2;
    this.s.y.to = this.shape.rest[1] + turns; this.s.x.to = this.shape.rest[0];
    wake(this);
  }
  private fit() {
    const r = Math.min(devicePixelRatio || 1, 2), w = Math.round(this.canvas.clientWidth * r), h = Math.round(this.canvas.clientHeight * r);
    if (!w || !h) return;
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    wake(this);
  }

  step(dt: number): boolean {
    if (!this.visible) return false;
    const all = Object.values(this.s);
    if (calm.matches) all.forEach((s) => s.rest());
    else for (let t = dt; t > 0; t -= 1 / 120) all.forEach((s) => s.step(Math.min(t, 1 / 120)));
    if (this.rattling) { this.s.tilt.v += (Math.random() - 0.5) * 9; if (Math.random() < 0.25) this.s.up.v = 26; }
    this.draw();
    return this.rattling || !all.every((s) => s.still);
  }

  private draw() {
    const { width: w, height: h } = this.canvas, s = this.s;
    if (!w || !h || !gl) return;
    const amount = Math.max(-0.06, s.burst.x);
    if (Math.abs(amount) > 0.002 || !this.shown) {
      for (const b of this.blocks) {
        b.home.forEach((home, i) => {
          P.copy(home).addScaledVector(b.fling[i], amount);
          Q.setFromEuler(E.set(b.fling[i].y * amount * 0.35, b.fling[i].x * amount * 0.35, 0));
          b.mesh.setMatrixAt(i, M.compose(P, Q, S.set(1, 1, b.size[i] + (1 - b.size[i]) * Math.min(1, Math.max(0, amount * 1.6)))));
        });
        b.mesh.instanceMatrix.needsUpdate = true;
      }
      this.shown = Math.abs(amount) > 0.002 ? 0 : 1;
    }
    this.root.rotation.set(s.x.x, s.y.x, s.tilt.x);
    this.root.position.y = s.up.x;
    const { lid, gavel, pupils } = this.named;
    if (lid) { lid.rotation.z = -s.lid.x * 0.5; lid.position.y = lid.userData.y + s.lid.x * 3; }
    if (gavel) gavel.rotation.z = -s.gavel.x;
    if (pupils) { pupils.position.x = pupils.userData.x + Math.round(this.look[0] * 1.2); pupils.position.y = pupils.userData.y - Math.round(this.look[1] * 1.2); }

    const room = 1 + this.o.pad * 2, tall = Math.max(this.shape.h, (this.shape.w * h) / w) * room;
    this.camera.aspect = w / h;
    this.camera.position.set(0, 0, tall / 2 / Math.tan((this.camera.fov * Math.PI) / 360));
    this.camera.updateProjectionMatrix();
    const size = gl.getSize(new THREE.Vector2());
    if (size.x < w || size.y < h) gl.setSize(Math.max(size.x, w), Math.max(size.y, h), false);
    const full = gl.domElement.height;
    gl.setViewport(0, 0, w, h); gl.setScissor(0, 0, w, h); gl.setScissorTest(true);
    gl.render(this.scene, this.camera);
    this.ctx.clearRect(0, 0, w, h);
    this.ctx.drawImage(gl.domElement, 0, full - h, w, h, 0, 0, w, h);
  }

  swap(model: Model) { this.build(model); if (!calm.matches) { this.s.burst.x = 0.85; this.s.burst.v = 0; this.s.y.v += 9; } wake(this); }
  hop() { this.s.up.v += 42; this.s.y.v += 5; wake(this); }
  burst(power = 1) { if (!calm.matches) this.s.burst.v += 11 * power; this.s.y.v += 8 * power; wake(this); }
  slam() { this.s.gavel.x = 1; this.s.gavel.v = -4; this.s.gavel.to = 0; this.s.up.v -= 22; this.s.tilt.v += 0.7; wake(this); }
  act(a: { raise?: boolean; lid?: number; rattle?: boolean }) {
    if (a.raise !== undefined) this.s.gavel.to = a.raise ? 0.75 : 0;
    if (a.lid !== undefined) this.s.lid.to = a.lid;
    if (a.rattle !== undefined) this.rattling = a.rattle && !calm.matches;
    wake(this);
  }
  dispose() {
    this.gone = true; awake.delete(this); this.stop.abort(); clearInterval(this.blink); this.watchers.forEach((w) => w.disconnect());
    this.blocks.forEach((b) => { b.mesh.dispose(); (b.mesh.material as THREE.Material).dispose(); });
    this.scene.traverse((o) => { if (o instanceof THREE.DirectionalLight) o.dispose(); });
  }
}

export const mount = (canvas: HTMLCanvasElement, o: Options): Handle => new Toy(canvas, o);
