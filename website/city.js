// The InternSync city is downtown Chicago: every building stands where it really stands.
// Looking due west down Jackson Boulevard, with Willis Tower on the right. 1 unit = 5 metres, x = north, -z = west.
import * as THREE from './vendor/three.module.min.js';
import CHICAGO from './chicago.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const small = Math.min(innerWidth, innerHeight) < 600;

// Same city on every visit.
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

const U = {
  uTime: { value: 0 }, uGrow: { value: reduce ? 1 : 0 },
  uSun: { value: new THREE.Vector2(0, 0) }, uRes: { value: new THREE.Vector2(1, 1) }
};

// Colours are written straight to the screen, so they match the CSS exactly.
const COMMON = `
  uniform vec2 uSun, uRes; uniform float uTime;
  const vec3 FLAME = vec3(1.0, 0.310, 0.094);
  const vec3 SOFT = vec3(0.957, 0.945, 0.925);
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  vec3 haze(vec3 c, float d){
    vec2 s = gl_FragCoord.xy / uRes * 2.0 - 1.0; s.x *= uRes.x / uRes.y;
    vec2 q = uSun; q.x *= uRes.x / uRes.y;
    float g = exp(-length((s - q) * vec2(0.75, 1.0)) * 1.25);
    vec3 far = mix(vec3(0.045, 0.036, 0.034), FLAME * 0.74, g);
    float f = 1.0 - exp(-pow(d * 0.00175, 2.0));
    return mix(c, far, clamp(f, 0.0, 0.94));
  }`;

