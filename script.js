/* =================== CONFIGURACIÓN =================== */
const IMG_PATH     = 'img/';
const IMG_EXT      = '.webp';  // formato principal (ligero)
const IMG_FALLBACK = '.png';   // si no existe la .webp, intenta la .png
const LAST_IMG     = 33;
// página 1 -> portada | 2..33 -> 2..33 | 34 -> contraportada (opcional)
function baseName(p){
  if(p === 1) return 'portada';
  if(p <= LAST_IMG) return String(p);
  return 'contraportada';
}
const NP = 34, NL = NP / 2;     // 34 páginas, 17 hojas
const PW = 400;
let PH = 580;                   // se ajusta solo a la proporción de tus imágenes
const AHEAD = 4;

/* =================== CONSTRUCCIÓN =================== */
const book = document.getElementById('book');
const cast = document.getElementById('cast');
const leaves = [];
const imgs = {};

function face(p, side){
  const el = document.createElement('div');
  el.className = `face ${side} ${p === 1 ? 'cover' : p === NP ? 'bcover' : ''}`;
  const im = document.createElement('img');
  im.alt = p === 1 ? 'Portada' : p === NP ? 'Contraportada' : `Página ${p}`;
  im.decoding = 'async';
  im.draggable = false;
  im.dataset.base = baseName(p);
  im.addEventListener('load', () => { im.classList.add('ok'); el.classList.add('has-img'); fitRatio(im); });
  im.addEventListener('error', () => {
    if(!im.dataset.fb){ im.dataset.fb = '1'; im.src = IMG_PATH + im.dataset.base + IMG_FALLBACK; }
    else { im.remove(); delete imgs[p]; }
  });
  el.appendChild(im);
  imgs[p] = im;
  return el;
}
for(let i = 0; i < NL; i++){
  const L = document.createElement('div');
  L.className = 'leaf';
  L.appendChild(face(2*i + 1, 'front'));
  L.appendChild(face(2*i + 2, 'back'));
  book.insertBefore(L, cast);
  leaves.push(L);
}

/* la hoja toma la proporción de la primera imagen interior que cargue (o la portada) */
let ratioSet = false;
function fitRatio(im){
  if(ratioSet || !im.naturalWidth) return;
  const isInner = !/portada|contraportada/.test(im.dataset.base);
  const h = Math.round(PW * im.naturalHeight / im.naturalWidth);
  if(h < 300 || h > 900) return;
  if(!isInner && imgs[2]) { PH = h; document.documentElement.style.setProperty('--ph', h + 'px'); }
  if(isInner){ ratioSet = true; PH = h; document.documentElement.style.setProperty('--ph', h + 'px'); }
  measure(); if(!busy){ Object.assign(cam, restCam()); applyCam(); }
}

/* =================== CARGA DE IMÁGENES =================== */
function load(p){
  const im = imgs[p];
  if(im && !im.getAttribute('src')){
    if(Math.abs(p - n) <= 1) im.fetchPriority = 'high';
    im.src = IMG_PATH + im.dataset.base + IMG_EXT;
  }
}
function preload(center){
  load(center);
  for(let d = 1; d <= AHEAD; d++){ load(center + d); load(center - d); }
}
function ready(p, ms){
  const im = imgs[p];
  if(!im) return Promise.resolve();
  load(p);
  const dec = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve());
  const pr = (im.complete && im.naturalWidth) ? dec()
    : new Promise(r => {
        im.addEventListener('load', () => dec().then(r), {once:true});
        im.addEventListener('error', () => setTimeout(r, 50), {once:true});
      });
  return Promise.race([pr, new Promise(r => setTimeout(r, ms))]);
}

/* =================== ESTADO =================== */
let n = 1, busy = false, overview = false;
const flippedFor = p => (p % 2 ? (p - 1)/2 : p/2);
const sideOf = p => (p % 2 ? 'R' : 'L');

const stage = document.getElementById('stage');
const camEl = document.getElementById('cam');
let W = 0, H = 0, sFocus = 1, sOver = 1;
const cam = {x: PW*1.5, s: 1};

function measure(){
  W = stage.clientWidth; H = stage.clientHeight;
  sFocus = Math.min(W / PW, H / PH) * 0.95;
  sOver  = Math.min(W / (PW*2 + 30), H / (PH + 30));
}
function applyCam(){
  camEl.style.transform =
    `translate3d(${(W/2 - cam.x*cam.s).toFixed(2)}px, ${(H/2 - (PH/2)*cam.s).toFixed(2)}px, 0) scale(${cam.s.toFixed(4)})`;
}
const focusOf = p => ({x: sideOf(p) === 'R' ? PW*1.5 : PW*0.5, s: sFocus});
const overOf  = () => ({x: PW, s: sOver});
function setBusy(b){ busy = b; document.body.classList.toggle('busy', b); }

