/* Zazmic motion layer, ported from Forward (GSAP + ScrollTrigger + SplitText, plain-WebGL colour bends).
   Everything degrades to a static page: html.motion is only set when the visitor has not asked for reduced motion. */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';

const html = document.documentElement;
const $ = <T extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s);
const $$ = <T extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document) => Array.from(r.querySelectorAll<T>(s));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const motion = !reduced;
const rgb = (name: string) => getComputedStyle(html).getPropertyValue(name).trim().split(/\s+/).map(Number);
(window as any).__zzReady = true;

/* ---------------------------------------------------------------- menu */
const menuBtn = $<HTMLButtonElement>('[data-menu-btn]'), menu = $('[data-menu]');
function setMenu(open: boolean) {
  if (!menuBtn || !menu) return;
  menu.classList.toggle('is-open', open);
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  document.body.style.overflow = open ? 'hidden' : '';
}
menuBtn?.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu?.classList.contains('is-open')) { setMenu(false); menuBtn?.focus(); } });
document.addEventListener('click', e => { if ((e.target as HTMLElement).closest('[data-menu] a')) setMenu(false); });

/* ------------------------------------------------------------ tabs */
$$('[data-tabs]').forEach(root => {
  const tabs = $$('[role=tab]', root), panels = $$('[data-panel]', root);
  const select = (n: number, focus = false) => {
    tabs.forEach((t, i) => { t.setAttribute('aria-selected', String(i === n)); t.tabIndex = i === n ? 0 : -1; });
    const next = panels[n];
    const cur = panels.filter(p => !p.hidden && p !== next);
    const show = () => {
      panels.forEach(p => { p.hidden = p !== next; gsap.set(p, { clearProps: 'opacity,transform' }); });
      if (motion) gsap.fromTo(next.children, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: .8, stagger: .06, ease: 'expo.out' });
    };
    if (focus) tabs[n].focus({ preventScroll: true });
    if (motion && cur.length) gsap.to(cur, { opacity: 0, y: -12, duration: .22, ease: 'power2.in', onComplete: show }); else show();
  };
  tabs.forEach((t, i) => {
    t.tabIndex = i === 0 ? 0 : -1;
    t.addEventListener('click', () => select(i));
    t.addEventListener('keydown', e => {
      const k = e.key; let n: number | null = null;
      if (k === 'ArrowRight' || k === 'ArrowDown') n = (i + 1) % tabs.length;
      else if (k === 'ArrowLeft' || k === 'ArrowUp') n = (i - 1 + tabs.length) % tabs.length;
      else if (k === 'Home') n = 0; else if (k === 'End') n = tabs.length - 1;
      if (n !== null) { e.preventDefault(); select(n, true); }
    });
  });
});

/* ---------------------------------------------------- header + to-top */
const header = $('.site-header__bar');
const toTop = $('[data-to-top]');
const onScroll = () => {
  header?.classList.toggle('is-scrolled', scrollY > 24);
  toTop?.classList.toggle('is-visible', scrollY > innerHeight * .9);
};
addEventListener('scroll', onScroll, { passive: true }); onScroll();
toTop?.addEventListener('click', e => { e.preventDefault(); scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }); });

/* ------------------------------------------------- colour bends (WebGL) */
const FRAG = `precision highp float;
#define MAX_COLORS 8
uniform vec2 uCanvas; uniform float uTime; uniform float uSpeed; uniform vec2 uRot;
uniform int uColorCount; uniform vec3 uColors[MAX_COLORS];
uniform float uScale; uniform float uFrequency; uniform float uWarpStrength;
uniform vec2 uPointer; uniform float uMouseInfluence; uniform float uParallax;
uniform int uIterations; uniform float uIntensity; uniform float uBandWidth;
varying vec2 vUv;
void main() {
  float t = uTime * uSpeed;
  vec2 p = vUv * 2.0 - 1.0;
  p += uPointer * uParallax * 0.1;
  vec2 rp = vec2(p.x * uRot.x - p.y * uRot.y, p.x * uRot.y + p.y * uRot.x);
  vec2 q = vec2(rp.x * (uCanvas.x / uCanvas.y), rp.y);
  q /= max(uScale, 0.0001);
  q /= 0.5 + 0.2 * dot(q, q);
  q += 0.2 * cos(t) - 7.56;
  q += (uPointer - rp) * uMouseInfluence * 0.2;
  for (int j = 0; j < 5; j++) { if (j >= uIterations - 1) break;
    vec2 rr = sin(1.5 * (q.yx * uFrequency) + 2.0 * cos(q * uFrequency)); q += (rr - q) * 0.15; }
  vec2 s = q; vec3 sumCol = vec3(0.0); float sumW = 0.0; float cover = 0.0;
  for (int i = 0; i < MAX_COLORS; ++i) { if (i >= uColorCount) break;
    s -= 0.01;
    vec2 r = sin(1.5 * (s.yx * uFrequency) + 2.0 * cos(s * uFrequency));
    float m0 = length(r + sin(5.0 * r.y * uFrequency - 3.0 * t + float(i)) / 4.0);
    float kBelow = clamp(uWarpStrength, 0.0, 1.0); float kMix = pow(kBelow, 0.3);
    float gain = 1.0 + max(uWarpStrength - 1.0, 0.0);
    vec2 warped = s + (r - s) * kBelow * gain;
    float m1 = length(warped + sin(5.0 * warped.y * uFrequency - 3.0 * t + float(i)) / 4.0);
    float m = mix(m0, m1, kMix);
    float w = 1.0 - exp(-uBandWidth / exp(uBandWidth * m));
    sumCol += uColors[i] * w; sumW += w; cover = max(cover, w); }
  vec3 tint = sumCol / max(sumW, 0.0001);
  float a = clamp(cover * uIntensity, 0.0, 1.0);
  gl_FragColor = vec4(tint * a, a);
}`;

