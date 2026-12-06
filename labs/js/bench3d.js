// =====================================================================
//  3D laboratory bench shared by all virtual labs.
//  Built on the same Three.js build, lighting recipe, procedural textures
//  and equipment models as the BioLab Virtual Bench (../../virtual-lab).
//
//  A lab module opts in with:
//    bench3d: {
//      views: { name: {pos:[x,y,z], target:[x,y,z], label} },  // camera presets
//      build(B, ctx, api) { ... B.add(...) ... },               // create props
//      update(B, state, ctx, api) { ... },                      // reflect state
//    }
//  Interaction primitives:
//    B.add(id, object3D, { x,y,z, rotY, label, tap(pt), drag:true,
//                          drop(fromId) → bool, accept(fromId) → bool })
//    B.menu(title, [{label, fn, disabled}])  — contextual choice popover
//    B.tween(obj, {position:{...}, rotation:{...}}, ms) → Promise
//    B.tag(id, text) — live floating readout above an object
//    B.hint(id) — pulsing ring on the object the current step needs
// =====================================================================
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as MD from '../../virtual-lab/js/models.js';
import * as TX from '../../virtual-lab/js/textures.js';

export { THREE, MD, TX, RoundedBoxGeometry };

const DEFAULT_VIEW = { pos: [0, 0.78, 1.25], target: [0, 0.06, -0.08], label: 'Bench' };
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function webglAvailable() {
  try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); }
  catch (e) { return false; }
}

export class Bench {
  constructor(host, { views = {}, shelf = [], accent = '#38bdf8', title = '' } = {}) {
    this.host = host;
    this.views = { bench: DEFAULT_VIEW, ...views };
    this.objects = {}; this.hitList = []; this.frameFns = []; this.tags = {}; this.tweens = new Set();
    this.accent = accent; this.disposed = false; this.running = true;

    // ---------- DOM ----------
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'vl3d-canvas';
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', `3D laboratory bench${title ? ': ' + title : ''}. Every action is also available from the instrument controls below.`);
    this.overlay = document.createElement('div'); this.overlay.className = 'vl3d-overlay';
    this.tip = document.createElement('div'); this.tip.className = 'vl3d-tip'; this.overlay.append(this.tip);
    this.hud = document.createElement('div'); this.hud.className = 'vl3d-hud';
    this.help = document.createElement('div'); this.help.className = 'vl3d-help';
    this.help.textContent = 'Tap to use · drag to carry · drag empty space to look around · scroll / pinch to zoom';
    this.stepCard = document.createElement('div'); this.stepCard.className = 'vl3d-step'; this.stepCard.setAttribute('aria-live', 'polite');
    this.toasts = document.createElement('div'); this.toasts.className = 'vl3d-toasts';
    host.append(this.canvas, this.overlay, this.hud, this.help, this.stepCard, this.toasts);
    this.buildHud();

    // ---------- renderer ----------
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.01, 30);
    this.buildRoom(shelf);

    // ---------- camera rig ----------
    const v = this.views.bench;
    this.rig = { basePos: new THREE.Vector3(...v.pos), baseTgt: new THREE.Vector3(...v.target), pos: new THREE.Vector3(...v.pos), tgt: new THREE.Vector3(...v.target), yaw: 0, pitch: 0, zoom: 1, focus: null };
    this.camera.position.copy(this.rig.pos); this.camera.lookAt(this.rig.tgt);

