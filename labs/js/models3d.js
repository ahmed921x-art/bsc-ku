// =====================================================================
//  Additional procedural 3D laboratory equipment for the virtual labs.
//  Real-world scale in metres; style matches ../../virtual-lab/js/models.js.
// =====================================================================
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MAT, shadows } from '../../virtual-lab/js/models.js';
import { labelTexture, panelTexture, canvasTexture, Display, FONT, MONO, mulberry } from '../../virtual-lab/js/textures.js';

export { MAT, shadows, labelTexture, panelTexture, canvasTexture, Display, FONT, MONO, mulberry };
export const THREE_ = THREE;

const V2 = (x, y) => new THREE.Vector2(x, y);
export function mesh(geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; }
export function rbox(w, h, d, r = 0.004, mat = MAT.white) { return new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2)), mat); }
export function lathe(pts, segs = 32, mat = MAT.white) { return new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => V2(r, y)), segs), mat); }
export function at(o, x = 0, y = 0, z = 0) { o.position.set(x, y, z); return o; }
export const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, ...o });
export const glow = (color, intensity = 1) => new THREE.MeshStandardMaterial({ color, emissive: new THREE.Color(color), emissiveIntensity: intensity, roughness: 0.3 });
export function plate(text, w, h, opts = {}) {
  const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: panelTexture(text, { w: Math.round(512 * w / Math.max(w, h)), h: Math.max(48, Math.round(512 * h / Math.max(w, h))), ...opts }), toneMapped: false }));
  return m;
}
/** A live screen: returns {mesh, display}. draw(ctx,w,h,data). */
export function screen(w, h, px, draw) {
  const d = new Display(px[0], px[1], draw);
  const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: d.tex, toneMapped: false }));
  return { mesh: m, display: d };
}
export function lcd(ctx, w, h, lines, { bg = '#071018', fg = '#8fd7ff', size = 0.34 } = {}) {
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = fg; ctx.textBaseline = 'middle';
  const n = lines.length;
  lines.forEach((t, i) => {
    let fs = h * size / Math.max(1, n * 0.55);
    ctx.font = `700 ${fs}px ${MONO}`;
    const wd = ctx.measureText(t).width; if (wd > w * 0.9) { fs *= (w * 0.9) / wd; ctx.font = `700 ${fs}px ${MONO}`; }
    ctx.fillText(t, w * 0.05, h * (i + 0.5) / n);
  });
}