function colorBends(el: HTMLElement, o: any) {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return;
  const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
  const vs = sh(gl.VERTEX_SHADER, 'attribute vec2 a; varying vec2 vUv; void main(){ vUv = a * 0.5 + 0.5; gl_Position = vec4(a, 0.0, 1.0); }');
  const fs = sh(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return;
  const prog = gl.createProgram()!; gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = (n: string) => gl.getUniformLocation(prog, n);
  const rad = o.rotation * Math.PI / 180, flat = new Float32Array(24);
  o.colors.forEach((c: number[], i: number) => { flat[i * 3] = c[0] / 255; flat[i * 3 + 1] = c[1] / 255; flat[i * 3 + 2] = c[2] / 255; });
  gl.uniform2f(U('uRot'), Math.cos(rad), Math.sin(rad));
  gl.uniform1i(U('uColorCount'), o.colors.length); gl.uniform3fv(U('uColors'), flat);
  gl.uniform1f(U('uSpeed'), o.speed); gl.uniform1f(U('uScale'), o.scale); gl.uniform1f(U('uFrequency'), o.frequency);
  gl.uniform1f(U('uWarpStrength'), o.warp); gl.uniform1f(U('uMouseInfluence'), o.mouse); gl.uniform1f(U('uParallax'), o.parallax);
  gl.uniform1i(U('uIterations'), 1); gl.uniform1f(U('uIntensity'), o.intensity); gl.uniform1f(U('uBandWidth'), o.band);
  const uTime = U('uTime'), uCanvas = U('uCanvas'), uPointer = U('uPointer');
  el.appendChild(canvas); el.classList.add('has-gl');
  const cur = [0, 0], tgt = [0, 0]; let running = false, raf = 0, last = performance.now(); const start = last, t0 = o.offset || 0;
  const resize = () => { const w = el.clientWidth || 1, h = el.clientHeight || 1; canvas.width = Math.round(w * .5); canvas.height = Math.round(h * .5); gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(uCanvas, w, h); };
  const draw = (time: number) => { gl.uniform1f(uTime, t0 + time); gl.uniform2f(uPointer, cur[0], cur[1]); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  const frame = (now: number) => { raf = 0; if (!running) return; const dt = Math.min((now - last) / 1000, .1); last = now; const k = Math.min(1, dt * 8);
    cur[0] += (tgt[0] - cur[0]) * k; cur[1] += (tgt[1] - cur[1]) * k; draw((now - start) / 1000); raf = requestAnimationFrame(frame); };
  resize();
  if ('ResizeObserver' in window) new ResizeObserver(() => { resize(); if (!o.animate) draw(0); }).observe(el);
  if (!o.animate) { draw(0); return; }
  el.parentElement!.addEventListener('pointermove', (e: PointerEvent) => { const r = el.getBoundingClientRect();
    tgt[0] = ((e.clientX - r.left) / (r.width || 1)) * 2 - 1; tgt[1] = -(((e.clientY - r.top) / (r.height || 1)) * 2 - 1); });
  const go = () => { if (!running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); } };
  const stop = () => { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; };
  new IntersectionObserver(es => { if (es[0].isIntersecting && !document.hidden) go(); else stop(); }).observe(el);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else go(); });
}
{
  const brand = rgb('--c-brand'), soft = rgb('--c-brand-subtle'), violet = rgb('--c-accent');
  $$('[data-bends]').forEach((el, i) => colorBends(el, { colors: [violet, brand, soft], rotation: 90, speed: .2, scale: 1, frequency: 1, warp: 1, mouse: 1,
    parallax: .5, intensity: .85, band: 6, animate: !reduced, offset: i * 7 }));
}