    // ---------- helpers: hover + hint rings ----------
    const ringGeo = new THREE.RingGeometry(0.92, 1, 48); ringGeo.rotateX(-Math.PI / 2);
    this.hoverRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }));
    this.hintRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(accent), transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }));
    this.dropRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0x3fb950, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false }));
    for (const m of [this.hoverRing, this.hintRing, this.dropRing]) { m.visible = false; m.renderOrder = 10; this.scene.add(m); }

    // ---------- input ----------
    this.ray = new THREE.Raycaster(); this.ndc = new THREE.Vector2();
    this.pointers = new Map(); this.mode = null;
    const opt = { passive: false };
    this._down = (e) => this.onDown(e); this._move = (e) => this.onMove(e); this._up = (e) => this.onUp(e);
    this.canvas.addEventListener('pointerdown', this._down, opt);
    window.addEventListener('pointermove', this._move, opt);
    window.addEventListener('pointerup', this._up, opt);
    window.addEventListener('pointercancel', this._up, opt);
    this.canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.rig.zoom = Math.max(0.3, Math.min(1.7, this.rig.zoom * (1 + e.deltaY * 0.001))); }, opt);
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.canvas.addEventListener('pointerleave', () => { if (!this.mode) { this.hoverRing.visible = false; this.tip.style.opacity = 0; } });

    // ---------- sizing / visibility ----------
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(host);
    this.io = new IntersectionObserver((en) => { this.inView = en[0]?.isIntersecting; }, { threshold: 0.01 }); this.io.observe(host);
    this.inView = true;
    this.resize();
    this.clock = new THREE.Clock();
    this.t = 0;
    const loop = () => { if (this.disposed) return; this.raf = requestAnimationFrame(loop); this.frame(); };
    this.raf = requestAnimationFrame(loop);
  }

  // =================================================================== room
  buildRoom(shelf) {
    const s = this.scene;
    s.background = new THREE.Color(0xcfd6db);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    s.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.55;
    s.fog = new THREE.Fog(0xcfd6db, 5, 12);
    s.add(new THREE.HemisphereLight(0xf4f8ff, 0x55595e, 0.55));
    const key = this.key = new THREE.DirectionalLight(0xfff6ea, 2.0);
    key.position.set(-0.6, 2.4, 1.4); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: 0.5, far: 5 });
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.01; key.shadow.radius = 3;
    s.add(key, key.target);
    const fill = new THREE.DirectionalLight(0xdfeaff, 0.6); fill.position.set(1.5, 1.5, 2); s.add(fill);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 6), new THREE.MeshStandardMaterial({ map: TX.floorTexture(), roughness: 0.55 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.9, 1.4); floor.receiveShadow = true; s.add(floor);
    const wallMat = new THREE.MeshStandardMaterial({ map: TX.wallTexture(), roughness: 0.9, color: 0xeef1f2 });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(8, 3), wallMat); back.position.set(0, 0.6, -0.55); back.receiveShadow = true; s.add(back);
    for (const sx of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(5, 3), wallMat); w.rotation.y = -sx * Math.PI / 2; w.position.set(sx * 2.4, 0.6, 1.8); s.add(w); }
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(8, 6), new THREE.MeshStandardMaterial({ color: 0xf2f4f5, roughness: 1 })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 1.95, 1.4); s.add(ceil);
    const splash = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.3), new THREE.MeshStandardMaterial({ color: 0xf5f6f6, roughness: 0.3 })); splash.position.set(0, 0.15, -0.548); s.add(splash);
    const top = new THREE.Mesh(new RoundedBoxGeometry(2.8, 0.032, 0.84, 2, 0.006), new THREE.MeshStandardMaterial({ map: TX.benchTexture(), roughness: 0.38 }));
    top.position.set(0, -0.016, -0.06); top.receiveShadow = true; top.castShadow = true; s.add(top);
    const cabMat = new THREE.MeshStandardMaterial({ color: 0xe9ecee, roughness: 0.55 });
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.8, 0.72), cabMat); cab.position.set(0, -0.48, -0.12); s.add(cab);
    for (let i = 0; i < 5; i++) {
      const x = -1.37 + 0.274 + i * 0.548;
      const door = new THREE.Mesh(new RoundedBoxGeometry(0.53, 0.68, 0.02, 2, 0.004), new THREE.MeshStandardMaterial({ color: 0xf3f5f6, roughness: 0.45 })); door.position.set(x, -0.46, 0.245); s.add(door);
      const hdl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.012, 0.018), MD.MAT.steel); hdl.position.set(x, -0.18, 0.265); s.add(hdl);
    }
    const shelfMat = new THREE.MeshStandardMaterial({ color: 0xdfe3e5, roughness: 0.5 });
    const sh = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.02, 0.24), shelfMat); sh.position.set(0, 0.62, -0.43); sh.castShadow = true; s.add(sh);
    for (const x of [-1.28, 0, 1.28]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.18, 0.22), shelfMat); b.position.set(x, 0.53, -0.43); s.add(b); }
    const deco = shelf.length ? shelf : [['Ethanol 70%', '#cf222e'], ['Distilled water', '#57606a'], ['NaCl', '#2da44e'], ['Glycerol', '#57606a']];
    deco.forEach(([t, c], i) => {
      const b = MD.bottle({ label: t, color: c, capColor: new THREE.Color(c).getHex(), scale: 0.55 + (i % 3) * 0.08 });
      b.position.set(-1.15 + i * (2.3 / Math.max(1, deco.length - 1)), 0.63, -0.42);
      b.userData.liquid.set(400000 + (i % 4) * 150000, '#eef4f8'); s.add(b);
    });
    const strip = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.05, 0.03), MD.MAT.lightgrey); strip.position.set(0, 0.32, -0.535); s.add(strip);
  }

  // =================================================================== HUD
  buildHud() {
    this.hud.innerHTML = '';
    const mk = (txt, title, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'vl3d-btn'; b.textContent = txt; b.title = title; b.setAttribute('aria-label', title); b.addEventListener('click', fn); this.hud.append(b); return b; };
    Object.entries(this.views).forEach(([k, v]) => mk(v.label || k, `Camera: ${v.label || k}`, () => this.setView(k)));
    mk('⟲', 'Reset camera', () => { this.rig.yaw = 0; this.rig.pitch = 0; this.rig.zoom = 1; this.rig.focus = null; });
    mk('⤢', 'Enlarge 3D view', () => this.host.classList.toggle('big'));
  }
  setView(name) {
    const v = this.views[name]; if (!v) return;
    this.rig.basePos.set(...v.pos); this.rig.baseTgt.set(...v.target);
    this.rig.yaw = 0; this.rig.pitch = 0; this.rig.zoom = 1; this.rig.focus = null;
    this.currentView = name;
  }
  focus(id, dist = 0.32) {
    const o = this.objects[id]; if (!o) return;
    const p = o.group.getWorldPosition(new THREE.Vector3());
    const dir = this.rig.basePos.clone().sub(this.rig.baseTgt).normalize(); dir.y = Math.max(dir.y, 0.6); dir.normalize();
    this.rig.focus = { tgt: p.clone(), pos: p.clone().addScaledVector(dir, dist) };
  }

  // =================================================================== objects
  add(id, group, opts = {}) {
    const { x = 0, y = 0, z = 0, rotY = 0, hit = true, pad = 0.008, minSize = 0.03, keep = false } = opts;
    const parent = keep ? group.parent : (opts.parent || this.scene);
    if (!keep) { group.position.set(x, y, z); group.rotation.y = rotY; parent.add(group); }
    const o = { id, group, ...opts, home: { parent, pos: group.position.clone(), rotY: group.rotation.y } };
    delete o.parent;
    this.objects[id] = o; group.userData.objId = id;
    if (hit) this.addHit(o, pad, minSize);
    return group;
  }
  get(id) { return this.objects[id]?.group; }
  set(id, props) { Object.assign(this.objects[id], props); }
  addHit(o, pad, minSize) {
    const g = o.group; g.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
    const box = new THREE.Box3(), tmp = new THREE.Box3();
    const walk = (c) => {
      if (c !== g && c.userData.objId && c.userData.objId !== o.id) return; // another interactive part nested inside
      if (c.isMesh && !c.userData.isHit && !c.userData.noHit) {
        if (!c.geometry.boundingBox) c.geometry.computeBoundingBox();
        tmp.copy(c.geometry.boundingBox).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, c.matrixWorld)); box.union(tmp);
      }
      c.children.forEach(walk);
    };
    walk(g);
    if (box.isEmpty()) box.set(new THREE.Vector3(-0.02, 0, -0.02), new THREE.Vector3(0.02, 0.04, 0.02));
    const size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
    size.x = Math.max(size.x + pad, minSize); size.y = Math.max(size.y + pad, minSize * 0.7); size.z = Math.max(size.z + pad, minSize);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.copy(ctr); hit.userData = { isHit: true, objId: o.id };
    g.add(hit); o.hit = hit; o.radius = Math.max(size.x, size.z) * 0.62; o.baseY = box.min.y; this.hitList.push(hit);
  }
  /** Move an object to a new parent/position (optionally animated, arcing over the bench). */
  async place(id, { parent, x = 0, y = 0, z = 0, rotY, dur = 450, arc = 0.08, setHome = true } = {}) {
    const o = this.objects[id]; if (!o) return;
    const g = o.group;
    const wp = g.getWorldPosition(new THREE.Vector3());
    const newParent = parent || o.home.parent;
    newParent.updateMatrixWorld(true);
    const target = newParent.localToWorld(new THREE.Vector3(x, y, z));
    this.scene.attach(g);
    if (dur > 0) {
      await this.animate(dur, (k) => {
        g.position.lerpVectors(wp, target, k);
        g.position.y += Math.sin(k * Math.PI) * arc;
        if (rotY != null) g.rotation.y += (rotY - g.rotation.y) * k;
      });
    }
    newParent.attach(g); g.position.set(x, y, z); if (rotY != null) g.rotation.y = rotY;
    if (setHome) o.home = { parent: newParent, pos: g.position.clone(), rotY: g.rotation.y };
  }
  goHome(id, dur = 380) { const o = this.objects[id]; if (!o) return; const h = o.home; return this.place(id, { parent: h.parent, x: h.pos.x, y: h.pos.y, z: h.pos.z, rotY: h.rotY, dur, setHome: false }); }

  /** Generic tween; fn(k) is called with eased progress 0→1. */
  animate(ms, fn) {
    return new Promise((res) => { const tw = { t0: performance.now(), ms, fn, res }; this.tweens.add(tw); });
  }
  tween(obj, to, ms = 400) {
    // accepts tween(obj, {position:{x}}) or tween(obj.position, {x})
    const pairs = [];
    for (const [key, val] of Object.entries(to)) {
      if (typeof val === 'number') pairs.push([obj, key, obj[key], val]);
      else for (const [ax, v] of Object.entries(val)) pairs.push([obj[key], ax, obj[key][ax], v]);
    }
    return this.animate(ms, (k) => { for (const [o, ax, a, b] of pairs) o[ax] = a + (b - a) * k; });
  }
  onFrame(fn) { this.frameFns.push(fn); return () => { this.frameFns = this.frameFns.filter((f) => f !== fn); }; }

  // floating readouts ---------------------------------------------------
  tag(id, text, { dy = 0.02, cls = '' } = {}) {
    let t = this.tags[id];
    if (!text) { if (t) { t.el.remove(); delete this.tags[id]; } return; }
    if (!t) { const el = document.createElement('div'); el.className = 'vl3d-tag ' + cls; this.overlay.append(el); t = this.tags[id] = { el, dy }; }
    if (t.text !== text) { t.el.innerHTML = text; t.text = text; }
    t.dy = dy;
  }
  /** Trigger a control of the lab's instrument panel (single source of truth for the bench logic). */
  press(match, { root } = {}) {
    const scope = root || this.panel || document;
    const btns = [...scope.querySelectorAll('button')];
    const b = btns.find((x) => (match instanceof RegExp ? match.test(x.textContent) : x.textContent.trim().includes(match)) && !x.disabled);
    if (!b) return false;
    b.click(); return true;
  }
  holdPress(match, ms) {
    const b = [...(this.panel || document).querySelectorAll('button')].find((x) => x.textContent.includes(match));
    if (!b) return false;
    const o = { bubbles: true, pointerId: 78, clientX: 0, clientY: 0 };
    b.dispatchEvent(new PointerEvent('pointerdown', o));
    setTimeout(() => b.dispatchEvent(new PointerEvent('pointerup', o)), ms);
    return true;
  }
  setField(el, value) { if (!el) return; el.value = value; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }
  hint(id) { this.hintId = id && this.objects[id] ? id : null; }
  setStep(html) { if (this._stepHtml !== html) { this._stepHtml = html; this.stepCard.innerHTML = html; this.stepCard.style.display = html ? '' : 'none'; } }
  toast(type, title, html) {
    const t = document.createElement('div'); t.className = 'vl3d-toast ' + (type || 'info');
    t.innerHTML = `<span class="ttl">${title || ''}</span><div>${html || ''}</div>`;
    this.toasts.prepend(t);
    while (this.toasts.children.length > 3) this.toasts.lastChild.remove();
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, type === 'err' || type === 'warn' ? 7000 : 4200);
  }

  /** Contextual choice menu (HTML popover over the 3D view). */
  menu(title, items, at) {
    this.closeMenu();
    const m = document.createElement('div'); m.className = 'vl3d-menu'; m.setAttribute('role', 'menu');
    const hd = document.createElement('div'); hd.className = 'hd'; hd.textContent = title; m.append(hd);
    items.forEach((it) => {
      const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'menuitem'); b.innerHTML = it.label; b.disabled = !!it.disabled;
      b.addEventListener('click', () => { if (!it.keep) this.closeMenu(); it.fn?.(); });
      m.append(b);
    });
    const x = document.createElement('button'); x.type = 'button'; x.className = 'x'; x.textContent = 'Cancel'; x.addEventListener('click', () => this.closeMenu()); m.append(x);
    this.overlay.append(m);
    const rect = this.host.getBoundingClientRect();
    const px = at ? at.x - rect.left : rect.width / 2, py = at ? at.y - rect.top : rect.height / 2;
    m.style.left = Math.max(8, Math.min(rect.width - m.offsetWidth - 8, px + 10)) + 'px';
    m.style.top = Math.max(8, Math.min(rect.height - m.offsetHeight - 8, py - 10)) + 'px';
    m.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
    this.menuEl = m;
  }
  closeMenu() { this.menuEl?.remove(); this.menuEl = null; }

  // =================================================================== input
  setNDC(e) {
    const r = this.canvas.getBoundingClientRect();
    this.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.camera);
  }
  visible(o) { let n = o; while (n) { if (!n.visible && !n.userData.isHit) return false; n = n.parent; } return true; }
  pick(e, exclude) {
    this.setNDC(e);
    const ok = (id) => id && id !== exclude && this.objects[id] && !this.objects[id].disabled;
    // 1) what is actually visible under the pointer (true occlusion)
    let meshHit = null;
    const roots = Object.values(this.objects).filter((o) => o.group.parent && o.group.userData.objId === o.id).map((o) => o.group);
    for (const h of this.ray.intersectObjects(roots, true)) {
      if (h.object.userData.isHit || h.object.userData.seeThrough || !this.visible(h.object)) continue;
      let n = h.object, id = null;
      while (n) { if (n.userData.objId && this.objects[n.userData.objId]) { id = n.userData.objId; break; } n = n.parent; }
      if (id === exclude || (id && this.isInside(h.object, exclude))) continue;
      if (ok(id) && (this.objects[id].tap || this.objects[id].drag || this.objects[id].drop || this.objects[id].surface)) { meshHit = { id, point: h.point.clone(), distance: h.distance }; break; }
      if (id && !this.objects[id].hitThrough) { meshHit = { id: null, distance: h.distance }; break; }
    }
    // 2) generous boxes help with thin/small items (slides, tubes) that are hard to hit exactly
    const list = this.hitList.filter((h) => ok(h.userData.objId) && this.visible(h.parent));
    const boxes = this.ray.intersectObjects(list, false);
    const small = boxes.filter((h) => vol(h.object) < 4e-5 && (!meshHit || h.distance < meshHit.distance + 0.012));
    if (small.length) { const _c = new THREE.Vector3(); const score = (h) => this.ray.ray.distanceToPoint(h.object.getWorldPosition(_c)) / Math.cbrt(vol(h.object)); small.sort((a, b) => score(a) - score(b)); return { id: small[0].object.userData.objId, point: small[0].point.clone() }; }
    if (meshHit?.id) return meshHit;
    if (!meshHit && boxes.length) { const near = boxes.filter((h) => h.distance < boxes[0].distance + 0.035); near.sort((a, b) => vol(a.object) - vol(b.object)); return { id: near[0].object.userData.objId, point: near[0].point.clone() }; }
    return null;
  }
  isInside(node, id) { if (!id) return false; let n = node; while (n) { if (n.userData.objId === id) return true; n = n.parent; } return false; }
  planePoint(e, y) {
    this.setNDC(e);
    const p = new THREE.Vector3();
    return this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), p) ? p : null;
  }
  onDown(e) {
    e.preventDefault(); this.closeMenu();
    try { this.canvas.setPointerCapture?.(e.pointerId); } catch (err) { /* ignore */ }
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY });
    if (this.pointers.size === 2) { this.mode = 'pinch'; this.pinch0 = this.pinchDist(); this.zoom0 = this.rig.zoom; return; }
    if (this.pointers.size > 2) return;
    this.downHit = this.pick(e); this.mode = 'pending';
    const so = this.downHit && this.objects[this.downHit.id];
    if (so?.surface && (!so.surface.active || so.surface.active())) { const ok = this.forward(so, e, 'pointerdown'); if (ok) { this.mode = 'surface'; this.surfObj = so; } }
  }
  /** Map a pointer on a 3D surface to the lab's own 2D canvas and forward the event. */
  forward(o, e, type) {
    const sf = o.surface; this.setNDC(e);
    const hit = this.ray.intersectObject(sf.mesh, false)[0];
    if (!hit || !hit.uv) return false;
    let [u, v] = sf.map ? sf.map(hit.uv) : [hit.uv.x, 1 - hit.uv.y];
    sf.onPoint?.(hit.point, type);
    const r = sf.canvas.getBoundingClientRect();
    sf.canvas.dispatchEvent(new PointerEvent(type, { clientX: r.left + u * r.width, clientY: r.top + v * r.height, pointerId: 77, bubbles: true, isPrimary: false, pointerType: 'mouse', buttons: type === 'pointerup' ? 0 : 1 }));
    return true;
  }
  onMove(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) { if (e.target === this.canvas) this.hover(e); return; }
    e.preventDefault();
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (this.mode === 'surface') { this.forward(this.surfObj, e, 'pointermove'); return; }
    if (this.mode === 'pinch' && this.pointers.size >= 2) { this.rig.zoom = Math.max(0.3, Math.min(1.7, this.zoom0 * this.pinch0 / this.pinchDist())); return; }
    const moved = Math.hypot(e.clientX - p.sx, e.clientY - p.sy);
    if (this.mode === 'pending' && moved > 8) {
      const o = this.downHit && this.objects[this.downHit.id];
      if (o && o.drag && (!o.canDrag || o.canDrag())) {
        this.mode = 'drag'; this.held = o; this.scene.attach(o.group);
        this.liftY = Math.max(0.1, (o.home.parent.getWorldPosition?.(new THREE.Vector3()).y || 0) + (o.liftY ?? 0.09));
        this.canvas.style.cursor = 'grabbing';
      } else this.mode = 'orbit';
    }
    if (this.mode === 'drag') {
      const pt = this.planePoint(e, this.liftY);
      if (pt) { pt.x = Math.max(-1.3, Math.min(1.3, pt.x)); pt.z = Math.max(-0.4, Math.min(0.42, pt.z)); this.dragTarget = pt; }
      const tgt = this.pick(e, this.held.id);
      const to = tgt && this.objects[tgt.id];
      this.dropId = to && to.drop && (!to.accept || to.accept(this.held.id)) ? to.id : null;
      this.showTip(e, this.dropId ? `Place on: ${this.objects[this.dropId].label || this.dropId}` : (this.held.label || ''));
    } else if (this.mode === 'orbit') {
      this.rig.yaw = Math.max(-0.75, Math.min(0.75, this.rig.yaw - dx * 0.004));
      this.rig.pitch = Math.max(-0.35, Math.min(0.4, this.rig.pitch - dy * 0.003));
    }
  }
  onUp(e) {
    const p = this.pointers.get(e.pointerId); if (!p) return;
    this.pointers.delete(e.pointerId);
    if (this.mode === 'pinch') { if (!this.pointers.size) this.mode = null; return; }
    if (this.mode === 'surface') { this.forward(this.surfObj, e, 'pointerup'); this.mode = null; this.surfObj = null; return; }
    const moved = Math.hypot(e.clientX - p.sx, e.clientY - p.sy);
    if (this.mode === 'pending' && moved <= 8) {
      const hit = this.downHit, o = hit && this.objects[hit.id];
      if (o?.tap) { this.pulse(o.id); try { o.tap(hit.point, { x: e.clientX, y: e.clientY }); } catch (err) { console.error(err); } }
      else if (o?.drag) this.showTip(e, `${o.label || o.id}: drag it to where it is needed`, 1600);
    } else if (this.mode === 'drag') {
      const o = this.held, dropId = this.dropId;
      this.held = null; this.dropId = null; this.dragTarget = null; this.dropRing.visible = false; this.canvas.style.cursor = ''; this.tip.style.opacity = 0;
      let kept = false;
      if (dropId) { try { kept = !!this.objects[dropId].drop(o.id, { x: e.clientX, y: e.clientY }); } catch (err) { console.error(err); } }
      if (!kept && !o.keepWhereDropped) this.goHome(o.id);
    }
    this.mode = null;
  }
  hover(e) {
    if (this.mode) return;
    const h = this.pick(e);
    const o = h && this.objects[h.id];
    if (o?.surface?.hover && (!o.surface.active || o.surface.active())) this.forward(o, e, 'pointermove');
    this.hoverId = o && (o.tap || o.drag || o.surface) ? o.id : null;
    this.canvas.style.cursor = this.hoverId ? (o.drag && !o.tap ? 'grab' : 'pointer') : '';
    if (this.hoverId) this.showTip(e, o.label || o.id); else this.tip.style.opacity = 0;
  }
  showTip(e, text, ms) {
    if (!text) { this.tip.style.opacity = 0; return; }
    const r = this.host.getBoundingClientRect();
    this.tip.textContent = text; this.tip.style.opacity = 1;
    this.tip.style.left = Math.min(r.width - 160, e.clientX - r.left + 14) + 'px'; this.tip.style.top = (e.clientY - r.top + 14) + 'px';
    clearTimeout(this._tipT); if (ms) this._tipT = setTimeout(() => { this.tip.style.opacity = 0; }, ms);
  }
  pulse(id) { const g = this.objects[id]?.group; if (!g) return; const s0 = g.scale.x; this.animate(220, (k) => g.scale.setScalar(s0 * (1 + Math.sin(k * Math.PI) * 0.06))); }
  pinchDist() { const a = [...this.pointers.values()]; return Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1; }

  // =================================================================== frame
  resize() {
    const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h;
    this.camera.fov = w / h < 1 ? 52 : 38; this.camera.updateProjectionMatrix();
  }
  ringOn(ring, id, k = 1) {
    const o = this.objects[id]; if (!o) { ring.visible = false; return; }
    o.group.updateMatrixWorld(true);
    const p = o.hit ? o.hit.getWorldPosition(new THREE.Vector3()) : o.group.getWorldPosition(new THREE.Vector3());
    const bottom = o.hit ? (() => { const b = new THREE.Box3().setFromObject(o.hit); return b.min.y; })() : p.y;
    ring.position.set(p.x, bottom + 0.002, p.z); ring.scale.setScalar((o.radius || 0.04) * k); ring.visible = true;
  }
  frame() {
    const dt = Math.min(0.05, this.clock.getDelta()); this.t += dt;
    if (document.hidden || !this.inView) return;
    const now = performance.now();
    for (const tw of [...this.tweens]) { const k = Math.min(1, (now - tw.t0) / tw.ms); tw.fn(ease(k)); if (k >= 1) { this.tweens.delete(tw); tw.res(); } }
    for (const f of this.frameFns) { try { f(dt, this.t); } catch (err) { console.error(err); } }
    if (this.held && this.dragTarget) this.held.group.position.lerp(this.dragTarget, 1 - Math.exp(-dt * 18));
    // camera
    const R = this.rig;
    const tgt = (R.focus ? R.focus.tgt : R.baseTgt).clone(), pos0 = (R.focus ? R.focus.pos : R.basePos).clone();
    const sph = new THREE.Spherical().setFromVector3(pos0.sub(tgt));
    sph.theta += R.yaw; sph.phi = Math.max(0.2, Math.min(1.45, sph.phi + R.pitch)); sph.radius *= R.zoom;
    const pos = tgt.clone().add(new THREE.Vector3().setFromSpherical(sph));
    const k = 1 - Math.exp(-dt * 3);
    R.pos.lerp(pos, k); R.tgt.lerp(tgt, k);
    this.camera.position.copy(R.pos); this.camera.lookAt(R.tgt);
    // rings
    if (this.hoverId && !this.held) this.ringOn(this.hoverRing, this.hoverId, 1.05); else this.hoverRing.visible = false;
    if (this.hintId && !this.held) { this.ringOn(this.hintRing, this.hintId, 1.12 + Math.sin(this.t * 4) * 0.08); this.hintRing.material.opacity = 0.55 + Math.sin(this.t * 4) * 0.35; } else this.hintRing.visible = false;
    if (this.dropId) this.ringOn(this.dropRing, this.dropId, 1.1); else this.dropRing.visible = false;
    this.renderer.render(this.scene, this.camera);
    // tags
    const w = this.host.clientWidth, hgt = this.host.clientHeight;
    for (const [id, t] of Object.entries(this.tags)) {
      const o = this.objects[id]; if (!o || !this.visible(o.group)) { t.el.style.display = 'none'; continue; }
      const b = new THREE.Box3().setFromObject(o.hit || o.group);
      const v = new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y + t.dy, (b.min.z + b.max.z) / 2).project(this.camera);
      if (v.z > 1) { t.el.style.display = 'none'; continue; }
      t.el.style.display = ''; t.el.style.left = ((v.x + 1) / 2 * w) + 'px'; t.el.style.top = ((1 - v.y) / 2 * hgt) + 'px';
    }
  }
  dispose() {
    this.disposed = true; cancelAnimationFrame(this.raf);
    window.removeEventListener('pointermove', this._move); window.removeEventListener('pointerup', this._up); window.removeEventListener('pointercancel', this._up);
    this.ro.disconnect(); this.io.disconnect(); this.renderer.dispose();
  }
}
function vol(o) { const p = o.geometry.parameters; return p.width * p.height * p.depth; }