// ------------------------------------------------------------------ glassware
export function glassSlide({ smear = null, label = '', frost = true } = {}) {
  const g = new THREE.Group();
  const glass = mesh(new THREE.BoxGeometry(0.076, 0.001, 0.026), MAT.glass, 0, 0.0005, 0); glass.renderOrder = 3; g.add(glass);
  if (frost) { const f = mesh(new THREE.BoxGeometry(0.02, 0.0012, 0.0262), new THREE.MeshStandardMaterial({ map: panelTexture(label || '', { bg: '#f4f4ef', fg: '#334', size: 0.45, w: 200, h: 256 }), roughness: 0.8 }), -0.028, 0.0006, 0); g.add(f); }
  const sm = mesh(new THREE.CircleGeometry(0.009, 28), new THREE.MeshStandardMaterial({ color: smear || 0xdedede, transparent: true, opacity: smear ? 0.55 : 0, roughness: 0.6, depthWrite: false }), 0.008, 0.0011, 0);
  sm.rotation.x = -Math.PI / 2; sm.scale.set(1.25, 0.85, 1); g.add(sm);
  const cover = mesh(new THREE.BoxGeometry(0.022, 0.0004, 0.022), MAT.glass, 0.008, 0.0013, 0); cover.renderOrder = 4; cover.visible = false; g.add(cover);
  const oil = mesh(new THREE.SphereGeometry(0.003, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0xfff6cf, roughness: 0.05, transparent: true, opacity: 0.7, clearcoat: 1 }), 0.008, 0.0015, 0);
  oil.scale.y = 0.4; oil.visible = false; g.add(oil);
  const bubbles = new THREE.Group(); bubbles.visible = false; g.add(bubbles);
  [[0.004, 0.004, 0.0028], [0.013, -0.005, 0.0018], [0.002, -0.006, 0.0012]].forEach(([x, z, r]) => { const b = mesh(new THREE.TorusGeometry(r, 0.00035, 6, 18), std(0x222222), 0.008 + x - 0.008, 0.0016, z); b.rotation.x = Math.PI / 2; bubbles.add(b); });
  g.userData = { smear: sm, cover, oil, bubbles };
  return shadows(g);
}
export function slideBox(n = 4, label = 'SLIDES') {
  const g = new THREE.Group();
  const b = rbox(0.09, 0.03, 0.05, 0.004, std(0x2f6fbf)); b.position.y = 0.015; g.add(b);
  const lid = mesh(new THREE.PlaneGeometry(0.06, 0.02), new THREE.MeshBasicMaterial({ map: panelTexture(label, { bg: '#f1f1ee', fg: '#234', size: 0.45, w: 320, h: 100 }) }), 0, 0.0305, 0); lid.rotation.x = -Math.PI / 2; g.add(lid);
  return shadows(g);
}
export function coverslipBox() {
  const g = new THREE.Group();
  const b = rbox(0.035, 0.012, 0.035, 0.003, MAT.acrylic); b.position.y = 0.006; b.renderOrder = 3; g.add(b);
  for (let i = 0; i < 5; i++) { const c = mesh(new THREE.BoxGeometry(0.022, 0.0004, 0.022), MAT.glass, 0, 0.002 + i * 0.0012, 0); c.renderOrder = 4; g.add(c); }
  const lab = mesh(new THREE.PlaneGeometry(0.03, 0.008), new THREE.MeshBasicMaterial({ map: panelTexture('COVER SLIPS 22×22', { bg: '#fff', fg: '#333', size: 0.42, w: 320, h: 80 }) }), 0, 0.0122, 0); lab.rotation.x = -Math.PI / 2; g.add(lab);
  return shadows(g);
}
export function dropperBottle({ label = '', color = '#1f6feb', liquid = 0x2a4fd0, amber = false } = {}) {
  const g = new THREE.Group();
  const body = lathe([[0.001, 0], [0.016, 0.0], [0.017, 0.004], [0.017, 0.045], [0.009, 0.056], [0.007, 0.06]], 28, amber ? MAT.amber : MAT.glass); body.renderOrder = 3; g.add(body);
  const liq = lathe([[0.0005, 0.002], [0.0155, 0.002], [0.0155, 0.032], [0.0005, 0.032]], 24, new THREE.MeshStandardMaterial({ color: liquid, transparent: true, opacity: 0.78, roughness: 0.15 })); g.add(liq);
  const lab = mesh(new THREE.CylinderGeometry(0.0172, 0.0172, 0.022, 28, 1, true, -1.2, 2.4), new THREE.MeshStandardMaterial({ map: labelTexture({ title: label, color, w: 400, h: 220 }), roughness: 0.6 }), 0, 0.024, 0); g.add(lab);
  const collar = mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.008, 20), MAT.dark, 0, 0.064, 0); g.add(collar);
  const bulb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0075, 0.012, 6, 16), new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.85 })); bulb.position.y = 0.082; g.add(bulb);
  g.userData = { liquid: liq };
  return shadows(g);
}
export function swabJar(n = 6) {
  const g = new THREE.Group();
  const jar = lathe([[0.001, 0], [0.022, 0], [0.023, 0.07], [0.022, 0.072]], 28, MAT.glass); jar.renderOrder = 3; g.add(jar);
  const rnd = mulberry(4);
  for (let i = 0; i < n; i++) {
    const s = swab(); s.position.set((rnd() - 0.5) * 0.02, 0.003, (rnd() - 0.5) * 0.02); s.rotation.set((rnd() - 0.5) * 0.25, 0, (rnd() - 0.5) * 0.25); g.add(s);
  }
  return shadows(g);
}
export function swab() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.0013, 0.0013, 0.13, 8), std(0xf4efe6), 0, 0.065, 0));
  const tip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0028, 0.008, 6, 12), std(0xffffff, { roughness: 1 })); tip.position.y = 0.134; g.add(tip);
  return shadows(g);
}
export function petriDish({ agar = 0xe7d9a8, lid = true } = {}) {
  const g = new THREE.Group();
  const base = lathe([[0.001, 0], [0.044, 0], [0.045, 0.012], [0.0435, 0.012], [0.0435, 0.0012], [0.001, 0.0012]], 48, MAT.clear); base.renderOrder = 3; g.add(base);
  const ag = mesh(new THREE.CylinderGeometry(0.0432, 0.0432, 0.006, 48), new THREE.MeshPhysicalMaterial({ color: agar, roughness: 0.25, transparent: true, opacity: 0.88, clearcoat: 0.6 }), 0, 0.0042, 0); g.add(ag);
  const top = lathe([[0.001, 0.0135], [0.0465, 0.0135], [0.0465, 0.004], [0.0458, 0.004], [0.0458, 0.0125], [0.001, 0.0125]], 48, MAT.clear); top.renderOrder = 4;
  const lidG = new THREE.Group(); lidG.add(top); lidG.visible = lid; g.add(lidG);
  const colonies = new THREE.Group(); colonies.position.y = 0.0075; g.add(colonies);
  g.userData = { agar: ag, lid: lidG, colonies };
  return shadows(g);
}
export function beakerG({ r = 0.032, h = 0.09, liquid = 0xcfe7f7, level = 0.6, label = '' } = {}) {
  const g = new THREE.Group();
  const body = lathe([[0.001, 0], [r, 0], [r + 0.0015, h], [r + 0.004, h + 0.003]], 36, MAT.glass); body.renderOrder = 3; g.add(body);
  const liq = mesh(new THREE.CylinderGeometry(r - 0.0012, r - 0.0012, 1, 36), new THREE.MeshPhysicalMaterial({ color: liquid, transparent: true, opacity: 0.55, roughness: 0.08, clearcoat: 1 }), 0, 0, 0); g.add(liq);
  const setLevel = (f, c) => { liq.scale.y = Math.max(0.001, f * h * 0.97); liq.position.y = liq.scale.y / 2 + 0.001; liq.visible = f > 0.005; if (c != null) liq.material.color.set(c); };
  setLevel(level);
  if (label) { const l = mesh(new THREE.PlaneGeometry(r * 1.1, r * 0.55), new THREE.MeshStandardMaterial({ map: labelTexture({ title: label, color: '#0b5cad', w: 400, h: 200 }) }), 0, h * 0.45, r + 0.0018); g.add(l); }
  for (let i = 1; i <= 4; i++) { const t = mesh(new THREE.BoxGeometry(0.008, 0.0006, 0.0006), MAT.dark, -r * 0.55, h * i / 5, r + 0.0012); g.add(t); }
  g.userData = { liquid: liq, setLevel };
  return shadows(g);
}
export function testTube({ liquid = 0xdcebf7, level = 0.5, r = 0.008, h = 0.15 } = {}) {
  const g = new THREE.Group();
  const body = lathe([[0.0005, 0], [r * 0.6, 0.002], [r, r], [r, h], [r + 0.0012, h + 0.002]], 24, MAT.glass); body.renderOrder = 3; g.add(body);
  const liq = mesh(new THREE.CylinderGeometry(r - 0.0008, r - 0.0008, 1, 20), new THREE.MeshPhysicalMaterial({ color: liquid, transparent: true, opacity: 0.75, roughness: 0.1 }), 0, 0, 0); g.add(liq);
  const setLevel = (f, c) => { liq.scale.y = Math.max(0.001, f * h); liq.position.y = liq.scale.y / 2 + r * 0.4; liq.visible = f > 0.005; if (c != null) liq.material.color.set(c); };
  setLevel(level);
  g.userData = { liquid: liq, setLevel };
  return shadows(g);
}
export function cuvette({ liquid = 0xeef4f8, level = 0.75 } = {}) {
  const g = new THREE.Group();
  const b = mesh(new THREE.BoxGeometry(0.0125, 0.045, 0.0125), MAT.clear, 0, 0.0225, 0); b.renderOrder = 3; g.add(b);
  const l = mesh(new THREE.BoxGeometry(0.0105, 1, 0.0105), new THREE.MeshPhysicalMaterial({ color: liquid, transparent: true, opacity: 0.8, roughness: 0.1 }), 0, 0, 0); g.add(l);
  const setLevel = (f, c) => { l.scale.y = f * 0.042; l.position.y = l.scale.y / 2 + 0.0015; if (c != null) l.material.color.set(c); };
  setLevel(level);
  g.userData = { liquid: l, setLevel };
  return shadows(g);
}

