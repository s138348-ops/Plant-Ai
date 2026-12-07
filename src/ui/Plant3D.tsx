// 3D "blueprint" model built from the project's process flow diagram: every PFD symbol becomes a piece of
// equipment, every stream a pipe. Equipment flies in column by column, pipes draw in, flow animates, and
// the plant can be orbited 360°. It follows the diagram live, so edits on the PFD page appear here too.
// The arrangement mirrors the PFD layout; it is illustrative and not to scale (not a plot plan).
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { DEdge, DNode } from '../lib/diagramExport';

type Kind = 'column' | 'coldbox' | 'hx' | 'compressor' | 'converter' | 'vessel' | 'mixer' | 'electrolyser' | 'tank' | 'stack' | 'tee' | 'pump'
  | 'drum' | 'silo' | 'aircooler' | 'furnace' | 'skid' | 'rotary' | 'machine' | 'building' | 'solar' | 'pylon' | 'greenhouse' | 'terminal' | 'truck';
interface Equip {
  id: string;
  tag: string;
  name: string;
  kind: Kind;
  at: [number, number]; // x, z on plot (m)
  size?: number[];
  col: number;
  terminal?: 'in' | 'out' | 'waste' | 'utility';
}

/** PFD symbol → 3D equipment type and default size. */
const SYMBOL_3D: Record<string, { kind: Kind; size?: number[]; terminal?: Equip['terminal'] }> = {
  column: { kind: 'column', size: [1.6, 18] },
  reactor: { kind: 'converter', size: [1.5, 10] },
  separator: { kind: 'drum', size: [1.3, 6] },
  tank: { kind: 'tank', size: [4, 8] },
  storage: { kind: 'building', size: [10, 6, 8] },
  silo: { kind: 'silo', size: [2.4, 10] },
  pump: { kind: 'pump' },
  compressor: { kind: 'compressor' },
  hx: { kind: 'hx' },
  cooler: { kind: 'aircooler' },
  furnace: { kind: 'furnace' },
  filter: { kind: 'skid' },
  membrane: { kind: 'skid' },
  dryer: { kind: 'rotary' },
  mixer: { kind: 'vessel', size: [1.6, 4] },
  extruder: { kind: 'machine', size: [8, 2.4, 2] },
  conveyor: { kind: 'machine', size: [9, 1.2, 1.2] },
  press: { kind: 'machine', size: [3, 4, 3] },
  crusher: { kind: 'machine', size: [3.5, 4.5, 3.5] },
  package: { kind: 'machine', size: [6, 2.6, 3] },
  process: { kind: 'building', size: [8, 5, 7] },
  electrolyser: { kind: 'electrolyser' },
  pv: { kind: 'solar' },
  inverter: { kind: 'machine', size: [2.4, 2.4, 1.6] },
  grid: { kind: 'pylon' },
  greenhouse: { kind: 'greenhouse' },
  feed: { kind: 'terminal', terminal: 'in' },
  product: { kind: 'terminal', terminal: 'out' },
  customer: { kind: 'terminal', terminal: 'out' },
  waste: { kind: 'stack', size: [0.35, 14], terminal: 'waste' },
  utility: { kind: 'terminal', terminal: 'utility' },
  truck: { kind: 'truck' },
};

