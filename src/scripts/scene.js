import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js';
const $ = (id) => document.getElementById(id);
const test = location.hash === '#test';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.283 * rnd());

const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: test });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x101a33, 0.0085);
const cam = new THREE.PerspectiveCamera(42, 1, 0.1, 900);
const tex = (w, h, draw, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t; };
const add = (geo, mat, x = 0, y = 0, z = 0, parent = night) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
const std = (color, roughness = 0.7, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

const night = new THREE.Group(), land = new THREE.Group(), hall = new THREE.Group(); scene.add(night, land, hall); land.visible = hall.visible = false;
const PINK = 0xff2f92, CYAN = 0x22c8ff, VIOLET = 0x9a5cff, AMBER = 0xffb046;
const lit = (c, k = 3) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });

// soft round glow used for every lamp
const glowT = tex(256, 256, (g) => { const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.08, 'rgba(255,255,255,.75)'); r.addColorStop(0.25, 'rgba(255,255,255,.2)'); r.addColorStop(0.55, 'rgba(255,255,255,.05)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); });
const poolT = tex(256, 256, (g) => { const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(0.5, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); });
const glow = (color, size, x, y, z, opacity = 1, parent = night) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: parent !== land && parent.name !== 'land', fog: false })); s.scale.setScalar(size); s.position.set(x, y, z); parent.add(s); return s; };
const pool = (color, w, d, x, z, opacity, parent = night) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: poolT, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.03, z); parent.add(m); return m; };

{ // small room of coloured light panels, only used for reflections
  const env = new THREE.Scene(), box = (c, k, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
  env.background = new THREE.Color(0x07040f);
  box(0xff2f92, 9, 9, 1.6, -7, 4, -4); box(0x22c8ff, 9, 9, 1.6, 7, 4, 4); box(0x8a4dff, 5, 14, 2, 0, 9, 0.1); box(0x7a5cff, 5, 6, 0.8, 1, 1.5, -9); box(0xfff1e0, 7, 5, 0.35, -2, 6, 7); box(0xff2f92, 4, 4, 0.5, 6, 2, -8); box(0x22c8ff, 4, 4, 0.5, -6, 2, 8);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, 0.03).texture; scene.environmentIntensity = 0.55; pm.dispose();
}

// ---------- sky ----------
const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { k: { value: 0 }, top: { value: new THREE.Vector3() }, mid: { value: new THREE.Vector3() }, low: { value: new THREE.Vector3() }, spread: { value: 13 }, stars: { value: 1 }, sun: { value: new THREE.Vector4(0, 0, 0, 0) } },
  vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `varying vec3 p; uniform float k, spread, stars; uniform vec3 top, mid, low; uniform vec4 sun;
  float h(vec3 q){ return fract(sin(dot(q, vec3(12.98,78.23,37.71)))*43758.5453); }
  void main(){ float y = p.y;
    vec3 c = mix(mid, top, smoothstep(.05,.55,y)); c = mix(c, low, exp(-max(y,0.)*spread) * (.55+.45*smoothstep(.6,-.6,p.x)));
    vec3 q = floor(p*230.); float s = step(.9978, h(q)); vec3 f = fract(p*230.)-.5; float sd = max(dot(p, normalize(sun.xyz)), 0.); c += sun.w * vec3(1.,.55,.22) * (pow(sd, 1400.)*9. + pow(sd, 60.)*.55 + pow(sd, 9.)*.28); c += stars*s*smoothstep(.42,.0,length(f))*h(q+3.)*smoothstep(.06,.4,y)*1.1;
    c *= 1.-k; c += k*vec3(.006,.010,.022);
    gl_FragColor = vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` }));
scene.add(sky);

// ---------- ground ----------
const noiseT = (n, lo, hi) => { const t = tex(512, 512, (g) => { const d = g.createImageData(512, 512); for (let i = 0; i < d.data.length; i += 4) { const v = lo + (hi - lo) * rnd(); d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); g.globalAlpha = 0.35; for (let i = 0; i < 5; i++) { g.filter = `blur(${8 + i * 6}px)`; g.drawImage(g.canvas, 0, 0); } }, false); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const grit = noiseT(512, 70, 255); grit.repeat.set(9, 8);
const gritFar = grit.clone(); gritFar.repeat.set(160, 160);
add(new THREE.PlaneGeometry(1200, 1200), std(0x0e131d, 0.95, 0, { bumpMap: gritFar, bumpScale: 0.6 }), 0, -0.02, 0).rotation.x = -Math.PI / 2;
night.children[0].receiveShadow = true;

// court, with the name painted on it like a team name
const CW = 20, CD = 19, CZ = 1.6, PX = innerWidth < 800 ? 128 : 190;
let dot = { x: 4.4, z: 6 };
const EM = 2.6, X0 = -5.5, L1 = 2.45, L2 = 4.9;
function paintCourt(C) {
  return tex(CW * PX, CD * PX, (g, w, h) => {
    const u = (m) => m * PX, X = (x) => u(x + CW / 2), Z = (z) => u(z - CZ + CD / 2);
    g.fillStyle = C[0]; g.fillRect(0, 0, w, h);
    g.fillStyle = C[1]; g.fillRect(X(-7.6), Z(-7.4), u(15.2), u(16));
    g.fillStyle = C[2]; g.fillRect(X(-2.45), Z(-7.4), u(4.9), u(5.8));
    g.strokeStyle = '#efe7d8'; g.lineWidth = u(0.07); g.strokeRect(X(-7.6), Z(-7.4), u(15.2), u(16)); g.strokeRect(X(-2.45), Z(-7.4), u(4.9), u(5.8));
    g.beginPath(); g.arc(X(0), Z(-1.6), u(1.8), 0, Math.PI); g.stroke();
    g.beginPath(); g.moveTo(X(-6.7), Z(-7.4)); g.lineTo(X(-6.7), Z(-4.6)); g.arc(X(0), Z(-5.9), u(6.85), Math.PI - 0.19, 0.19, true); g.lineTo(X(6.7), Z(-7.4)); g.stroke();
    g.fillStyle = C[3]; g.textBaseline = 'alphabetic'; seed = 99; g.letterSpacing = `${-0.035 * u(EM)}px`; g.font = `600 ${u(EM)}px "Figtree Variable"`;
    g.fillText("Hi, I'm", X(X0), Z(L1)); g.fillText('Desheng', X(X0), Z(L2));
    dot = { x: X0 + g.measureText('Desheng').width / PX + 0.27, z: L2 - 0.27 };
    // wear: scuffs, cracks and dust in the paint
    for (let i = 0; i < 2600; i++) { g.globalAlpha = 0.05 + rnd() * 0.12; g.fillStyle = rnd() > 0.5 ? '#0a1c30' : '#33587c'; const r = u(0.01 + rnd() * rnd() * 0.09); g.beginPath(); g.ellipse(rnd() * w, rnd() * h, r * (1 + rnd() * 3), r, rnd() * 3, 0, 7); g.fill(); }
    g.strokeStyle = '#081626'; for (let i = 0; i < 26; i++) { g.globalAlpha = 0.35; g.lineWidth = u(0.012); let x = rnd() * w, y = rnd() * h, a = rnd() * 6; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 14; j++) { a += (rnd() - 0.5) * 0.9; x += Math.cos(a) * u(0.2); y += Math.sin(a) * u(0.2); g.lineTo(x, y); } g.stroke(); }
    g.globalAlpha = 1;
  });
}
const court = add(new THREE.PlaneGeometry(CW, CD), std(0xffffff, 0.62, 0, { roughnessMap: grit, bumpMap: grit, bumpScale: 0.5 }), 0, 0, CZ);
court.rotation.x = -Math.PI / 2; court.receiveShadow = true;

const nameT = tex(1200, 1140, (g) => { const u = 60; const P = () => { g.fillStyle = '#000'; g.fillRect(0, 0, 1200, 1140); g.fillStyle = '#fff'; g.font = `600 ${u * EM}px "Figtree Variable"`; g.letterSpacing = `${-0.035 * u * EM}px`; g.fillText("Hi, I'm", (X0 + CW / 2) * u, (L1 - CZ + CD / 2) * u); g.fillText('Desheng', (X0 + CW / 2) * u, (L2 - CZ + CD / 2) * u); }; P(); document.fonts.load('600 80px "Figtree Variable"', 'Hi Desheng').then(() => { P(); nameT.needsUpdate = true; }); });
Object.assign(court.material, { emissive: new THREE.Color(0xffd6f0), emissiveMap: nameT, emissiveIntensity: 0.5 });
for (const [c, x, z, w, d] of [[CYAN, CW / 2, CZ, 0.07, CD], [PINK, -CW / 2, CZ, 0.07, CD], [VIOLET, 0, CZ - CD / 2, CW, 0.07]]) { add(new THREE.BoxGeometry(w, 0.07, d), lit(c, 4), x, 0.04, z); pool(c, w > 1 ? w * 1.15 : 5, w > 1 ? 5 : d * 1.15, x, z, 0.55); }