/* ---------------------------------------------- card spotlight (dark) */
if (finePointer) addEventListener('pointermove', e => {
  const c = (e.target as HTMLElement).closest?.<HTMLElement>('.card');
  if (c) { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', e.clientX - r.left + 'px'); c.style.setProperty('--my', e.clientY - r.top + 'px'); }
}, { passive: true });

if (!motion) { html.classList.remove('motion', 'is-booting'); } else {
  html.classList.add('motion');
  gsap.registerPlugin(ScrollTrigger, SplitText, ScrambleTextPlugin);
  const EASE = 'expo.out';

  /* page curtain between pages */
  const curtain = $('.curtain');
  try { if (curtain && sessionStorage.getItem('zz-transition')) { sessionStorage.removeItem('zz-transition');
    gsap.fromTo(curtain, { scaleY: 1, transformOrigin: '50% 0%' }, { scaleY: 0, duration: .9, ease: 'expo.inOut', delay: .05 }); } } catch {}
  document.addEventListener('click', e => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href]');
    if (!a || !curtain || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank' || a.hasAttribute('download')) return;
    if (a.origin !== location.origin || a.pathname === location.pathname || a.getAttribute('href')!.startsWith('#')) return;
    e.preventDefault(); setMenu(false);
    try { sessionStorage.setItem('zz-transition', '1'); } catch {}
    gsap.to(curtain, { scaleY: 1, transformOrigin: '50% 100%', duration: .7, ease: 'expo.inOut', onComplete: () => { location.href = a.href; } });
  });
  addEventListener('pageshow', e => { if ((e as PageTransitionEvent).persisted && curtain) gsap.set(curtain, { scaleY: 0 }); });

  const countUp = (el: HTMLElement) => {
    const raw = el.textContent!.trim(), m = raw.match(/^(\D*)(\d+(?:\.\d+)?)(.*)$/); if (!m) return;
    const o = { v: 0 }, end = parseFloat(m[2]); el.textContent = m[1] + '0' + m[3];
    gsap.to(o, { v: end, duration: 1.8, ease: 'power3.out', onUpdate: () => { el.textContent = m[1] + Math.round(o.v) + m[3]; }, onComplete: () => { el.textContent = raw; } });
  };

  const fonts = document.fonts?.ready ? Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 800))]) : Promise.resolve();
  fonts.then(() => {
    $$('[data-split]').forEach(el => SplitText.create(el, { type: 'lines', mask: 'lines', linesClass: 'split-line', autoSplit: true,
      onSplit: self => gsap.from(self.lines, { yPercent: 110, duration: 1.2, stagger: .09, ease: EASE, scrollTrigger: { trigger: el, start: 'top 90%', once: true } }) }));

    $$('[data-statement]').forEach(el => {
      const s = SplitText.create(el, { type: 'words', wordsClass: 'word' });
      gsap.fromTo(s.words, { opacity: .14 }, { opacity: 1, ease: 'none', stagger: .1, immediateRender: false,
        scrollTrigger: { trigger: el, start: 'top 85%', end: 'bottom 45%', scrub: true } });
    });
    html.classList.remove('is-booting');

    $$('[data-fade]').forEach(el => { if (el.closest('.hero')) return;
      gsap.from(el, { y: 28, opacity: 0, duration: 1.1, ease: EASE, scrollTrigger: { trigger: el, start: 'top 92%', once: true } }); });
    $$('[data-scramble]').forEach(el => ScrollTrigger.create({ trigger: el, start: 'top 95%', once: true, onEnter: () =>
      gsap.to(el, { duration: 1.1, ease: 'none', scrambleText: { text: el.textContent!, chars: 'upperCase', speed: .6, revealDelay: .2 } }) }));
    gsap.set('[data-card]', { y: 50, opacity: 0 });
    ScrollTrigger.batch('[data-card]', { start: 'top 92%', once: true, onEnter: b => gsap.to(b, { y: 0, opacity: 1, duration: 1.1, stagger: .07, ease: EASE, overwrite: true }) });
    $$('[data-count]').forEach(el => ScrollTrigger.create({ trigger: el, start: 'top 94%', once: true, onEnter: () => countUp(el) }));
    $$('[data-parallax]').forEach(el => gsap.fromTo(el, { yPercent: -8 }, { yPercent: 8, ease: 'none', scrollTrigger: { trigger: el.parentElement!, start: 'top bottom', end: 'bottom top', scrub: true } }));
    $$('[data-reveal-panel]').forEach(p => gsap.fromTo(p, { clipPath: 'inset(0% 4% 0% 4%)' }, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'none', scrollTrigger: { trigger: p, start: 'top bottom', end: 'top 25%', scrub: true } }));

    /* hero: content drifts and fades as you scroll away */
    $$('.hero').forEach(h => { const c = $('[data-hero-content]', h); if (!c) return;
      gsap.to(c, { yPercent: -12, opacity: .2, ease: 'none', scrollTrigger: { trigger: h, start: 'top top', end: 'bottom top', scrub: true } });
      const b = $('.bends', h); if (b) gsap.to(b, { yPercent: 12, ease: 'none', scrollTrigger: { trigger: h, start: 'top top', end: 'bottom top', scrub: true } }); });

    /* marquee: drift, pushed by scroll velocity */
    $$('[data-marquee-track]').forEach(track => {
      let x = 0, dir = -1, vel = 0, lastY = scrollY;
      addEventListener('scroll', () => { const d = scrollY - lastY; lastY = scrollY; vel = d * .5; if (Math.abs(d) > 1) dir = d > 0 ? -1 : 1; }, { passive: true });
      gsap.ticker.add((_t, delta) => { const span = track.scrollWidth / 3; if (!span) return; vel *= .92;
        x += dir * (.035 * delta) * (1 + Math.min(Math.abs(vel) * .18, 5)); if (x <= -span) x += span; if (x > 0) x -= span;
        track.style.transform = `translate3d(${x}px,0,0)`; });
    });

    /* pinned sideways track (Steps) on desktop */
    const mm = gsap.matchMedia();
    $$('[data-method]').forEach(sec => {
      const pin = $('[data-method-pin]', sec)!, track = $('[data-method-track]', sec)!, prog = $('[data-method-progress]', sec);
      const steps = $$('[data-step]', sec);
      mm.add('(min-width: 1024px)', () => {
        const dist = () => Math.max(0, track.scrollWidth - (pin.clientWidth - parseFloat(getComputedStyle(pin).paddingLeft) - parseFloat(getComputedStyle(pin).paddingRight)));
        const HOLD = .3;
        const light = (p: number) => { const k = Math.round(Math.min(1, p * (1 + HOLD)) * (steps.length - 1)); steps.forEach((s, i) => s.classList.toggle('is-active', i <= k)); if (prog) prog.style.transform = `scaleX(${p})`; };
        gsap.timeline({ scrollTrigger: { trigger: sec, start: 'top top', end: () => '+=' + dist() * (1 + HOLD), pin, scrub: 1, invalidateOnRefresh: true, onUpdate: s => light(s.progress) } })
          .to(track, { x: () => -dist(), ease: 'none', duration: 1 }).to({}, { duration: HOLD });
        light(0);
      });
      mm.add('(max-width: 1023px)', () => { steps.forEach(s => { ScrollTrigger.create({ trigger: s, start: 'top 65%', end: 'bottom 35%', toggleClass: 'is-active' });
        gsap.from(s, { y: 50, opacity: 0, duration: 1.1, ease: EASE, scrollTrigger: { trigger: s, start: 'top 88%', once: true } }); }); });
    });

    const mark = $('[data-footer-mark]');
    if (mark) gsap.fromTo(mark, { yPercent: 35, opacity: 0 }, { yPercent: 0, opacity: 1, ease: 'none', scrollTrigger: { trigger: mark, start: 'top bottom', end: 'bottom bottom', scrub: true } });

    /* magnetic buttons */
    if (finePointer) $$('.fbtn').forEach(b => {
      const mx = gsap.quickTo(b, 'x', { duration: .5, ease: 'power3' }), my = gsap.quickTo(b, 'y', { duration: .5, ease: 'power3' });
      b.addEventListener('pointermove', (e: PointerEvent) => { const r = b.getBoundingClientRect(); mx((e.clientX - r.left - r.width / 2) * .18); my((e.clientY - r.top - r.height / 2) * .3); });
      b.addEventListener('pointerleave', () => { mx(0); my(0); });
    });

    ScrollTrigger.sort(); ScrollTrigger.refresh();
    addEventListener('load', () => ScrollTrigger.refresh());
  });
  setTimeout(() => html.classList.remove('is-booting'), 4000);
}