/** Maps the 2D diagram (pixel positions) onto a 3D plot. */
export function layoutFromDiagram(nodes: DNode[]): { equip: Equip[]; width: number; depth: number } {
  if (!nodes.length) return { equip: [], width: 40, depth: 30 };
  const xs = nodes.map((n) => n.x);
  const ys = nodes.map((n) => n.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  // Typical PFD column pitch is ~190 px; give each column ~13 m and each row ~14 m of plot.
  const sx = 13 / 190, sz = 14 / 170;
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  const colPitch = 150;
  const equip = nodes.map<Equip>((n) => {
    const m = SYMBOL_3D[n.symbol] ?? { kind: 'machine' as Kind, size: [4, 3, 3] };
    return { id: n.id, tag: n.tag || n.label, name: n.label, kind: m.kind, size: m.size, terminal: m.terminal, at: [(n.x - cx) * sx, (n.y - cy) * sz], col: Math.round((n.x - minX) / colPitch) };
  });
  return { equip, width: (maxX - minX) * sx + 30, depth: (maxY - minY) * sz + 26 };
}

function palette() {
  const dark = document.documentElement.getAttribute('data-theme') !== 'light';
  return dark
    ? { bg: 0x2a140e, line: 0xf6dcc0, face: 0xd9774a, faceOp: 0.1, grid: 0x8a4a30, gridMinor: 0x4a281c, pipe: 0xf0b080, accent: 0xffc965, label: '#fff3e6' }
    : { bg: 0xa8482a, line: 0xffffff, face: 0xf5c7a0, faceOp: 0.12, grid: 0xd98a62, gridMinor: 0xc06a44, pipe: 0xffe6d0, accent: 0xffd27a, label: '#ffffff' };
}

/** Builds one equipment item as a group of blueprint edges + faint faces. Returns group and its height. */
function buildEquip(e: Equip, P: ReturnType<typeof palette>): { g: THREE.Group; h: number } {
  const g = new THREE.Group();
  const lineMat = new THREE.LineBasicMaterial({ color: P.line, transparent: true, opacity: 0.95 });
  const faceMat = new THREE.MeshBasicMaterial({ color: P.face, transparent: true, opacity: P.faceOp, depthWrite: false, side: THREE.DoubleSide });
  const add = (geo: THREE.BufferGeometry, pos: [number, number, number], rot?: [number, number, number], thr = 1) => {
    const m = new THREE.Mesh(geo, faceMat);
    const l = new THREE.LineSegments(new THREE.EdgesGeometry(geo, thr), lineMat);
    for (const o of [m, l]) {
      o.position.set(...pos);
      if (rot) o.rotation.set(...rot);
      g.add(o);
    }
  };
  const cyl = (r: number, h: number, seg = 14) => new THREE.CylinderGeometry(r, r, h, seg, 1, true);
  const ring = (r: number, y: number) => add(new THREE.TorusGeometry(r, 0.05, 3, 20), [0, y, 0], [Math.PI / 2, 0, 0], 30);
  let h = 2;
  switch (e.kind) {
    case 'column': {
      const [r, hh] = e.size!;
      h = hh;
      add(cyl(r, hh), [0, hh / 2, 0]);
      add(new THREE.SphereGeometry(r, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), [0, hh, 0]);
      for (let y = 4; y < hh; y += 5) ring(r + 0.5, y);
      add(new THREE.BoxGeometry(0.4, hh, 0.05), [r + 0.35, hh / 2, 0], undefined, 30);
      break;
    }
    case 'coldbox': {
      const [w, hh, d] = e.size!;
      h = hh;
      add(new THREE.BoxGeometry(w, hh, d, 1, 4, 1), [0, hh / 2, 0]);
      break;
    }
    case 'hx': {
      h = 2.4;
      add(cyl(0.65, 4.2, 12), [0, 1.6, 0], [0, 0, Math.PI / 2]);
      add(new THREE.SphereGeometry(0.65, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), [2.1, 1.6, 0], [0, 0, -Math.PI / 2]);
      add(new THREE.CylinderGeometry(0.75, 0.75, 0.3, 12), [-2.15, 1.6, 0], [0, 0, Math.PI / 2]);
      for (const x of [-1.3, 1.3]) add(new THREE.BoxGeometry(0.3, 1, 1.1), [x, 0.5, 0], undefined, 30);
      add(cyl(0.18, 0.6, 8), [-1, 2.45, 0]);
      add(cyl(0.18, 0.6, 8), [1, 2.45, 0]);
      break;
    }
    case 'compressor': {
      h = 2.6;
      add(new THREE.BoxGeometry(4.6, 0.35, 2), [0, 0.18, 0], undefined, 30);
      add(cyl(0.85, 2, 14), [-0.9, 1.3, 0], [0, 0, Math.PI / 2]);
      add(new THREE.BoxGeometry(1.5, 1.4, 1.3), [1.3, 1.05, 0], undefined, 30);
      add(cyl(0.25, 1.1, 8), [-0.9, 2.4, 0]);
      add(cyl(0.1, 0.8, 6), [0.3, 1.3, 0], [0, 0, Math.PI / 2]);
      break;
    }
    case 'converter':
    case 'vessel': {
      const [r, hh] = e.size!;
      h = hh + 1.2;
      add(cyl(r, hh), [0, hh / 2 + 1.2, 0]);
      add(new THREE.SphereGeometry(r, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), [0, hh + 1.2, 0]);
      add(new THREE.SphereGeometry(r, 14, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), [0, 1.2, 0]);
      for (const a of [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3]) add(new THREE.BoxGeometry(0.15, 1.2, 0.15), [Math.cos(a) * r * 0.8, 0.6, Math.sin(a) * r * 0.8], undefined, 30);
      if (e.kind === 'converter') {
        ring(r + 0.45, hh * 0.45 + 1.2);
        ring(r + 0.45, hh * 0.85 + 1.2);
      }
      break;
    }
    case 'mixer':
    case 'tee': {
      h = 1.6;
      add(cyl(0.45, 1.6, 10), [0, 0.8, 0]);
      add(cyl(0.3, 1.6, 8), [0, 1.1, 0], [0, 0, Math.PI / 2]);
      break;
    }
    case 'pump': {
      h = 1.8;
      add(new THREE.BoxGeometry(3, 0.3, 1.4), [0, 0.15, 0], undefined, 30);
      add(cyl(0.6, 1.2, 12), [-0.6, 1, 0], [0, 0, Math.PI / 2]);
      add(new THREE.BoxGeometry(1, 1, 1), [0.8, 0.8, 0], undefined, 30);
      break;
    }
    case 'electrolyser': {
      h = 3;
      add(new THREE.BoxGeometry(26, 6, 14, 1, 1, 1), [0, 3, 0], undefined, 30); // hall outline
      for (let k = 0; k < 4; k++) {
        const z = -4.5 + k * 3;
        add(new THREE.BoxGeometry(18, 1.8, 1.4, 12, 1, 1), [0, 1.2, z]);
        add(cyl(0.35, 18, 8), [0, 2.5, z], [0, 0, Math.PI / 2]);
      }
      break;
    }
    case 'tank': {
      const [r, hh] = e.size!;
      h = hh;
      add(cyl(r, hh, 20), [0, hh / 2, 0]);
      add(cyl(r + 0.6, hh * 0.6, 20), [0, hh * 0.3, 0]);
      add(new THREE.SphereGeometry(r, 20, 4, 0, Math.PI * 2, 0, Math.PI / 6), [0, hh - r * Math.cos(Math.PI / 6) + 0.01, 0]);
      for (let y = 2; y < hh; y += 2.5) ring(r + 0.02, y);
      break;
    }
    case 'stack': {
      const [r, hh] = e.size!;
      h = hh;
      add(cyl(r, hh, 8), [0, hh / 2, 0]);
      add(cyl(r * 2.2, 0.6, 8), [0, hh, 0]);
      for (const a of [0, 2.1, 4.2]) {
        const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, hh * 0.7, 0), new THREE.Vector3(Math.cos(a) * 5, 0, Math.sin(a) * 5)]);
        g.add(new THREE.LineSegments(geo, lineMat));
      }
      break;
    }
    case 'drum': {
      const [r, len] = e.size!;
      h = r * 2 + 1.2;
      add(cyl(r, len, 14), [0, r + 1.2, 0], [0, 0, Math.PI / 2]);
      for (const sx of [1, -1]) add(new THREE.SphereGeometry(r, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), [(sx * len) / 2, r + 1.2, 0], [0, 0, -sx * Math.PI / 2]);
      for (const x of [-len / 3, len / 3]) add(new THREE.BoxGeometry(0.4, 1.2, r * 1.6), [x, 0.6, 0], undefined, 30);
      add(cyl(0.2, 0.8, 8), [len / 4, r * 2 + 1.5, 0]);
      break;
    }
    case 'silo': {
      const [r, hh] = e.size!;
      h = hh + 3;
      add(cyl(r, hh, 16), [0, hh / 2 + 3, 0]);
      add(new THREE.ConeGeometry(r, 2.4, 16, 1, true), [0, 1.8 + 0.6, 0], [Math.PI, 0, 0]);
      add(new THREE.ConeGeometry(r, 1, 16, 1, true), [0, hh + 3.5, 0]);
      for (const a of [0.8, 2.4, 4, 5.6]) add(new THREE.BoxGeometry(0.15, 3, 0.15), [Math.cos(a) * r * 0.9, 1.5, Math.sin(a) * r * 0.9], undefined, 30);
      break;
    }
    case 'aircooler': {
      h = 4;
      add(new THREE.BoxGeometry(7, 0.8, 3.2, 3, 1, 1), [0, 3.4, 0]);
      for (const x of [-2.3, 0, 2.3]) add(new THREE.TorusGeometry(0.9, 0.05, 3, 18), [x, 3.85, 0], [Math.PI / 2, 0, 0], 30);
      for (const x of [-3.3, 3.3]) for (const z of [-1.4, 1.4]) add(new THREE.BoxGeometry(0.15, 3, 0.15), [x, 1.5, z], undefined, 30);
      break;
    }
    case 'furnace': {
      h = 12;
      add(new THREE.BoxGeometry(5, 5, 4, 1, 2, 1), [0, 2.5, 0]);
      add(new THREE.CylinderGeometry(0.5, 1.4, 2, 8, 1, true), [0, 6, 0]);
      add(cyl(0.5, 6, 8), [0, 10, 0]);
      break;
    }
    case 'skid': {
      h = 3.2;
      add(new THREE.BoxGeometry(5, 0.3, 2.6), [0, 0.15, 0], undefined, 30);
      for (const x of [-1.6, -0.5, 0.6, 1.7]) add(cyl(0.4, 2.6, 10), [x, 1.6, 0]);
      add(cyl(0.12, 4.4, 6), [0, 2.9, 0.6], [0, 0, Math.PI / 2]);
      break;
    }
    case 'rotary': {
      h = 3.4;
      add(cyl(1.2, 10, 14), [0, 2, 0], [0, 0, Math.PI / 2 - 0.05]);
      for (const x of [-3, 3]) add(new THREE.TorusGeometry(1.35, 0.12, 4, 18), [x, 2, 0], [0, Math.PI / 2, 0], 30);
      for (const x of [-3, 3]) add(new THREE.BoxGeometry(0.6, 1, 2.6), [x, 0.5, 0], undefined, 30);
      break;
    }
    case 'machine': {
      const [w, hh, d] = e.size ?? [4, 3, 3];
      h = hh;
      add(new THREE.BoxGeometry(w, hh, d, Math.max(1, Math.round(w / 3)), 1, 1), [0, hh / 2, 0]);
      add(new THREE.BoxGeometry(w * 0.3, hh * 0.35, d * 0.6), [w * 0.25, hh + hh * 0.17, 0], undefined, 30);
      break;
    }
    case 'building': {
      const [w, hh, d] = e.size ?? [8, 5, 7];
      h = hh;
      add(new THREE.BoxGeometry(w, hh, d, 3, 1, 2), [0, hh / 2, 0]);
      const roof = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-w / 2, hh, 0), new THREE.Vector3(w / 2, hh, 0)]);
      g.add(new THREE.LineSegments(roof, lineMat));
      break;
    }
    case 'solar': {
      h = 2.4;
      for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) add(new THREE.BoxGeometry(5, 0.08, 2, 4, 1, 2), [c * 5.6 - 2.8, 1.4, r * 3 - 4.5], [-0.35, 0, 0], 30);
      break;
    }
    case 'pylon': {
      h = 12;
      add(new THREE.CylinderGeometry(0.3, 1.6, 12, 4, 3, true), [0, 6, 0]);
      add(new THREE.BoxGeometry(5, 0.2, 0.2), [0, 10.5, 0], undefined, 30);
      break;
    }
    case 'greenhouse': {
      h = 5;
      for (let k = 0; k < 3; k++) {
        const arch = new THREE.CylinderGeometry(2.4, 2.4, 14, 12, 4, true, -Math.PI / 2, Math.PI);
        add(arch, [k * 4.8 - 4.8, 2.4, 0], [Math.PI / 2, 0, 0]);
      }
      break;
    }
    case 'truck': {
      h = 3;
      add(new THREE.BoxGeometry(6, 2.6, 2.4), [-0.8, 1.7, 0]);
      add(new THREE.BoxGeometry(1.8, 2, 2.3), [3.2, 1.4, 0], undefined, 30);
      for (const x of [-2.6, 0.4, 3]) for (const z of [-1.2, 1.2]) add(new THREE.TorusGeometry(0.45, 0.08, 4, 12), [x, 0.45, z], undefined, 30);
      break;
    }
    case 'terminal': {
      h = 1.5;
      add(new THREE.CylinderGeometry(1.8, 1.8, 0.2, 20, 1, true), [0, 0.1, 0]);
      const dir = e.terminal === 'in' ? 1 : -1;
      add(new THREE.ConeGeometry(0.7, 1.4, 4, 1, true), [dir * 0.2, 1.2, 0], [0, 0, -dir * Math.PI / 2], 30);
      add(cyl(0.35, 2.2, 8), [-dir * 1.3, 1.2, 0], [0, 0, Math.PI / 2]);
      break;
    }
  }
  return { g, h };
}