// ---------- floodlights ----------
const steel = std(0x2a3140, 0.5, 0.8);
const beamMat = (op) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { o: { value: op } }, vertexShader: 'varying vec2 v; varying vec3 n, e; void main(){ v = uv; vec4 q = modelViewMatrix*vec4(position,1.); n = normalize(normalMatrix*normal); e = normalize(-q.xyz); gl_Position = projectionMatrix*q; }', fragmentShader: 'varying vec2 v; varying vec3 n, e; uniform float o; void main(){ float r = pow(abs(dot(normalize(n), normalize(e))), 2.2); gl_FragColor = vec4(vec3(1.,.87,.66) * r * pow(v.y, 1.7) * o, 1.); }' });
const floods = [], cones = [], lampGlows = [];
for (const [x, z, power, shadow] of [[-10.6, -5.5, 900, true], [10.6, -3, 620, false]]) {
  add(new THREE.CylinderGeometry(0.09, 0.15, 10.4, 12), steel, x, 5.2, z).castShadow = false;
  const aim = new THREE.Vector3(x > 0 ? 0.5 : 0, 0, 1.6), top = new THREE.Vector3(x * 0.96, 10.2, z + 0.3);
  const head = new THREE.Group(); head.position.copy(top); night.add(head); head.lookAt(aim);
  add(new THREE.BoxGeometry(1.9, 0.9, 0.22), steel, 0, 0, -0.12, head);
  for (let i = 0; i < 6; i++) add(new THREE.CircleGeometry(0.2, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 7.6, 5.6) }), (i % 3 - 1) * 0.56, i < 3 ? 0.21 : -0.21, 0.01, head);
  lampGlows.push(glow(0xffdca8, 7.5, top.x, top.y, top.z + 0.3, 0.75), glow(0xffc98a, 22, top.x, top.y, top.z + 0.3, 0.18));
  const s = new THREE.SpotLight(0xffd9a6, power, 60, 0.72, 0.7, 1.75); s.position.copy(top); s.target.position.copy(aim); night.add(s, s.target); floods.push({ s, power, x });
  if (shadow) { s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -0.0004; s.shadow.radius = 5; s.shadow.camera.near = 3; s.shadow.camera.far = 32; }
  const len = 15, cone = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 6.2, len, 48, 1, true), beamMat(shadow ? 0.2 : 0.14));
  const dir = aim.clone().sub(top).normalize(); cone.position.copy(top).addScaledVector(dir, len / 2); cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir); night.add(cone); cones.push(cone);
}
const hemi = new THREE.HemisphereLight(0x3f62a8, 0x1a1410, 0.75); night.add(hemi);
const sunL = new THREE.DirectionalLight(0xffa35c, 0); sunL.position.set(-26, 9, -30); sunL.target.position.set(0, 0, 2); sunL.shadow.mapSize.set(2048, 2048); Object.assign(sunL.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 90 }); sunL.shadow.bias = -0.0006; sunL.shadow.radius = 4; night.add(sunL, sunL.target);
const rimLight = new THREE.DirectionalLight(0x5d8cff, 0.35); rimLight.position.set(6, 9, -20); night.add(rimLight);

// ---------- hoop ----------
const HZ = -5.7, RY = 3.15, RR = 0.5;
const hoop = new THREE.Group(); hoop.position.set(0, 0, HZ); night.add(hoop);
const part = (geo, mat, x, y, z) => { const m = add(geo, mat, x, y, z, hoop); m.castShadow = true; m.receiveShadow = true; return m; };
part(new THREE.CylinderGeometry(0.12, 0.14, 3.6, 16), steel, 0, 1.8, -2.3);
const arm = part(new THREE.BoxGeometry(0.16, 0.16, 1.75), steel, 0, 3.5, -1.55); arm.rotation.x = -0.12;
const boardT = tex(720, 420, (g) => { g.fillStyle = '#e9eef2'; g.fillRect(0, 0, 720, 420); g.strokeStyle = '#d4542a'; g.lineWidth = 16; g.strokeRect(12, 12, 696, 396); g.strokeRect(252, 175, 216, 165); g.globalAlpha = 0.07; g.fillStyle = '#223'; for (let i = 0; i < 260; i++) g.fillRect(rnd() * 720, rnd() * 420, rnd() * 50, rnd() * 4); });
part(new THREE.BoxGeometry(2.5, 1.46, 0.07), [steel, steel, steel, steel, std(0xffffff, 0.35, 0, { map: boardT }), steel], 0, 3.72, -0.72);
part(new THREE.TorusGeometry(RR, 0.03, 12, 48), std(0xe2521f, 0.35, 0.5, { emissive: 0x5a1804 }), 0, RY, 0).rotation.x = Math.PI / 2;
part(new THREE.BoxGeometry(0.24, 0.1, 0.26), std(0xe2521f, 0.4, 0.5), 0, RY - 0.02, -0.6);
const netT = tex(512, 256, (g) => { g.clearRect(0, 0, 512, 256); g.strokeStyle = '#fff'; g.lineWidth = 7; for (let i = -8; i < 24; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 + 128, 256); g.moveTo(i * 32, 0); g.lineTo(i * 32 - 128, 256); g.stroke(); } });
netT.wrapS = THREE.RepeatWrapping;
const netG = new THREE.CylinderGeometry(RR * 0.98, RR * 0.6, 0.86, 40, 14, true), netP = netG.attributes.position.array.slice();
const net = part(netG, new THREE.MeshStandardMaterial({ map: netT, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9, emissive: 0x555047, emissiveMap: netT }), 0, RY - 0.45, 0);
let netT0 = -9;
function shakeNet(t) { const k = t - netT0, a = k < 1.6 ? Math.exp(-3.2 * k) : 0, p = netG.attributes.position; for (let i = 0; i < p.count; i++) { const x = netP[i * 3], y = netP[i * 3 + 1], z = netP[i * 3 + 2], d = (0.43 - y) / 0.86, bulge = 1 + a * 0.5 * Math.sin(k * 15 - d * 4) * d; p.setXYZ(i, x * bulge, y + a * 0.22 * d * Math.sin(k * 13), z * bulge + a * 0.12 * d * Math.sin(k * 11)); } p.needsUpdate = true; }