/* animaciones */
const easeIO = t => t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3)/2;
function tween(dur, fn){
  return new Promise(res => {
    const t0 = performance.now();
    const step = now => {
      const p = Math.min(1, (now - t0)/dur);
      fn(easeIO(p));
      if(p < 1) requestAnimationFrame(step); else res();
    };
    requestAnimationFrame(step);
  });
}
let camTok = 0;
function animCam(to, dur, dip = 0){
  const tok = ++camTok, from = {...cam};
  return tween(dur, e => {
    if(tok !== camTok) return;
    cam.x = from.x + (to.x - from.x)*e;
    cam.s = (from.s + (to.s - from.s)*e) * (1 - dip*Math.sin(Math.PI*e));
    applyCam();
  });
}

/* gira una hoja. FIX iPhone: pasando los 90° se oculta la cara de enfrente y se
   muestra la de atrás (la página nueva de la izquierda), sin depender de backface-visibility */
function setLeaf(i, deg){
  const L = leaves[i];
  L.style.transform = `rotateY(${deg.toFixed(2)}deg)`;
  L.classList.toggle('half', deg < -90);
  const s = Math.sin(Math.min(180, Math.abs(deg))/180*Math.PI);
  L.style.setProperty('--s', s.toFixed(3));
  cast.className = deg > -90 ? 'r' : 'l';
  cast.style.opacity = (s*0.45).toFixed(3);
}
const animLeaf = (i, from, to, dur) => tween(dur, e => setLeaf(i, from + (to - from)*e));

/* solo se dibujan las hojas cercanas */
function cull(f){
  leaves.forEach((L, i) => { L.style.display = (i >= f - 2 && i <= f + 1) ? '' : 'none'; });
}
function applyStatic(){
  const f = flippedFor(n);
  leaves.forEach((L, i) => {
    const flipped = i < f;
    L.classList.remove('moving');
    L.classList.toggle('half', flipped);
    L.style.zIndex = flipped ? (i + 1) : (2*NL - i);
    L.style.transform = `rotateY(${flipped ? -180 : 0}deg)`;
    L.style.setProperty('--s', 0);
  });
  cull(f);
  cast.style.opacity = 0;
  boards(f > 0, f < NL);
  updateUI();
}
function boards(left, right){
  document.getElementById('boardL').classList.toggle('off', !left);
  document.getElementById('edgesL').classList.toggle('off', !left);
  document.getElementById('boardR').classList.toggle('off', !right);
  document.getElementById('edgesR').classList.toggle('off', !right);
}
function updateUI(){
  document.getElementById('prev').disabled = n === 1;
  document.getElementById('next').disabled = n === NP;
  document.getElementById('lbl').textContent =
    n === 1 ? 'Portada' : n === NP ? 'Contraportada' : `Página ${n} de ${NP}`;
  document.getElementById('progbar').style.width = ((n - 1)/(NP - 1)*100) + '%';
  preload(n);
}
const restCam = () => overview ? overOf() : focusOf(n);

function planFor(dir){
  const to = n + dir;
  if(to < 1 || to > NP) return null;
  if(flippedFor(to) === flippedFor(n)) return {type:'pan', to};
  const leaf = dir > 0 ? flippedFor(n) : flippedFor(n) - 1;
  return {type:'flip', to, leaf, dir};
}

/* =================== NAVEGACIÓN =================== */
async function go(dir){
  if(busy) return;
  const plan = planFor(dir); if(!plan) return;
  setBusy(true);
  if(plan.type === 'pan'){
    n = plan.to; updateUI();
    await animCam(overview ? overOf() : focusOf(plan.to), 700, overview ? 0 : 0.14);
  }else{
    await Promise.all([ready(plan.to, 600), ready(plan.to + (dir > 0 ? 1 : -1), 600)]);
    await runFlip(plan, dir > 0 ? 0 : -180, true);
  }
  setBusy(false);
}

async function runFlip(plan, fromDeg, commit){
  const i = plan.leaf;
  const toDeg = commit ? (plan.dir > 0 ? -180 : 0) : (plan.dir > 0 ? 0 : -180);
  leaves[i].classList.add('moving');
  leaves[i].style.zIndex = 100;
  boards(true, true);
  const zoomOut = animCam(overOf(), 450);
  await new Promise(r => setTimeout(r, 180));
  const dur = 250 + 650*Math.abs(toDeg - fromDeg)/180;
  await Promise.all([animLeaf(i, fromDeg, toDeg, dur), zoomOut]);
  if(commit) n = plan.to;
  applyStatic();
  await animCam(restCam(), 650);
}

