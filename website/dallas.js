// The InternSync city is downtown Dallas at sunrise, seen from across the Trinity River.
// Every tower with a name stands on its real block. 1 unit = 5 metres. East is -z, north is -x, so the camera looks east into the sun.
import * as THREE from './vendor/three.module.min.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const small = Math.min(innerWidth, innerHeight) < 600;
const M = .2, X = n => -n * M, Z = e => -e * M;

let seed = 11;                                    // same city on every visit
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

const U = {
  uTime: { value: 0 }, uGrow: { value: reduce ? 1 : 0 }, uSun: { value: new THREE.Vector2() }, uRes: { value: new THREE.Vector2(1, 1) },
  uPtr: { value: new THREE.Vector3(-9999, -9999, 0) }, uPulse: { value: new THREE.Vector4(0, 0, 9, 0) }
};

const COMMON = `
  uniform vec2 uSun, uRes; uniform float uTime; uniform vec3 uPtr; uniform vec4 uPulse;
  const vec3 FLAME = vec3(1.0, 0.310, 0.094);
  const vec3 SOFT = vec3(0.957, 0.945, 0.925);
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  vec3 haze(vec3 c, float d){
    vec2 s = gl_FragCoord.xy / uRes * 2.0 - 1.0; s.x *= uRes.x / uRes.y;
    vec2 q = uSun; q.x *= uRes.x / uRes.y;
    float g = exp(-length((s - q) * vec2(0.75, 1.0)) * 1.25);
    vec3 far = mix(vec3(0.050, 0.036, 0.032), FLAME * 0.70, g);
    float f = 1.0 - exp(-pow(d * 0.00105, 2.0));
    return mix(c, far, clamp(f, 0.0, 0.9));
  }
  // Windows wake up under the pointer, and a tap sends a ring of light through the city.
  float wake(float r){
    vec2 p = (gl_FragCoord.xy - uPtr.xy) / uRes.y;
    float near = exp(-dot(p, p) / 0.010) * uPtr.z;
    float ring = exp(-pow((length((gl_FragCoord.xy - uPulse.xy) / uRes.y) - uPulse.z) * 11.0, 2.0)) * uPulse.w;
    return max(step(1.0 - near * 0.92, fract(r * 7.31)), step(1.0 - ring, fract(r * 3.17)));
  }`;

/* ---------- the city ---------- */
// Streets, in metres east and north of Main and Griffin.
const EW = [-620, -480, -350, -220, -100, 30, 170, 310, 450, 590, 730, 870, 1010, 1150];   // Houston, Record, Market, Austin, Lamar, Griffin, Field, Akard, Ervay, St Paul, Harwood, Olive, Pearl
const NS = [-430, -310, -200, -100, 0, 100, 200, 330, 450, 580, 700, 850];                 // Young, Jackson, Commerce, Main, Elm, Pacific, Bryan, San Jacinto, Ross, Flora, Woodall Rodgers
const S = [], LIGHTS = { flame: [], soft: [] }, NAMES = [], taken = new Set();
// style: 0 office, 1 dark glass, 2 stone, 3 hotel, 4 plain, 5 the Omni's light bars, 6 Renaissance Tower's X
const solid = (pts, y0, y1, style, top) => S.push({ pts, y0, y1, style, top });
const rect = (e, n, w, d) => [[e - w / 2, n - d / 2], [e + w / 2, n - d / 2], [e + w / 2, n + d / 2], [e - w / 2, n + d / 2]];
const cham = (e, n, w, c) => { const h = w / 2; return [[e - h + c, n - h], [e + h - c, n - h], [e + h, n - h + c], [e + h, n + h - c], [e + h - c, n + h], [e - h + c, n + h], [e - h, n + h - c], [e - h, n - h + c]]; };
const box = (e, n, w, d, y0, y1, style = 0, taper = 1) => solid(rect(e, n, w, d), y0, y1, style, taper === 1 ? null : rect(e, n, w * taper, d * taper));
const mid = (i, j) => [(EW[i] + EW[i + 1]) / 2, (NS[j] + NS[j + 1]) / 2];
const name = (label, e, n, h) => NAMES.push({ label, p: new THREE.Vector3(X(n), h * M, Z(e)) });
const seg = (set, a, b) => LIGHTS[set].push(X(a[1]), a[2] * M, Z(a[0]), X(b[1]), b[2] * M, Z(b[0]));
const ring = (set, pts, y) => pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; seg(set, [p[0], p[1], y], [q[0], q[1], y]); });
const at = (i, j, fn) => { taken.add(i + ',' + j); const [e, n] = mid(i, j); fn(e, n); };