function buildings() {
  const pos = [], nor = [], dat = [], idx = [], D = CHICAGO, M = .2;
  let n = 0;
  const vert = (x, y, z, nx, ny, nz, u, s, h, delay) => { pos.push(x, y, z); nor.push(nx, ny, nz); dat.push(u, s, h, delay); return n++; };
  for (let i = 0; i < D.length;) {
    const y0 = D[i] * M, y1 = D[i + 1] * M, t = D[i + 2] / 100, win = D[i + 3], k = D[i + 4]; i += 5;
    const P = []; let e = 0, nn = 0;
    for (let j = 0; j < k; j++, i += 2) { e += D[i]; nn += D[i + 1]; P.push([nn * .5 * M, -e * .5 * M]); }  // [x, z], z flipped below
    let cx = 0, cz = 0; for (const p of P) { p[1] = -p[1]; cx += p[0] / k; cz += p[1] / k; }
    const st = Math.max(0, win - 1), s = win ? st + rnd() * .98 + .01 : -1, delay = rnd() * .4 + clamp((190 - cz) / 1400, 0, .3);
    const top = P.map(([x, z]) => [cx + (x - cx) * t, cz + (z - cz) * t]);
    const es = P.map(p => p[1]), e0 = Math.min(...es), e1 = Math.max(...es), Y = P.map(p => st === 5 ? y1 - (y1 - y0) * (p[1] - e0) / (e1 - e0) * .96 : y1);  // the diamond roof slopes to the lake
    let u = 0;
    for (let j = 0; j < k; j++) {
      const a = P[j], b = P[(j + 1) % k], A = top[j], B = top[(j + 1) % k], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
      const W = st === 3 ? 10 : L; if (st === 3) u = j * 20;
      const nx = -dz / L, nz = dx / L, v = vert(a[0], y0, a[1], nx, 0, nz, u, s, y1, delay);
      vert(b[0], y0, b[1], nx, 0, nz, u + W, s, y1, delay); vert(B[0], Y[(j + 1) % k], B[1], nx, 0, nz, u + W, s, y1, delay); vert(A[0], Y[j], A[1], nx, 0, nz, u, s, y1, delay);
      idx.push(v, v + 1, v + 2, v, v + 2, v + 3); u += Math.ceil(L) + 3;
    }
    const r = n; top.forEach((p, j) => vert(p[0], Y[j], p[1], 0, 1, 0, 0, s, y1, delay));
    for (const f of THREE.ShapeUtils.triangulateShape(top.map(p => new THREE.Vector2(p[0], p[1])), [])) idx.push(r + f[0], r + f[1], r + f[2]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('aD', new THREE.Float32BufferAttribute(dat, 4)); geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: U,
    vertexShader: `
      attribute vec4 aD; uniform float uGrow; varying vec3 vN; varying float vD, vY, vU; flat varying float vS, vH;
      void main(){
        vN = normal; vU = aD.x; vS = aD.y; vH = aD.z; vY = position.y; vec3 w = position;
        float g = clamp((uGrow - aD.w) / 0.3, 0.0, 1.0); w.y *= 1.0 - pow(1.0 - g, 3.0);
        vec4 v = viewMatrix * vec4(w, 1.0); vD = -v.z; gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: COMMON + `
      varying vec3 vN; varying float vD, vY, vU; flat varying float vS, vH;
      void main(){
        vec3 col = vec3(0.034, 0.032, 0.034);
        if (vN.y > 0.5) { col = vec3(0.060, 0.054, 0.054); if (vS > 5.0 && vS < 6.0) col = mix(vec3(0.15, 0.12, 0.11), SOFT * 0.72, step(0.8, fract(vY * 0.5))); }
        else {
          float st = floor(max(vS, 0.0)), tone = fract(vS * 23.7);
          col = st > 0.5 ? col : mix(col, mix(vec3(0.085, 0.066, 0.056), vec3(0.052, 0.050, 0.058), step(0.5, fract(vS * 41.0))), tone);   // stone or glass
          col += FLAME * 0.035 * tone * smoothstep(8.0, 60.0, vY);                    // glass picks up the sky
          col += abs(vN.x) * vec3(0.12, 0.034, 0.010) * smoothstep(0.0, 46.0, vY);   // last light on the side walls
          if (vS >= 0.0) {
            vec2 cell = vec2(0.80 + 0.5 * fract(vS * 5.1), 0.84);
            if (st == 1.0) cell = vec2(0.50, 0.84); if (st == 2.0) cell = vec2(0.42, 0.90); if (st == 4.0) cell = vec2(1.1, 0.62);
            vec2 g = vec2(vU, vY) / cell + vec2(floor(vS * 310.0), 0.0), id = floor(g), f = fract(g);
            vec2 w = max(fwidth(g), 1e-4);
            vec2 a = smoothstep(vec2(0.2) - w, vec2(0.2) + w, f) * (1.0 - smoothstep(vec2(0.78) - w, vec2(0.78) + w, f));
            float blur = clamp(max(w.x, w.y) * 1.3 - 0.45, 0.0, 1.0);
            float mask = mix(a.x * a.y, 0.34, blur);
            float r = h21(id + floor(vS * 971.0));
            float busy = 0.13 + 0.27 * fract(vS * 13.7);
            if (st == 1.0) busy *= 0.8;
            float lit = mix(step(1.0 - busy, r), busy, smoothstep(0.75, 1.0, blur));
            float tw = 0.82 + 0.18 * sin(uTime * (0.4 + r) + r * 60.0);
            vec3 lamp = h21(id * 1.7 + vS * 91.0) > 0.40 ? SOFT * 0.92 : FLAME;
            float near = 1.0 - smoothstep(0.012, 0.05, max(w.x, w.y));     // blinds and frames, only up close
            lamp *= 1.0 - near * (0.55 * (1.0 - smoothstep(0.012, 0.03, abs(f.x - 0.49))) + 0.38 * step(0.78 - 0.45 * fract(r * 57.0), f.y));
            float top = step(vY, vH - 0.5) * step(0.9, vY);
            col = mix(col, vec3(0.075, 0.070, 0.072), mask * 0.8 * top);
            col = mix(col, lamp * tw * (0.72 + 0.28 * fract(r * 37.0)), mask * lit * top);
          }
          float aa = clamp(1.0 - fwidth(vY) * 0.5, 0.25, 1.0);
          if (st == 1.0) {                                         // Willis: the black louvre bands
            float m = vY * 5.0, bd = step(118.0, m) * step(m, 128.0) + step(260.0, m) * step(m, 269.0) + step(356.0, m) * step(m, 365.0) + step(424.0, m);
            col = mix(col, vec3(0.018), bd);
          }
          if (st == 2.0) col = mix(col, vec3(0.23, 0.185, 0.165), 0.75 * step(0.5, fract(vU / 0.84)) * aa);   // Aon: white stone piers
          if (st == 3.0) {                                         // Hancock: the X braces
            float x = mod(vU, 20.0) / 10.0, t = vY / 13.4, f = fract(t), ln = 0.028 + fwidth(x) * 0.7;
            float br = 1.0 - smoothstep(ln, ln * 1.7, min(min(abs(x - f), abs(x - 1.0 + f)), min(min(x, 1.0 - x), min(f, 1.0 - f) * 1.2)));
            col = mix(col, vec3(0.30, 0.20, 0.16), br);
            if (vY > 66.6) col = SOFT * 0.95;                      // the lit band at the top
          }
          if (st == 4.0) col = mix(col, vY < 12.0 ? vec3(0.025) : vec3(0.21, 0.165, 0.145), step(0.62, fract(vY / 0.62)) * aa * 0.8);  // Marina City balconies
          if (st == 6.0) col = SOFT * (0.62 + 0.38 * step(0.35, fract(vU * 0.5)));                                // 311 South Wacker's crown
        }
        gl_FragColor = vec4(haze(col, vD), 1.0);
      }`
  }));
  mesh.frustumCulled = false; return mesh;
}

// Lake Michigan, the Chicago River and wet asphalt.
function ground() {
  const g = new THREE.PlaneGeometry(2600, 2600).rotateX(-Math.PI / 2).translate(0, 0, -500);
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `varying vec3 vW; varying float vD; void main(){ vW = position; vec4 v = viewMatrix * vec4(position, 1.0); vD = -v.z; gl_Position = projectionMatrix * v; }`,
    fragmentShader: COMMON + `
      varying vec3 vW; varying float vD;
      void main(){
        float e = vW.z * 5.0, n = vW.x * 5.0;
        float shore = 648.0 + 265.0 * smoothstep(380.0, 760.0, n);
        float mid = e < -300.0 ? mix(1030.0, 1010.0, (e + 900.0) / 600.0) : (e < 0.0 ? mix(1010.0, 1160.0, (e + 300.0) / 300.0) : mix(1160.0, 1120.0, e / 920.0));
        float fork = -1112.0 + max(0.0, -n - 100.0) * 0.22;
        float water = max(step(shore, e), max(step(abs(n - mid), 34.0) * step(-1120.0, e), step(abs(e - fork), 30.0) * step(n, 1040.0)));
        vec3 c = vec3(0.030, 0.028, 0.030);
        float wet = exp(-abs(vW.x) * 0.62) * smoothstep(12.0, 170.0, vD);
        c = mix(c, FLAME, wet * 0.6 * (1.0 - water));
        float w = fwidth(vW.x) + 0.02;
        float dash = (1.0 - smoothstep(0.03, 0.03 + w, abs(vW.x))) * step(0.5, fract(vW.z / 2.4)) * (1.0 - water);
        c = mix(c, SOFT * 0.7, dash * 0.6 * (1.0 - smoothstep(30.0, 90.0, vD)));
        if (water > 0.5) {                                          // the sun's path on the water
          vec2 s = gl_FragCoord.xy / uRes * 2.0 - 1.0;
          float col = exp(-abs(s.x - uSun.x) * 2.6);
          vec2 q = vec2(vW.x * 0.35, vW.z * 1.5);
          float rip = sin(q.y + sin(q.x * 1.3 + uTime * 0.5) * 1.8 + uTime * 1.1) * sin(q.x * 2.1 - q.y * 0.6 - uTime * 0.7);
          float fl = fwidth(q.y); rip = mix(smoothstep(0.1, 0.85, rip), 0.3, clamp(fl * 0.6, 0.0, 1.0));
          c = vec3(0.034, 0.028, 0.030) + FLAME * (0.05 + col * (0.16 + 0.75 * rip));
        }
        float k = 1.0 - smoothstep(700.0, 1500.0, vD);              // melts into the sky
        gl_FragColor = vec4(haze(c, vD) * k, k);
      }`
  }));
}

// Real streets, [east, north, east, north] in metres from Jackson and Michigan.
const ROADS = [
  [610, 0, -2000, 0, 5], [610, 282, -1090, 282, 2], [0, 140, -1090, 140, 1], [0, 425, -1090, 425, 1], [300, 700, -1090, 700, 2], [0, 560, -1090, 560, 1], [0, 840, -1090, 840, 1],
  [4, -1000, 4, 2200, 4], [308, -900, 308, 1500, 3], [-276, -900, -276, 1900, 2], [-410, -500, -410, 1900, 1], [-534, -900, -534, 1900, 1], [-784, -500, -784, 1900, 1], [-902, -500, -902, 1900, 1], [-1032, -500, -1032, 900, 2],
  [520, -1000, 594, 0, 5], [594, 0, 640, 330, 3], [640, 330, 856, 690, 3], [856, 690, 900, 1200, 3]
];
function traffic() {
  const A = [], B = [];
  for (const [e0, n0, e1, n1, busy] of ROADS) {
    const len = Math.hypot(e1 - e0, n1 - n0);
    const add = (t, v, off, tint) => { A.push(n0 / 5, e0 / 5, n1 / 5, e1 / 5); B.push(t, v / len, off, tint); };
    for (let k = 0; k < len / (small ? 60 : 34) * Math.sqrt(busy); k++) { const side = rnd() > .5 ? 1 : -1; add(rnd(), side * (11 + rnd() * 8), side * (rnd() > .5 ? .34 : .86), side); }
    for (let m = 0; m < len; m += small ? 60 : 36) for (const side of [-1, 1]) add(m / len, 0, side * 1.4, 0);
  }
  const geo = new THREE.InstancedBufferGeometry(), box = new THREE.BoxGeometry(.36, .14, .9); geo.index = box.index; geo.setAttribute('position', box.attributes.position);
  geo.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); geo.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(B), 4)); geo.instanceCount = B.length / 4;
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: U,
    vertexShader: `
      attribute vec4 aA, aB; uniform float uTime; varying float vT, vD;
      void main(){
        vec2 d = normalize(aA.zw - aA.xy), nn = vec2(-d.y, d.x), c = mix(aA.xy, aA.zw, fract(aB.x + uTime * aB.y)) + nn * aB.z;
        float far = -(viewMatrix * vec4(c.x, 0.0, c.y, 1.0)).z, lamp = step(abs(aB.w), 0.5);
        vec3 p = position * max(1.0, far * 0.0085) * mix(vec3(1.0), vec3(0.45, 1.0, 0.18), lamp);
        vec2 q = c + nn * p.x + d * p.z; vT = aB.w;
        vec4 v = viewMatrix * vec4(q.x, 0.18 + p.y + lamp * 1.5, q.y, 1.0); vD = -v.z; gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: COMMON + `varying float vT, vD; void main(){ vec3 c = vT > 0.5 ? FLAME : (vT < -0.5 ? SOFT : mix(FLAME, SOFT, 0.45) * 0.8); gl_FragColor = vec4(haze(c, vD * 0.7), 1.0); }`
  }));
  mesh.frustumCulled = false; return mesh;
}

