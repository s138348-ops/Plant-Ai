/** Home hero: a live, cinematic 3D render of an Omani coastal industrial plant at dusk.
 *  Process columns, spheres and tanks with working lights, a burning flare, a steaming cooling tower,
 *  a solar field and wind turbines, under a sunset sky by the sea; the camera drifts slowly around it.
 *  Original artwork (illustrative, not a specific plant). Works offline; falls back to the SVG scene
 *  when WebGL is unavailable, and holds a still frame when the viewer prefers reduced motion. */
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import HeroScene from './HeroScene';

// deterministic pseudo-random so the scene is identical on every load
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { sunDir: { value: new THREE.Vector3(-1, 0.035, -0.55).normalize() } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vDir; uniform vec3 sunDir;
      void main(){
        float h = clamp(vDir.y, -0.2, 1.0);
        vec3 zenith = vec3(0.16, 0.08, 0.06);
        vec3 mid = vec3(0.42, 0.24, 0.20);
        vec3 horizon = vec3(0.85, 0.42, 0.24);
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.18, h));
        col = mix(col, zenith, smoothstep(0.18, 0.75, h));
        float s = max(dot(normalize(vDir), sunDir), 0.0);
        col += vec3(1.0, 0.5, 0.22) * pow(s, 16.0) * 0.6;   // sun halo
        col += vec3(1.0, 0.85, 0.6) * pow(s, 2000.0) * 4.0;   // sun disc
        col = mix(col, vec3(0.9, 0.45, 0.25), smoothstep(0.02, -0.12, h) * 0.6);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