// ------------------------------------------------------------------ microscope
export function microscope() {
  const g = new THREE.Group();
  const body = std(0xf1f2f0, { roughness: 0.35 }), dark = MAT.dark;
  const base = rbox(0.17, 0.035, 0.24, 0.012, body); base.position.set(0, 0.0175, -0.01); g.add(base);
  // illuminator window
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: new THREE.Color(0xfff2c8), emissiveIntensity: 0.0, roughness: 0.2 });
  const lamp = mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.006, 28), lampMat, 0, 0.038, 0.02); g.add(lamp);
  // arm (C-shaped pillar at the back)
  const arm = new THREE.Group(); g.add(arm);
  const pillar = rbox(0.05, 0.26, 0.05, 0.014, body); pillar.position.set(0, 0.16, -0.095); arm.add(pillar);
  const neck = rbox(0.05, 0.05, 0.13, 0.014, body); neck.position.set(0, 0.285, -0.05); arm.add(neck);
  // focus block, knobs (both sides)
  const knobs = new THREE.Group(); knobs.position.set(0, 0.1, -0.085); g.add(knobs);
  const coarse = new THREE.Group(), fine = new THREE.Group();
  knobs.add(mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.2, 12).rotateZ(Math.PI / 2), MAT.steel));
  for (const sx of [-1, 1]) {
    const c = mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.014, 28).rotateZ(Math.PI / 2), dark, sx * 0.082, 0, 0); coarse.add(c);
    for (let i = 0; i < 14; i++) { const rib = mesh(new THREE.BoxGeometry(0.0145, 0.003, 0.003), MAT.black, 0, Math.cos(i * 0.449) * 0.0238, Math.sin(i * 0.449) * 0.0238); c.add(rib); }
    const f = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.014, 24).rotateZ(Math.PI / 2), MAT.alu, sx * 0.098, 0, 0); fine.add(f);
  }
  knobs.add(coarse, fine);
  // stage (moves vertically with focus)
  const stage = new THREE.Group(); stage.position.set(0, 0.13, 0.0); g.add(stage);
  stage.add(at(rbox(0.14, 0.012, 0.13, 0.004, dark), 0, 0, 0));
  const hole = mesh(new THREE.CircleGeometry(0.009, 24), new THREE.MeshBasicMaterial({ color: 0xfff3c4 }), 0, 0.0062, 0); hole.rotation.x = -Math.PI / 2; stage.add(hole);
  for (const sx of [-1, 1]) { const clip = mesh(new THREE.BoxGeometry(0.006, 0.002, 0.04), MAT.steel, sx * 0.03, 0.008, 0.015); stage.add(clip); }
  const slideAnchor = new THREE.Group(); slideAnchor.position.set(-0.008, 0.0063, 0); stage.add(slideAnchor);
  const stageBlock = rbox(0.04, 0.03, 0.05, 0.004, body); stageBlock.position.set(0, -0.012, -0.065); stageBlock.userData.noHit = true; stage.add(stageBlock);
  // condenser + iris lever
  const cond = mesh(new THREE.CylinderGeometry(0.016, 0.013, 0.024, 24), dark, 0, -0.02, 0); cond.userData.noHit = true; stage.add(cond);
  const iris = new THREE.Group(); iris.position.set(0, -0.016, 0); stage.add(iris);
  const lever = mesh(new THREE.BoxGeometry(0.004, 0.003, 0.075), MAT.alu, 0, 0, 0.0375); iris.add(lever);
  const leverKnob = mesh(new THREE.SphereGeometry(0.005, 12, 8), MAT.black, 0, 0, 0.076); iris.add(leverKnob);
  // nosepiece turret with 4 objectives
  const turretPivot = new THREE.Group(); turretPivot.position.set(0, 0.252, 0.0); turretPivot.rotation.x = -0.32; g.add(turretPivot);
  const turret = new THREE.Group(); turretPivot.add(turret);
  turret.add(mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.016, 32), MAT.alu));
  const OBJ = [[4, 0xd03b3b, 0.024], [10, 0xe0b020, 0.03], [40, 0x2f7bd8, 0.036], [100, 0xf4f4f4, 0.04]];
  const objectives = OBJ.map(([m, col, len], i) => {
    const o = new THREE.Group(); const a = i * Math.PI / 2;
    o.position.set(Math.sin(a) * 0.02, -0.008, Math.cos(a) * 0.02);
    o.rotation.x = Math.cos(a) * 0.32; o.rotation.z = -Math.sin(a) * 0.32;
    o.add(mesh(new THREE.CylinderGeometry(0.0085, 0.0062, len, 20), MAT.chrome, 0, -len / 2, 0));
    o.add(mesh(new THREE.CylinderGeometry(0.0088, 0.0088, 0.003, 20), std(col), 0, -len * 0.3, 0));
    turret.add(o); return o;
  });
  // head + binocular eyepieces
  const head = rbox(0.06, 0.05, 0.08, 0.012, body); head.position.set(0, 0.3, 0.01); g.add(head);
  for (const sx of [-1, 1]) {
    const tube = mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.07, 20), dark, sx * 0.017, 0.345, 0.045); tube.rotation.x = 0.75; g.add(tube);
    const eye = mesh(new THREE.CylinderGeometry(0.0105, 0.0105, 0.012, 20), MAT.rubber, sx * 0.017, 0.372, 0.07); eye.rotation.x = 0.75; g.add(eye);
  }
  const brand = mesh(new THREE.PlaneGeometry(0.04, 0.01), new THREE.MeshBasicMaterial({ map: panelTexture('BSC · BX-40', { bg: '#f1f2f0', fg: '#334', size: 0.5, w: 320, h: 80 }) }), 0, 0.3, 0.0505); g.add(brand);
  // brightness dial on base side
  const dial = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.008, 24).rotateZ(Math.PI / 2), MAT.dark, 0.088, 0.018, 0.06); g.add(dial);
  const setObjective = (i) => { turret.rotation.y = -i * Math.PI / 2; };
  g.userData = { stage, slideAnchor, turret, turretPivot, objectives, coarse, fine, knobs, lamp: lampMat, iris, dial, setObjective };
  return shadows(g);
}