// Camera stops: [progress, x, y, z, look y, look z]. Over the lake, across Grant Park, down Jackson, past Willis Tower, into the sun.
const wide = innerWidth > innerHeight;   // a wide screen has room for the skyline from Willis to Aon
const FLIGHT = [[0, wide ? 212 : 46, 33, wide ? 425 : 238, wide ? 92 : 80, -120], [.3, 24, 26, 120, 38, -150], [.5, 0, 9, 16, 14, -170], [.8, 0, 6, -120, 13, -400], [1, 0, 6, -216, 34, -700]];
const LIFT = [[0, 150, 24, 330, 50, -120], [1, 222, 34, 440, 74, -120]];
function sample(path, p) {
  let i = 0; while (i < path.length - 2 && p > path[i + 1][0]) i++;
  const a = path[i], b = path[i + 1], t = clamp((p - a[0]) / (b[0] - a[0]));
  const pre = path[Math.max(0, i - 1)], post = path[Math.min(path.length - 1, i + 2)];
  return [1, 2, 3, 4, 5].map(k => { // Catmull-Rom, so the dive never jerks between stops
    const v0 = pre[k], v1 = a[k], v2 = b[k], v3 = post[k];
    return .5 * (2 * v1 + (v2 - v0) * t + (2 * v0 - 5 * v1 + 4 * v2 - v3) * t * t + (3 * v1 - v0 - 3 * v2 + v3) * t ** 3);
  });
}

