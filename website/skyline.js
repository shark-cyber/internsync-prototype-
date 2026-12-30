// The skyline is a photograph: Dallas at dusk by Carol M. Highsmith, Library of Congress, public domain.
// The headline sits behind the towers. Scrolling pushes in on the city and the headline sets behind it.
const $ = id => document.getElementById(id), reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hero = $('top'), city = $('city'), h1 = $('h1'), intro = $('intro'), line = $('line'), front = $('front'), end = $('get'), city2 = $('city2'), word = $('word');
let p = 0, e = 0, mx = 0, tx = 0, last = performance.now();
addEventListener('pointermove', ev => { if (ev.pointerType === 'mouse') tx = ev.clientX / innerWidth - .5; }, { passive: true });
function tick(now) {
  const k = 1 - Math.exp(-Math.min(.05, (now - last) / 1000) * 10); last = now;
  const r = hero.getBoundingClientRect(), er = end.getBoundingClientRect();
  p += (clamp(-r.top / Math.max(1, r.height - innerHeight)) - p) * k; mx += (tx - mx) * .06;
  if (r.bottom > 0) {
    const z = 1 + 1.25 * p * p + .25 * p;
    city.style.transform = `translate3d(${mx * -14 + p * innerWidth * (innerWidth > 760 ? .16 : 0)}px,${-p * 26}svh,0) scale(${z})`;
    h1.style.transform = `translate3d(${mx * 10}px,${smooth(0, .5, p) * 62}svh,0)`; h1.style.opacity = 1 - smooth(.24, .36, p);
    intro.style.opacity = 1 - smooth(.03, .14, p); intro.style.visibility = p > .14 ? 'hidden' : '';
    line.style.opacity = smooth(.36, .48, p) * (1 - smooth(.7, .78, p)); line.style.transform = `translateY(${(1 - smooth(.36, .52, p)) * 40}px)`;
    const o = smooth(.76, .98, p), b = $('ball').getBoundingClientRect(), s = hero.firstElementChild.getBoundingClientRect();
    front.style.clipPath = `circle(${o * o * 1.2 * Math.hypot(innerWidth, innerHeight)}px at ${b.left - s.left}px ${b.top - s.top}px)`;
  }
  if (er.top < innerHeight) {
    e += (clamp(1 - er.top / innerHeight) - e) * k;
    word.style.transform = `translate3d(0,${(1 - e) * 34}svh,0)`; city2.style.transform = `translate3d(${mx * -14}px,${(1 - e) * 5}svh,0)`;
  }
  requestAnimationFrame(tick);
}
if (!reduce) requestAnimationFrame(tick);
