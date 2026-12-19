// Group 7 · CM3D · Phase 3 — walkable exhibition (three.js)
// Black room, one plinth + spotlight per piece, light switch (spots off → only the two lamps glow).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const ROOM = { w: 18, d: 12, h: 4.2 };          // x: -9..9, z: -6..6
const EYE = 1.55;
const ZONES = {
  lucia:  { label: 'LUCÍA',  sub: 'SolidWorks · AutoCAD drawing', color: 0xE02B2B },
  joao:   { label: 'JOÃO',   sub: 'SolidWorks',                   color: 0x1F3FA8 },
  martin: { label: 'MARTÍN', sub: 'SketchUp · SolidWorks',        color: 0xF2C200 },
  ines:   { label: 'INÊS',   sub: 'SolidWorks · Fusion 360',      color: 0xC69C6D }
};

// where each zone's plinths go: [x, z, facingAngle(rad, 0 = looking +z)]
function layout(pieces) {
  const by = { lucia: [], joao: [], martin: [], ines: [] };
  pieces.forEach(p => by[p.zone] && by[p.zone].push(p));
  const out = [];
  by.lucia.forEach((p, i) => out.push([p, -7.2 + i * 2.0, -4.3, 0]));
  by.joao.forEach((p, i) => out.push([p, 3.2 + i * 2.0, -4.3, 0]));
  by.martin.forEach((p, i) => out.push([p, -7.3, -1.2 + i * 2.2, Math.PI / 2]));
  const n = by.ines.length;
  by.ines.forEach((p, i) => {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2;      // ring in the middle, facing outwards
    const r = 1.75;
    out.push([p, Math.cos(a) * r + 1.2, Math.sin(a) * r + 0.6, Math.atan2(Math.cos(a), Math.sin(a))]);
  });
  return out;
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const radial = (inner, outer) => canvasTex(128, 128, (g, w) => {
  const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  gr.addColorStop(0, inner); gr.addColorStop(1, outer); g.fillStyle = gr; g.fillRect(0, 0, w, w);
});

export function startExpo(host, pieces, opts = {}) {
  const base = opts.base || 'f3/';
  const W = () => host.clientWidth, H = () => host.clientHeight;

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.setSize(W(), H());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  host.appendChild(renderer.domElement);
  renderer.domElement.tabIndex = 0;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050505);
  scene.fog = new THREE.Fog(0x050505, 14, 30);

  const camera = new THREE.PerspectiveCamera(58, W() / H(), 0.05, 60);
  const state = { x: 0, z: 5.0, yaw: 0, pitch: -0.06, fov: 58 };
  let fly = null;                                       // {from, to, t}

  // ---------- room ----------
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.28, metalness: 0.0 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.d), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.name = 'floor'; scene.add(floor);
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x0b0b0b, roughness: 0.95 });
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.d), new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 1 }));
  ceil.rotation.x = Math.PI / 2; ceil.position.y = ROOM.h; scene.add(ceil);
  [[0, -ROOM.d / 2, 0], [0, ROOM.d / 2, Math.PI], [-ROOM.w / 2, 0, Math.PI / 2], [ROOM.w / 2, 0, -Math.PI / 2]].forEach(([x, z, ry]) => {
    const len = (ry === 0 || ry === Math.PI) ? ROOM.w : ROOM.d;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, ROOM.h), wallMat);
    m.position.set(x, ROOM.h / 2, z); m.rotation.y = ry; scene.add(m);
  });
  // skirting light line (subtle) + ceiling tracks
  const trackMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.5, metalness: 0.6 });
  [-4.3, -1.2, 1.0, 3.2].forEach(z => {
    const t = new THREE.Mesh(new THREE.BoxGeometry(ROOM.w - 1, 0.04, 0.06), trackMat);
    t.position.set(0, ROOM.h - 0.02, z); scene.add(t);
  });

  const hemi = new THREE.HemisphereLight(0x9aa0b0, 0x111111, 0.35); scene.add(hemi);

  // ---------- wall graphics ----------
  function wallText(lines, w, h, color = '#fff', bg = null) {
    return canvasTex(1024, Math.round(1024 * h / w), (g, cw, ch) => {
      if (bg) { g.fillStyle = bg; g.fillRect(0, 0, cw, ch); }
      g.fillStyle = color; g.textBaseline = 'top';
      let y = lines[0][1] * 0.22;
      lines.forEach(([txt, size, weight = 800, italic = false]) => {
        g.font = `${italic ? 'italic ' : ''}${weight} ${size}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
        g.fillText(txt, 8, y); y += size * 1.08;
      });
    });
  }
  function addPanel(tex, w, h, x, y, z, ry, transparent = true) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent, toneMapped: false }));
    m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m;
  }
  // entrance title, on the front wall (behind the visitor at start) and the back wall
  addPanel(wallText([['CHAIRS', 210], ['And etc...', 120, 400, true], ['Group 7 · CM3D · Phase 3', 46, 400]], 5, 2.6), 5, 2.6, 0, 2.55, -ROOM.d / 2 + 0.02, 0);
  addPanel(wallText([['Exit', 80, 400, true]], 1.6, 0.4, '#777'), 1.6, 0.4, 0, 3.4, ROOM.d / 2 - 0.02, Math.PI);

  // De Stijl planes on the right wall + a "screen" with the dog animation
  const planes = [[0xE02B2B, 1.6, 2.6, 3.2, 1.9], [0x1F3FA8, 2.4, 0.9, 1.0, 0.75], [0xF2C200, 0.5, 0.6, 2.3, 1.5]];
  planes.forEach(([c, w, h, z, y]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }));
    m.position.set(ROOM.w / 2 - 0.02, y, z); m.rotation.y = -Math.PI / 2; scene.add(m);
  });
  let video = null;
  if (opts.video) {
    video = document.createElement('video');
    Object.assign(video, { src: opts.video, muted: true, loop: true, playsInline: true, crossOrigin: 'anonymous' });
    video.setAttribute('playsinline', ''); video.play().catch(() => {});
    const vt = new THREE.VideoTexture(video); vt.colorSpace = THREE.SRGBColorSpace;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.0), new THREE.MeshBasicMaterial({ map: vt, toneMapped: false }));
    scr.position.set(ROOM.w / 2 - 0.03, 1.75, -1.4); scr.rotation.y = -Math.PI / 2; scene.add(scr);
    addPanel(wallText([['The dog & the Dúplex', 64], ['Inês · Blender + Procreate · 165 frames', 38, 400]], 2.4, 0.42), 2.4, 0.42, ROOM.w / 2 - 0.03, 0.5, -1.4 + 0.45, -Math.PI / 2);
  }

  // ---------- pieces ----------
  const loader = new THREE.TextureLoader();
  const blob = radial('rgba(0,0,0,0.75)', 'rgba(0,0,0,0)');
  const poolTex = radial('rgba(255,236,200,0.9)', 'rgba(255,236,200,0)');
  const coneAlpha = canvasTex(4, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#000'); gr.addColorStop(0.15, '#333'); gr.addColorStop(1, '#000');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  const glowTex = radial('rgba(255,225,170,1)', 'rgba(255,200,120,0)');
  const spots = [], cones = [], pools = [], lampLights = [], glows = [], billboards = [], pickables = [], obstacles = [], glowMats = [];
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0xe8e6e1, roughness: 0.75 });

  layout(pieces).forEach(([p, x, z, face]) => {
    const isLamp = p.kind === 'lamp';
    const pw = p.pw || (isLamp ? 0.6 : 0.95), ph = isLamp ? 0.1 : (p.kind === 'stool' ? 0.32 : 0.3);
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = face; scene.add(g);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pw), plinthMat);
    plinth.position.y = ph / 2; g.add(plinth); plinth.userData.piece = p; pickables.push(plinth);
    obstacles.push({ x, z, r: pw * 0.72 + 0.25 });
    // zone stripe on the floor
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(pw + 0.3, 0.05), new THREE.MeshBasicMaterial({ color: ZONES[p.zone].color, toneMapped: false }));
    stripe.rotation.x = -Math.PI / 2; stripe.position.set(0, 0.002, pw / 2 + 0.22); g.add(stripe);
    // label on the plinth front
    const lab = wallText([[p.name, 64], [`${p.designer} · ${p.year}`, 36, 400], [`Modelled by ${p.by}`, 34, 400, true]], 1.0, 0.26, '#111');
    const lm = new THREE.Mesh(new THREE.PlaneGeometry(pw * 0.86, pw * 0.86 * 0.26), new THREE.MeshBasicMaterial({ map: lab, transparent: true }));
    lm.position.set(0, ph * 0.5, pw / 2 + 0.002); if (!isLamp) g.add(lm);
    else { lm.scale.setScalar(0.9); lm.rotation.x = -Math.PI / 2.4; lm.position.set(0, ph + 0.002, pw / 2 - 0.12); g.add(lm); }
    // blob shadow
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(pw * 0.95, pw * 0.95), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = ph + 0.003; g.add(sh);

    // spotlight from the ceiling, slightly in front so it lights the face of the piece
    const target = new THREE.Object3D(); target.position.set(x, ph + p.h * 0.45, z); scene.add(target);
    const off = new THREE.Vector3(0, 0, 1.0).applyAxisAngle(new THREE.Vector3(0, 1, 0), face);
    const sp = new THREE.SpotLight(0xfff1dc, 55, 0, 0.34, 0.55, 1.6);
    sp.position.set(x + off.x, ROOM.h - 0.05, z + off.z); sp.target = target; scene.add(sp); spots.push(sp);
    const coneH = ROOM.h - ph;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(Math.tan(0.34) * coneH * 0.9, coneH, 32, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffe9c4, alphaMap: coneAlpha, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    cone.position.set((sp.position.x + x) / 2, ph + coneH / 2, (sp.position.z + z) / 2);
    cone.lookAt(sp.position); cone.rotateX(Math.PI / 2); cones.push(cone); scene.add(cone);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(pw * 2.6, pw * 2.6), new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(x + off.x * 0.4, 0.004, z + off.z * 0.4); scene.add(pool); pools.push(pool);

    const top = ph;
    if (p.glb) {
      new GLTFLoader().load(base + p.glb, gltf => {
        const m = gltf.scene; m.position.y = top;
        m.rotation.y = p.rot !== undefined ? p.rot : (p.kind === 'lamp' ? 0.25 : 0.4);
        m.traverse(o => { if (o.isMesh) { o.userData.piece = p; pickables.push(o); } });
        if (p.glow3) {                                 // the two lamps: real light when the room goes dark
          const [gx, gy, gz] = p.glow3;
          const pl = new THREE.PointLight(0xffd59a, 0, 0, 1.25); pl.position.set(gx, gy - 0.06, gz); m.add(pl); lampLights.push(pl);
          const gs = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
          gs.scale.setScalar(0.75); gs.position.set(gx, gy - 0.1, gz); m.add(gs); glows.push(gs);
          const shade = m.getObjectByName('GLOW');
          if (shade) shade.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.emissive = new THREE.Color(0xffc477); o.material.emissiveIntensity = 0; glowMats.push(o.material); } });
        }
        g.add(m); needs = true;
      });
    } else {
      loader.load(base + p.img, tex => {
        tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
        const asp = tex.image.width / tex.image.height;
        const bw = p.h * asp;
        const mat = new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, emissive: 0x222222, emissiveMap: tex });
        const bb = new THREE.Mesh(new THREE.PlaneGeometry(bw, p.h), mat);
        bb.position.set(x, top + p.h / 2, z); bb.userData.piece = p; scene.add(bb);
        billboards.push(bb); pickables.push(bb);
        if (p.glow) {                                  // the two lamps: real light when the room goes dark
          const [u, v] = p.glow;
          const lx = (u - 0.5) * bw, ly = (0.5 - v) * p.h;
          const pl = new THREE.PointLight(0xffd59a, 0, 0, 1.25); pl.position.set(lx, ly, 0.12); bb.add(pl); lampLights.push(pl);
          const gs = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
          gs.scale.setScalar(p.kind === 'lamp' ? 0.9 : 0.5); gs.position.set(lx, ly, 0.06); bb.add(gs); glows.push(gs);
        }
        needs = true;
      });
    }
  });

  // zone signs on the walls
  const sign = (z, col, w, h) => wallText([[ZONES[z].label, 170], [ZONES[z].sub, 58, 400]], w, h, col);
  addPanel(sign('lucia', '#ff3b3b', 3.2, 0.95), 3.2, 0.95, -5.2, 3.15, -ROOM.d / 2 + 0.03, 0);
  addPanel(sign('joao', '#6f8bff', 3.2, 0.95), 3.2, 0.95, 5.2, 3.15, -ROOM.d / 2 + 0.03, 0);
  addPanel(sign('martin', '#F2C200', 3.2, 0.95), 3.2, 0.95, -ROOM.w / 2 + 0.03, 3.15, 0.9, Math.PI / 2);
  const ringSign = addPanel(sign('ines', '#d9ad7c', 1.9, 0.56), 1.9, 0.56, 1.2, 3.6, 0.6, 0);
  ringSign.userData.face = true;

  // ---------- interaction ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.22, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }));
  ring.rotation.x = -Math.PI / 2; ring.visible = false; scene.add(ring);
  const keys = {}; let drag = null, needs = true, running = true, lightsOn = true, lightK = 1, hoverPiece = null;

  function setNdc(e) { const r = renderer.domElement.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); }
  function pick(e) {
    setNdc(e); ray.setFromCamera(ndc, camera);
    const hp = ray.intersectObjects(pickables, false).filter(h => !h.object.material.map || alphaHit(h));
    const hf = ray.intersectObject(floor, false)[0];
    if (hp.length && (!hf || hp[0].distance < hf.distance)) return { piece: hp[0].object.userData.piece };
    if (hf) return { floor: hf.point };
    return {};
  }
  function alphaHit(h) {                     // ignore clicks on transparent parts of the cut-outs
    const img = h.object.material.map && h.object.material.map.image; if (!img || !h.uv) return true;
    if (!img._ctx) { const c = document.createElement('canvas'); c.width = 128; c.height = Math.round(128 * img.height / img.width); const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height); img._ctx = g; img._cw = c.width; img._ch = c.height; }
    const px = Math.floor(h.uv.x * img._cw), py = Math.floor((1 - h.uv.y) * img._ch);
    try { return img._ctx.getImageData(px, py, 1, 1).data[3] > 40; } catch (e) { return true; }
  }
  const el = renderer.domElement;
  el.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, yaw: state.yaw, pitch: state.pitch, moved: false }; el.setPointerCapture(e.pointerId); el.focus({ preventScroll: true }); });
  el.addEventListener('pointermove', e => {
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      if (drag.moved) { state.yaw = drag.yaw + dx * 0.004; state.pitch = Math.max(-0.7, Math.min(0.6, drag.pitch + dy * 0.003)); fly = null; needs = true; }
      return;
    }
    if (e.pointerType !== 'mouse') return;
    const r = pick(e); hoverPiece = r.piece || null; el.style.cursor = r.piece ? 'pointer' : (r.floor ? 'crosshair' : 'grab');
    ring.visible = !!r.floor; if (r.floor) ring.position.set(r.floor.x, 0.01, r.floor.z); needs = true;
  });
  el.addEventListener('pointerup', e => {
    const d = drag; drag = null; if (!d || d.moved) return;
    const r = pick(e);
    if (r.piece) goToPiece(r.piece.id);
    else if (r.floor) walkTo(r.floor.x, r.floor.z);
  });
  el.addEventListener('pointerleave', () => { ring.visible = false; needs = true; });
  el.addEventListener('wheel', e => { e.preventDefault(); state.fov = Math.max(24, Math.min(70, state.fov + e.deltaY * 0.03)); needs = true; }, { passive: false });
  el.addEventListener('keydown', e => { keys[e.key.toLowerCase()] = true; if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(e.key.toLowerCase())) e.preventDefault(); });
  el.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  const placed = {};
  layout(pieces).forEach(([p, x, z, face]) => { placed[p.id] = { x, z, face, p }; });

  function clampPos(x, z) {
    x = Math.max(-ROOM.w / 2 + 0.5, Math.min(ROOM.w / 2 - 0.5, x));
    z = Math.max(-ROOM.d / 2 + 0.5, Math.min(ROOM.d / 2 - 0.5, z));
    for (const o of obstacles) {
      const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz);
      if (d < o.r) { x = o.x + dx / (d || 1) * o.r; z = o.z + dz / (d || 1) * o.r; }
    }
    // the ring in the middle
    const cx = x - 1.2, cz = z - 0.6, cd = Math.hypot(cx, cz);
    if (cd < 1.0) { x = 1.2 + cx / (cd || 1) * 1.0; z = 0.6 + cz / (cd || 1) * 1.0; }
    return [x, z];
  }
  function startFly(x, z, yaw, pitch, fov = 50) {
    let dy = yaw - state.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    fly = { from: { ...state }, to: { x, z, yaw: state.yaw + dy, pitch, fov }, t: 0 };
    needs = true;
  }
  function walkTo(x, z) {
    [x, z] = clampPos(x, z);
    const yaw = Math.atan2(-(x - state.x), -(z - state.z));
    const dist = Math.hypot(x - state.x, z - state.z);
    startFly(x, z, dist > 0.3 ? yaw : state.yaw, -0.06, state.fov);
    opts.onPiece && opts.onPiece(null);
  }
  function goToPiece(id) {
    const P = placed[id]; if (!P) return;
    const d = P.p.kind === 'lamp' ? 2.4 : 1.75;
    const dir = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), P.face);
    let [x, z] = [P.x + dir.x * d, P.z + dir.z * d];
    const yaw = Math.atan2(-(P.x - x), -(P.z - z));
    const ph = P.p.kind === 'lamp' ? 0.1 : 0.3;
    const lookY = ph + P.p.h * (P.p.kind === 'lamp' ? 0.6 : 0.5);
    const pitch = Math.atan2(lookY - EYE, d);
    startFly(x, z, yaw, pitch, 46);
    opts.onPiece && opts.onPiece(P.p);
  }
  function goToZone(zone) {
    const Z = { lucia: [-5.2, -1.4, 0], joao: [5.2, -1.4, 0], martin: [-4.0, 0.9, Math.PI / 2], ines: [1.2, 4.0, 0] }[zone];
    if (!Z) return;
    const [x, z] = Z; const tx = zone === 'martin' ? -7.3 : (zone === 'ines' ? 1.2 : x), tz = zone === 'martin' ? 0.9 : (zone === 'ines' ? 0.6 : -4.3);
    startFly(x, z, Math.atan2(-(tx - x), -(tz - z)), -0.12, 56);
    opts.onPiece && opts.onPiece(null);
  }
  function setLights(on) { lightsOn = on; needs = true; if (video) video.play().catch(() => {}); }

  function resize() { renderer.setSize(W(), H()); camera.aspect = W() / H(); camera.updateProjectionMatrix(); needs = true; }
  const ro = new ResizeObserver(resize); ro.observe(host);

  // ---------- loop ----------
  const clock = new THREE.Clock(); const tmp = new THREE.Vector3();
  function frame() {
    if (!running) return;
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.12);
    // keyboard / held buttons
    const f = (keys['w'] || keys['arrowup'] ? 1 : 0) - (keys['s'] || keys['arrowdown'] ? 1 : 0);
    const turn = (keys['a'] || keys['arrowleft'] ? 1 : 0) - (keys['d'] || keys['arrowright'] ? 1 : 0);
    const strafe = (keys['e'] ? 1 : 0) - (keys['q'] ? 1 : 0);
    if (f || turn || strafe) {
      fly = null; state.yaw += turn * dt * 1.6;
      const sp = 2.2 * dt;
      let nx = state.x - Math.sin(state.yaw) * f * sp + Math.cos(state.yaw) * strafe * sp;
      let nz = state.z - Math.cos(state.yaw) * f * sp - Math.sin(state.yaw) * strafe * sp;
      [state.x, state.z] = clampPos(nx, nz); needs = true;
    }
    if (fly) {
      fly.t = Math.min(1, fly.t + dt / (0.6 + Math.min(1.6, Math.hypot(fly.to.x - fly.from.x, fly.to.z - fly.from.z) * 0.18)));
      const k = fly.t < 0.5 ? 2 * fly.t * fly.t : 1 - Math.pow(-2 * fly.t + 2, 2) / 2;
      for (const key of ['x', 'z', 'yaw', 'pitch', 'fov']) state[key] = fly.from[key] + (fly.to[key] - fly.from[key]) * k;
      if (fly.t >= 1) fly = null; needs = true;
    }
    const target = lightsOn ? 1 : 0;
    if (Math.abs(lightK - target) > 0.001) { lightK += (target - lightK) * Math.min(1, dt * 3.2); needs = true; }
    if (video && video.readyState >= 2 && !video.paused) needs = true;
    if (!needs) return;
    needs = false;
    draw();
  }
  function draw() {
    camera.position.set(state.x, EYE, state.z);
    tmp.set(state.x - Math.sin(state.yaw) * Math.cos(state.pitch), EYE + Math.sin(state.pitch), state.z - Math.cos(state.yaw) * Math.cos(state.pitch));
    camera.lookAt(tmp);
    if (camera.fov !== state.fov) { camera.fov = state.fov; camera.updateProjectionMatrix(); }
    billboards.forEach(b => { b.rotation.y = Math.atan2(camera.position.x - b.position.x, camera.position.z - b.position.z); });
    ringSign.rotation.y = Math.atan2(camera.position.x - ringSign.position.x, camera.position.z - ringSign.position.z);

    const L = lightK, D = 1 - lightK;
    spots.forEach(s => s.intensity = 55 * L);
    cones.forEach(c => c.material.opacity = 0.16 * L);
    pools.forEach(p => p.material.opacity = 0.08 * L);
    hemi.intensity = 0.07 + 0.28 * L;
    billboards.forEach(b => b.material.emissive.setScalar(0.03 + 0.2 * L));
    lampLights.forEach(l => l.intensity = 7 * D);
    glows.forEach(g => g.material.opacity = 0.95 * D);
    glowMats.forEach(mt => mt.emissiveIntensity = 1.6 * D);
    renderer.render(scene, camera);
  }
  frame();
  // film mode: set the camera and the light level directly and draw one frame now
  function shot(st, light) { running = false; Object.assign(state, st); lightK = light; draw(); return renderer.domElement; }

  return {
    goToPiece, goToZone, setLights, walkTo,
    lights: () => lightsOn,
    forward(on) { keys['w'] = on; }, back(on) { keys['s'] = on; }, left(on) { keys['a'] = on; }, right(on) { keys['d'] = on; },
    pause() { running = false; if (video) video.pause(); },
    resume() { if (!running) { running = true; clock.getDelta(); needs = true; frame(); if (video) video.play().catch(() => {}); } },
    dispose() { running = false; ro.disconnect(); if (video) { video.pause(); video.src = ''; } renderer.dispose(); el.remove(); },
    _debug: { scene, camera, state, render: () => { needs = true; }, shot, renderer }
  };
}