at(4, 4, (e, n) => {                                              // Bank of America Plaza, outlined in light
  const tiers = [[64, 0, 212, 10], [56, 212, 240, 12], [44, 240, 262, 10], [30, 262, 281, 8]];
  for (const [w, y0, y1, c] of tiers) { const p = cham(e, n, w, c); solid(p, y0, y1, 1); ring('soft', p, y1); p.forEach(q => seg('soft', [q[0], q[1], Math.max(y0, 4)], [q[0], q[1], y1])); }
  name('Bank of America Plaza', e, n, 281);
});
at(5, 4, (e, n) => box(e, n, 84, 56, 0, 136, 0));                 // One Main Place
at(6, 5, (e, n) => {                                              // Renaissance Tower
  box(e, n, 58, 58, 0, 216, 6); box(e, n, 4, 4, 216, 270, 4, .3);
  for (const [a, b] of [[-20, -20], [20, -20], [20, 20], [-20, 20]]) box(e + a, n + b, 3, 3, 216, 243, 4, .3);
  name('Renaissance Tower', e, n, 270);
});
at(7, 5, (e, n) => box(e, n, 88, 46, 0, 191, 0));                 // Elm Place
at(8, 5, (e, n) => { solid([[e - 34, n], [e, n - 34], [e + 34, n], [e, n + 34]], 0, 197, 1); name('Thanksgiving Tower', e, n, 197); });
at(8, 4, (e, n) => {                                              // Comerica Bank Tower and its vaulted crown
  box(e, n, 64, 60, 0, 188, 2); box(e, n, 58, 52, 188, 214, 2);
  for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI / 2, b = (k + 1) / 7 * Math.PI / 2; box(e, n, 58, 52 * Math.cos(a), 214 + 26 * Math.sin(a), 214 + 26 * Math.sin(b), 4); }
  name('Comerica Bank Tower', e, n, 240);
});
at(7, 6, (e, n) => { box(e, n, 56, 52, 0, 176, 1); box(e, n, 56, 52, 176, 200, 4, .55); });   // 1700 Pacific
at(8, 6, (e, n) => { box(e, n, 54, 54, 0, 138, 0); box(e, n, 7, 7, 138, 184, 4, .08); seg('soft', [e, n, 140], [e, n, 184]); name('Republic Center', e, n, 184); });
at(9, 6, (e, n) => box(e, n, 66, 60, 0, 147, 1));                 // Harwood Center
at(11, 6, (e, n) => { box(e - 26, n, 40, 70, 0, 118, 3); box(e + 26, n, 40, 70, 0, 96, 3); });   // Sheraton
at(8, 7, (e, n) => { solid([[e - 34, n - 30], [e + 34, n - 30], [e, n + 36]], 0, 192, 1); box(e, n, 3, 3, 192, 214, 4, .3); });   // Energy Plaza
at(10, 7, (e, n) => box(e, n, 70, 50, 0, 156, 1));                // Bryan Tower
at(6, 8, (e, n) => {                                              // Fountain Place, the glass prism
  box(e, n, 62, 62, 0, 96, 1); solid(rect(e, n, 62, 62), 96, 219, 1, [[e - 9, n + 10], [e + 9, n + 10], [e + 9, n + 13], [e - 9, n + 13]]);
  name('Fountain Place', e, n, 219);
});
at(7, 8, (e, n) => box(e, n, 60, 60, 0, 176, 0));                 // Lincoln Plaza
at(12, 8, (e, n) => {                                             // Chase Tower and the hole through its top
  box(e, n, 50, 70, 0, 190, 1); box(e, n - 26, 50, 18, 190, 212, 1); box(e, n + 26, 50, 18, 190, 212, 1);
  for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI / 2, b = (k + 1) / 5 * Math.PI / 2; box(e, n, 50, 70 * Math.cos(a * .8), 212 + 13 * Math.sin(a), 212 + 13 * Math.sin(b), 1); }
  name('Chase Tower', e, n, 225);
});
at(10, 9, (e, n) => { box(e, n, 60, 60, 0, 166, 2); box(e, n, 50, 50, 166, 186, 2); box(e, n, 50, 50, 186, 209, 4, .04); name('Trammell Crow Center', e, n, 209); });
at(12, 9, (e, n) => box(e, n, 60, 60, 0, 138, 1));                // KPMG Plaza
at(6, 3, (e, n) => { box(e, n, 60, 50, 0, 82, 2); box(e, n, 44, 36, 82, 95, 2, .5); });   // The Adolphus
at(7, 3, (e, n) => {                                              // Magnolia Building and the Pegasus
  box(e, n, 56, 50, 0, 122, 2); box(e, n, 8, 2, 122, 126, 4);
  const y = 131; [[-6, 0, 6, 0], [6, 0, 8, 4], [-6, 0, -8, -5], [-2, 0, -3, -5], [4, 0, 5, -5], [-3, 0, 1, 6], [1, 6, 5, 1]].forEach(([a, b, c, d]) => seg('flame', [e, n + a, y + b], [e, n + c, y + d]));
  name('The Pegasus, Magnolia Building', e, n, 136);
});
at(9, 3, (e, n) => { box(e, n, 56, 56, 0, 122, 2); box(e, n, 30, 30, 122, 150, 2); box(e, n, 8, 8, 150, 166, 4, .1); name('Mercantile Tower', e, n, 166); });
at(6, 2, (e, n) => box(e, n, 62, 62, 0, 177, 0));                 // Whitacre Tower
at(0, 3, (e, n) => { box(e, n, 60, 60, 0, 26, 2); box(e, n, 14, 14, 26, 44, 2, .2); });   // Old Red Courthouse
taken.add('4,0').add('5,0');                                      // Omni Dallas, a curve of light
{
  const c = [-35, -500], r0 = 150, r1 = 176, a0 = 1.08, a1 = 2.06, P = [];
  for (let k = 0; k <= 8; k++) { const a = a0 + (a1 - a0) * k / 8; P.push([c[0] + Math.cos(a) * r1, c[1] + Math.sin(a) * r1]); }
  for (let k = 8; k >= 0; k--) { const a = a0 + (a1 - a0) * k / 8; P.push([c[0] + Math.cos(a) * r0, c[1] + Math.sin(a) * r0]); }
  solid(P, 0, 96, 5); name('Omni Dallas', -35, -340, 96);
}
{                                                                 // Reunion Tower and the Hyatt Regency
  const e = -790, n = -330;
  solid(cham(e, n, 9, 2.6), 0, 150, 4); for (const [a, b] of [[-9, -9], [9, -9], [9, 9], [-9, 9]]) box(e + a, n + b, 3.4, 3.4, 0, 142, 4);
  box(e, n, 22, 22, 138, 141, 4); name('Reunion Tower', e, n, 172);
  [[0, 60, 70], [34, 84, 60], [62, 105, 50], [92, 76, 44]].forEach(([o, h, w]) => box(e + 30 + o * .2, n + 80 + o, 70, w * .6, 0, h, 3));
}
box(870, 1000, 44, 44, 0, 170, 1); name('Museum Tower', 870, 1000, 170);
box(-470, 1160, 40, 40, 0, 135, 3); box(-640, 1090, 150, 110, 0, 30, 4, .9);     // W Dallas and the arena