// ------------------------------------------------------------------ heat / light
export function bunsen() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.012, 28), MAT.dark, 0, 0.006, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 20), MAT.steel, 0, 0.07, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.0105, 0.0105, 0.014, 20), MAT.alu, 0, 0.022, 0));
  const hose = mesh(new THREE.TorusGeometry(0.05, 0.004, 8, 24, Math.PI / 2), std(0xd0632a), 0.05, 0.012, 0); hose.rotation.x = Math.PI / 2; g.add(hose);
  const flame = new THREE.Group(); flame.position.y = 0.13; g.add(flame);
  const outer = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.07, 18, 1, true), new THREE.MeshBasicMaterial({ color: 0x5aa0ff, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); outer.position.y = 0.035; flame.add(outer);
  const inner = new THREE.Mesh(new THREE.ConeGeometry(0.0055, 0.025, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0x7fd8ff, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); inner.position.y = 0.0125; flame.add(inner);
  flame.visible = false;
  const light = new THREE.PointLight(0x9cc8ff, 0, 0.6); light.position.y = 0.16; g.add(light);
  g.userData = { flame, light };
  return shadows(g);
}
export function inoculatingLoop() {
  const g = new THREE.Group();
  const handle = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.09, 12), std(0x2a62c9), 0, 0, 0); handle.rotation.z = Math.PI / 2; handle.position.x = -0.045; g.add(handle);
  const wire = mesh(new THREE.CylinderGeometry(0.0005, 0.0005, 0.06, 6), MAT.steel, 0.03, 0, 0); wire.rotation.z = Math.PI / 2; g.add(wire);
  const loopMat = new THREE.MeshStandardMaterial({ color: 0xd0d4d8, emissive: new THREE.Color(0xff5a1a), emissiveIntensity: 0, metalness: 0.9, roughness: 0.3 });
  const loop = mesh(new THREE.TorusGeometry(0.0022, 0.00045, 6, 16), loopMat, 0.062, 0, 0); g.add(loop);
  wire.material = loopMat;
  g.userData = { heat: loopMat };
  return shadows(g);
}
export function incubator(label = 'INCUBATOR') {
  const g = new THREE.Group();
  const b = rbox(0.34, 0.3, 0.3, 0.012, std(0xe9ecee)); b.position.y = 0.15; g.add(b);
  const inner = mesh(new THREE.BoxGeometry(0.29, 0.24, 0.005), MAT.dark, 0, 0.15, 0.148); g.add(inner);
  const shelf = mesh(new THREE.BoxGeometry(0.28, 0.003, 0.25), MAT.steel, 0, 0.1, 0.01); g.add(shelf);
  const pivot = new THREE.Group(); pivot.position.set(-0.165, 0.15, 0.152); g.add(pivot);
  const door = mesh(new THREE.BoxGeometry(0.33, 0.28, 0.012), MAT.smoked, 0.165, 0, 0.006); door.renderOrder = 4; pivot.add(door);
  const hdl = mesh(new THREE.BoxGeometry(0.01, 0.08, 0.012), MAT.steel, 0.31, 0, 0.018); pivot.add(hdl);
  const sc = screen(0.08, 0.025, [384, 120], (ctx, w, h, d) => lcd(ctx, w, h, [d || '37.0 °C'], { fg: '#7ee787', size: 0.6 }));
  sc.mesh.position.set(0.09, 0.285, 0.151); g.add(sc.mesh); sc.display.update('37.0 °C');
  const lab = plate(label, 0.12, 0.02, { bg: '#e9ecee', fg: '#445', size: 0.55 }); lab.position.set(-0.06, 0.285, 0.151); g.add(lab);
  const shelfAnchor = new THREE.Group(); shelfAnchor.position.set(0, 0.102, 0.03); g.add(shelfAnchor);
  g.userData = { door: pivot, display: sc.display, shelf: shelfAnchor };
  return shadows(g);
}
export function waterBath(label = 'WATER BATH') {
  const g = new THREE.Group();
  const b = rbox(0.3, 0.12, 0.22, 0.01, std(0xe9ecee)); b.position.y = 0.06; g.add(b);
  const water = mesh(new THREE.BoxGeometry(0.26, 0.004, 0.17), new THREE.MeshPhysicalMaterial({ color: 0x8ec5e8, transparent: true, opacity: 0.6, roughness: 0.05, clearcoat: 1 }), 0, 0.11, -0.01); g.add(water);
  const sc = screen(0.07, 0.022, [320, 100], (ctx, w, h, d) => lcd(ctx, w, h, [d || '25.0 °C'], { fg: '#ffcf5a', size: 0.6 }));
  sc.mesh.position.set(0.07, 0.06, 0.111); g.add(sc.mesh); sc.display.update('25.0 °C');
  const lab = plate(label, 0.1, 0.018, { bg: '#e9ecee', fg: '#445', size: 0.55 }); lab.position.set(-0.07, 0.06, 0.111); g.add(lab);
  const anchor = new THREE.Group(); anchor.position.set(0, 0.112, -0.01); g.add(anchor);
  g.userData = { display: sc.display, anchor, water };
  return shadows(g);
}
export function heatBlock(n = 6) {
  const g = new THREE.Group();
  const b = rbox(0.16, 0.07, 0.16, 0.01, std(0xe9ecee)); b.position.y = 0.035; g.add(b);
  const blk = mesh(new THREE.BoxGeometry(0.12, 0.012, 0.08), MAT.alu, 0, 0.074, -0.02); g.add(blk);
  const anchors = [];
  for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.018; const hm = mesh(new THREE.CircleGeometry(0.0055, 14), MAT.hole, x, 0.0805, -0.02); hm.rotation.x = -Math.PI / 2; g.add(hm); const a = new THREE.Group(); a.position.set(x, 0.062, -0.02); g.add(a); anchors.push(a); }
  const sc = screen(0.06, 0.02, [300, 100], (ctx, w, h, d) => lcd(ctx, w, h, [d || '— °C'], { fg: '#ff8f6a', size: 0.6 }));
  sc.mesh.position.set(0, 0.04, 0.0805); g.add(sc.mesh); sc.display.update('OFF');
  g.userData = { anchors, display: sc.display };
  return shadows(g);
}
export function lamp() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.015, 28), MAT.dark, 0, 0.0075, 0));
  const pole = mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.18, 12), MAT.steel, 0, 0.1, 0); g.add(pole);
  const head = new THREE.Group(); head.position.set(0, 0.19, 0); head.rotation.z = Math.PI / 2; g.add(head);
  const shade = lathe([[0.012, 0], [0.04, 0.05], [0.042, 0.052]], 28, new THREE.MeshStandardMaterial({ color: 0x2a2e33, roughness: 0.5, side: THREE.DoubleSide })); shade.rotation.x = Math.PI; shade.position.y = 0.0; head.add(shade);
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: new THREE.Color(0xfff2c8), emissiveIntensity: 0, roughness: 0.2 });
  const bulb = mesh(new THREE.SphereGeometry(0.02, 18, 12), bulbMat, 0, -0.03, 0); head.add(bulb);
  const light = new THREE.SpotLight(0xfff2d8, 0, 1.2, 0.6, 0.5, 1.2); light.position.set(0, 0.19, 0); g.add(light); g.add(light.target); light.target.position.set(0.5, 0.1, 0);
  g.userData = { bulb: bulbMat, light, head };
  return shadows(g);
}
export function fan() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.012, 24), MAT.white, 0, 0.006, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.08, 12), MAT.white, 0, 0.05, 0));
  const head = new THREE.Group(); head.position.set(0, 0.11, 0); g.add(head);
  const cage = mesh(new THREE.TorusGeometry(0.05, 0.002, 6, 36), MAT.white); cage.rotation.y = Math.PI / 2; head.add(cage);
  const rotor = new THREE.Group(); head.add(rotor);
  for (let i = 0; i < 4; i++) { const b = mesh(new THREE.BoxGeometry(0.002, 0.04, 0.016), std(0x9fd0f2, { transparent: true, opacity: 0.8 }), 0, 0, 0); b.position.set(0, Math.cos(i * Math.PI / 2) * 0.022, Math.sin(i * Math.PI / 2) * 0.022); b.rotation.x = i * Math.PI / 2; rotor.add(b); }
  rotor.add(mesh(new THREE.SphereGeometry(0.008, 12, 8), MAT.white));
  g.userData = { rotor, head };
  return shadows(g);
}
export function thermometer() {
  const g = new THREE.Group();
  const tube = mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.2, 12), MAT.glass, 0, 0.1, 0); tube.renderOrder = 3; g.add(tube);
  const bulb = mesh(new THREE.SphereGeometry(0.0045, 12, 8), std(0xd0302a), 0, 0.002, 0); g.add(bulb);
  const col = mesh(new THREE.CylinderGeometry(0.0013, 0.0013, 1, 8), std(0xd0302a), 0, 0, 0); g.add(col);
  const set = (T) => { const f = Math.max(0.02, Math.min(1, (T + 10) / 110)); col.scale.y = f * 0.19; col.position.y = col.scale.y / 2 + 0.004; };
  set(25);
  g.userData = { set };
  return shadows(g);
}
export function timerClock() {
  const g = new THREE.Group();
  const b = rbox(0.07, 0.05, 0.03, 0.008, std(0xf4f4f0)); b.position.y = 0.025; b.rotation.x = -0.2; g.add(b);
  const sc = screen(0.055, 0.025, [300, 130], (ctx, w, h, d) => lcd(ctx, w, h, [d || '00:00'], { bg: '#cfe0c8', fg: '#1d2a1a', size: 0.7 }));
  sc.mesh.position.set(0, 0.028, 0.0155); sc.mesh.rotation.x = -0.2; g.add(sc.mesh); sc.display.update('00:00');
  g.userData = { display: sc.display };
  return shadows(g);
}
export function spectrophotometer(label = 'SPECTRO 600') {
  const g = new THREE.Group();
  const b = rbox(0.26, 0.09, 0.24, 0.012, std(0xe9ecee)); b.position.y = 0.045; g.add(b);
  const lidPivot = new THREE.Group(); lidPivot.position.set(0.06, 0.092, -0.06); g.add(lidPivot);
  lidPivot.add(at(rbox(0.06, 0.01, 0.06, 0.004, MAT.dark), 0, 0.005, 0.03));
  const slot = mesh(new THREE.BoxGeometry(0.016, 0.002, 0.016), MAT.hole, 0.06, 0.0905, -0.03); g.add(slot);
  const anchor = new THREE.Group(); anchor.position.set(0.06, 0.06, -0.03); g.add(anchor);
  const sc = screen(0.1, 0.045, [480, 216], (ctx, w, h, d) => lcd(ctx, w, h, d || ['λ 600 nm', 'A  --.---'], { size: 0.62 }));
  sc.mesh.position.set(-0.05, 0.075, 0.121); sc.mesh.rotation.x = -0.35; g.add(sc.mesh); sc.display.update(['λ 600 nm', 'A  --.---']);
  const lab = plate(label, 0.09, 0.016, { bg: '#e9ecee', fg: '#445', size: 0.55 }); lab.position.set(0.07, 0.03, 0.1205); g.add(lab);
  g.userData = { anchor, display: sc.display, lid: lidPivot };
  return shadows(g);
}
export function nanodrop() {
  const g = new THREE.Group();
  const b = rbox(0.1, 0.06, 0.14, 0.012, std(0xdfe2e4)); b.position.y = 0.03; g.add(b);
  const ped = mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.004, 16), MAT.steel, 0, 0.062, 0.02); g.add(ped);
  const armPivot = new THREE.Group(); armPivot.position.set(0, 0.066, -0.04); g.add(armPivot);
  const arm = rbox(0.03, 0.012, 0.07, 0.005, std(0xdfe2e4)); arm.position.set(0, 0.006, 0.035); armPivot.add(arm);
  const drop = mesh(new THREE.SphereGeometry(0.0028, 12, 8), new THREE.MeshPhysicalMaterial({ color: 0xeef4f8, transparent: true, opacity: 0.8, clearcoat: 1 }), 0, 0.066, 0.02); drop.visible = false; g.add(drop);
  const lab = plate('NANODROP', 0.06, 0.012, { bg: '#dfe2e4', fg: '#445', size: 0.55 }); lab.position.set(0, 0.03, 0.0705); g.add(lab);
  g.userData = { arm: armPivot, drop };
  return shadows(g);
}
export function laptop() {
  const g = new THREE.Group();
  const base = rbox(0.3, 0.012, 0.2, 0.006, std(0x9aa1a6)); base.position.y = 0.006; g.add(base);
  const pivot = new THREE.Group(); pivot.position.set(0, 0.012, -0.095); pivot.rotation.x = -0.25; g.add(pivot);
  const lid = rbox(0.3, 0.19, 0.008, 0.006, std(0x9aa1a6)); lid.position.set(0, 0.095, -0.004); pivot.add(lid);
  const sc = screen(0.28, 0.17, [840, 510], (ctx, w, h, d) => { ctx.fillStyle = '#0b111a'; ctx.fillRect(0, 0, w, h); if (typeof d === 'function') d(ctx, w, h); });
  sc.mesh.position.set(0, 0.095, 0.0005); pivot.add(sc.mesh);
  g.userData = { display: sc.display };
  return shadows(g);
}
export function ruler(len = 0.2) {
  const tex = canvasTexture(1024, 64, (ctx, w, h) => {
    ctx.fillStyle = '#f6f2d8'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#222';
    const n = Math.round(len * 1000);
    for (let i = 0; i <= n; i++) { const x = i / n * w; const L = i % 10 === 0 ? h * 0.55 : i % 5 === 0 ? h * 0.38 : h * 0.22; ctx.fillRect(x, 0, 1.2, L); if (i % 10 === 0 && i < n) { ctx.font = `600 ${h * 0.3}px ${FONT}`; ctx.fillText(String(i / 10), x + 2, h * 0.9); } }
  });
  const m = mesh(new THREE.BoxGeometry(len, 0.002, 0.012), [std(0xf6f2d8), std(0xf6f2d8), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }), std(0xf6f2d8), std(0xf6f2d8), std(0xf6f2d8)]);
  return m;
}
export function tray(w = 0.3, d = 0.2, color = 0xdfe3e5) {
  const g = new THREE.Group();
  g.add(at(rbox(w, 0.006, d, 0.003, std(color)), 0, 0.003, 0));
  for (const [sx, sz, ww, dd] of [[0, -1, w, 0.006], [0, 1, w, 0.006], [-1, 0, 0.006, d], [1, 0, 0.006, d]]) g.add(mesh(new THREE.BoxGeometry(ww, 0.016, dd), std(color), sx * (w / 2 - 0.003), 0.008, sz * (d / 2 - 0.003)));
  return shadows(g);
}
export function sharpsBin() {
  const g = new THREE.Group();
  g.add(at(rbox(0.11, 0.12, 0.11, 0.01, std(0xf2c12e)), 0, 0.06, 0));
  g.add(mesh(new THREE.BoxGeometry(0.112, 0.02, 0.112), std(0xc0392b), 0, 0.11, 0));
  const l = plate('BIOHAZARD', 0.08, 0.02, { bg: '#f2c12e', fg: '#111', size: 0.55 }); l.position.set(0, 0.06, 0.0555); g.add(l);
  return shadows(g);
}

