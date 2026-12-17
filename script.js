/* =================== CONFIGURACIÓN =================== */
// Carpeta donde subes las imágenes en GitHub (junto a index.html).
const IMG_PATH = 'img/';
// Nombre de la imagen de cada página:
//   página 1  -> portada.png
//   página 2  -> 2.png ... página 33 -> 33.png
//   página 34 -> contraportada.png (opcional; si no existe se ve la tapa azul)
const LAST_IMG = 33;
function imgName(p){
  if(p === 1) return 'portada.png';
  if(p <= LAST_IMG) return p + '.png';
  return 'contraportada.png';
}
const NP = 34;                      // portada + 32 páginas interiores (2-33) + contraportada
const NL = NP / 2;                  // 17 hojas de doble cara
const PW = 400, PH = 580;           // tamaño de diseño de una página

/* =================== CONSTRUCCIÓN =================== */
const book = document.getElementById('book');
const cast = document.getElementById('cast');
const leaves = [];
const imgs = {};                    // número de página -> <img>

function face(p, side){
  const cls = p === 1 ? 'cover' : p === NP ? 'bcover' : '';
  const el = document.createElement('div');
  el.className = `face ${side} ${cls}`;
  const im = document.createElement('img');
  im.alt = p === 1 ? 'Portada' : p === NP ? 'Contraportada' : `Página ${p}`;
  im.decoding = 'async';
  im.draggable = false;
  im.dataset.src = IMG_PATH + imgName(p);
  im.addEventListener('load', () => im.classList.add('ok'));
  im.addEventListener('error', () => im.remove());   // si falta la imagen, se queda la hoja vacía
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
// carga progresiva: solo las páginas cercanas a la actual
function preload(center){
  for(let p = Math.max(1, center - 4); p <= Math.min(NP, center + 5); p++){
    const im = imgs[p];
    if(im && !im.src && im.dataset.src) im.src = im.dataset.src;
  }
}

/* =================== ESTADO =================== */
let n = 1;                 // página que se está viendo (1..34)
let busy = false;
let overview = false;
const flippedFor = p => (p % 2 ? (p-1)/2 : p/2);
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
  camEl.style.transform = `translate(${W/2 - cam.x*cam.s}px, ${H/2 - (PH/2)*cam.s}px) scale(${cam.s})`;
}
const focusOf = p => ({x: sideOf(p) === 'R' ? PW*1.5 : PW*0.5, s: sFocus});
const overOf  = () => ({x: PW, s: sOver});

/* animaciones */
const easeIO = t => t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3)/2;
function tween(dur, fn, ease = easeIO){
  return new Promise(res => {
    const t0 = performance.now();
    const step = now => {
      const p = Math.min(1, (now - t0)/dur);
      fn(ease(p));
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
function setLeaf(i, deg){
  const L = leaves[i];
  L.style.transform = `rotateY(${deg}deg)`;
  const s = Math.sin(Math.min(180, Math.abs(deg))/180*Math.PI);
  L.style.setProperty('--s', s.toFixed(3));
  cast.className = deg > -90 ? 'r' : 'l';
  cast.style.opacity = (s*0.45).toFixed(3);
}
function animLeaf(i, from, to, dur){
  return tween(dur, e => setLeaf(i, from + (to - from)*e));
}

/* cada hoja en su lugar según la página actual (estado estable) */
function applyStatic(){
  const f = flippedFor(n);
  leaves.forEach((L, i) => {
    const flipped = i < f;
    L.style.zIndex = flipped ? (i + 1) : (2*NL - i);
    L.style.transform = `rotateY(${flipped ? -180 : 0}deg)`;
    L.style.setProperty('--s', 0);
  });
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
  if(flippedFor(to) === flippedFor(n)) return {type: 'pan', to};
  const leaf = dir > 0 ? flippedFor(n) : flippedFor(n) - 1;
  return {type: 'flip', to, leaf, dir};
}

/* =================== NAVEGACIÓN =================== */
async function go(dir){
  if(busy) return;
  const plan = planFor(dir); if(!plan) return;
  busy = true;
  if(plan.type === 'pan'){
    const target = overview ? overOf() : focusOf(plan.to);
    n = plan.to; updateUI();
    await animCam(target, 700, overview ? 0 : 0.14);
  }else{
    await runFlip(plan, dir > 0 ? 0 : -180, true);
  }
  busy = false;
}

// se aleja la cámara (libro completo), voltea la hoja y enfoca la página nueva
async function runFlip(plan, fromDeg, commit){
  const i = plan.leaf;
  const toDeg = commit ? (plan.dir > 0 ? -180 : 0) : (plan.dir > 0 ? 0 : -180);
  leaves[i].style.zIndex = 100;
  boards(true, true);
  preload(plan.to);
  const zoomOut = animCam(overOf(), 450);
  await new Promise(r => setTimeout(r, 180));
  const dur = 250 + 650*Math.abs(toDeg - fromDeg)/180;
  await Promise.all([animLeaf(i, fromDeg, toDeg, dur), zoomOut]);
  if(commit) n = plan.to;
  applyStatic();                     // la hoja queda fija
  await animCam(restCam(), 650);     // enfoque en la página nueva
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
  busy = true; await animCam(restCam(), 600); busy = false;
});

/* =================== DESLIZAR CON EL DEDO =================== */
let g = null;
stage.addEventListener('pointerdown', e => {
  if(busy || g) return;
  g = {id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: performance.now(), mode: null,
       v: 0, lx: e.clientX, lt: performance.now(), deg: 0, p: 0};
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
    g.mode = plan.type; g.plan = plan; g.dir = dir; busy = true;
    if(plan.type === 'flip'){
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
    const p = Math.max(0, Math.min(1, (g.dir > 0 ? -dx : dx) / (W*0.8)));
    g.p = p;
    g.deg = g.dir > 0 ? -180*p : -180 + 180*p;
    setLeaf(g.plan.leaf, g.deg);
  }else if(g.mode === 'pan'){
    const p = Math.max(0, Math.min(1, (g.dir > 0 ? -dx : dx) / (W*0.9)));
    g.p = p;
    cam.x = g.fromX + (g.toX - g.fromX)*p; applyCam();
  }
});
async function release(e, cancelled){
  if(!g || e.pointerId !== g.id) return;
  const st = g; g = null;
  try{ stage.releasePointerCapture(e.pointerId); }catch(_){}
  if(!st.mode){                                  // toque: derecha = siguiente, izquierda = anterior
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
  busy = false;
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

/* nieve */
const snow = document.getElementById('snow');
for(let i = 0; i < 45; i++){
  const s = document.createElement('i'), z = 2 + Math.random()*5;
  s.style.cssText = `left:${Math.random()*100}%;width:${z}px;height:${z}px;--x:${Math.random()*80-40}px;` +
    `animation-duration:${6 + Math.random()*10}s;animation-delay:${-Math.random()*16}s;opacity:${.3 + Math.random()*.6}`;
  snow.appendChild(s);
}