// Everything without a name: the right height for its part of town, never on a street.
for (let i = 0; i < EW.length - 1; i++) for (let j = 0; j < NS.length - 1; j++) {
  if (taken.has(i + ',' + j)) continue;
  const [e, n] = mid(i, j), w = EW[i + 1] - EW[i] - 26, d = NS[j + 1] - NS[j] - (j === 3 || j === 4 ? 32 : 24);
  const core = clamp(1 - Math.hypot((e - 420) / 700, (n - 220) / 480)), west = e < -100, lots = rnd() > .45 ? 2 : 1;
  for (let k = 0; k < lots; k++) {
    const h = west ? 14 + rnd() * 26 : 18 + rnd() * 40 + core * rnd() * 120;
    if (rnd() < .12) continue;
    const ww = w / lots - 6, ee = e + (lots === 1 ? 0 : (k - .5) * (w / 2 + 3));
    box(ee, n, ww * (.7 + rnd() * .3), d * (.65 + rnd() * .35), 0, h, west || h < 40 ? 2 : (rnd() > .5 ? 1 : 0));
  }
}
for (let k = 0; k < 26; k++) {                                    // Uptown and Victory Park, north of the freeway
  const e = -560 + rnd() * 1800, n = 900 + rnd() * 520; if (Math.hypot(e - 870, n - 1000) < 70 || (e < -380 && n > 1000)) continue;
  box(e, n, 30 + rnd() * 30, 30 + rnd() * 30, 0, 30 + rnd() * rnd() * 110, rnd() > .5 ? 1 : 3);
}
for (let k = 0; k < 22; k++) { const e = -700 + rnd() * 1700, n = -520 - rnd() * 420; if (Math.hypot(e + 35, n + 380) > 190) box(e, n, 50 + rnd() * 70, 40 + rnd() * 50, 0, 10 + rnd() * rnd() * 60, 2); }   // the Cedars and the convention center