// ---------- ball ----------
const ballT = tex(1024, 512, (g, w, h) => { g.fillStyle = '#d2622a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { g.fillStyle = rnd() > 0.5 ? 'rgba(70,20,0,.16)' : 'rgba(255,190,130,.12)'; g.fillRect(rnd() * w, rnd() * h, 3, 3); } g.strokeStyle = '#1a0f0a'; g.lineWidth = 11; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); for (const x of [0, w / 2, w]) { g.moveTo(x, 0); g.lineTo(x, h); } g.stroke(); for (const x of [w / 4, 3 * w / 4]) { g.beginPath(); g.ellipse(x, h / 2, w * 0.13, h * 0.33, 0, 0, 7); g.stroke(); } });
const BR = 0.27, ball = add(new THREE.SphereGeometry(BR, 48, 32), std(0xffffff, 0.62, 0, { map: ballT, bumpMap: grit, bumpScale: 0.4, emissive: 0xffffff, emissiveMap: ballT, emissiveIntensity: 0.32 })); ball.castShadow = true;

// ---------- fence and trees ----------
const linkT = tex(128, 128, (g) => { g.strokeStyle = '#8fa0b8'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 64); g.lineTo(64, 0); g.lineTo(128, 64); g.lineTo(64, 128); g.closePath(); g.stroke(); });
linkT.wrapS = linkT.wrapT = THREE.RepeatWrapping; linkT.repeat.set(100, 17);
add(new THREE.PlaneGeometry(26, 4.4), new THREE.MeshStandardMaterial({ map: linkT, transparent: true, opacity: 0.55, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.6, depthWrite: false }), 0, 2.2, -9.4);
for (let i = 0; i <= 8; i++) add(new THREE.CylinderGeometry(0.045, 0.045, 4.5, 8), steel, -13 + i * 3.25, 2.25, -9.4);
for (const y of [0.1, 4.4]) { const r = add(new THREE.CylinderGeometry(0.035, 0.035, 26, 8), y > 1 ? lit(PINK, 3.2) : steel, 0, y, -9.4); r.rotation.z = Math.PI / 2; } pool(PINK, 30, 5, 0, -9.4, 0.4);
const leafT = tex(256, 256, (g) => { for (let i = 0; i < 900; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 100; g.fillStyle = `rgba(${10 + rnd() * 16},${18 + rnd() * 22},${26 + rnd() * 20},1)`; g.beginPath(); g.ellipse(128 + Math.cos(a) * r, 128 + Math.sin(a) * r * 0.95, 5 + rnd() * 9, 3 + rnd() * 6, rnd() * 3, 0, 7); g.fill(); } });
const leafM = new THREE.SpriteMaterial({ map: leafT, alphaTest: 0.5 });
for (const [x, z, s] of [[-19, -15, 7], [-25, -20, 9], [-15.5, -19, 6], [17, -17, 7], [23, -14, 8.5], [29, -21, 9], [-32, -13, 9], [-9, -24, 6], [12, -24, 5.5]]) { for (let i = 0; i < 11; i++) { const t = new THREE.Sprite(leafM), k = 0.24 + rnd() * 0.3; t.scale.set(s * k * (1.1 + rnd() * 0.5), s * k, 1); t.material.rotation = 0; t.position.set(x + gauss() * s * 0.2, s * (0.5 + rnd() * 0.42), z + gauss()); night.add(t); } add(new THREE.CylinderGeometry(0.16, 0.24, s * 0.5, 8), std(0x0d0f14), x, s * 0.25, z); }

// ---------- skyline ----------
const cityT = tex(4096, 512, (g, w, h) => { for (let layer = 0; layer < 3; layer++) { let x = 0; while (x < w) { const mid = Math.exp(-(((x / w - 0.5) / 0.16) ** 2)), bw = 34 + rnd() * 80, bh = (40 + rnd() * 110 + mid * (110 + rnd() * 250)) * (1 - layer * 0.18); g.fillStyle = ['#16213f', '#101a34', '#0a1226'][layer]; g.fillRect(x, h - bh, bw, bh); for (let wy = h - bh + 8; wy < h - 6; wy += 9) for (let wx = x + 5; wx < x + bw - 6; wx += 8) if (rnd() < 0.2 + mid * 0.14) { g.fillStyle = `rgba(255,${190 + rnd() * 50},${120 + rnd() * 90},${0.25 + rnd() * 0.75})`; g.fillRect(wx, wy, 4, 5); } if (layer > 0 && rnd() < 0.3) { g.fillStyle = ['#ff3d9a', '#25c8ff', '#9a5cff'][Math.floor(rnd() * 3)]; const e = rnd() < 0.5; g.shadowColor = g.fillStyle; g.shadowBlur = 14; g.fillRect(e ? x + 2 : x + bw - 5, h - bh + 6, 3, bh * (0.3 + rnd() * 0.5)); if (rnd() < 0.4) g.fillRect(x, h - bh, bw, 3); g.shadowBlur = 0; } x += bw + rnd() * 14; } } });
cityT.wrapS = THREE.RepeatWrapping;
const city = new THREE.Mesh(new THREE.CylinderGeometry(330, 330, 62, 64, 1, true, Math.PI * 0.55, Math.PI * 0.9), new THREE.MeshBasicMaterial({ map: cityT, transparent: true, side: THREE.BackSide, fog: false, color: 0xb9b4c8 })); city.position.set(40, 29, 0); night.add(city);

// ---------- street, showroom and car ----------
const RZ = -36, SZ = -50;
const roadT = tex(1024, 256, (g, w, h) => { g.fillStyle = '#1b1f28'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${rnd() > 0.5 ? 255 : 0},${rnd() > 0.5 ? 255 : 0},255,.03)`; g.fillRect(rnd() * w, rnd() * h, 3, 3); } g.fillStyle = '#cfc7b4'; g.fillRect(0, 12, w, 5); g.fillRect(0, h - 17, w, 5); g.fillStyle = '#e0a63c'; g.fillRect(0, h / 2 - 3, w * 0.42, 6); });
roadT.wrapS = THREE.RepeatWrapping; roadT.repeat.x = 40;
const road = add(new THREE.PlaneGeometry(360, 9), std(0xffffff, 0.34, 0.15, { map: roadT, roughnessMap: grit }), 110, 0.005, RZ); road.rotation.x = -Math.PI / 2;
add(new THREE.BoxGeometry(360, 0.16, 2.2), std(0x3a4150, 0.9), 110, 0.08, RZ - 5.6); add(new THREE.BoxGeometry(360, 0.16, 2.2), std(0x3a4150, 0.9), 110, 0.08, RZ + 5.6);
for (let i = 0; i < 17; i++) { const x = -27 + i * 17; if (i === 1 || i === 2) continue; add(new THREE.CylinderGeometry(0.07, 0.1, 7, 8), steel, x, 3.5, RZ - 5.4); add(new THREE.BoxGeometry(0.14, 0.1, 2), steel, x, 7, RZ - 4.5); const c = i % 2 ? CYAN : PINK; add(new THREE.BoxGeometry(0.1, 0.06, 1.7), lit(c, 6), x, 6.92, RZ - 4.3); glow(c, 4.2, x, 6.9, RZ - 4, 0.75); pool(c, 13, 14, x, RZ - 0.6, 0.5); pool(c, 1.6, 13, x, RZ + 1, 0.55); }
const car = new THREE.Group(); night.add(car);
{ const L = 4.7, sh = new THREE.Shape(); sh.moveTo(-L / 2, 0.42); sh.quadraticCurveTo(-L / 2 - 0.02, 0.92, -2.1, 1.0); sh.lineTo(-1.6, 1.04); sh.quadraticCurveTo(-0.9, 1.46, -0.1, 1.47); sh.quadraticCurveTo(0.6, 1.46, 1.12, 1.02); sh.quadraticCurveTo(2.0, 0.95, 2.3, 0.72); sh.quadraticCurveTo(L / 2 + 0.03, 0.55, L / 2, 0.36); sh.lineTo(1.92, 0.3); sh.absarc(1.48, 0.34, 0.42, 0, Math.PI, false); sh.lineTo(-1.04, 0.28); sh.absarc(-1.44, 0.34, 0.42, 0, Math.PI, false); sh.lineTo(-L / 2, 0.42);
  let body = new THREE.ExtrudeGeometry(sh, { depth: 1.5, bevelEnabled: true, bevelThickness: 0.16, bevelSize: 0.1, bevelSegments: 6, curveSegments: 18 }); body.translate(0, 0, -0.75); 
  // Narrow the cabin and the ends. Normals are carried through the bend exactly, so reflections stay smooth along the panels.
  const width = (x, y) => { const up = clamp((y - 0.98) / 0.5), end = clamp((Math.abs(x) - 1.55) / 0.85), side = 0.05 * Math.sin(clamp((y - 0.35) / 0.65) * Math.PI); return 1 - 0.27 * ss(0, 1, up) - 0.16 * end * end + side; };
  const taper = (geo) => { const q = geo.attributes.position, m = geo.attributes.normal, e = 0.004; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), f = width(x, y), k = m.getZ(i) * z / f, n = new THREE.Vector3(m.getX(i) - k * (width(x + e, y) - width(x - e, y)) / (2 * e), m.getY(i) - k * (width(x, y + e) - width(x, y - e)) / (2 * e), m.getZ(i) / f).normalize(); q.setZ(i, z * f); m.setXYZ(i, n.x, n.y, n.z); } q.needsUpdate = m.needsUpdate = true; };
  body = new TessellateModifier(0.22, 6).modify(toCreasedNormals(body, 0.7)); taper(body);
  add(body, new THREE.MeshPhysicalMaterial({ color: 0xc01a2e, roughness: 0.26, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 2.6, emissive: 0x1c0208 }), 0, 0, 0, car);
  const gl = new THREE.Shape(); gl.moveTo(-1.42, 1.06); gl.quadraticCurveTo(-0.85, 1.42, -0.1, 1.43); gl.quadraticCurveTo(0.5, 1.42, 0.98, 1.06); gl.closePath(); const gg = new THREE.ExtrudeGeometry(gl, { depth: 1.86, bevelEnabled: false }); gg.translate(0, 0, -0.93); taper(gg); add(gg, std(0x06070c, 0.05, 0.8, { envMapIntensity: 2.4 }), 0, 0, 0, car); for (const z of [-0.95, 0.95]) { add(new THREE.BoxGeometry(2.0, 0.09, 0.05), std(0x08090d, 0.5), 0.02, 0.3, z * 0.96, car); add(new THREE.BoxGeometry(0.012, 0.52, 0.02), std(0x2a0308, 0.7), -0.12, 0.72, z * 0.985, car); add(new THREE.BoxGeometry(0.2, 0.03, 0.03), std(0xdfe4ee, 0.2, 1), -0.4, 0.88, z * 0.99, car); add(new THREE.BoxGeometry(0.2, 0.13, 0.12), std(0xa51626, 0.3, 0.5), 0.86, 1.06, z * 1.02, car); } const post = new THREE.BoxGeometry(0.07, 0.42, 1.88, 1, 6, 1); post.translate(-0.12, 1.24, 0); taper(post); add(post, std(0x10040a, 0.4, 0.3), 0, 0, 0, car);
  car.wheels = []; for (const x of [-1.44, 1.48]) for (const z of [-0.78, 0.78]) { const w = new THREE.Group(); w.position.set(x, 0.34, z); car.add(w); const t = add(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 32), std(0x0b0c0f, 0.9), 0, 0, 0, w); t.rotation.x = Math.PI / 2; for (let i = 0; i < 5; i++) { const s = add(new THREE.BoxGeometry(0.07, 0.44, 0.26), std(0xcfd6e4, 0.22, 1, { envMapIntensity: 2 }), 0, 0, 0, w); s.rotation.z = i * Math.PI / 5; } const rim = add(new THREE.TorusGeometry(0.235, 0.022, 8, 36), std(0xe6ebf5, 0.2, 1, { envMapIntensity: 2 }), 0, 0, z > 0 ? 0.12 : -0.12, w); rim.castShadow = false; car.wheels.push(w); }
  for (const z of [-0.6, 0.6]) { add(new THREE.BoxGeometry(0.06, 0.12, 0.42), new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 7.4, 6) }), 2.36, 0.68, z, car); add(new THREE.BoxGeometry(0.06, 0.08, 0.62), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 0.3, 0.3) }), -2.38, 0.86, z * 0.62, car); glow(0xfff0d0, 2.6, 2.5, 0.68, z, 0.8, car); glow(0xff3414, 1.9, -2.5, 0.86, z, 0.75, car); }
  add(new THREE.BoxGeometry(0.1, 0.34, 1.46), std(0x5a0c18, 0.35, 0.5), -2.36, 0.55, 0, car); add(new THREE.BoxGeometry(0.05, 0.13, 0.5), std(0xe8e2d2, 0.6), -2.46, 0.56, 0, car); add(new THREE.BoxGeometry(0.1, 0.22, 1.42), std(0x0c0d11, 0.4, 0.4), 2.36, 0.46, 0, car);
  const beam = pool(0xffe3b0, 15, 5.2, 9.6, 0, 0.8, car); beam.position.y = 0.05; pool(0xff2a10, 5, 3.4, -4, 0, 0.35, car);
  const sh2 = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.8), new THREE.MeshBasicMaterial({ map: poolT, color: 0x000000, transparent: true, opacity: 0.95, depthWrite: false })); sh2.rotation.x = -Math.PI / 2; sh2.position.y = 0.02; car.add(sh2);
  const key = new THREE.PointLight(0xff7ac0, 16, 12, 1.6); key.position.set(0.5, 3.6, 3.2); car.add(key); }

// ---------- dealership ----------
{ const X0d = -9, X1d = 17, MID = (X0d + X1d) / 2, WD = X1d - X0d, H = 4.9, DEP = 12, FZ = SZ, dl = new THREE.Group(); night.add(dl);
  const put = (w, h, d, m, x, y, z) => { const o = add(new THREE.BoxGeometry(w, h, d), m, x, y, z, dl); return o; };
  const clad = std(0x2a2d38, 0.38, 0.75, { envMapIntensity: 1.4 }), black = std(0x0a0b10, 0.35, 0.7), white = std(0xe9e4dc, 0.8, 0, { emissive: 0xffe2c0, emissiveIntensity: 0.34 });
  // paving with joints, and wet sheen from the windows
  const paveT = tex(512, 512, (g) => { g.fillStyle = '#3b3e4a'; g.fillRect(0, 0, 512, 512); for (let n = 0; n < 5000; n++) { g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},.05)`; g.fillRect(rnd() * 512, rnd() * 512, 3, 3); } g.strokeStyle = '#1c1e27'; g.lineWidth = 5; for (let n = 0; n <= 4; n++) { g.strokeRect(n * 128, -10, 128, 540); g.strokeRect(-10, n * 128, 540, 128); } });
  paveT.wrapS = paveT.wrapT = THREE.RepeatWrapping; paveT.repeat.set(12, 2.4); const pv = add(new THREE.PlaneGeometry(52, 9), std(0xffffff, 0.36, 0.1, { map: paveT, roughnessMap: grit }), MID, 0.02, FZ + 4.4, dl); pv.rotation.x = -Math.PI / 2;
  pool(0xffc48a, 34, 13, MID, FZ + 4, 0.55, dl); pool(0xffd9ae, 24, 5, MID, FZ + 1.6, 0.5, dl);
  // interior
  const fl = add(new THREE.PlaneGeometry(WD, DEP), std(0xb9aea2, 0.12, 0.1, { emissive: 0xffd2a0, emissiveIntensity: 0.22 }), MID, 0.05, FZ - DEP / 2, dl); fl.rotation.x = -Math.PI / 2;
  const wallT = tex(1560, 300, (g, w, h) => { const b = g.createLinearGradient(0, 0, 0, h); b.addColorStop(0, '#fff3e2'); b.addColorStop(0.5, '#e8d3bb'); b.addColorStop(1, '#a58c78'); g.fillStyle = b; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(90,70,60,.35)'; g.lineWidth = 2; for (let x = 0; x < w; x += 78) g.strokeRect(x, -5, 78, h + 10);
    g.fillStyle = '#4b3226'; g.fillRect(560, 40, 440, 260); for (let x = 560; x < 1000; x += 11) { g.fillStyle = `rgba(0,0,0,${0.1 + rnd() * 0.25})`; g.fillRect(x, 40, 5, 260); }
    for (const [x, c] of [[90, '#ff2f92'], [330, '#22c8ff'], [1130, '#9a5cff'], [1370, '#ffb046']]) { const k = g.createLinearGradient(x, 60, x + 150, 190); k.addColorStop(0, c); k.addColorStop(1, '#120c22'); g.fillStyle = k; g.fillRect(x, 60, 150, 116); } });
  add(new THREE.PlaneGeometry(WD, H), new THREE.MeshBasicMaterial({ map: wallT, color: new THREE.Color(0.86, 0.84, 0.82) }), MID, H / 2, FZ - DEP + 0.05, dl);
  for (const x of [X0d, X1d]) put(0.12, H, DEP, white, x, H / 2, FZ - DEP / 2);
  put(WD, 0.12, DEP, std(0x1b1c24, 0.9), MID, H, FZ - DEP / 2);
  for (const z of [2.6, 5.6, 8.8]) for (let k = 0; k < 4; k++) put(4.4, 0.05, 0.14, lit(0xfff0dc, 3.4), X0d + 3.4 + k * 6.4, H - 0.1, FZ - z);
  for (const x of [-2.5, 10.5]) put(0.34, H, 0.34, white, x, H / 2, FZ - 6.4);
  put(4.2, 1.1, 0.9, std(0xf4efe8, 0.3, 0, { emissive: 0xffe2c0, emissiveIntensity: 0.3 }), 4, 0.58, FZ - 9.6); put(4.2, 0.05, 0.05, lit(PINK, 3.5), 4, 0.12, FZ - 9.12);
  for (const x of [2.9, 5.1]) { put(0.55, 0.36, 0.04, lit(0x9fc6ff, 1.4), x, 1.34, FZ - 9.5); }
  for (const x of [-7.6, 15.6]) { add(new THREE.CylinderGeometry(0.28, 0.22, 0.6, 16), black, x, 0.35, FZ - 1.6, dl); for (let k = 0; k < 9; k++) { const lf = add(new THREE.ConeGeometry(0.09, 1.3, 5), std(0x2f5a3c, 0.8, 0, { emissive: 0x16301e }), x + gauss() * 0.12, 1.2, FZ - 1.6 + gauss() * 0.12, dl); lf.rotation.set(gauss() * 0.35, 0, gauss() * 0.35); } }
  const inside = new THREE.PointLight(0xffdcb4, 85, 22, 1.6); inside.position.set(MID, 4.2, FZ - 4); dl.add(inside); const spill = new THREE.PointLight(0xffc690, 55, 22, 1.6); spill.position.set(MID, 3.4, FZ + 3.2); dl.add(spill);
  // glass and frames
  const glass = add(new THREE.PlaneGeometry(WD, H), new THREE.MeshPhysicalMaterial({ color: 0x9fb4d8, roughness: 0.03, metalness: 0.2, transparent: true, opacity: 0.13, envMapIntensity: 3, depthWrite: false }), MID, H / 2, FZ, dl); glass.renderOrder = 2;
  for (let k = 0; k <= 8; k++) put(k % 8 ? 0.07 : 0.2, H, 0.16, black, X0d + k * WD / 8, H / 2, FZ + 0.02);
  put(WD, 0.07, 0.14, black, MID, 3.55, FZ + 0.02); put(WD, 0.14, 0.2, black, MID, 0.07, FZ + 0.02);
  // entrance portal
  for (const x of [-1.75, 1.75]) put(0.5, 6.6, 1.5, clad, 4 + x, 3.3, FZ + 0.55); put(4, 1.75, 1.5, clad, 4, 5.72, FZ + 0.55);
  for (const x of [-1.47, 1.47]) put(0.05, 4.7, 0.05, lit(PINK, 4.5), 4 + x, 2.4, FZ + 1.3); put(2.98, 0.05, 0.05, lit(PINK, 4.5), 4, 4.78, FZ + 1.3);
  put(0.06, 2.7, 0.1, black, 4, 1.35, FZ + 0.1); put(3, 0.09, 0.1, black, 4, 2.7, FZ + 0.1); for (const x of [-0.16, 0.16]) put(0.035, 1.1, 0.05, lit(0xd8dce6, 0.9), 4 + x, 1.25, FZ + 0.2);
  // roof: panelled fascia, soffit lights, plant on top
  put(WD + 1.6, 1.05, DEP + 2.6, clad, MID, H + 0.62, FZ - DEP / 2 + 0.75); for (let k = 1; k < 14; k++) put(0.025, 1.05, 0.02, black, X0d - 0.8 + k * (WD + 1.6) / 14, H + 0.62, FZ + 2.055);
  put(WD + 1.6, 0.05, 0.06, lit(CYAN, 3.6), MID, H + 0.08, FZ + 2.06); for (let k = 0; k < 9; k++) put(0.26, 0.03, 0.26, lit(0xfff0dc, 4), X0d + 1.6 + k * 2.85, H + 0.075, FZ + 1.2);
  put(3, 0.9, 2.2, std(0x1b1d26, 0.8, 0.3), -3, H + 1.6, FZ - 6); put(1.8, 0.7, 1.8, std(0x1b1d26, 0.8, 0.3), 12, H + 1.5, FZ - 7);
  // illuminated letters
  const sign = (txt, w, h, x, y, z, c, size) => { const t = tex(1024, Math.round(1024 * h / w), (g, W2, H2) => { g.clearRect(0, 0, W2, H2); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${size}px "Figtree Variable"`; g.letterSpacing = `${size * 0.12}px`; g.shadowColor = c; g.shadowBlur = 30; g.fillStyle = '#fff'; for (let n = 0; n < 3; n++) g.fillText(txt, W2 / 2, H2 / 2); }); const m = add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, color: new THREE.Color(1.8, 1.8, 1.8), depthWrite: false }), x, y, z, dl); m.renderOrder = 3; return m; };
  sign('AUTO GALLERY', 7.2, 0.95, -3.4, H + 0.64, FZ + 2.09, '#ff2f92', 96); sign('Sales   Service   Finance', 6.6, 0.6, 11.6, H + 0.62, FZ + 2.09, '#22c8ff', 62); sign('AUTO', 2.6, 1, 4, 5.75, FZ + 1.33, '#ff2f92', 260);
  // roadside sign and bollards
  put(0.5, 6.4, 0.3, clad, 21.2, 3.2, FZ + 6.6); put(2.3, 2.7, 0.42, black, 21.2, 6.1, FZ + 6.6); sign('AUTO', 2.1, 0.9, 21.2, 6.6, FZ + 6.84, '#ff2f92', 270); sign('OPEN LATE', 2, 0.5, 21.2, 5.6, FZ + 6.84, '#22c8ff', 150); for (const y of [7.42, 4.78]) put(2.3, 0.05, 0.05, lit(PINK, 4), 21.2, y, FZ + 6.83);
  for (let k = 0; k < 12; k++) { const x = -14 + k * 3.1; if (Math.abs(x - 4) < 2) continue; put(0.14, 0.75, 0.14, black, x, 0.4, FZ + 7.4); put(0.15, 0.06, 0.15, lit(0xffe2c0, 4), x, 0.74, FZ + 7.4); }

  // showroom and forecourt cars: the hero car, merged by material and drawn as instances
  const byMat = new Map(); car.updateMatrixWorld(true); const inv = car.matrixWorld.clone().invert();
  car.traverse((o) => { if (!o.isMesh || o.material.blending === THREE.AdditiveBlending || o.material.map === poolT) return; const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()); for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); const key = o.material.isMeshPhysicalMaterial ? 'paint' : o.material.isMeshBasicMaterial ? (o.position.x > 0 ? 'head' : 'tail') : `${o.material.color.getHexString()}${o.material.metalness}`; if (!byMat.has(key)) byMat.set(key, { m: o.material, g: [] }); byMat.get(key).g.push(g); });
  const spots = [[-5.6, FZ - 3.6, -0.5, 0xe8e6ea], [10.4, FZ - 3.4, 3.6, 0x1b49d8], [14.6, FZ - 7.4, 3.5, 0xd8d2c4], [-5.2, FZ - 8.4, -0.4, 0xb01a30], [0.2, FZ - 7.2, -0.3, 0x24262e],
    [-13.6, FZ + 4.2, -1.05, 0x9aa1ae], [-10, FZ + 4.2, -1.05, 0x20222a], [-6.4, FZ + 4.2, -1.05, 0xd9dbe2], [10.4, FZ + 4.2, -1.05, 0x5a1fa8], [14, FZ + 4.2, -1.05, 0xe4e2de], [17.6, FZ + 4.2, -1.05, 0x16307a]];
  const mt = new THREE.Matrix4(), qt = new THREE.Quaternion(), up3 = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  for (const [key, { m, g }] of byMat) { const geo = mergeGeometries(g), mat = key === 'paint' ? new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.24, metalness: 0.5, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 2.2 }) : key === 'head' ? std(0xdfe6f2, 0.1, 0.6, { envMapIntensity: 2, emissive: 0x4a5264 }) : key === 'tail' ? std(0x8a0a18, 0.2, 0.3, { emissive: 0x3a0208 }) : m;
    const im = new THREE.InstancedMesh(geo, mat, spots.length); im.frustumCulled = false; spots.forEach(([x, z, a, c], k) => { mt.compose(new THREE.Vector3(x, 0.05, z), qt.setFromAxisAngle(up3, a), one); im.setMatrixAt(k, mt); if (key === 'paint') im.setColorAt(k, new THREE.Color(c)); }); dl.add(im); }
  for (const [x, z] of spots) { const o = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.6), new THREE.MeshBasicMaterial({ map: poolT, color: 0x000000, transparent: true, opacity: 0.8, depthWrite: false })); o.rotation.x = -Math.PI / 2; o.position.set(x, 0.065, z); dl.add(o); }
}

// ---------- Texas from above: real relative positions of the three cities ----------
const S = 34, places = { Houston: [2.03 * S, 0.51 * S], Austin: [0, 0], Dallas: [0.806 * S, -2.51 * S] };
const dustT = glowT, mkPoints = (pts, cols, size, op = 1) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ size, map: dustT, vertexColors: true, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: true })); land.add(m); return m; };
{ const p = [], c = []; let hue = new THREE.Color(1, 0.8, 0.6); const put = (x, z, b = 1) => { p.push(x, 0.1, z); const w = rnd() * 0.45; c.push(b * mix(hue.r, 1, w), b * mix(hue.g, 1, w), b * mix(hue.b, 1, w)); };
  for (const [name, [x, z]] of Object.entries(places)) { hue = new THREE.Color({ Houston: CYAN, Austin: PINK, Dallas: VIOLET }[name]); const R = name === 'Austin' ? 6.5 : 10.5, n = name === 'Austin' ? 2600 : 4600;
    for (let i = 0; i < n; i++) { let dx = gauss() * R * 0.5, dz = gauss() * R * 0.5; if (rnd() < 0.72) { if (rnd() < 0.5) dx = Math.round(dx * 1.6) / 1.6; else dz = Math.round(dz * 1.6) / 1.6; } const a = 0.35 + x * 0.01, d = Math.hypot(dx, dz) / R; put(x + dx * Math.cos(a) - dz * Math.sin(a), z + dx * Math.sin(a) + dz * Math.cos(a), (0.35 + rnd() * 0.9) * Math.exp(-d * 0.9)); }
    for (let k = 0; k < 9; k++) { const a = k * 0.7 + rnd() * 0.3; for (let i = 0; i < 90; i++) { const r = R * (0.2 + i / 60); put(x + Math.cos(a + r * 0.012) * r, z + Math.sin(a + r * 0.012) * r, 0.9 * Math.exp(-r / R * 1.1)); } }
    for (const rr of [0.55, 1]) for (let i = 0; i < 240; i++) { const a = i / 240 * 6.283; put(x + Math.cos(a) * R * rr * 0.9, z + Math.sin(a) * R * rr * 0.8, 0.5); }
    glow(hue, R * 6, x, 1, z, 0.5, land); } hue = new THREE.Color(1, 0.7, 0.75);
  for (let t = 0; t < 70; t++) { const x = gauss() * 70 + 30, z = gauss() * 70 - 25, n = 6 + rnd() * 26; for (let i = 0; i < n; i++) put(x + gauss() * 0.8, z + gauss() * 0.8, 0.3 + rnd() * 0.5); }
  mkPoints(p, c.map((q) => q * 1.9), 0.85); }
const V = (n) => new THREE.Vector3(places[n][0], 0.2, places[n][1]);
const legs = [new THREE.QuadraticBezierCurve3(V('Houston'), new THREE.Vector3(1.0 * S, 0.2, 0.52 * S), V('Austin')), new THREE.QuadraticBezierCurve3(V('Austin'), new THREE.Vector3(0.05 * S, 0.2, -1.35 * S), V('Dallas'))];
const routes = legs.map((l) => { const g = new THREE.TubeGeometry(l, 120, 0.13, 6); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 0.35, 1.3), fog: false })); land.add(m); const base = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x3a2a22 })); base.scale.y = 0.9; land.add(base); return m; });
const NC = 150, traffic = mkPoints(new Array(NC * 3).fill(0), Array.from({ length: NC }, (_, i) => (i % 2 ? [1, 0.25, 0.12] : [1, 0.92, 0.75])).flat(), 0.7);
{ const p = [], c = []; for (let i = 0; i < 90; i++) { p.push(gauss() * 90 + 30, 9 + rnd() * 6, gauss() * 90 - 20); const b = 0.05 + rnd() * 0.05; c.push(b, b * 1.15, b * 1.5); } mkPoints(p, c, 38, 0.5); }
const landFloor = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshBasicMaterial({ color: 0x070b16 })); landFloor.rotation.x = -Math.PI / 2; landFloor.position.y = -0.4; land.add(landFloor);

// ---------- arcade hall: piano, sorting bars, games ----------
const gloss = add(new THREE.PlaneGeometry(260, 90), new THREE.MeshStandardMaterial({ color: 0x0a0716, roughness: 0.2, metalness: 0.4, transparent: true, opacity: 0.86 }), 40, 0, 0, hall); gloss.rotation.x = -Math.PI / 2; gloss.renderOrder = 1;
const under = add(new THREE.PlaneGeometry(260, 90), new THREE.MeshBasicMaterial({ color: 0x04030a }), 40, -9, 0, hall); under.rotation.x = -Math.PI / 2;
{ const g = new THREE.BufferGeometry(), v = []; for (let x = -90; x <= 170; x += 4) v.push(x, 0.012, -45, x, 0.012, 24); for (let z = -45; z <= 24; z += 4) v.push(-90, 0.012, z, 170, 0.012, z); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); hall.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x5a2a9c, transparent: true, opacity: 0.35 }))); }
for (let i = 0; i < 30; i++) { const x = -52 + i * 6.4, h = 1 + (i * 37 % 11) * 0.28, c = [PINK, CYAN, VIOLET][i % 3], z = -36 - (i * 13 % 9); for (const k of [1, -1]) add(new THREE.BoxGeometry(0.12, h, 0.12), lit(c, k > 0 ? 2.6 : 1.1), x, k * h / 2, z, hall); pool(c, 7, 7, x, z + 1, 0.35, hall); }
hall.add(new THREE.HemisphereLight(0x6a4cc8, 0x0a0616, 1));

const NOTE = [CYAN, AMBER, PINK, VIOLET], piano = [], hits = [];
NOTE.forEach((c, i) => { const x = (i - 1.5) * 2.75, k = new THREE.Group(); k.position.set(x, 0, 0); hall.add(k);
  const top = new THREE.MeshStandardMaterial({ color: 0x1a1530, roughness: 0.25, metalness: 0.3, emissive: c, emissiveIntensity: 0.06 });
  const slab = add(new THREE.BoxGeometry(2.5, 0.5, 6.4), top, 0, 0.32, 0, k); slab.userData.key = i; hits.push(slab);
  for (const [w, d, dx, dz] of [[2.5, 0.05, 0, 3.2], [2.5, 0.05, 0, -3.2], [0.05, 6.4, 1.25, 0], [0.05, 6.4, -1.25, 0]]) add(new THREE.BoxGeometry(w, 0.05, d), lit(c, 3), dx, 0.58, dz, k);
  const haze = pool(c, 6.5, 11, x, 0.4, 0.3, hall), beam = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 8), new THREE.MeshBasicMaterial({ map: poolT, color: c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); beam.position.set(x, 3.6, -0.5); hall.add(beam);
  piano.push({ k, top, haze, beam, on: 0, want: 0 }); });
const LED = 112, leds = new THREE.InstancedMesh(new THREE.BoxGeometry(0.075, 0.075, 0.075), new THREE.MeshBasicMaterial(), LED); leds.frustumCulled = false; hall.add(leds);
const SINE = [32,35,38,41,44,47,49,52,54,56,58,59,61,62,62,63,63,63,62,62,61,59,58,56,54,52,49,47,44,41,38,35,32,29,26,23,20,17,15,12,10,8,6,5,3,2,2,1,1,1,2,2,3,5,6,8,10,12,15,17,20,23,26,29];
const wave = { hz: 329.6, amp: 0.45, shown: 0.45, col: new THREE.Color(CYAN), ph: 0 };
const M4 = new THREE.Matrix4(), C3 = new THREE.Color();

const NB = 32, barsG = new THREE.BoxGeometry(0.3, 1, 0.3); barsG.translate(0, 0.5, 0);
const bars = new THREE.InstancedMesh(barsG, new THREE.MeshBasicMaterial(), NB), mirror = new THREE.InstancedMesh(barsG, new THREE.MeshBasicMaterial(), NB); bars.frustumCulled = mirror.frustumCulled = false; bars.position.x = mirror.position.x = 40; mirror.scale.y = -1; mirror.material.side = THREE.DoubleSide; hall.add(bars, mirror);
const barH = new Float32Array(NB), barFlash = new Float32Array(NB); pool(VIOLET, 22, 9, 40, 0.5, 0.45, hall);
const sorter = { list: Array.from({ length: NB }, (_, i) => i + 1), a: -1, b: -1, done: false };

const games = ['Space Invaders', 'Invaders II', 'Save Simba'], cabs = [];
games.forEach((name, i) => { const c = [CYAN, PINK, AMBER][i], g = new THREE.Group(); g.position.set(80 + (i - 1) * 2.7, 0, 0); g.rotation.y = (1 - i) * 0.24; hall.add(g);
  const sh = new THREE.Shape(); [[0.75, 0], [0.75, 1.05], [0.95, 1.2], [0.42, 1.42], [0.22, 2.35], [0.62, 2.5], [0.62, 2.95], [-0.75, 2.95], [-0.75, 0]].forEach(([x, y], n) => (n ? sh.lineTo(x, y) : sh.moveTo(x, y)));
  const b = new THREE.ExtrudeGeometry(sh, { depth: 1.5, bevelEnabled: false }); b.translate(0, 0, -0.75); add(b, std(0x120c22, 0.35, 0.4), 0, 0, 0, g).rotation.y = -Math.PI / 2;
  const pts = sh.getPoints(); for (const side of [-0.76, 0.76]) for (let n = 0; n < pts.length; n++) { const p = pts[n], q = pts[(n + 1) % pts.length], d = Math.hypot(q.x - p.x, q.y - p.y); if (d < 0.01) continue; const m = add(new THREE.BoxGeometry(0.03, 0.03, d), lit(c, 3), side, (p.y + q.y) / 2, (p.x + q.x) / 2, g); m.rotation.x = -Math.atan2(q.y - p.y, q.x - p.x); }
  const scr = tex(256, 256, (k) => { k.fillStyle = '#05030d'; k.fillRect(0, 0, 256, 256); const css = '#' + new THREE.Color(c).getHexString(); for (let n = 0; n < 70; n++) { k.fillStyle = `rgba(255,255,255,${rnd()})`; k.fillRect(Math.floor(rnd() * 64) * 4, Math.floor(rnd() * 64) * 4, 4, 4); } k.fillStyle = css; for (let row = 0; row < 3; row++) for (let q = 0; q < 6; q++) { const x = 34 + q * 34, y = 60 + row * 30; k.fillRect(x, y, 16, 8); k.fillRect(x - 4, y + 8, 24, 6); } k.fillStyle = '#fff'; k.fillRect(116, 214, 24, 8); k.fillRect(124, 204, 8, 10); });
  const s = add(new THREE.PlaneGeometry(1.3, 0.95), new THREE.MeshBasicMaterial({ map: scr, color: new THREE.Color(1.5, 1.5, 1.5) }), 0, 1.9, 0.345, g); s.rotation.x = -0.21;
  const mq = tex(640, 200, (k) => { k.fillStyle = '#0a0616'; k.fillRect(0, 0, 640, 200); k.fillStyle = '#fff'; k.textAlign = 'center'; k.textBaseline = 'middle'; const P = () => { k.shadowColor = '#' + new THREE.Color(c).getHexString(); k.shadowBlur = 26; k.font = '600 78px "Figtree Variable"'; for (let n = 0; n < 3; n++) k.fillText(name, 320, 104, 590); }; P(); });
  const deck = new THREE.Group(); deck.position.set(0, 1.31, 0.69); deck.rotation.x = 0.39; g.add(deck); add(new THREE.BoxGeometry(1.36, 0.03, 0.5), std(0x241a40, 0.3, 0.5, { emissive: c, emissiveIntensity: 0.07 }), 0, 0.02, 0, deck); add(new THREE.CylinderGeometry(0.014, 0.014, 0.16, 8), steel, -0.36, 0.11, 0, deck); add(new THREE.SphereGeometry(0.05, 16, 12), std(0xff3b5c, 0.2, 0.1, { emissive: 0x7a0f22 }), -0.36, 0.2, 0, deck); for (let n = 0; n < 4; n++) add(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 16), lit([PINK, CYAN, AMBER, VIOLET][n], 1.8), 0.1 + n * 0.13, 0.05, n % 2 ? 0.05 : -0.04, deck);
  add(new THREE.BoxGeometry(0.62, 0.62, 0.02), std(0x191230, 0.35, 0.7), 0, 0.5, 0.76, g); for (const x of [-0.14, 0.14]) add(new THREE.BoxGeometry(0.13, 0.17, 0.02), lit(c, 1.3), x, 0.58, 0.775, g);
  add(new THREE.PlaneGeometry(1.44, 0.43), new THREE.MeshBasicMaterial({ map: mq, color: new THREE.Color(1.5, 1.5, 1.5) }), 0, 2.72, 0.63, g); pool(c, 4, 4, g.position.x, 1, 0.6, hall); cabs.push(g); });

// ---------- rain ----------
const rain = (() => { const v = [], e = []; for (let i = 0; i < 900; i++) { const x = (rnd() - 0.5) * 44, y = rnd() * 16, z = (rnd() - 0.5) * 44; v.push(x, y, z, x, y, z); e.push(0, 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('e', new THREE.Float32BufferAttribute(e, 1));
  const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, c: { value: new THREE.Vector3() } }, vertexShader: 'attribute float e; uniform float t; uniform vec3 c; varying float a; void main(){ vec3 p = position; p.y = mod(p.y - t*19., 16.); p.xz = mod(p.xz - c.xz + 22., 44.) - 22. + c.xz; p.y += e*.42 + max(c.y - 9., 0.); float d = distance(p, c); a = e * smoothstep(1.5, 4., d) * smoothstep(24., 10., d); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }', fragmentShader: 'varying float a; void main(){ gl_FragColor = vec4(vec3(.62,.55,.95) * a * .5, 1.); }' })); m.frustumCulled = false; scene.add(m); return m; })();

// ---------- looks ----------
const V3 = (...a) => new THREE.Vector3(...a);
const THEMES = {
  neon: { top: V3(.012, .008, .035), mid: V3(.045, .018, .11), low: V3(.42, .05, .30), spread: 9, stars: .25, sun: [0, 0, 0, 0], fog: 0x1c0d30, fogK: 1.5, exp: 1.2, hemi: [0x4a2c8c, 0x120818, .8], sunI: 0, flood: [0xff3d9a, 0x25c8ff], floodK: 1.25, cone: 1.3, rim: [0x25c8ff, .7], court: ['#15122e', '#0e0c22', '#5a1650', '#ffffff'], rough: .3, metal: .25, city: 0xd08ad8 },
};
let TH = THEMES.neon;
function look(name) {
  TH = THEMES[name]; const u = sky.material.uniforms; u.top.value = TH.top; u.mid.value = TH.mid; u.low.value = TH.low; u.spread.value = TH.spread; u.stars.value = TH.stars; u.sun.value.set(...TH.sun);
  hemi.color.set(TH.hemi[0]); hemi.groundColor.set(TH.hemi[1]); hemi.intensity = TH.hemi[2]; sunL.intensity = TH.sunI; sunL.castShadow = TH.sunI > 0; rimLight.color.set(TH.rim[0]); rimLight.intensity = TH.rim[1];
  floods.forEach((f, i) => { f.s.color.set(TH.flood[i]); f.s.intensity = f.power * TH.floodK; if (i === 0) f.s.castShadow = TH.floodK > .5; }); cones.forEach((c) => { c.visible = TH.cone > 0; }); lampGlows.forEach((g, i) => { g.material.color.set(TH.flood[i >> 1]); g.visible = TH.cone > 0; });
  city.material.color.set(TH.city); court.material.map?.dispose(); court.material.map = paintCourt(TH.court); court.material.roughness = TH.rough; court.material.metalness = TH.metal; court.material.needsUpdate = true;
}


// ---------- camera flight, driven by scroll ----------
let tall = false;
const CUT = 0.66, CUTS = [0.34, 0.58, 0.88];
const act = (p) => CUTS.filter((c) => p > c).length;
const old = (p) => (p <= CUTS[0] ? p / CUTS[0] * CUT : CUT + (p - CUTS[0]) / (CUTS[1] - CUTS[0]) * (1 - CUT)); // first two acts keep the prototype's timing
function keys() {
  const c = tall, A = [
    [0, c ? [0, 9.4, 28.6] : [0, 6.1, 15.6], c ? [0, -0.4, 0] : [0, 1.05, -1], c ? 50 : 47], [0.07, c ? [0, 8.8, 25.6] : [0, 5.7, 14], c ? [0, 0.4, -1] : [0, 1.5, -2], c ? 50 : 47], [0.17, [0.5, 4.7, 1.5], [0.4, 3.4, -9], 50], [0.24, [1.5, 6.2, -9.5], [3, 2.8, -36], 50],
    [0.32, c ? [1.5, 2.6, -15] : [-3, 1.9, -22], c ? [1.6, 6.6, -50] : [-1.5, 5.4, -50], c ? 68 : 50], [0.4, c ? [2.5, 2.3, -16.5] : [-1, 1.7, -23], c ? [2.4, 6.2, -50] : [0.5, 5, -49], c ? 68 : 50],
    [0.47, c ? [22, 2.6, -24] : [21, 1.7, -24.8], c ? [27, 3.4, -37] : [24.5, 2.5, -37], c ? 60 : 48], [0.57, c ? [70, 2.5, -24.5] : [74, 1.7, -24.6], c ? [76.5, 3.4, -37] : [75.5, 2.5, -37], c ? 60 : 48], [0.62, [96, 14, -20], [118, 8, -44], 52], [0.66, [104, 58, -8], [116, 40, -40], 52]];
  const B = [[0.66, c ? [74, 62, 74] : [84, 58, 62], [55, 0, 6], c ? 50 : 42], [0.73, c ? [72, 40, 60] : [84, 22, 46], c ? [68, 3, 16] : [60, 2, 15], c ? 50 : 42], [0.79, c ? [68, 38, 57] : [78, 21, 45], c ? [64, 3, 14] : [56, 2, 13], c ? 50 : 42], [0.85, c ? [6, 36, 42] : [18, 20, 34], c ? [0, 3, -2] : [-7, 2, -4], c ? 50 : 42], [0.89, c ? [5, 36, 38] : [17, 20, 31], c ? [1, 3, -4] : [-6, 2, -7], c ? 50 : 42], [0.96, c ? [30, 40, -42] : [47, 23, -48], c ? [27.5, 3, -86] : [20, 2, -90], c ? 50 : 42], [1, c ? [30, 38, -45] : [46, 21, -52], c ? [27.5, 3, -88] : [20, 2, -92], c ? 50 : 42]];
  const D = [[0.58, [-8, 13, 26], [0, 0, -4], 50], [0.615, c ? [0, 11, 32] : [-0.6, 6.2, 14.5], c ? [0, 3.1, 0] : [-2.2, 1.9, -0.5], 48], [0.675, c ? [0.3, 10.6, 31] : [0.4, 5.8, 13.8], c ? [0, 3.1, 0] : [-1.9, 2, -0.5], 48],
    [0.715, c ? [40, 5, 33] : [38.6, 3.4, 17], c ? [40, 1.6, 0] : [37.6, 2.6, 0], 48], [0.775, c ? [40.4, 4.6, 31.5] : [39.4, 3.1, 16], c ? [40, 1.6, 0] : [37.9, 2.6, 0], 48], [0.815, c ? [80, 2.6, 22] : [78.3, 2.2, 11.4], c ? [80, 5, 0] : [76.9, 1.65, 0], 46], [0.86, c ? [80.2, 2.5, 21] : [78.8, 2.1, 10.8], c ? [80, 5, 0] : [77, 1.65, 0], 46], [0.88, [80, 5, 5], [80, 9, -14], 52]];
  const E = [[0.88, [9, 12, 13], [0, 2, -8], 52], [0.935, c ? [0.7, 1.5, 8.6] : [3.6, 1.35, 4.2], c ? [0.2, 6.1, -5.7] : [-2.9, 2.5, -5.7], c ? 54 : 50], [1, c ? [0.6, 1.35, 7.8] : [3.2, 1.2, 3.6], c ? [0.2, 6, -5.7] : [-2.8, 2.55, -5.7], c ? 54 : 50]];
  return [A, B, D, E].map((q) => q.map(([p, a, b, f]) => ({ p, v: [...a, ...b, f] })));
}
let K = keys();
function sample(pp) {
  const n0 = act(pp), A = K[n0], p = n0 < 2 ? old(pp) : pp; let i = 0; while (i < A.length - 2 && p > A[i + 1].p) i++;
  const a = A[i], b = A[i + 1], h = b.p - a.p, t = clamp((p - a.p) / h), t2 = t * t, t3 = t2 * t;
  const tan = (j, n) => { const u = A[j - 1], w = A[j + 1]; if (!u || !w) return 0; const d0 = (A[j].v[n] - u.v[n]) / (A[j].p - u.p), d1 = (w.v[n] - A[j].v[n]) / (w.p - A[j].p); return d0 * d1 <= 0 ? 0 : 2 * d0 * d1 / (d0 + d1); };
  return a.v.map((_, n) => (2 * t3 - 3 * t2 + 1) * a.v[n] + (t3 - 2 * t2 + t) * h * tan(i, n) + (-2 * t3 + 3 * t2) * b.v[n] + (t3 - t2) * h * tan(i + 1, n));
}

// ---------- text panels ----------
const panels = [...document.querySelectorAll('[data-in]')].map((el) => ({ el, a: +el.dataset.in, b: +el.dataset.out }));
const labels = Object.keys(places).map((n) => ({ n, el: $('l-' + n), v: V(n).setY(1.5) }));
const tmp = new THREE.Vector3();
let shake = 0, pointer = { x: 0, y: 0, sx: 0, sy: 0 };
let lastT = 0;
function draw(p, t) {
  const v = sample(p), n = act(p), city3 = n === 1, inHall = n === 2, up = n === 0 || n === 3, q = n < 2 ? old(p) : 0, dt = Math.min(0.05, Math.max(0, t - lastT)); lastT = t;
  night.visible = up; land.visible = city3; hall.visible = inHall; rain.visible = up && !calm; sky.material.uniforms.k.value = up ? 0 : 1;
  scene.fog.density = up ? 0.0085 * TH.fogK : city3 ? 0.0052 : 0.016; scene.fog.color.set(up ? TH.fog : city3 ? 0x0a0a1c : 0x0b0618); renderer.toneMappingExposure = up ? TH.exp : 1.3;
  const par = calm ? 0 : 1, amp = city3 ? 2 : 0.35;
  cam.position.set(v[0] + pointer.sx * amp * par + Math.sin(t * 40) * shake * 0.05, v[1] - pointer.sy * amp * 0.5 * par + Math.cos(t * 47) * shake * 0.06, v[2]); cam.fov = v[6]; cam.updateProjectionMatrix(); cam.lookAt(v[3], v[4], v[5]); cam.updateMatrixWorld();
  const cx = n === 0 ? mix(mix(2.5, tall ? 3.4 : 5.4, ss(0.12, 0.4, q)), v[3] + (tall ? 0.2 : 2.2), ss(0.4, 0.47, q)) : 9; car.position.set(cx, 0, RZ + 1.9); car.wheels.forEach((w) => { w.rotation.z = -cx / 0.34; });
  if (rain.visible) { rain.material.uniforms.t.value = t % 1000; rain.material.uniforms.c.value.copy(cam.position); }
  $('cloud').style.opacity = Math.max(jump, ...CUTS.map((c) => ss(c - 0.014, c - 0.002, p) * (1 - ss(c + 0.002, c + 0.018, p))));
  for (const k of panels) { const o = Math.min(k.a <= 0 ? 1 : ss(k.a, k.a + 0.012, p), k.b >= 1 ? 1 : 1 - ss(k.b - 0.012, k.b, p)); if (o === k.o) continue; k.o = o; k.el.style.opacity = o; k.el.classList.toggle('live', o > 0.5); k.el.style.transform = calm ? '' : `translateY(${(1 - o) * (p < (k.a + k.b) / 2 ? 26 : -26)}px)`; }
  if (city3) {
    const d = [ss(0.78, 0.85, q), ss(0.885, 0.955, q)]; routes.forEach((m, i) => m.geometry.setDrawRange(0, Math.floor(120 * d[i]) * 36));
    const a = traffic.geometry.attributes.position; for (let i = 0; i < NC; i++) { const l = legs[i % 3 ? 1 : 0], k = (i * 0.618 + t * (i % 2 ? 0.012 : -0.012)) % 1; l.getPoint((k + 1) % 1, tmp); a.setXYZ(i, tmp.x + (i % 2 ? 0.28 : -0.28), 0.3, tmp.z); } a.needsUpdate = true;
  }
  for (const l of labels) { tmp.copy(l.v).project(cam); const here = q < 0.81 ? 'Houston' : q < 0.92 ? 'Austin' : 'Dallas', on = city3 && l.n !== here && tmp.z < 1 && Math.abs(tmp.x) < 0.95 && q > CUT + 0.03; l.el.style.opacity = on ? 1 : 0; if (on) l.el.style.transform = `translate(${(tmp.x + 1) / 2 * innerWidth}px, ${(1 - tmp.y) / 2 * innerHeight}px) translate(-50%, -170%)`; }
  if (inHall) {
    const e = 1 - Math.exp(-14 * dt);
    for (const k of piano) { k.on += (k.want - k.on) * (test ? 1 : e); k.k.position.y = -0.2 * k.on; k.top.emissiveIntensity = 0.06 + k.on * 1.1; k.haze.material.opacity = 0.3 + k.on * 0.65; k.beam.material.opacity = k.on * 0.5; }
    wave.shown += (wave.amp - wave.shown) * (test ? 1 : e); if (!calm) wave.ph += dt * (wave.amp > 0.6 ? 34 : 5);
    const cyc = 2 * wave.hz / 329.6; for (let i = 0; i < LED; i++) { const x = (i / (LED - 1) - 0.5) * 12.5, y = 4.3 + (SINE[Math.floor(i / LED * 64 * cyc + wave.ph) % 64] / 31.5 - 1) * wave.shown * 1.15; M4.makeTranslation(x, y, -3.4); leds.setMatrixAt(i, M4); leds.setColorAt(i, C3.copy(wave.col).multiplyScalar(1.6 + wave.shown * 2)); } leds.instanceMatrix.needsUpdate = true; leds.instanceColor.needsUpdate = true;
    const eb = calm || test ? 1 : 1 - Math.exp(-26 * dt); for (let i = 0; i < NB; i++) { const val = sorter.list[i], hot = i === sorter.a || i === sorter.b; barH[i] += (val / NB * 6 - barH[i]) * eb; barFlash[i] = hot ? 1 : barFlash[i] * Math.exp(-9 * dt); M4.makeScale(1, Math.max(0.02, barH[i]), 1).setPosition((i - 15.5) * 0.44, 0, 0); bars.setMatrixAt(i, M4); mirror.setMatrixAt(i, M4); C3.set(CYAN).lerp(tmpC.set(PINK), val / NB).multiplyScalar(0.95).lerp(tmpC.setRGB(5, 5, 5), barFlash[i]); bars.setColorAt(i, C3); mirror.setColorAt(i, C3.multiplyScalar(0.8)); }
    for (const b of [bars, mirror]) { b.instanceMatrix.needsUpdate = true; b.instanceColor.needsUpdate = true; }
  }
  if (n !== 0 && !test && (G.state === 'fly' || G.state === 'drop' || G.state === 'back')) { G.state = 'aim'; btn.removeAttribute('aria-disabled'); }
  if (n === 3) ball.position.set(1.5, BR, -3.2); else if (n === 0 && lastN === 3) home(); lastN = n;
  if (up) shakeNet(t); renderer.render(scene, cam);
}
const tmpC = new THREE.Color(); let jump = 0, lastN = 0;

// ---------- the shot ----------
const G = { state: 'rest', m: 0.3, ph: 0.3, t: 0, streak: 0, best: 0, active: 0 };
try { G.best = +localStorage.getItem('desheng-ft-best') || 0; } catch {}
const home = () => ball.position.set(dot.x, BR, dot.z);
const btn = $('shoot'), say = (s) => { $('msg').textContent = s; };
function press() {
  if (G.state === 'rest') { G.state = 'aim'; G.active = performance.now(); btn.textContent = 'Shoot'; say('Stop the marker in the green.'); return; }
  if (G.state !== 'aim') return;
  const e = G.m - 0.5, a = Math.abs(e), sd = e < 0 ? -1 : 1; G.kind = a < 0.11 ? 'in' : a < 0.26 ? 'rim' : 'air'; G.sd = sd;
  G.from = ball.position.clone(); G.to = new THREE.Vector3(0, RY + 0.05, HZ); if (G.kind === 'rim') G.to.add(new THREE.Vector3(sd * 0.46, BR + 0.02, 0.12)); if (G.kind === 'air') G.to.add(sd < 0 ? new THREE.Vector3(-0.9, -0.7, 1.4) : new THREE.Vector3(1.3, 0.9, -0.9));
  G.t = 0; G.state = 'fly'; btn.setAttribute('aria-disabled', 'true');
}
function game(dt, t) {
  if (G.state === 'aim') { if (performance.now() - G.active > 9000) { G.state = 'rest'; btn.textContent = 'Play'; say('Paused.'); return; } G.ph += dt * (0.7 + Math.min(G.streak, 8) * 0.09); G.m = 1 - Math.abs(G.ph % 2 - 1); $('mark').style.transform = `translateX(${G.m * $('track').clientWidth}px)`; }
  else if (G.state === 'fly') { const D = calm ? 0.05 : 1.15; G.t = Math.min(1, G.t + dt / D); const k = G.t; ball.position.lerpVectors(G.from, G.to, k); ball.position.y += 4 * 3.1 * k * (1 - k); ball.rotation.x += dt * 9;
    if (k === 1) { const f = G.to.clone().sub(G.from).divideScalar(1.15); G.v = G.kind === 'in' ? new THREE.Vector3(0, -2.6, 0.25) : G.kind === 'rim' ? new THREE.Vector3(G.sd * 2.2, 3.4, 2.4) : new THREE.Vector3(f.x * 0.4, -5, f.z * 0.4); if (G.kind === 'in') { netT0 = t; shake = calm ? 0 : 1; G.streak++; say('Swish.'); } else { G.streak = 0; say(G.kind === 'rim' ? 'Off the rim.' : 'Airball.'); if (G.kind === 'rim') netT0 = t - 0.5; } if (G.streak > G.best) { G.best = G.streak; try { localStorage.setItem('desheng-ft-best', G.best); } catch {} } $('tally').textContent = `Streak ${G.streak}, best ${G.best}`; G.state = 'drop'; G.t = 0; } }
  else if (G.state === 'drop') { G.t += dt; G.v.y -= 9.8 * dt; const o = ball.position; o.addScaledVector(G.v, dt); if (o.z < -8.8) { o.z = -8.8; G.v.z *= -0.4; } if (o.y < BR) { o.y = BR; G.v.y = Math.abs(G.v.y) < 0.9 ? 0 : -G.v.y * 0.62; G.v.multiply(new THREE.Vector3(0.85, 1, 0.85)); } ball.rotation.x += G.v.z * dt / BR; if (G.t > 1.7) { G.state = 'back'; G.t = 0; G.from = o.clone(); } }
  else if (G.state === 'back') { G.t = Math.min(1, G.t + dt / 0.8); const k = G.t < 0.5 ? 4 * G.t ** 3 : 1 - (-2 * G.t + 2) ** 3 / 2; ball.position.lerpVectors(G.from, new THREE.Vector3(dot.x, BR, dot.z), k); ball.position.y += Math.sin(Math.PI * k) * 0.5; ball.rotation.x += dt * 7 * (1 - k); if (G.t === 1) { G.state = 'aim'; G.active = performance.now(); btn.removeAttribute('aria-disabled'); say('Go again.'); } }
  shake *= Math.exp(-7 * dt);
}
btn.addEventListener('click', press);
addEventListener('keydown', (e) => { if (e.code === 'Space' && G.state !== 'rest' && P < 0.045 && !e.target.closest?.('button,a')) { e.preventDefault(); if (!e.repeat) press(); } });
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { pointer.x = e.clientX / innerWidth * 2 - 1; pointer.y = e.clientY / innerHeight * 2 - 1; } });

let P = 0, goal = 0, last = 0;
const stops = panels.map((k) => (k.a <= 0 ? 0 : k.b >= 1 ? 1 : (k.a + k.b) / 2));
const read = () => { goal = clamp(scrollY / (document.documentElement.scrollHeight - innerHeight)); if (calm) goal = stops.reduce((a, b) => (Math.abs(b - goal) < Math.abs(a - goal) ? b : a)); };
const ratio = () => (test ? devicePixelRatio : Math.min(devicePixelRatio, innerWidth < 800 ? 1.6 : 1.75));
let W = 0;
function size() { if (innerWidth === W && Math.abs(innerHeight - renderer.domElement.clientHeight) < 130 && W) return; W = innerWidth; tall = innerWidth / innerHeight < 0.85; K = keys(); renderer.setPixelRatio(ratio()); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; read(); }
addEventListener('resize', size); addEventListener('scroll', read, { passive: true });
let slow = 0, scale = 1, leap = null;
function go(id) { const k = panels.find((x) => x.el.id === id); if (!k) return; const at = k.a <= 0 ? 0 : k.b >= 1 ? 1 : mix(k.a, k.b, 0.42); leap = { at, t: 0, done: false }; }
document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => { const id = a.getAttribute('href').slice(1); if (!panels.some((k) => k.el.id === id)) return; e.preventDefault(); $('menu').close?.(); go(id); const h = $(id).querySelector('h2'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }));
panels.forEach((k) => k.el.addEventListener('focusin', () => { if (!k.el.classList.contains('live') && !leap) go(k.el.id); }));
function frame(n) {
  const raw = (n - last) / 1000, dt = Math.min(raw, 0.05); last = n;
  if (leap) { leap.t += dt / 0.28; if (!leap.done) { jump = calm ? 0 : clamp(leap.t); if (leap.t >= 1 || calm) { scrollTo({ top: leap.at * (document.documentElement.scrollHeight - innerHeight), behavior: 'instant' }); read(); P = goal; leap.done = true; leap.t = 0; } } else { jump = calm ? 0 : 1 - clamp(leap.t); if (leap.t >= 1) leap = null; } }
  P = calm ? goal : P + (goal - P) * (1 - Math.exp(-5.5 * dt)); if (Math.abs(goal - P) < 1e-5) P = goal;
  pointer.sx += (pointer.x - pointer.sx) * 0.05; pointer.sy += (pointer.y - pointer.sy) * 0.05;
  game(dt, n / 1000); stepSort(n); draw(P, n / 1000);
  // drop the resolution a step if the device can't keep up
  slow = raw > 0.026 && raw < 0.3 ? slow + 1 : Math.max(0, slow - 0.5); if (slow > 45 && scale > 0.5) { scale -= 0.17; slow = 0; renderer.setPixelRatio(ratio() * scale); renderer.setSize(innerWidth, innerHeight, false); }
  requestAnimationFrame(frame);
}

// ---------- piano ----------
let ctx, buf, voice = null; const keyEls = [...document.querySelectorAll('#keys button')];
function stopNote() { if (!voice) return; const { src, gain, i } = voice; voice = null; piano[i].want = 0; keyEls[i].classList.remove('on'); wave.amp = 0.45; const t = ctx.currentTime; gain.gain.cancelScheduledValues(t); gain.gain.setTargetAtTime(0, t, 0.03); src.stop(t + 0.25); }
function note(i) {
  stopNote(); const hz = +keyEls[i].dataset.hz; ctx ??= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume();
  if (!buf) { buf = ctx.createBuffer(1, 512, ctx.sampleRate); const c = buf.getChannelData(0); for (let k = 0; k < 512; k++) c[k] = SINE[k >> 3] / 32 - 1; }
  const src = ctx.createBufferSource(), gain = ctx.createGain(); src.buffer = buf; src.loop = true; src.playbackRate.value = hz * 512 / ctx.sampleRate; gain.gain.value = 0; gain.gain.setTargetAtTime(0.16, ctx.currentTime, 0.008); src.connect(gain).connect(ctx.destination); src.start();
  voice = { src, gain, i }; piano[i].want = 1; keyEls[i].classList.add('on'); wave.hz = hz; wave.amp = 1.15; wave.col.set(NOTE[i]);
}
keyEls.forEach((k, i) => {
  k.addEventListener('pointerdown', (e) => { if (e.button) return; k.setPointerCapture(e.pointerId); note(i); });
  ['pointerup', 'pointercancel', 'blur'].forEach((n) => k.addEventListener(n, () => voice?.i === i && stopNote()));
  k.addEventListener('keydown', (e) => { if (e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); if (!e.repeat) note(i); });
  k.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); stopNote(); } });
  k.addEventListener('click', (e) => { if (e.detail === 0) { note(i); setTimeout(stopNote, 500); } }); k.addEventListener('contextmenu', (e) => e.preventDefault());
});
const ray = new THREE.Raycaster(), at2 = new THREE.Vector2(), pick = (e) => { if (act(P) !== 2) return -1; at2.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(at2, cam); return ray.intersectObjects(hits)[0]?.object.userData.key ?? -1; };
$('gl').addEventListener('pointerdown', (e) => { const i = pick(e); if (i >= 0) note(i); }); addEventListener('pointerup', stopNote); addEventListener('pointercancel', stopNote);
$('gl').addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') $('gl').style.cursor = pick(e) >= 0 ? 'pointer' : ''; });
addEventListener('visibilitychange', () => document.hidden && stopNote());

// ---------- sorting ----------
let job = null, due = 0, swaps = 0; const smsg = $('sort-msg');
const swap = (i, j) => { const l = sorter.list; [l[i], l[j]] = [l[j], l[i]]; swaps += 1; };
const algos = {
  *Bubble(l) { for (let i = 0; i < NB - 1; i++) for (let j = 0; j < NB - 1 - i; j++) if (l[j] > l[j + 1]) { swap(j, j + 1); yield [j, j + 1]; } },
  *Insertion(l) { for (let i = 1; i < NB; i++) for (let k = i; k > 0 && l[k - 1] > l[k]; k--) { swap(k - 1, k); yield [k - 1, k]; } },
  *Selection(l) { for (let i = 0; i < NB; i++) { let m = i; for (let j = i + 1; j < NB; j++) if (l[j] < l[m]) m = j; if (m !== i) { swap(i, m); yield [i, m]; } } },
};
function shuffle() { job = null; const l = sorter.list; for (let i = NB - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } sorter.a = sorter.b = -1; sorter.done = false; smsg.textContent = ''; $('sort').textContent = 'Sort'; }
function finish() { job = null; sorter.a = sorter.b = -1; sorter.done = true; smsg.textContent = `Sorted in ${swaps} swaps.`; $('sort').textContent = 'Sort'; if (!calm) barFlash.fill(1); }
function stepSort(n) { if (!job || n < due) return; const r = job.it.next(); if (r.done) return finish(); [sorter.a, sorter.b] = r.value; due = n + job.gap; }
$('sort').addEventListener('click', () => { if (job || sorter.done) shuffle(); const name = document.querySelector('input[name=algo]:checked').value; swaps = 0; job = { it: algos[name](sorter.list), gap: name === 'Selection' ? 110 : 12 }; smsg.textContent = 'Sorting…'; $('sort').textContent = 'Restart'; if (calm) { while (!job.it.next().done); finish(); } });
$('shuffle').addEventListener('click', shuffle); document.querySelectorAll('input[name=algo]').forEach((x) => x.addEventListener('change', () => { if (job || sorter.done) shuffle(); }));

// ---------- menu and copy ----------
$('menu-btn').addEventListener('click', () => { $('menu-btn').focus(); $('menu').showModal(); }); $('menu-x').addEventListener('click', () => $('menu').close());
let copyT; $('copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('copy').dataset.mail); $('copy-t').textContent = 'Copied'; } catch { $('copy-t').textContent = 'Select the address to copy it'; } clearTimeout(copyT); copyT = setTimeout(() => { $('copy-t').textContent = 'Copy'; }, 2000); });

(async () => {
  await document.fonts.load('600 80px "Figtree Variable"', 'Hi Desheng'); look('neon'); shuffle(); sorter.list.forEach((v, i) => { barH[i] = v / NB * 6; });
  size(); home(); if (G.best) $('tally').textContent = `Streak 0, best ${G.best}`; $('mark').style.transform = `translateX(${G.m * $('track').clientWidth}px)`;
  const from = location.hash.slice(1); if (panels.some((k) => k.el.id === from)) go(from);
  if (test) { window.seek = (p, ballAt, t = 3) => { P = p; home(); if (ballAt) ball.position.set(...ballAt); draw(p, t); draw(p, t); renderer.getContext().finish(); return [renderer.info.render.calls, renderer.info.render.triangles]; }; Object.assign(window, { G, stepGame: game, THREEball: ball, press, piano, wave, NOTE, sorter, stepSort, ready: true }); }
  else { read(); P = goal; requestAnimationFrame((n) => { last = n; frame(n); }); }
  document.documentElement.classList.add('up');
})();