function makeLabel(text: string, color: string, accent = false): THREE.Sprite {
  const c = document.createElement('canvas');
  const s = 2;
  c.width = 256 * s;
  c.height = 64 * s;
  const x = c.getContext('2d')!;
  x.scale(s, s);
  x.font = '600 26px "Inter Variable", Inter, system-ui, sans-serif';
  const w = Math.min(240, x.measureText(text).width + 24);
  x.fillStyle = accent ? 'rgba(255,201,101,0.18)' : 'rgba(4,20,44,0.55)';
  x.strokeStyle = accent ? 'rgba(255,201,101,0.9)' : 'rgba(191,230,255,0.7)';
  x.lineWidth = 1.5;
  const r = 14;
  const ox = (256 - w) / 2;
  x.beginPath();
  x.roundRect(ox, 12, w, 40, r);
  x.fill();
  x.stroke();
  x.fillStyle = accent ? '#ffd98a' : color;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(text, 128, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, opacity: 0 }));
  sp.scale.set(8.4, 2.1, 1);
  sp.renderOrder = 10;
  return sp;
}

const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);


const PIPE_STYLE: Record<string, { elev: number; color: number | null; dashed?: boolean }> = {
  material: { elev: 4.6, color: null },
  utility: { elev: 6.6, color: 0x6ee7b7, dashed: true },
  waste: { elev: 3.4, color: 0xff9f7a },
  energy: { elev: 7.4, color: 0xffd166 },
  info: { elev: 2.6, color: 0x9fb4d0, dashed: true },
};

