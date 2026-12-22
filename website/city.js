// The InternSync city: one procedural skyline, used at the top and the bottom of the page.
import * as THREE from './vendor/three.module.min.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const small = Math.min(innerWidth, innerHeight) < 600;

// Same city on every visit.
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

const AVENUE = 8, PITCH = 13, Z0 = 34, Z1 = -340;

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
    float f = 1.0 - exp(-pow(d * 0.0041, 2.1));
    return mix(c, far, clamp(f, 0.0, 0.94));
  }`;

function buildings() {
  const items = [];
  const add = (x, z, w, d, y, h, s) => items.push([x, y, z, w, h, d, s]);
  for (let z = Z0; z > Z1; z -= PITCH) {
    for (let c = 0; c < (small ? 9 : 14); c++) for (const side of [-1, 1]) {
      const w = 7 + rnd() * 3.4, d = 7 + rnd() * 3.4, s = rnd();
      const x = side * (AVENUE + 5 + c * PITCH);
      const town = Math.exp(-(((z + 125) / 85) ** 2) - ((x / 74) ** 2));
      let h = 5 + rnd() * 12 + town * (12 + 62 * rnd() ** 1.7);
      if (c === 0) h = Math.min(h, 44);
      if (h > 26 && rnd() > .35) {               // stepped tower
        const h1 = h * (.5 + rnd() * .2), k = .62 + rnd() * .16;
        add(x, z, w, d, 0, h1, s); add(x, z, w * k, d * k, h1, h - h1, s);
        if (rnd() > .45) add(x, z, .35, .35, h, 5 + rnd() * 9, -1);
      } else if (rnd() > .72) {                  // two buildings on one lot
        add(x - w * .26, z, w * .46, d, 0, h, s); add(x + w * .26, z, w * .46, d, 0, h * (.55 + rnd() * .3), rnd());
      } else add(x, z, w, d, 0, h, s);
    }
  }
  const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `
      attribute float aSeed; uniform float uGrow; varying vec3 vL, vN; varying float vD, vY; flat varying float vS, vH;
      void main(){
        vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vL = position * sc; vN = normal; vS = aSeed; vH = sc.y;
        vec4 w = instanceMatrix * vec4(position, 1.0); vY = w.y;
        float delay = fract(aSeed * 7.3) * 0.45 + clamp(-w.z / 700.0, 0.0, 0.3);
        float g = clamp((uGrow - delay) / 0.4, 0.0, 1.0); g = 1.0 - pow(1.0 - g, 3.0);
        w.y *= g;
        vec4 v = viewMatrix * w; vD = -v.z; gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: COMMON + `
      varying vec3 vL, vN; varying float vD, vY; flat varying float vS, vH;
      void main(){
        vec3 col = vec3(0.034, 0.032, 0.034);
        float side = step(0.5, abs(vN.x));
        if (vN.y > 0.5) { col = vec3(0.062, 0.056, 0.056); }
        else {
          col += side * vec3(0.12, 0.034, 0.010) * smoothstep(0.0, 46.0, vY);      // last light on the side walls
          if (vS >= 0.0) {
            vec2 p = vec2(side > 0.5 ? vL.z : vL.x, vY), cell = vec2(0.95, 1.45);
            vec2 g = p / cell + vec2(vS * 31.0, 0.0), id = floor(g), f = fract(g);
            vec2 w = max(fwidth(g), 1e-4);
            vec2 a = smoothstep(vec2(0.2) - w, vec2(0.2) + w, f) * (1.0 - smoothstep(vec2(0.78) - w, vec2(0.78) + w, f));
            float mask = mix(a.x * a.y, 0.34, clamp(max(w.x, w.y) * 1.4 - 0.35, 0.0, 1.0));
            float r = h21(id + floor(vS * 971.0) + side * 17.0);
            float busy = 0.17 + 0.27 * fract(vS * 13.7);
            float lit = step(1.0 - busy, r);
            float tw = 0.82 + 0.18 * sin(uTime * (0.4 + r) + r * 60.0);
            vec3 lamp = h21(id * 1.7 + vS * 91.0) > 0.42 ? SOFT * 0.92 : FLAME;
            float top = step(vL.y, vH - 0.9) * step(1.6, vY);
            col = mix(col, vec3(0.075, 0.070, 0.072), mask * 0.8 * top);
            col = mix(col, lamp * tw * (0.72 + 0.28 * fract(r * 37.0)), mask * lit * top);
          }
        }
        gl_FragColor = vec4(haze(col, vD), 1.0);
      }`
  });
  const mesh = new THREE.InstancedMesh(geo, mat, items.length), m = new THREE.Matrix4(), q = new THREE.Quaternion();
  const seeds = new Float32Array(items.length);
  items.forEach(([x, y, z, w, h, d, s], i) => { m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(w, h, d)); mesh.setMatrixAt(i, m); seeds[i] = s; });
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
  mesh.frustumCulled = false; return mesh;
}