function buildScene(scene: THREE.Scene) {
  const R = rng(7);
  const anim: ((t: number) => void)[] = [];
  const steel = new THREE.MeshStandardMaterial({ color: 0xc9ccd2, metalness: 0.75, roughness: 0.35 });
  const white = new THREE.MeshStandardMaterial({ color: 0xe9e6df, metalness: 0.25, roughness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b313a, metalness: 0.6, roughness: 0.55 });
  const lamp = new THREE.MeshBasicMaterial({ color: 0xffc27a });
  const lampCool = new THREE.MeshBasicMaterial({ color: 0xcfe7ff });

  // sky, fog, light
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), skyMaterial()));
  scene.fog = new THREE.FogExp2(0x3a3440, 0.0016);
  scene.add(new THREE.HemisphereLight(0xe8c9a8, 0x4a3426, 1.0));
  const fill = new THREE.DirectionalLight(0xffd2a8, 0.9); fill.position.set(200, 120, 300); scene.add(fill);
  const sun = new THREE.DirectionalLight(0xffb27a, 2.6);
  sun.position.set(-480, 45, -260);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -140, right: 140, top: 140, bottom: -140, near: 10, far: 1200 });
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  // desert ground with gentle dunes
  const g = new THREE.PlaneGeometry(1600, 1600, 160, 160);
  const pos = g.attributes.position;
  for (let k = 0; k < pos.count; k++) {
    const x = pos.getX(k), y = pos.getY(k);
    const d = Math.hypot(x, y);
    pos.setZ(k, d > 160 ? Math.sin(x * 0.012) * Math.cos(y * 0.009) * 6 * Math.min(1, (d - 160) / 200) : 0);
  }
  g.computeVertexNormals();
  const ground = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x8a6a4e, roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(260, 200), new THREE.MeshStandardMaterial({ color: 0x4a4744, roughness: 0.85 }));
  pad.rotation.x = -Math.PI / 2; pad.position.set(10, 0.05, -20); pad.receiveShadow = true;
  scene.add(pad);

  // the sea behind the plant
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(2400, 900), new THREE.MeshStandardMaterial({ color: 0x4a2e22, metalness: 0.9, roughness: 0.18 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.3, -560);
  scene.add(sea);

  const add = (m: THREE.Mesh) => { m.castShadow = true; m.receiveShadow = true; scene.add(m); return m; };
  const lightDots = (x: number, z: number, h: number, r: number, n: number, mat = lamp) => {
    const geo = new THREE.SphereGeometry(0.42, 6, 6);
    for (let k = 0; k < n; k++) {
      const a = R() * Math.PI * 2, y = 3 + R() * (h - 4);
      const s = new THREE.Mesh(geo, mat);
      s.position.set(x + Math.cos(a) * (r + 0.3), y, z + Math.sin(a) * (r + 0.3));
      scene.add(s);
    }
  };

  // distillation columns with platforms and lights
  const columns: [number, number, number, number][] = [[-6, -30, 46, 2.6], [2, -36, 58, 3.2], [10, -28, 38, 2.2], [-14, -40, 34, 2.0]];
  for (const [x, z, h, r] of columns) {
    add(new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.08, h, 28), steel)).position.set(x, h / 2, z);
    add(new THREE.Mesh(new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), steel)).position.set(x, h, z);
    for (let y = 8; y < h; y += 7) {
      const ring = add(new THREE.Mesh(new THREE.TorusGeometry(r + 1.1, 0.18, 6, 32), dark));
      ring.rotation.x = Math.PI / 2; ring.position.set(x, y, z);
    }
    lightDots(x, z, h, r, Math.round(h / 3));
  }

  // second process train (reformer box, smaller vessels, stack)
  add(new THREE.Mesh(new THREE.BoxGeometry(22, 16, 12), dark)).position.set(-34, 8, -36);
  for (let k = 0; k < 6; k++) add(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 6, 8), steel)).position.set(-42 + k * 3.2, 19, -36);
  lightDots(-34, -36, 16, 8, 8);
  for (const [x, z, h] of [[18, -14, 16], [23, -18, 20], [-24, -18, 14], [-20, -52, 26]] as [number, number, number][]) {
    add(new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, h, 18), steel)).position.set(x, h / 2, z);
    lightDots(x, z, h, 1.6, 3);
  }
  add(new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.9, 52, 14), white)).position.set(-28, 26, -30);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff3a2a })); tip.position.set(-28, 52.5, -30); scene.add(tip);
  // control room and warehouse with lit windows
  for (const [x, z, w, d, h] of [[-4, 6, 26, 10, 7], [40, -4, 18, 12, 9]] as [number, number, number, number, number][]) {
    add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), white)).position.set(x, h / 2, z);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.8, 1.2), lamp); win.position.set(x, h * 0.6, z + d / 2 + 0.05); scene.add(win);
  }

  // structure / pipe rack
  for (let k = 0; k < 9; k++) {
    for (const zz of [-14, -8]) add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 9, 0.6), dark)).position.set(-40 + k * 8, 4.5, zz);
  }
  for (const y of [5.5, 8.5]) {
    add(new THREE.Mesh(new THREE.BoxGeometry(66, 0.5, 7), dark)).position.set(-8, y, -11);
    for (let p = 0; p < 4; p++) {
      const pipe = add(new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 66, 10), p % 2 ? white : steel));
      pipe.rotation.z = Math.PI / 2; pipe.position.set(-8, y + 0.7, -13.5 + p * 1.6);
    }
  }
  for (let k = 0; k < 12; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.3, 6, 6), lampCool); s.position.set(-38 + k * 6, 9.6, -11); scene.add(s); }

  // spherical storage (LPG / ammonia)
  for (const [x, z] of [[34, -48], [48, -44], [41, -60]]) {
    add(new THREE.Mesh(new THREE.SphereGeometry(7.5, 32, 20), white)).position.set(x, 9.5, z);
    for (let a = 0; a < 6; a++) add(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 9.5, 6), dark)).position.set(x + Math.cos(a) * 6.4, 4.75, z + Math.sin(a) * 6.4);
    lightDots(x, z, 16, 7.5, 5);
  }
  // cylindrical tank farm
  for (let k = 0; k < 5; k++) {
    const x = -70 + (k % 3) * 22, z = -48 - Math.floor(k / 3) * 22;
    add(new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 12, 40), white)).position.set(x, 6, z);
    add(new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.2, 0.6, 40), steel)).position.set(x, 12.2, z);
    lightDots(x, z, 12, 9, 3);
  }

  // cooling tower with rising steam
  const prof: THREE.Vector2[] = [];
  for (let k = 0; k <= 20; k++) { const t = k / 20; prof.push(new THREE.Vector2(12 - 5.2 * Math.sin(t * Math.PI * 0.82) + t * 1.5, t * 34)); }
  const tower = add(new THREE.Mesh(new THREE.LatheGeometry(prof, 48), new THREE.MeshStandardMaterial({ color: 0xb9b2a8, roughness: 0.9, side: THREE.DoubleSide })));
  tower.position.set(-44, 0, -84);

  const puff = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d')!; const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const steam: THREE.Sprite[] = [];
  for (let k = 0; k < 26; k++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, color: 0xd9cfc8, transparent: true, depthWrite: false, opacity: 0 }));
    sp.userData.p = k / 26; scene.add(sp); steam.push(sp);
  }
  anim.push((t) => {
    for (const sp of steam) {
      const p = (sp.userData.p + t * 0.035) % 1;
      sp.position.set(-44 + p * 30 + Math.sin(p * 9) * 2, 34 + p * 46, -84 - p * 6);
      const s = 10 + p * 34; sp.scale.set(s, s, 1);
      (sp.material as THREE.SpriteMaterial).opacity = Math.sin(p * Math.PI) * 0.42;
    }
  });

  // flare stack with a living flame
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, 70, 12), dark)).position.set(64, 35, -20);
  const flameTex = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128;
    const x = c.getContext('2d')!; const gr = x.createRadialGradient(32, 96, 2, 32, 80, 60);
    gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.25, 'rgba(255,190,80,0.95)'); gr.addColorStop(0.6, 'rgba(255,90,20,0.5)'); gr.addColorStop(1, 'rgba(255,60,0,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 128);
    return new THREE.CanvasTexture(c);
  })();
  const flames = [0, 1, 2].map((k) => {
    const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    f.position.set(64, 74 + k, -20); scene.add(f); return f;
  });
  const flareLight = new THREE.PointLight(0xff8a3a, 900, 160, 1.6);
  flareLight.position.set(64, 76, -20); scene.add(flareLight);
  anim.push((t) => {
    flames.forEach((f, k) => {
      const n = Math.sin(t * 9 + k * 2.1) * 0.5 + Math.sin(t * 23 + k) * 0.3;
      f.scale.set(5 + n * 1.2 - k, 11 + n * 3 - k * 2, 1);
      f.position.x = 64 + Math.sin(t * 3 + k) * 0.6 + k * 0.6;
    });
    flareLight.intensity = 800 + Math.sin(t * 17) * 160;
  });

  // solar field in the foreground (left)
  const panelGeo = new THREE.BoxGeometry(6, 0.15, 3.4);
  const panelMat = new THREE.MeshStandardMaterial({ color: 0x5a3a2e, metalness: 0.7, roughness: 0.32 });
  const rows = 9, cols = 14;
  const panels = new THREE.InstancedMesh(panelGeo, panelMat, rows * cols);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(-0.42, 0.25, 0);
  let n = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    q.setFromEuler(e);
    m.compose(new THREE.Vector3(-150 + c * 7.4, 2.2, 40 + r * 7.6), q, new THREE.Vector3(1, 1, 1));
    panels.setMatrixAt(n++, m);
  }
  panels.castShadow = true; panels.receiveShadow = true; scene.add(panels);

  // wind turbines on the far ridge, blades turning
  for (let k = 0; k < 5; k++) {
    const x = -300 + k * 85 + R() * 20, z = -340 - R() * 60;
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.6, 70, 10), white)).position.set(x, 35, z);
    const hub = new THREE.Group(); hub.position.set(x, 70, z + 2); scene.add(hub);
    for (let b = 0; b < 3; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(1.6, 30, 0.4), white);
      blade.position.y = 15; const arm = new THREE.Group(); arm.rotation.z = (b * Math.PI * 2) / 3; arm.add(blade); hub.add(arm);
    }
    const red = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff3030 }));
    red.position.set(x, 72, z); scene.add(red);
    const speed = 0.5 + R() * 0.3, ph = R() * 6;
    anim.push((t) => { hub.rotation.z = -(t * speed + ph); (red.material as THREE.MeshBasicMaterial).color.setScalar(0).r = Math.sin(t * 2 + k) > 0.6 ? 1 : 0.25; });
  }

  // a ship on the sea with deck lights
  const hull = add(new THREE.Mesh(new THREE.BoxGeometry(60, 6, 10), dark)); hull.position.set(-120, 3, -380);
  add(new THREE.Mesh(new THREE.BoxGeometry(10, 10, 9), white)).position.set(-145, 11, -380);
  for (let k = 0; k < 10; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.5, 6, 6), lamp); s.position.set(-145 + k * 5.5, 7, -374.5); scene.add(s); }

  return anim;
}