function buildings() {
  const pos = [], nor = [], dat = [], bas = [], idx = [];
  let c = 0;
  const vert = (x, y, z, nx, ny, nz, u, s, h, delay, b) => { pos.push(x, y, z); nor.push(nx, ny, nz); dat.push(u, s, h, delay); bas.push(b); return c++; };
  for (const { pts, y0, y1, style, top } of S) {
    const k = pts.length, P = pts.map(([e, n]) => [X(n), Z(e)]), T = (top || pts).map(([e, n]) => [X(n), Z(e)]), Y0 = y0 * M, Y1 = y1 * M;
    const s = style + rnd() * .98 + .01, delay = rnd() * .4 + clamp((P[0][1] + 240) / 2400, 0, .3);
    let u = Math.floor(rnd() * 40);
    for (let j = 0; j < k; j++) {
      const a = P[j], b = P[(j + 1) % k], A = T[j], B = T[(j + 1) % k], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
      const W = style === 6 ? 10 : L; if (style === 6) u = j * 20;
      const nx = -dz / L, nz = dx / L, v = vert(a[0], Y0, a[1], nx, 0, nz, u, s, Y1, delay, Y0);
      vert(b[0], Y0, b[1], nx, 0, nz, u + W, s, Y1, delay, Y0); vert(B[0], Y1, B[1], nx, 0, nz, u + W, s, Y1, delay, Y0); vert(A[0], Y1, A[1], nx, 0, nz, u, s, Y1, delay, Y0);
      idx.push(v, v + 1, v + 2, v, v + 2, v + 3); u += style === 5 ? L : Math.ceil(L) + 3;
    }
    const r = c; T.forEach(p => vert(p[0], Y1, p[1], 0, 1, 0, 0, s, Y1, delay, Y0));
    for (const f of THREE.ShapeUtils.triangulateShape(T.map(p => new THREE.Vector2(p[0], p[1])), [])) idx.push(r + f[0], r + f[1], r + f[2]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('aD', new THREE.Float32BufferAttribute(dat, 4)); geo.setAttribute('aB', new THREE.Float32BufferAttribute(bas, 1)); geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: U,
    vertexShader: `
      attribute vec4 aD; attribute float aB; uniform float uGrow; varying vec3 vN; varying float vD, vY, vU; flat varying float vS, vH, vB;
      void main(){
        vN = normal; vU = aD.x; vS = aD.y; vH = aD.z; vB = aB; vY = position.y; vec3 w = position;
        float g = clamp((uGrow - aD.w) / 0.3, 0.0, 1.0); w.y *= 1.0 - pow(1.0 - g, 3.0);
        vec4 v = modelViewMatrix * vec4(w, 1.0); vD = -v.z; gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: COMMON + `
      varying vec3 vN; varying float vD, vY, vU; flat varying float vS, vH, vB;
      void main(){
        float st = floor(vS), id0 = fract(vS);
        vec3 col = vec3(0.046, 0.042, 0.042);
        if (vN.y < 0.5) {
          col = st == 2.0 ? vec3(0.070, 0.054, 0.046) : vec3(0.036, 0.036, 0.044);        // stone or glass
          col *= 0.72 + 0.5 * id0;
          float up = smoothstep(0.0, 44.0, vY);
          col += FLAME * (st == 1.0 || st == 6.0 ? 0.060 : 0.022) * up;                    // glass holds the sky
          col += abs(vN.x) * vec3(0.150, 0.046, 0.014) * (0.35 + 0.65 * up);                 // first light along the side walls
          if (st != 4.0) {
            vec2 cell = vec2(0.82 + 0.4 * fract(id0 * 5.1), 0.80);
            if (st == 1.0 || st == 6.0) cell = vec2(0.56, 0.80); if (st == 2.0) cell = vec2(0.92, 0.70); if (st == 3.0) cell = vec2(0.70, 0.62);
            vec2 g = vec2(vU, vY) / cell + vec2(floor(id0 * 310.0), 0.0), id = floor(g), f = fract(g);
            vec2 w = max(fwidth(g), 1e-4);
            vec2 a = smoothstep(vec2(0.16) - w, vec2(0.16) + w, f) * (1.0 - smoothstep(vec2(0.82) - w, vec2(0.82) + w, f));
            float blur = clamp(max(w.x, w.y) * 1.3 - 0.45, 0.0, 1.0);
            float mask = mix(a.x * a.y, 0.40, blur);
            float r = h21(id + floor(id0 * 971.0));
            float row = h21(vec2(id.y, floor(id0 * 77.0)));                                   // whole floors work late, most went home
            float busy = (0.05 + 0.16 * fract(id0 * 13.7)) * (0.25 + 2.6 * row * row);
            if (st == 3.0) busy = 0.34; if (st == 2.0) busy *= 1.3;
            float lit = mix(step(1.0 - busy, r), busy, smoothstep(0.75, 1.0, blur));
            float tw = 0.86 + 0.14 * sin(uTime * (0.4 + r) + r * 60.0);
            vec3 lamp = h21(id * 1.7 + id0 * 91.0) > 0.16 ? mix(SOFT, vec3(1.0, 0.80, 0.56), fract(r * 9.1)) * 0.92 : FLAME;
            float body = step(vY, vH - 0.5) * step(vB + 0.9, vY);
            col = mix(col, col * 1.7 + 0.012, mask * 0.7 * body);
            col = mix(col, lamp * tw * (0.7 + 0.3 * fract(r * 37.0)), mask * lit * body);
            col = mix(col, FLAME, mask * wake(r) * body * (1.0 - 0.5 * blur));
          }
          if (st == 6.0) {                                                                    // two X's of light, stacked
            float x = mod(vU, 20.0) / 10.0, f = fract(vY / (vH * 0.5)), ln = 0.022 + fwidth(x) * 0.8;
            float br = 1.0 - smoothstep(ln, ln * 1.8, min(abs(x - f), abs(x - 1.0 + f)));
            col = mix(col, SOFT * 0.9, br * step(vY, vH - 0.4));
          }
          if (st == 5.0) {                                                                    // the Omni's face is a screen
            float rowi = floor(vY / 0.8), on = step(0.25, fract(vY / 0.8)) * step(0.9, vY) * step(vY, vH - 0.6);
            float run = 0.5 + 0.5 * sin(vU * 0.16 - uTime * 1.3 + rowi * 0.7);
            col = mix(col, mix(FLAME, SOFT, smoothstep(0.86, 1.0, run)) * (0.25 + 0.75 * run), on * 0.9);
          }
        }
        gl_FragColor = vec4(haze(col, vD), 1.0);
      }`
  }));
  mesh.frustumCulled = false; return mesh;
}

// The lights people know Dallas by: the outlined tower, the ball, the red horse, the bridge.
function lights() {
  const g = new THREE.Group();
  for (const [set, color] of [['flame', 0xff4f18], ['soft', 0xf4f1ec]]) {
    const L = LIGHTS[set], pos = [], idx = [], m = new THREE.Matrix4(), a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion();
    for (let i = 0; i < L.length; i += 6) {                       // each light is a thin bar, so it stays a line from far away and glows up close
      a.set(L[i], L[i + 1], L[i + 2]); b.set(L[i + 3], L[i + 4], L[i + 5]);
      const len = a.distanceTo(b), bar = new THREE.BoxGeometry(.3, len, .3), base = pos.length / 3;
      q.setFromUnitVectors(up, b.clone().sub(a).normalize()); m.compose(a.clone().add(b).multiplyScalar(.5), q, new THREE.Vector3(1, 1, 1)); bar.applyMatrix4(m);
      pos.push(...bar.attributes.position.array); for (const k of bar.index.array) idx.push(base + k);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    const l = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color })); l.frustumCulled = false; g.add(l);
  }
  const ball = new THREE.IcosahedronGeometry(18 * M, 2), c = new THREE.Vector3(X(-330), 156 * M, Z(-790));
  const wire = new THREE.LineSegments(new THREE.WireframeGeometry(ball), new THREE.LineBasicMaterial({ color: 0x8a5a44 })); wire.position.copy(c);
  const dots = new THREE.Points(ball, new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `uniform float uTime; uniform vec2 uRes; varying float vT; void main(){ vT = 0.55 + 0.45 * sin(uTime * 2.2 + position.y * 3.0 + atan(position.x, position.z) * 3.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = uRes.y * 0.0042; }`,
    fragmentShader: `varying float vT; void main(){ if (length(gl_PointCoord - 0.5) > 0.5) discard; gl_FragColor = vec4(mix(vec3(1.0, 0.31, 0.09), vec3(0.96, 0.95, 0.93), vT), 1.0); }`
  })); dots.position.copy(c);
  g.add(wire, dots);
  return g;
}

// Margaret Hunt Hill Bridge: one white arch and its fan of cables.
function bridge() {
  const g = new THREE.Group(), a = [-1980, 40], b = [-1040, 620], white = new THREE.MeshBasicMaterial({ color: 0xcfc6bb });
  const at3 = (t, h) => new THREE.Vector3(X(a[1] + (b[1] - a[1]) * t), h * M, Z(a[0] + (b[0] - a[0]) * t));
  const arch = []; for (let k = 0; k <= 40; k++) { const t = k / 40, s = .33 + t * .34; arch.push(at3(s, 122 * (1 - (2 * t - 1) ** 2) + 18 * Math.min(1, 1 - Math.abs(2 * t - 1) + .0)) ); }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arch), 60, 1.1, 6), white));
  const deck = new THREE.Mesh(new THREE.BoxGeometry(6, .5, at3(0, 0).distanceTo(at3(1, 0))), new THREE.MeshBasicMaterial({ color: 0x1a1614 }));
  deck.position.copy(at3(.5, 19)); deck.lookAt(at3(1, 19)); g.add(deck);
  const cab = []; for (let k = 2; k < 39; k++) { const p = arch[k], t = .33 + (k / 40) * .34, q = at3(.5 + (t - .5) * 1.25, 19.5); cab.push(p.x, p.y, p.z, q.x, q.y, q.z); }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cab, 3));
  g.add(new THREE.LineSegments(cg, new THREE.LineBasicMaterial({ color: 0x9a8f86 })));
  for (let k = 0; k <= 12; k++) { const pier = new THREE.Mesh(new THREE.BoxGeometry(.9, 19 * M, .9), new THREE.MeshBasicMaterial({ color: 0x14110f })); pier.position.copy(at3(k / 12, 9.5)); g.add(pier); }
  NAMES.push({ label: 'Margaret Hunt Hill Bridge', p: at3(.5, 138) });
  return g;
}

// The Trinity in the foreground, wet streets behind it.
const SHORE = Z(-930);
function ground() {
  const g = new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 vW; varying float vD; void main(){ vW = position; vec4 v = modelViewMatrix * vec4(position, 1.0); vD = -v.z; gl_Position = projectionMatrix * v; }`,
    fragmentShader: COMMON + `
      varying vec3 vW; varying float vD;
      void main(){
        float water = smoothstep(${SHORE.toFixed(1)} - 1.0, ${SHORE.toFixed(1)} + 1.0, vW.z + 9.0 * sin(vW.x * 0.012));
        vec3 c = vec3(0.028, 0.026, 0.028); float a = 1.0;
        float wet = exp(-abs(vW.x) * 0.55) * smoothstep(12.0, 170.0, vD);
        c = mix(c, FLAME, wet * 0.6);
        float w = fwidth(vW.x) + 0.02;
        float dash = (1.0 - smoothstep(0.03, 0.03 + w, abs(vW.x))) * step(0.5, fract(vW.z / 2.4));
        c = mix(c, SOFT * 0.7, dash * 0.6 * (1.0 - smoothstep(30.0, 90.0, vD)));
        if (water > 0.01) {
          vec2 s = gl_FragCoord.xy / uRes * 2.0 - 1.0;
          float path = exp(-abs(s.x - uSun.x) * 2.4);
          vec2 q = vec2(vW.x * 0.30, vW.z * 1.25);
          float rip = sin(q.y + sin(q.x * 1.3 + uTime * 0.5) * 1.8 + uTime * 1.0) * sin(q.x * 2.1 - q.y * 0.6 - uTime * 0.6);
          float fl = fwidth(q.y); rip = mix(smoothstep(0.1, 0.85, rip), 0.3, clamp(fl * 0.6, 0.0, 1.0));
          vec3 wc = vec3(0.030, 0.024, 0.026) + FLAME * (0.04 + path * (0.10 + 0.62 * rip));
          c = mix(c, haze(wc, vD * 0.6), water); a = mix(1.0, 0.50 + 0.34 * rip, water);       // the skyline shows through as a reflection
        } else c = haze(c, vD);
        float k = 1.0 - smoothstep(1500.0, 2900.0, vD);
        gl_FragColor = vec4(c, a * k);
      }`
  }));
  mesh.renderOrder = 5; return mesh;
}