export interface Plant3DProps {
  nodes: DNode[];
  edges: DEdge[];
  title: string;
  subtitle?: string;
  /** Equipment highlighted in both views (PFD node id). */
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  /** Hide the equipment list (used side by side with the 2D diagram). */
  compact?: boolean;
}

export default function Plant3D({ nodes, edges, title, subtitle, selectedId = null, onSelect, compact = false }: Plant3DProps) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<{ replay: () => void; setSpin: (on: boolean) => void; focus: (id: string | null) => void } | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const [stage, setStage] = useState<{ s: number; k: number }>({ s: 0, k: 0 });
  const [spin, setSpin] = useState(true);
  const [failed, setFailed] = useState(false);
  const [hover, setHover] = useState<{ tag: string; name: string; x: number; y: number } | null>(null);

  // Rebuild only when the drawing itself changes (not on every selection or re-render).
  const sig = useMemo(
    () => JSON.stringify([nodes.map((n) => [n.id, n.symbol, n.tag ?? '', n.label, Math.round(n.x / 10), Math.round(n.y / 10)]), edges.map((e) => [e.from, e.to, e.kind ?? ''])]),
    [nodes, edges],
  );
  const layout = useMemo(() => layoutFromDiagram(nodes), [sig]); // eslint-disable-line react-hooks/exhaustive-deps
  const edgesRef = useRef(edges);
  edgesRef.current = edges;
  const selRef = useRef(selectedId);
  selRef.current = selectedId;

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' });
    } catch {
      setFailed(true);
      return;
    }
    const { equip, width, depth } = layout;
    const P = palette();
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setClearColor(P.bg, 1);
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const R = Math.max(36, width * 0.92, depth * 1.3);
    scene.fog = new THREE.Fog(P.bg, R * 1.1, R * 2.4);
    const camera = new THREE.PerspectiveCamera(38, 1, 0.5, R * 6);
    camera.position.set(R * 0.5, R * 0.4, R * 0.56);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 2.5, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.autoRotate = !reduce;
    controls.autoRotateSpeed = 0.6;
    controls.minDistance = R * 0.3;
    controls.maxDistance = R * 1.8;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.enablePan = false;

    // ground: blueprint grid + dashed plot boundary
    const gsize = Math.ceil((R * 1.5) / 10) * 10;
    const grid = new THREE.GridHelper(gsize, gsize / 2, P.grid, P.gridMinor);
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.55;
    scene.add(grid);
    const boundary = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(width, 0.01, depth)), new THREE.LineDashedMaterial({ color: P.line, dashSize: 1.2, gapSize: 0.8, transparent: true, opacity: 0.6 }));
    boundary.computeLineDistances();
    boundary.position.y = 0.02;
    scene.add(boundary);

    // selection ring
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.2, 3.6, 40), new THREE.MeshBasicMaterial({ color: P.accent, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    scene.add(ring);

    // equipment, assembled column by column (process order)
    const items: { e: Equip; g: THREE.Group; label: THREE.Sprite; h: number; start: number; from: THREE.Vector3 }[] = [];
    const byId = new Map<string, { x: number; z: number; h: number }>();
    const order = [...equip].sort((a, b) => a.col - b.col || a.at[1] - b.at[1]);
    const step = Math.min(0.16, 4 / Math.max(1, order.length));
    order.forEach((e, k) => {
      const { g, h } = buildEquip(e, P);
      g.position.set(e.at[0], 0, e.at[1]);
      g.userData = { id: e.id, tag: e.tag, name: e.name };
      scene.add(g);
      const label = makeLabel(e.tag.length > 22 ? e.tag.slice(0, 21) + '…' : e.tag, P.label, e.kind === 'tank' || e.kind === 'converter');
      label.scale.multiplyScalar(Math.max(1, R / 75));
      label.position.set(e.at[0], h + 2.2, e.at[1]);
      scene.add(label);
      const ang = k * 2.39996;
      items.push({ e, g, label, h, start: reduce ? -1 : 0.25 + k * step, from: new THREE.Vector3(Math.cos(ang) * R * 0.3, R * 0.25 + (k % 5) * 4, Math.sin(ang) * R * 0.3) });
      byId.set(e.id, { x: e.at[0], z: e.at[1], h });
    });

    // pipes: orthogonal runs, elevation and colour by stream type, drawn progressively
    const pipes: { line: THREE.Line; count: number; start: number; curve: THREE.CurvePath<THREE.Vector3>; from: string; to: string }[] = [];
    const tAssembled = reduce ? 0 : 0.25 + order.length * step + 0.8;
    const pstep = Math.min(0.07, 2.5 / Math.max(1, edgesRef.current.length));
    edgesRef.current.forEach((ed, k) => {
      const A = byId.get(ed.from);
      const B = byId.get(ed.to);
      if (!A || !B) return;
      const st = PIPE_STYLE[ed.kind ?? 'material'] ?? PIPE_STYLE.material;
      const y = st.elev + (k % 3) * 0.35;
      const pts = [
        new THREE.Vector3(A.x, Math.min(A.h, 2.2), A.z),
        new THREE.Vector3(A.x, y, A.z),
        new THREE.Vector3(B.x, y, A.z),
        new THREE.Vector3(B.x, y, B.z),
        new THREE.Vector3(B.x, Math.min(B.h, 2.2), B.z),
      ];
      const curve = new THREE.CurvePath<THREE.Vector3>();
      for (let i = 0; i < pts.length - 1; i++) if (pts[i].distanceTo(pts[i + 1]) > 1e-3) curve.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
      if (!curve.curves.length) return;
      const sampled = curve.getSpacedPoints(60);
      const geo = new THREE.BufferGeometry().setFromPoints(sampled);
      geo.setDrawRange(0, reduce ? sampled.length : 0);
      const color = st.color ?? P.pipe;
      const mat = st.dashed ? new THREE.LineDashedMaterial({ color, dashSize: 0.8, gapSize: 0.5, transparent: true, opacity: 1 }) : new THREE.LineBasicMaterial({ color, transparent: true, opacity: 1 });
      const line = new THREE.Line(geo, mat);
      if (st.dashed) line.computeLineDistances();
      scene.add(line);
      pipes.push({ line, count: sampled.length, start: reduce ? -1 : tAssembled + k * pstep, curve, from: ed.from, to: ed.to });
    });
    // flowing "molecules" along the pipes once assembled
    const flowMat = new THREE.PointsMaterial({ color: P.accent, size: 0.95, transparent: true, opacity: 0.95 });
    const flowN = pipes.length * 2;
    const flowGeo = new THREE.BufferGeometry();
    const flowPos = new Float32Array(Math.max(1, flowN) * 3);
    flowGeo.setAttribute('position', new THREE.BufferAttribute(flowPos, 3));
    const flow = new THREE.Points(flowGeo, flowMat);
    flow.visible = false;
    scene.add(flow);
    let tFlowNow = reduce ? 0 : tAssembled + pipes.length * pstep + 0.6;

    const resize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = Math.min(68, Math.max(38, (2 * Math.atan(Math.tan((33 * Math.PI) / 180) / camera.aspect) * 180) / Math.PI));
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    // hover + click (a click selects the same equipment on the PFD)
    const ray = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    const pick = (ev: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect();
      mouse.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(mouse, camera);
      const hit = ray.intersectObjects(items.map((i) => i.g), true).find((h) => h.object instanceof THREE.Mesh);
      let o: THREE.Object3D | null = hit?.object ?? null;
      while (o && !o.userData.id) o = o.parent;
      return { o, r };
    };
    const onMove = (ev: PointerEvent) => {
      const { o, r } = pick(ev);
      renderer.domElement.style.cursor = o ? 'pointer' : 'grab';
      setHover(o ? { tag: o.userData.tag, name: o.userData.name, x: ev.clientX - r.left, y: ev.clientY - r.top } : null);
    };
    let down: { x: number; y: number } | null = null;
    const onDown = (ev: PointerEvent) => (down = { x: ev.clientX, y: ev.clientY });
    const onUp = (ev: PointerEvent) => {
      if (!down || Math.hypot(ev.clientX - down.x, ev.clientY - down.y) > 5) return;
      const { o } = pick(ev);
      const id = (o?.userData.id as string | undefined) ?? null;
      onSelectRef.current?.(id === selRef.current ? null : id);
    };
    const onLeave = () => setHover(null);
    renderer.domElement.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointerup', onUp);
    renderer.domElement.addEventListener('pointerleave', onLeave);

    let t0 = performance.now();
    let visible = true;
    let raf = 0;
    let focus: string | null = selRef.current;
    const io = new IntersectionObserver(([en]) => {
      visible = en.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(tick);
    });
    io.observe(el);
    let lastStage = '';
    function tick(now: number) {
      raf = 0;
      if (!visible || document.hidden) return;
      const t = (now - t0) / 1000;
      let placed = 0;
      for (const it of items) {
        const p = it.start < 0 ? 1 : ease((t - it.start) / 0.9);
        if (p > 0) placed++;
        it.g.position.set(it.e.at[0] + it.from.x * (1 - p), it.from.y * (1 - p), it.e.at[1] + it.from.z * (1 - p));
        it.g.rotation.y = (1 - p) * 1.6;
        const on = !focus || it.e.id === focus;
        const dim = on ? 1 : 0.22;
        it.g.traverse((o) => {
          const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
          if (!m) return;
          m.opacity = (o instanceof THREE.LineSegments ? 0.95 : P.faceOp * (focus && on ? 2.6 : 1)) * Math.min(1, p * 1.4) * dim;
          if (o instanceof THREE.LineSegments) m.color.setHex(focus && on ? P.accent : P.line);
        });
        (it.label.material as THREE.SpriteMaterial).opacity = (it.start < 0 ? 1 : ease((t - it.start - 0.7) / 0.5)) * (on ? 1 : 0.15);
      }
      let drawn = 0;
      for (const pp of pipes) {
        const p = pp.start < 0 ? 1 : ease((t - pp.start) / 0.8);
        pp.line.geometry.setDrawRange(0, Math.floor(p * pp.count));
        (pp.line.material as THREE.LineBasicMaterial).opacity = !focus || pp.from === focus || pp.to === focus ? 1 : 0.25;
        if (p >= 1) drawn++;
      }
      if (t > tFlowNow && flowN) {
        flow.visible = true;
        for (let i = 0; i < flowN; i++) {
          const pp = pipes[i % pipes.length];
          const v = pp.curve.getPointAt((t * 0.18 + i * 0.37) % 1);
          flowPos[i * 3] = v.x;
          flowPos[i * 3 + 1] = v.y;
          flowPos[i * 3 + 2] = v.z;
        }
        flowGeo.attributes.position.needsUpdate = true;
      }
      const sel = focus ? byId.get(focus) : undefined;
      const rm = ring.material as THREE.MeshBasicMaterial;
      if (sel) {
        ring.position.set(sel.x, 0.05, sel.z);
        ring.scale.setScalar(1 + 0.08 * Math.sin(t * 4));
        rm.opacity = 0.85;
      } else rm.opacity = 0;
      const s = drawn === pipes.length && placed === items.length ? 2 : placed === items.length ? 1 : 0;
      const key = `${s}:${placed}`;
      if (key !== lastStage) {
        lastStage = key;
        setStage({ s, k: placed });
      }
      controls.update();
      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    }
    const onVis = () => {
      if (!document.hidden && visible && !raf) raf = requestAnimationFrame(tick);
    };
    document.addEventListener('visibilitychange', onVis);
    raf = requestAnimationFrame(tick);

    api.current = {
      replay: () => {
        t0 = performance.now();
        const tA = 0.25 + items.length * step + 0.8;
        items.forEach((it, k) => (it.start = 0.25 + k * step));
        pipes.forEach((pp, k) => (pp.start = tA + k * pstep));
        tFlowNow = tA + pipes.length * pstep + 0.6;
        flow.visible = false;
      },
      setSpin: (on) => (controls.autoRotate = on),
      focus: (id) => {
        focus = id;
        const p = id ? byId.get(id) : undefined;
        if (p) controls.target.set(p.x * 0.6, 2.5, p.z * 0.6);
        else controls.target.set(0, 2.5, 0);
      },
    };

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('pointerleave', onLeave);
      controls.dispose();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
        else if (mat) {
          (mat as THREE.SpriteMaterial).map?.dispose();
          mat.dispose();
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
      api.current = null;
    };
  }, [layout]);

  // Selection from the PFD (or the list) highlights the same equipment here.
  useEffect(() => {
    api.current?.focus(selectedId);
  }, [selectedId, layout]);

  const equipment = layout.equip.filter((e) => !e.terminal);
  const n = layout.equip.length;
  const selected = layout.equip.find((e) => e.id === selectedId);
  return (
    <div className={`plant3d${compact ? ' compact' : ''}`}>
      <div className="plant3d-stage" ref={host} aria-label={`Interactive 3D model of the ${title}, built from the process flow diagram. Drag to rotate, scroll or pinch to zoom, click equipment to select it on the diagram.`} role="img">
        {failed && <div className="plant3d-fallback">3D view needs WebGL, which this browser has turned off. The 2D diagram above shows the same plant.</div>}
        <div className="plant3d-caption">
          <span className="plant3d-step">{stage.s === 2 ? 'Plant assembled' : stage.s === 1 ? 'Connecting streams' : `Placing equipment · ${stage.k} of ${n}`}</span>
          <b>{selected ? `${selected.tag !== selected.name ? selected.tag + ' · ' : ''}${selected.name}` : title}</b>
          <span>{selected ? 'Selected on the diagram and in 3D. Click it again, or empty space, to clear.' : subtitle ?? 'Drag to rotate 360°, scroll or pinch to zoom. Click equipment to find it on the diagram.'}</span>
        </div>
        {hover && (
          <div className="plant3d-tip" style={{ left: hover.x + 14, top: hover.y + 14 }}>
            <b>{hover.tag}</b> {hover.tag !== hover.name ? hover.name : ''}
          </div>
        )}
        <div className="plant3d-controls">
          <button className="btn sm" onClick={() => api.current?.replay()}>
            ↻ Replay assembly
          </button>
          <button
            className="btn sm"
            onClick={() => {
              setSpin((s) => !s);
              api.current?.setSpin(!spin);
            }}
          >
            {spin ? '❚❚ Stop rotation' : '▶ Rotate'}
          </button>
        </div>
      </div>
      {!compact && <div className="plant3d-legend">
        <div className="plant3d-legend-head small muted">{equipment.length} equipment items · {edges.length} streams</div>
        {equipment.map((e, k) => (
          <button key={e.id} className={`plant3d-area${selectedId === e.id ? ' on' : ''}${stage.k > k || stage.s > 0 ? ' done' : ''}`} onClick={() => onSelect?.(selectedId === e.id ? null : e.id)}>
            <span className="plant3d-n">{k + 1}</span>
            <span>
              <b>{e.name}</b>
              <small>{e.tag !== e.name ? e.tag : ' '}</small>
            </span>
          </button>
        ))}
        <p className="tiny muted">Built live from the process flow diagram: each symbol becomes equipment and each stream a pipe (green dashed = utility, orange = waste, yellow = energy). Layout follows the diagram; illustrative, not to scale.</p>
      </div>}
    </div>
  );
}