export default function HeroPlant3D() {
  const host = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setFailed(true);
      return;
    }
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.className = 'hero-gl';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 1, 2000);
    const anim = buildScene(scene);
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.7, 0.45, 0.9);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());

    const size = () => {
      const w = el.clientWidth || 1, h = el.clientHeight || 1;
      renderer.setSize(w, h, false);
      composer.setSize(w, h);
      camera.aspect = w / h;
      // keep the plant framed on narrow screens
      camera.fov = w / h < 1 ? 58 : w / h < 1.5 ? 46 : 38;
      camera.updateProjectionMatrix();
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(el);

    let visible = true;
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; });
    io.observe(el);

    const clock = new THREE.Clock();
    let raf = 0, t0 = 4;
    const frame = () => {
      const t = reduce ? t0 : t0 + clock.getElapsedTime();
      const a = 0.62 + Math.sin(t * 0.045) * 0.32; // slow drift around the plant
      const r = 165 - Math.sin(t * 0.06) * 15;
      camera.position.set(Math.sin(a) * r, 26 + Math.sin(t * 0.08) * 5, Math.cos(a) * r + 20);
      camera.lookAt(0, 44, -30);
      for (const f of anim) f(t);
      composer.render();
    };
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (visible && !document.hidden) frame();
    };
    if (reduce) frame();
    else loop();
    el.dataset.ready = '1';

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      composer.dispose();
      scene.traverse((o) => {
        const mm = o as THREE.Mesh;
        mm.geometry?.dispose?.();
        const mats = Array.isArray(mm.material) ? mm.material : mm.material ? [mm.material] : [];
        mats.forEach((x) => { (x as THREE.MeshStandardMaterial).map?.dispose(); x.dispose(); });
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  if (failed) return <HeroScene />;
  return <div ref={host} className="hero-gl-host" role="img" aria-label="3D render: an Omani coastal process plant at dusk with a flare, cooling tower, storage spheres, a solar field and wind turbines" />;
}