// ------------------------------------------------------------------ culture vessels & shakers
export function erlenmeyer({ label = '', vol = 0.25, liquid = 0xf3e7b8, level = 0.35, foam = true } = {}) {
  const g = new THREE.Group();
  const s = Math.cbrt(vol / 0.25);
  const prof = [[0.001, 0], [0.042, 0], [0.044, 0.006], [0.03, 0.07], [0.014, 0.1], [0.014, 0.125], [0.0165, 0.128]].map(([r, y]) => [r * s, y * s]);
  const body = lathe(prof, 36, MAT.glass); body.renderOrder = 3; g.add(body);
  const liqMat = new THREE.MeshPhysicalMaterial({ color: liquid, transparent: true, opacity: 0.55, roughness: 0.2 });
  const liq = new THREE.Mesh(new THREE.BufferGeometry(), liqMat); g.add(liq);
  const setLevel = (f) => {
    const hTop = 0.07 * s * f;
    const pts = [[0.0005, 0.001]];
    for (const [r, y] of prof.slice(1, 4)) if (y < hTop) pts.push([r * 0.96, Math.max(0.001, y)]);
    const rTop = (0.044 - (0.044 - 0.03) * (hTop / (0.07 * s) - 0.0857) / 0.914) * s * 0.96;
    pts.push([Math.max(0.005, rTop), hTop], [0.0005, hTop]);
    liq.geometry.dispose(); liq.geometry = new THREE.LatheGeometry(pts.map(([r, y]) => V2(r, y)), 32);
  };
  setLevel(level);
  const plug = mesh(new THREE.CylinderGeometry(0.0155 * s, 0.013 * s, 0.024 * s, 18), std(0xf4f1ea, { roughness: 1 }), 0, 0.128 * s, 0); g.add(plug);
  if (label) { const l = mesh(new THREE.PlaneGeometry(0.03 * s, 0.016 * s), new THREE.MeshStandardMaterial({ map: labelTexture({ title: label, color: '#1a7f37', w: 400, h: 220 }) }), 0, 0.035 * s, 0.0375 * s); l.rotation.x = -0.2; g.add(l); }
  const setTurbidity = (od) => { const t = Math.max(0, Math.min(1, od / 3)); liqMat.opacity = 0.45 + t * 0.5; liqMat.color.setRGB(0.95 - t * 0.08, 0.9 - t * 0.12, 0.72 - t * 0.2); };
  g.userData = { setLevel, setTurbidity, liquid: liq, plug };
  return shadows(g);
}
export function shakerIncubator(label = 'SHAKING INCUBATOR') {
  const g = new THREE.Group();
  const b = rbox(0.42, 0.11, 0.34, 0.012, std(0xe9ecee)); b.position.y = 0.055; g.add(b);
  const plat = new THREE.Group(); plat.position.y = 0.112; g.add(plat);
  plat.add(at(rbox(0.36, 0.01, 0.28, 0.004, MAT.alu), 0, 0.005, 0));
  const anchors = [];
  for (let i = 0; i < 4; i++) { const x = (i % 2 - 0.5) * 0.16, z = (Math.floor(i / 2) - 0.5) * 0.13; const ring = mesh(new THREE.TorusGeometry(0.046, 0.003, 6, 28), MAT.steel, x, 0.02, z); ring.rotation.x = Math.PI / 2; plat.add(ring); const a = new THREE.Group(); a.position.set(x, 0.01, z); plat.add(a); anchors.push(a); }
  // transparent hood
  const hood = mesh(new THREE.BoxGeometry(0.4, 0.2, 0.32), MAT.acrylic, 0, 0.21, 0); hood.renderOrder = 5; hood.userData.seeThrough = true; g.add(hood);
  const sc = screen(0.1, 0.03, [420, 126], (ctx, w, h, d) => lcd(ctx, w, h, d || ['37.0 °C  200 rpm'], { fg: '#7ee787', size: 0.5 }));
  sc.mesh.position.set(0.09, 0.06, 0.1705); g.add(sc.mesh); sc.display.update(['37.0 °C  200 rpm']);
  const lab = plate(label, 0.14, 0.018, { bg: '#e9ecee', fg: '#445', size: 0.5 }); lab.position.set(-0.1, 0.06, 0.1705); g.add(lab);
  g.userData = { platform: plat, anchors, display: sc.display };
  return shadows(g);
}
export function plateStack(n = 5, agar = 0xefe0b0) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) { const d = petriDish({ agar }); d.position.y = i * 0.0142; g.add(d); }
  return g;
}
export function pipetteAid() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.07, 6, 16), std(0x2a62c9)); body.position.y = 0.06; body.rotation.z = 0.15; g.add(body);
  const tip = mesh(new THREE.CylinderGeometry(0.004, 0.002, 0.18, 12), MAT.clear, -0.02, -0.06, 0); tip.rotation.z = 0.15; tip.renderOrder = 3; g.add(tip);
  return shadows(g);
}