const ROADS = [
  [-900, 0, 1150, 0, 5], [-900, -100, 1150, -100, 3], [-900, 100, 1150, 100, 3], [-620, 580, 1150, 580, 2], [-620, 330, 1150, 330, 1], [-620, -310, 1150, -310, 1],
  [-900, 850, 1250, 850, 5], [-880, -1000, -880, 1500, 6],
  [-100, -430, -100, 850, 2], [30, -430, 30, 850, 2], [310, -430, 310, 850, 2], [730, -430, 730, 850, 2], [1010, -430, 1010, 850, 2], [-620, -430, -620, 850, 2]
];
function traffic() {
  const A = [], B = [];
  for (const [e0, n0, e1, n1, busy] of ROADS) {
    const len = Math.hypot(e1 - e0, n1 - n0);
    const add = (t, v, off, tint) => { A.push(X(n0), Z(e0), X(n1), Z(e1)); B.push(t, v / len, off, tint); };
    for (let k = 0; k < len / (small ? 60 : 34) * Math.sqrt(busy); k++) { const side = rnd() > .5 ? 1 : -1; add(rnd(), side * (11 + rnd() * 8), side * (rnd() > .5 ? .34 : .86), side); }
    for (let m = 0; m < len; m += small ? 60 : 36) for (const side of [-1, 1]) add(m / len, 0, side * 1.4, 0);
  }
  const geo = new THREE.InstancedBufferGeometry(), b = new THREE.BoxGeometry(.36, .14, .9); geo.index = b.index; geo.setAttribute('position', b.attributes.position);
  geo.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); geo.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(B), 4)); geo.instanceCount = B.length / 4;
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: U,
    vertexShader: `
      attribute vec4 aA, aB; uniform float uTime; varying float vT, vD;
      void main(){
        vec2 d = normalize(aA.zw - aA.xy), nn = vec2(-d.y, d.x), c = mix(aA.xy, aA.zw, fract(aB.x + uTime * aB.y)) + nn * aB.z;
        float far = -(modelViewMatrix * vec4(c.x, 0.0, c.y, 1.0)).z, lamp = step(abs(aB.w), 0.5);
        vec3 p = position * max(1.0, far * 0.006) * mix(vec3(1.0), vec3(0.45, 1.0, 0.18), lamp);
        vec2 q = c + nn * p.x + d * p.z; vT = aB.w;
        vec4 v = modelViewMatrix * vec4(q.x, 0.18 + p.y + lamp * 1.5, q.y, 1.0); vD = -v.z; gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: COMMON + `varying float vT, vD; void main(){ vec3 c = vT > 0.5 ? FLAME : (vT < -0.5 ? SOFT : mix(FLAME, SOFT, 0.45) * 0.8); gl_FragColor = vec4(haze(c, vD * 0.6), 1.0); }`
  }));
  mesh.frustumCulled = false; return mesh;
}

/* ---------- the flight ---------- */
// Camera stops: [progress, x, y, z, look y, look z]. Across the river, over the levee, down Main Street, into the sun.
const wide = innerWidth > innerHeight;
const FLIGHT = [[0, wide ? -30 : 24, 7, wide ? 480 : 470, wide ? 46 : 62, -120], [.3, -8, 7, 250, 24, -160], [.5, 0, 3.4, 130, 9, -180], [.8, 0, 2.6, 20, 9, -400], [1, 0, 2.6, -70, 30, -700]];
const LIFT = [[0, -30, 9, 420, 40, -120], [1, -34, 16, 560, 62, -120]];
function sample(path, p) {
  let i = 0; while (i < path.length - 2 && p > path[i + 1][0]) i++;
  const a = path[i], b = path[i + 1], t = clamp((p - a[0]) / (b[0] - a[0]));
  const pre = path[Math.max(0, i - 1)], post = path[Math.min(path.length - 1, i + 2)];
  return [1, 2, 3, 4, 5].map(k => {
    const v0 = pre[k], v1 = a[k], v2 = b[k], v3 = post[k];
    return .5 * (2 * v1 + (v2 - v0) * t + (2 * v0 - 5 * v1 + 4 * v2 - v3) * t * t + (3 * v1 - v0 - 3 * v2 + v3) * t ** 3);
  });
}

const hero = document.getElementById('top'), end = document.getElementById('get');
const stages = [...document.querySelectorAll('.stage')];
const front = document.getElementById('front'), line = document.getElementById('line'), h1 = document.getElementById('h1'), intro = document.getElementById('intro'), tag = document.getElementById('tag'), hint = document.getElementById('hint');

let renderer;
try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' }); }
catch { document.documentElement.classList.add('no-gl'); }

if (renderer) {
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 1.75));
  renderer.setClearColor(0, 0);
  const canvas = renderer.domElement; canvas.setAttribute('aria-hidden', 'true');
  const city = new THREE.Group(); city.add(buildings(), lights(), bridge());
  const mirror = city.clone(); mirror.scale.y = -1;
  const scene = new THREE.Scene(); scene.add(mirror, ground(), city, traffic());
  const cam = new THREE.PerspectiveCamera(30, 1, .5, 4000), sun = new THREE.Vector3(), v = new THREE.Vector3();
  let host = null, p = 0, mx = 0, my = 0, tx = 0, ty = 0, W = 0, H = 0, t0 = performance.now(), last = t0, px = -1, py = -1, on = 0, pulse = -9, shown = null, dpr = 1;

  const where = e => { const r = stages[0].getBoundingClientRect(); px = e.clientX - r.left; py = e.clientY - r.top; on = 1; };
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5; } where(e); }, { passive: true });
  addEventListener('pointerdown', e => {
    if (e.target.closest('a,button,input,textarea,header') || !e.target.closest('.stage')) return;
    where(e); pulse = performance.now(); U.uPulse.value.set(px * dpr, (H - py) * dpr, 0, 1); hint?.classList.add('gone');
  }, { passive: true });
  document.addEventListener('pointerleave', () => { on = 0; });

  const progress = el => { const r = el.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); };
  const visible = el => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };

  function mount(stage) {
    if (host !== stage) { stage.querySelector('.gl').append(canvas); host = stage; W = 0; }
    const w = stage.clientWidth, h = stage.clientHeight;
    if (w !== W || h !== H) {
      W = w; H = h; renderer.setSize(w, h); cam.aspect = w / h;
      renderer.getDrawingBufferSize(U.uRes.value); dpr = U.uRes.value.x / w;
    }
  }

  // Point at a tower and it tells you its name.
  function label(q) {
    let best = null, bd = 64;
    if (on && q < .12 && host === stages[0]) for (const n of NAMES) {
      v.copy(n.p).project(cam); if (v.z > 1) continue;
      const x = (v.x * .5 + .5) * W, y = (-v.y * .5 + .5) * H, base = v.clone().set(n.p.x, 0, n.p.z).project(cam), yb = (-base.y * .5 + .5) * H;
      const d = Math.abs(px - x) + Math.max(0, y - py, py - yb) * .6;
      if (d < bd) { bd = d; best = n; n.x = x; n.y = y; }
    }
    if (!tag) return;
    if (best) { if (shown !== best) { tag.textContent = best.label; shown = best; hint?.classList.add('gone'); } tag.style.transform = `translate(${best.x}px,${best.y}px) translate(-50%,-150%)`; tag.classList.add('on'); }
    else { tag.classList.remove('on'); shown = null; }
  }

  function draw(now) {
    const inHero = visible(hero), inEnd = !inHero && visible(end);
    if (!inHero && !inEnd) return;
    mount(inHero ? stages[0] : stages[1]);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    let q;
    if (inHero) { const target = reduce ? 0 : progress(hero); p += (target - p) * (reduce ? 1 : 1 - Math.exp(-dt * 9)); if (Math.abs(target - p) < .0002) p = target; q = p; }
    else { const r = end.getBoundingClientRect(); q = reduce ? 1 : clamp(1 - (r.bottom - innerHeight) / innerHeight); }
    mx += (tx - mx) * .05; my += (ty - my) * .05;
    const [cx, y, z, ly, lz] = sample(inHero ? FLIGHT : LIFT, q), x = inHero ? FLIGHT[0][1] * (1 - smooth(0, .47, q)) : cx, sway = inHero ? 1 - smooth(.2, .45, q) : 1;
    const fov = inHero ? (W < H ? 37 : 22) + (W < H ? 19 : 22) * smooth(.18, .5, q) : (W < H ? 37 : 22);
    if (fov !== cam.fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.position.set(x + mx * 46 * sway, y - my * 4 * sway, z); cam.lookAt(x + mx * 10 * sway, ly, lz); cam.updateMatrixWorld();
    U.uTime.value = reduce ? 0 : (now - t0) / 1000;
    if (!reduce) U.uGrow.value = clamp((now - t0 - 150) / 2300);
    U.uPtr.value.set(px * dpr, (H - py) * dpr, on && inHero ? 1 : 0);
    const age = (now - pulse) / 1000; U.uPulse.value.z = age * .55; U.uPulse.value.w = age < 2.6 ? 1 - smooth(1.6, 2.6, age) : 0;

    sun.set(cam.position.x, cam.position.y + 330, cam.position.z - 3400).project(cam);
    U.uSun.value.set(sun.x, sun.y);
    const sx = (sun.x * .5 + .5) * W, sy = (-sun.y * .5 + .5) * H;
    host.style.setProperty('--sx', sx + 'px'); host.style.setProperty('--sy', sy + 'px');

    if (inHero && !reduce) {
      const out = smooth(.06, .3, q);
      h1.style.transform = `translateY(${-out * 85}vh)`;
      intro.style.opacity = 1 - smooth(.03, .15, q); intro.style.visibility = q > .15 ? 'hidden' : '';
      if (hint) hint.style.opacity = 1 - smooth(.01, .06, q);
      line.style.opacity = smooth(.32, .42, q) * (1 - smooth(.6, .7, q)); line.style.transform = `translateY(${(1 - smooth(.32, .46, q)) * 40}px)`;
      const k = smooth(.76, .97, q);
      front.style.clipPath = `circle(${k * k * 1.15 * Math.hypot(W, H)}px at ${sx}px ${sy}px)`;
    }
    label(inHero ? q : 1);
    renderer.render(scene, cam);
  }
  if (reduce) { const once = () => draw(performance.now()); once(); addEventListener('scroll', once, { passive: true }); addEventListener('resize', once); }
  else renderer.setAnimationLoop(draw);
}