/** Mount a bench into a workspace and wire it to the lab runtime. */
export function createBench(host, mod, ctx, api) {
  const cfg = mod.bench3d;
  const stage = document.createElement('div'); stage.className = 'vl3d';
  host.prepend(stage);
  host.classList.add('has3d');
  const B = new Bench(stage, { views: cfg.views || {}, shelf: cfg.shelf || [], title: ctx.lab?.title || '' });
  B.ctx = ctx; B.api = api; B.panel = host.querySelector('.vl-workspace');
  try { cfg.build(B, ctx, api); } catch (e) { console.error(e); }
  const refresh = () => {
    try { cfg.update?.(B, ctx.state, ctx, api); } catch (e) { console.error(e); }
    const st = ctx.step; let t = st?.target3d ?? cfg.targets?.[st?.id]; if (typeof t === 'function') t = t(ctx.state);
    B.hint(ctx.protocolDone ? null : t);
    B.setStep(ctx.protocolDone
      ? `<div class="k">Protocol complete</div><div class="t">Explore freely, or continue to Results & Analysis.</div><button type="button" class="vl3d-btn go">Results →</button>`
      : st ? `<div class="k">Step ${ctx.stepIndex + 1} / ${ctx.stepCount}</div><div class="t">${st.title}</div><div class="d">${st.text}</div>` : '');
    B.stepCard.querySelector('.go')?.addEventListener('click', () => ctx.goResults());
  };
  B.refresh = refresh; refresh();
  return B;
}