document.getElementById('next').addEventListener('click', () => go(1));
document.getElementById('prev').addEventListener('click', () => go(-1));
document.addEventListener('keydown', e => {
  if(e.key === 'ArrowRight') go(1);
  if(e.key === 'ArrowLeft')  go(-1);
});
document.getElementById('view').addEventListener('click', async () => {
  if(busy) return;
  overview = !overview;
  document.getElementById('view').textContent = overview ? '🔍' : '📖';
  setBusy(true); await animCam(restCam(), 600); setBusy(false);
});

/* =================== DESLIZAR CON EL DEDO =================== */
let g = null, raf = 0, pendingDeg = null;
function scheduleLeaf(i, deg){
  pendingDeg = deg;
  if(raf) return;
  raf = requestAnimationFrame(() => { raf = 0; if(pendingDeg !== null && g && g.plan) setLeaf(i, pendingDeg); });
}
stage.addEventListener('pointerdown', e => {
  if(busy || g) return;
  g = {id:e.pointerId, x0:e.clientX, y0:e.clientY, t0:performance.now(), mode:null,
       v:0, lx:e.clientX, lt:performance.now(), deg:0, p:0};
  stage.setPointerCapture(e.pointerId);
});
stage.addEventListener('pointermove', e => {
  if(!g || e.pointerId !== g.id) return;
  const now = performance.now(), dx = e.clientX - g.x0;
  g.v = (e.clientX - g.lx) / Math.max(1, now - g.lt); g.lx = e.clientX; g.lt = now;
  if(!g.mode){
    if(Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(e.clientY - g.y0)) return;
    const dir = dx < 0 ? 1 : -1;
    const plan = planFor(dir);
    if(!plan){ g.mode = 'none'; return; }
    g.mode = plan.type; g.plan = plan; g.dir = dir; setBusy(true);
    if(plan.type === 'flip'){
      leaves[plan.leaf].classList.add('moving');
      leaves[plan.leaf].style.zIndex = 100;
      boards(true, true);
      preload(plan.to);
      animCam(overOf(), 380);
      g.deg = dir > 0 ? 0 : -180;
    }else{
      g.fromX = cam.x; g.toX = (overview ? overOf() : focusOf(plan.to)).x;
      camTok++;
    }
  }
  if(g.mode === 'flip'){
    g.p = Math.max(0, Math.min(1, (g.dir > 0 ? -dx : dx) / (W*0.8)));
    g.deg = g.dir > 0 ? -180*g.p : -180 + 180*g.p;
    scheduleLeaf(g.plan.leaf, g.deg);
  }else if(g.mode === 'pan'){
    g.p = Math.max(0, Math.min(1, (g.dir > 0 ? -dx : dx) / (W*0.9)));
    cam.x = g.fromX + (g.toX - g.fromX)*g.p; applyCam();
  }
});
async function release(e, cancelled){
  if(!g || e.pointerId !== g.id) return;
  const st = g; g = null; pendingDeg = null;
  try{ stage.releasePointerCapture(e.pointerId); }catch(_){}
  if(!st.mode){
    const moved = Math.abs(e.clientX - st.x0) + Math.abs(e.clientY - st.y0);
    if(!cancelled && moved < 10 && performance.now() - st.t0 < 400) go(e.clientX > W/2 ? 1 : -1);
    return;
  }
  if(st.mode === 'none') return;
  const fast = Math.abs(st.v) > 0.45 && Math.sign(-st.v) === st.dir;
  const commit = !cancelled && (st.p > 0.3 || (fast && st.p > 0.03));
  if(st.mode === 'flip'){
    await runFlip(st.plan, st.deg, commit);
  }else{
    if(commit){ n = st.plan.to; updateUI(); }
    await animCam(restCam(), 450);
  }
  setBusy(false);
}
stage.addEventListener('pointerup', e => release(e, false));
stage.addEventListener('pointercancel', e => release(e, true));
stage.addEventListener('lostpointercapture', e => { if(g && e.pointerId === g.id) release(e, true); });

/* =================== INICIO =================== */
measure();
applyStatic();
Object.assign(cam, focusOf(n)); applyCam();
window.addEventListener('resize', () => {
  measure();
  if(!busy){ Object.assign(cam, restCam()); applyCam(); }
});
Promise.all([ready(1, 4000), ready(2, 4000), ready(3, 4000)])
  .then(() => document.getElementById('loader').classList.add('done'));

/* nieve ligera */
const snow = document.getElementById('snow');
for(let i = 0; i < 24; i++){
  const s = document.createElement('i'), z = 2 + Math.random()*4;
  s.style.cssText = `left:${Math.random()*100}%;width:${z}px;height:${z}px;--x:${Math.random()*80-40}px;` +
    `animation-duration:${7 + Math.random()*9}s;animation-delay:${-Math.random()*16}s;opacity:${.3 + Math.random()*.6}`;
  snow.appendChild(s);
}
