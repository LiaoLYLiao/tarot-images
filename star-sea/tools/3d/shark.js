import * as T from 'three';
import M from './mesh.json';
const dec = (s, A) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new A(u.buffer); };
const LIGHT = `
  uniform vec3 glow; uniform float glowK;
  vec3 lit(vec3 c, vec3 n, vec3 v, vec3 wp) {
    vec3 L = normalize(vec3(-.45, .8, .65)); float d = dot(n, L) * .5 + .5; d = smoothstep(.05, 1., d);
    vec3 shade = mix(c * vec3(.55, .55, .82), c * vec3(1.06, 1.05, 1.02), d);
    float f = pow(1. - max(dot(n, v), 0.), 2.6);
    shade += vec3(.12, .62, .95) * f * (.35 + .65 * max(n.y * .5 + .5, abs(n.x)));
    vec3 g = glow - wp; float r = length(g); float w = max(dot(n, g / r) * .6 + .4, 0.) / (1. + r * r * 9.);
    shade += c * vec3(1., .66, .2) * w * .8 * glowK;
    vec3 h = normalize(L + v); shade += vec3(.8, .9, 1.) * pow(max(dot(n, h), 0.), 38.) * .16;
    return shade;
  }`;
const BODY_VS = `
  #include <common>
  #include <skinning_pars_vertex>
  attribute float part; varying vec3 rp, vn, wp; varying float pt;
  void main() {
    rp = position; pt = part;
    vec3 objectNormal = normal, transformed = position;
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <skinning_vertex>
    vn = normalize(mat3(modelMatrix) * objectNormal); vec4 w = modelMatrix * vec4(transformed, 1.); wp = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const BODY_FS = `
  varying vec3 rp, vn, wp; varying float pt; uniform float blink, smile, mouth, blush; uniform vec2 gaze;
  ${LIGHT}
  float sstar(vec2 p, float r) { p = abs(p); return 1. - smoothstep(.86, 1., pow(p.x / r, .62) + pow(p.y / r, .62)); }
  float seg(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)); }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
  void main() {
    vec3 n = normalize(vn), v = normalize(cameraPosition - wp), c; vec3 p = rp; float glossy = 0.;
    vec3 navy = vec3(.06, .15, .47), blue = vec3(.16, .38, .78), sky = vec3(.12, .62, .92), cream = vec3(1., .86, .74), skin = vec3(.99, .80, .70);
    float front = smoothstep(-.02, .22, p.z);
    if (pt < .5) {
      c = mix(vec3(.24, .47, .84), navy, smoothstep(1.02, 1.62, p.y)); c = mix(c, sky, smoothstep(.45, .8, abs(p.x)) * .45);
      float line = .985 + .17 * exp(-pow(p.x / .19, 2.)) - .10 * smoothstep(.45, .75, abs(p.x));
      float cr = smoothstep(line + .05, line - .05, p.y) * smoothstep(-.25, .25, p.z + .25 * step(p.y, .8)); c = mix(c, mix(cream, vec3(1., .93, .74), smoothstep(1., .72, p.y)), cr);
      // 星點與額頭的星
      vec2 g = floor(p.xy * 9.); vec2 o = fract(p.xy * 9.) - .5 - (vec2(hash(g), hash(g + 7.)) - .5) * .6; c += vec3(.4, .85, 1.) * (1. - smoothstep(.02, .07, length(o))) * step(.86, hash(g + 3.)) * smoothstep(1.35, 1.5, p.y);
      if (p.z > 0.) {
        float s = sstar(p.xy - vec2(0., 1.5), .125); c = mix(c, vec3(1., .86, .42), s);
        c += vec3(1., .7, .2) * .25 * exp(-dot(p.xy - vec2(0., 1.5), p.xy - vec2(0., 1.5)) * 90.);
        float x = abs(p.x); vec2 e = vec2(x - .335, p.y - 1.19);
        // 腮紅
        c = mix(c, vec3(1., .42, .42), (.72 + .25 * blush) * exp(-pow((x - .5) / .115, 2.) - pow((p.y - .925) / .075, 2.)));
        // 眼睛：眼白、虹膜、瞳孔、星形反光
        vec2 q = e / vec2(.168, .205); float r = length(q), open = 1. - max(blink, smile);
        float lid = abs(e.y) / max(open, .001) / .205;
        float in_ = (1. - smoothstep(.93, 1., length(vec2(q.x, lid)))) * step(.06, open);
        c = mix(c, vec3(.03, .03, .12), (1. - smoothstep(1., 1.09, length(vec2(q.x, lid)))) * step(.06, open));
        vec2 side = vec2(sign(p.x), 1.); vec2 i = vec2(p.x - side.x * .335, p.y - 1.19) - gaze * vec2(.03, .028) + vec2(side.x * .012, .008); float ir = length(i / vec2(.162, .2));
        vec3 eye = mix(vec3(1., .96, .96), vec3(.02, .04, .2), 1. - smoothstep(.95, 1., ir));
        eye = mix(eye, mix(vec3(.02, .05, .28), vec3(.12, .5, .95), smoothstep(.02, -.13, i.y)), (1. - smoothstep(.84, .9, ir)));
        eye = mix(eye, vec3(.01, .015, .09), 1. - smoothstep(.4, .52, length((i - vec2(0., .02)) / vec2(.148, .185))));
        eye = mix(eye, vec3(1., .95, .72), sstar(i - vec2(.04, .065), .1)); eye += vec3(.8, .9, 1.) * (1. - smoothstep(.012, .018, length(i + vec2(.045, .045)))) * .9;
        c = mix(c, eye, in_); glossy = in_;
        // 笑或閉眼：一條彎線
        float up = mix(-1., 1., smile); float arc = abs(e.y + .02 - up * (.065 - e.x * e.x * 5.5)); c = mix(c, vec3(.04, .05, .2), (1. - smoothstep(.016, .026, arc)) * step(abs(e.x), .13) * (1. - smoothstep(.05, .2, open)));
        // 眉、鼻孔、嘴、尖牙
        c = mix(c, vec3(.1, .08, .16), 1. - smoothstep(.011, .017, length((p.xy - vec2(sign(p.x) * .055, 1.045)) * vec2(1., 1.3))));
        float my = .905 + p.x * p.x * 1.1; float in2 = step(x, .19); 
        float mo = mouth * .13 * sqrt(max(0., 1. - pow(p.x / .19, 2.)));
        float hole = smoothstep(.006, -.006, p.y - my) * smoothstep(-.006, .006, p.y - (my - mo)) * in2 * step(.02, mouth);
        c = mix(c, mix(vec3(.45, .06, .12), vec3(.95, .42, .45), smoothstep(.0, .05, my - mo + .055 - p.y)), hole);
        c = mix(c, vec3(.2, .07, .12), (1. - smoothstep(.008, .015, abs(p.y - my))) * smoothstep(.215, .2, x));
        c = mix(c, vec3(.2, .07, .12), (1. - smoothstep(.006, .012, abs(p.y - (my - mo)))) * in2 * step(.02, mouth));
        float t = (my - p.y) / .05; c = mix(c, vec3(1., .99, .95), step(0., t) * smoothstep(1., .85, t + abs(x - .115) / .024 * .95));
      }
      // 鰓
      for (int k = 0; k < 3; k++) { float gz = .06 - float(k) * .085; c = mix(c, vec3(.03, .06, .3), (1. - smoothstep(.011, .02, abs(p.z - gz + (p.y - 1.08) * .25 + pow((p.y - 1.08) * 2.5, 2.) * .35))) * smoothstep(.12, .09, abs(p.y - 1.08)) * step(.5, abs(p.x))); }
      c = mix(c, sky, smoothstep(1.9, 2.05, p.y) * .4);
    } else if (p.z > -.22 && abs(p.x) < .38 && p.y > .2) {
      c = mix(blue, vec3(.10, .27, .68), smoothstep(.0, .22, -p.z)); float b = length(vec2(p.x / .36, (p.y - .36) / .42)); c = mix(c, cream, smoothstep(1., .72, b) * smoothstep(-.02, .2, p.z));
    } else if (p.z > -.22) {
      float tip = abs(p.x) > .42 ? smoothstep(.55, .8, abs(p.x)) : smoothstep(.12, .32, p.z); c = mix(blue * .92, vec3(.84, .78, .93), tip * .85);
    } else {
      c = mix(vec3(.10, .27, .68), vec3(.06, .38, .82), smoothstep(.3, .9, p.y)); c = mix(c, vec3(.25, .85, .95), smoothstep(.93, 1.4, p.y + abs(p.x - .86) * .9) * .75 * smoothstep(.8, 1., p.y));
    }
    vec3 o = lit(c, n, v, wp); o = mix(o, c * 1.05, glossy * .85);
    gl_FragColor = vec4(o, 1.);
    #include <colorspace_fragment>
  }`;
const KNIT = `
  vec3 knit(vec2 u, out float h) { vec2 q = u; q.x += .5 * mod(floor(q.y), 2.); vec2 f = fract(q) - .5; float a = abs(f.x) * .9 + f.y; h = smoothstep(.55, .0, abs(fract(a * 1. + .5) - .5) + length(f) * .5); return mix(vec3(.62, .33, .04), vec3(1., .72, .16), .35 + .65 * h); }`;

export default class Shark {
  constructor(canvas) {
    const r = (this.r = new T.WebGLRenderer({ canvas, alpha: true, antialias: true })); r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.outputColorSpace = T.LinearSRGBColorSpace;
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(26, 1, 0.1, 40);
    this.u = { glow: { value: new T.Vector3(0, 0.5, 0.6) }, glowK: { value: 1 }, blink: { value: 0 }, smile: { value: 0 }, mouth: { value: 0 }, blush: { value: 0 }, gaze: { value: new T.Vector2() } };
    this.root = new T.Group(); this.scene.add(this.root);
    // 骨架
    const V = M.joints.map((j) => new T.Vector3(...j)); this.b = {}; this.rest = {};
    const bones = M.names.map((n, i) => { const b = new T.Bone(); b.name = n; const p = M.parent[i]; b.position.copy(V[i]); if (p >= 0) b.position.sub(V[p]); this.b[n] = b; this.rest[n] = b.position.clone(); return b; });
    bones.forEach((b, i) => (M.parent[i] >= 0 ? bones[M.parent[i]].add(b) : this.root.add(b)));
    const g = new T.BufferGeometry(), pos = Float32Array.from(dec(M.pos, Int16Array), (x) => x / 10000);
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(Float32Array.from(dec(M.nor, Int8Array), (x) => x / 127), 3)); g.setIndex(new T.BufferAttribute(dec(M.idx, Uint16Array), 1));
    const sw = dec(M.sw, Uint8Array), w = new Float32Array(sw.length); for (let i = 0; i < sw.length; i += 4) { const s = sw[i] + sw[i + 1] + sw[i + 2] + sw[i + 3]; for (let k = 0; k < 4; k++) w[i + k] = sw[i + k] / s; }
    g.setAttribute('skinIndex', new T.BufferAttribute(dec(M.si, Uint8Array), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(w, 4)); g.setAttribute('part', new T.BufferAttribute(Float32Array.from(dec(M.part, Uint8Array)), 1));
    const mesh = new T.SkinnedMesh(g, new T.ShaderMaterial({ uniforms: this.u, vertexShader: BODY_VS, fragmentShader: BODY_FS })); mesh.frustumCulled = false; this.root.add(mesh); this.root.updateMatrixWorld(true); mesh.bind(new T.Skeleton(bones)); this.mesh = mesh;
    this.scarf(); this.star(); this.shadow();
  }
  scarf() {
    const VS = `varying vec2 vu; varying vec3 vn, wp; void main() { vu = uv; vn = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); wp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
    const mat = (body) => new T.ShaderMaterial({ uniforms: this.u, side: T.DoubleSide, vertexShader: VS, fragmentShader: `varying vec2 vu; varying vec3 vn, wp; ${LIGHT} ${KNIT} float sst(vec2 p, float r) { p = abs(p); return 1. - smoothstep(r * .8, r, p.x * p.y * 40. / r + length(p)); } void main() { vec3 n = normalize(vn), v = normalize(cameraPosition - wp), c; if (!gl_FrontFacing) n = -n; float h; ${body} gl_FragColor = vec4(lit(c, n, v, wp), 1.); }` });
    // 圍在脖子上的兩圈毛線
    [[0.345, 0.095, 0.77, 0.05], [0.40, 0.085, 0.685, -0.12]].forEach(([R, r, y, tilt], k) => {
      class Ring extends T.Curve { getPoint(t, o = new T.Vector3()) { const a = t * Math.PI * 2; return o.set(Math.sin(a) * R, y + Math.cos(a) * tilt * 0.6 + Math.sin(a * 3 + k) * 0.012, Math.cos(a) * R * 0.95 + 0.02); } }
      const m = new T.Mesh(new T.TubeGeometry(new Ring(), 72, r, 14, true), mat('c = knit(vec2(vu.x * 46., vu.y * 9. + vu.x * 9.), h);')); m.position.sub(new T.Vector3(0, 0.5, 0)); this.b.spine.add(m);
    });
    // 披風：真的布料，會垂、會飄、不會穿過身體
    const X = (this.cx = 17), Y = (this.cy = 13), g = new T.BufferGeometry(), n = X * Y, uv = [], ix = [];
    for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) uv.push(i / (X - 1), j / (Y - 1));
    for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) { const a = j * X + i; ix.push(a, a + X, a + 1, a + 1, a + X, a + X + 1); }
    this.cp = new Float32Array(n * 3); this.co = new Float32Array(n * 3); g.setAttribute('position', new T.BufferAttribute(this.cp, 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    this.cape = new T.Mesh(g, mat(`vec2 e = min(vu, 1. - vu); float rim = step(min(e.x * 1.5, 1. - vu.y), .075);
      c = knit(vu * vec2(34., 26.), h); vec2 pa = abs(vu - vec2(.8, .62)); if (gl_FrontFacing && max(pa.x * 1.4, pa.y) < .1) { c = vec3(.86, .27, .1) * (.85 + .2 * h); if (max(pa.x * 1.4, pa.y) > .085) c = mix(c, vec3(1., .88, .66), step(.5, fract((vu.x + vu.y) * 30.))); }
      if (!gl_FrontFacing && rim < .5) { c = vec3(.02, .2, .33) * (.8 + .3 * sin(vu.x * 40.) * sin(vu.y * 34.)); vec2 q = vu * vec2(5., 4.); q.x += .5 * mod(floor(q.y), 2.); c = mix(c, vec3(1., .72, .2), sst(fract(q) - .5, .24)); }`));
    this.cape.frustumCulled = false; this.scene.add(this.cape); this.pinned = [];
    for (let i = 0; i < X; i++) { const a = Math.PI * (0.34 + 1.32 * (i / (X - 1))); this.pinned.push(new T.Vector3(Math.sin(a) * 0.43, 0.72 - 0.5 + 0.02 * Math.cos(a), Math.cos(a) * 0.41)); }
    this.fresh = true;
  }
  star() {
    const s = new T.Shape(), k = 5; for (let i = 0; i <= 80; i++) { const a = (i / 80) * Math.PI * 2, q = Math.abs((((a * k) / (2 * Math.PI) + 0.5) % 1) - 0.5) * 2, r = 0.205 - 0.115 * Math.pow(q, 0.72); const x = Math.sin(a) * r, y = Math.cos(a) * r; i ? s.lineTo(x, y) : s.moveTo(x, y); }
    const g = new T.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.034, bevelSegments: 5, curveSegments: 4 }); g.translate(0, -0.17, -0.015);
    const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: this.u, vertexShader: 'varying vec3 vn, p; void main() { vn = normalize(normalMatrix * normal); p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 vn, p; uniform float glowK; void main() { float d = length(p.xy + vec2(0., .17)); vec3 c = mix(vec3(1., .97, .72), vec3(1., .68, .08), smoothstep(.0, .17, d)); c = mix(vec3(.93, .5, .03), c, smoothstep(.0, .75, vn.z)); gl_FragColor = vec4(c * (.9 + .15 * glowK), 1.); }' }));
    this.pend = new T.Group(); this.pend.add(m); this.pend.position.set(0, 0.665 - 0.5, 0.485); this.b.spine.add(this.pend);
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), q = x.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,214,110,.4)'); q.addColorStop(0.35, 'rgba(255,180,60,.25)'); q.addColorStop(1, 'rgba(255,160,40,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128);
    this.halo = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), blending: T.AdditiveBlending, depthWrite: false, transparent: true })); this.halo.scale.setScalar(0.95); this.halo.position.set(0, -0.17, 0.09); this.pend.add(this.halo);
  }
  cloth(dt) {
    const { cx: X, cy: Y, cp: p, co: o } = this, m = this.b.spine.matrixWorld, v = new T.Vector3(), G = 0.062;
    const inv = new T.Matrix4().copy(this.b.hips.matrixWorld).invert(), hm = this.b.hips.matrixWorld;
    const pin = () => { for (let i = 0; i < X; i++) { v.copy(this.pinned[i]).applyMatrix4(m); p[i * 3] = v.x; p[i * 3 + 1] = v.y; p[i * 3 + 2] = v.z; } };
    if (this.fresh) { pin(); const q = new T.Quaternion(); this.b.spine.getWorldQuaternion(q); for (let j = 1; j < Y; j++) for (let i = 0; i < X; i++) { const d = this.pinned[i]; v.set(d.x * (1 + j * 0.055), d.y - j * G * 0.92, d.z * (1 + j * 0.055)).applyMatrix4(m); p.set([v.x, v.y, v.z], (j * X + i) * 3); } o.set(p); this.fresh = false; }
    const steps = 2, h = Math.min(dt, 0.033) / steps, t = (this.ct = (this.ct || 0) + dt);
    for (let s = 0; s < steps; s++) {
      for (let k = X; k < X * Y; k++) { const a = k * 3, w = Math.floor(k / X) / Y; for (let c = 0; c < 3; c++) { const vel = (p[a + c] - o[a + c]) * 0.965; o[a + c] = p[a + c]; let f = c === 1 ? -3.4 : c === 2 ? -1.0 * w + Math.sin(t * 1.7 + k * 0.35) * 0.7 * w : Math.sin(t * 1.2 + w * 4) * 0.5 * w + (((k % X) / (X - 1)) * 2 - 1) * -2.2 * w; p[a + c] += Math.max(-0.12, Math.min(0.12, vel)) + f * h * h; } }
      pin();
      for (let it = 0; it < 7; it++) {
        const link = (a, b, L) => { a *= 3; b *= 3; const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], d = Math.hypot(x, y, z) || 1e-6, e = (d - L) / d, wa = a < X * 3 ? 0 : b < X * 3 ? 1 : 0.5, wb = a < X * 3 ? (b < X * 3 ? 0 : 1) : 1 - wa; p[a] += x * e * wa; p[a + 1] += y * e * wa; p[a + 2] += z * e * wa; p[b] -= x * e * wb; p[b + 1] -= y * e * wb; p[b + 2] -= z * e * wb; };
        for (let j = 1; j < Y; j++) for (let i = 0; i < X; i++) { const k = j * X + i, wide = 0.1 * (1 + j * 0.075); link(k - X, k, G); if (i) link(k - 1, k, wide); if (i > 1) link(k - 2, k, wide * 1.96); if (j > 1) link(k - X * 2, k, G * 1.97); }
        for (let k = X; k < X * Y; k++) { v.set(p[k * 3], p[k * 3 + 1], p[k * 3 + 2]).applyMatrix4(inv); v.y -= 0.1; const ex = v.x / 0.47, ey = v.y / 0.5, ez = v.z / 0.44, l = Math.hypot(ex, ey, ez); if (l < 1 && l > 0) { v.multiplyScalar(1 / l); v.y += 0.1; v.applyMatrix4(hm); p[k * 3] = v.x; p[k * 3 + 1] = v.y; p[k * 3 + 2] = v.z; }
          else { v.y += 0.1; let hit = false; for (const [x, y, z, r] of [[0.06, 0, -0.38, 0.27], [0.2, -0.05, -0.52, 0.26], [0, 0.85, -0.02, 0.62]]) { const a = v.x - x, b = v.y - y, c = v.z - z, q = Math.hypot(a, b, c); if (q < r) { const m = r / q; v.set(x + a * m, y + b * m, z + c * m); hit = true; } } if (hit) { v.applyMatrix4(hm); p[k * 3] = v.x; p[k * 3 + 1] = v.y; p[k * 3 + 2] = v.z; } } }
      }
    }
    this.cape.geometry.attributes.position.needsUpdate = true; this.cape.geometry.computeVertexNormals();
  }
  size(w, h) { this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  view(yaw = 0, pitch = 0.06, dist = 6.3, y = 0.98) { this.cam.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, y + Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist); this.cam.lookAt(0, y, 0); }
  shadow() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), q = x.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(4,3,24,.62)'); q.addColorStop(0.6, 'rgba(4,3,24,.25)'); q.addColorStop(1, 'rgba(4,3,24,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128);
    this.sh = new T.Mesh(new T.PlaneGeometry(1.9, 1.5), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false })); this.sh.rotation.x = -Math.PI / 2; this.sh.position.y = -0.2; this.scene.add(this.sh);
  }
  render(dt) {
    this.root.updateMatrixWorld(true); if (dt) this.cloth(dt); this.u.glow.value.setFromMatrixPosition(this.pend.matrixWorld); this.u.glow.value.y -= 0.17; this.u.glow.value.z += 0.12;
    this.r.render(this.scene, this.cam);
  }
}