function ground() {
  const g = new THREE.PlaneGeometry(1600, 1100).rotateX(-Math.PI / 2).translate(0, 0, -320);
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `varying vec3 vW; varying float vD; void main(){ vW = position; vec4 v = viewMatrix * vec4(position, 1.0); vD = -v.z; gl_Position = projectionMatrix * v; }`,
    fragmentShader: COMMON + `
      varying vec3 vW; varying float vD;
      void main(){
        vec3 c = vec3(0.030, 0.028, 0.030);
        float wet = exp(-abs(vW.x) * 0.26) * smoothstep(20.0, 190.0, vD);
        c = mix(c, FLAME, wet * 0.62);
        float w = fwidth(vW.x) + 0.05;
        float dash = (1.0 - smoothstep(0.10, 0.10 + w, abs(vW.x))) * step(0.5, fract(vW.z / 7.0));
        c = mix(c, SOFT * 0.7, dash * 0.6 * (1.0 - smoothstep(60.0, 140.0, vD)));
        gl_FragColor = vec4(haze(c, vD), 1.0);
      }`
  }));
}

function traffic() {
  const n = small ? 90 : 170, geo = new THREE.BoxGeometry(.34, .16, 1.15), mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `
      attribute vec4 aCar; uniform float uTime; varying float vDir, vD;
      void main(){
        float dir = aCar.x < 0.0 ? 1.0 : -1.0, span = 380.0;
        float z = mod(aCar.y * span + uTime * aCar.z * dir, span);
        vDir = dir;
        vec4 v = viewMatrix * vec4(position + vec3(aCar.x, 0.5, z - 345.0), 1.0); vD = -v.z; gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: COMMON + `varying float vDir, vD; void main(){ gl_FragColor = vec4(haze(vDir > 0.0 ? SOFT : FLAME, vD * 0.7), 1.0); }`
  }), n), cars = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) cars.set([(rnd() > .5 ? 1 : -1) * (rnd() > .5 ? 1.7 : 4.2), rnd(), 7 + rnd() * 9, 0], i * 4);
  geo.setAttribute('aCar', new THREE.InstancedBufferAttribute(cars, 4));
  mesh.frustumCulled = false; return mesh;
}

// Camera stops: [progress, x, y, z, look y, look z]
const FLIGHT = [[0, 48, 114, 65, -120], [.3, 38, 72, 38, -140], [.58, 11, 16, 17, -170], [.8, 5.5, -130, 16, -420], [1, 5, -322, 40, -700]];
const LIFT = [[0, 26, 84, 40, -120], [1, 46, 112, 62, -120]];
function sample(path, p) {
  let i = 0; while (i < path.length - 2 && p > path[i + 1][0]) i++;
  const a = path[i], b = path[i + 1], t = clamp((p - a[0]) / (b[0] - a[0]));
  const pre = path[Math.max(0, i - 1)], post = path[Math.min(path.length - 1, i + 2)];
  return [1, 2, 3, 4].map(k => { // Catmull-Rom, so the dive never jerks between stops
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
  const cam = new THREE.PerspectiveCamera(38, 1, .5, 1400), sun = new THREE.Vector3();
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
    const [y, z, ly, lz] = sample(inHero ? FLIGHT : LIFT, q), sway = inHero ? 1 - smooth(.4, .75, q) : 1;
    cam.position.set(mx * 16 * sway, y - my * 5 * sway, z); cam.lookAt(mx * 3 * sway, ly + (H > W && inHero ? 17 * (1 - smooth(0, .3, q)) : 0), lz); cam.updateMatrixWorld();
    U.uTime.value = reduce ? 0 : (now - t0) / 1000;
    if (!reduce) U.uGrow.value = clamp((now - t0 - 150) / 2300);

    // The sun is far beyond the end of the avenue, so the real camera decides where it sits.
    sun.set(cam.position.x * .9, cam.position.y + 300, cam.position.z - 2600).project(cam);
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