const hero = document.getElementById('top'), end = document.getElementById('get');
const stages = [...document.querySelectorAll('.stage')];
const front = document.getElementById('front'), line = document.getElementById('line'), h1 = document.getElementById('h1'), intro = document.getElementById('intro');

let renderer;
try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' }); }
catch { document.documentElement.classList.add('no-gl'); }

if (renderer) {
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 1.75));
  renderer.setClearColor(0, 0);
  const canvas = renderer.domElement; canvas.setAttribute('aria-hidden', 'true');
  const scene = new THREE.Scene(); scene.add(ground(), buildings(), traffic());
  const cam = new THREE.PerspectiveCamera(38, 1, .25, 2000), sun = new THREE.Vector3();
  let host = null, p = 0, mx = 0, my = 0, tx = 0, ty = 0, W = 0, H = 0, t0 = performance.now(), last = t0;

  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5; } }, { passive: true });

  const progress = el => { const r = el.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); };
  const visible = el => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };

  function mount(stage) {
    if (host !== stage) { stage.querySelector('.gl').append(canvas); host = stage; W = 0; }
    const w = stage.clientWidth, h = stage.clientHeight;
    if (w !== W || h !== H) {
      W = w; H = h; renderer.setSize(w, h); cam.aspect = w / h; cam.fov = w < h ? 54 : 38; cam.updateProjectionMatrix();
      renderer.getDrawingBufferSize(U.uRes.value);
    }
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
    cam.position.set(x + mx * 22 * sway, y - my * 5 * sway, z); cam.lookAt(x + mx * 4 * sway, ly + (H > W && inHero ? 17 * (1 - smooth(0, .3, q)) : 0), lz); cam.updateMatrixWorld();
    U.uTime.value = reduce ? 0 : (now - t0) / 1000;
    if (!reduce) U.uGrow.value = clamp((now - t0 - 150) / 2300);

    // The sun is far beyond the west end of Jackson, so the real camera decides where it sits.
    sun.set(cam.position.x, cam.position.y + 300, cam.position.z - 2600).project(cam);
    U.uSun.value.set(sun.x, sun.y);
    const sx = (sun.x * .5 + .5) * W, sy = (-sun.y * .5 + .5) * H;
    host.style.setProperty('--sx', sx + 'px'); host.style.setProperty('--sy', sy + 'px');

    if (inHero && !reduce) {
      const out = smooth(.06, .3, q);
      h1.style.transform = `translateY(${-out * 85}vh)`;
      intro.style.opacity = 1 - smooth(.03, .15, q); intro.style.visibility = q > .15 ? 'hidden' : '';
      line.style.opacity = smooth(.32, .42, q) * (1 - smooth(.6, .7, q)); line.style.transform = `translateY(${(1 - smooth(.32, .46, q)) * 40}px)`;
      const k = smooth(.76, .97, q); // the sun takes over the screen
      front.style.clipPath = `circle(${k * k * 1.15 * Math.hypot(W, H)}px at ${sx}px ${sy}px)`;
    }
    renderer.render(scene, cam);
  }
  if (reduce) { const once = () => draw(performance.now()); once(); addEventListener('scroll', once, { passive: true }); addEventListener('resize', once); }
  else renderer.setAnimationLoop(draw);
}
