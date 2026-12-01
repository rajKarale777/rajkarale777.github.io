'use strict';


const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// Navigation, reading progress, and section location.
const menuToggle = $('.menu-toggle');
const nav = $('#site-nav');
function closeMenu() {
  menuToggle.setAttribute('aria-expanded', 'false');
  menuToggle.setAttribute('aria-label', 'Open navigation');
  nav.classList.remove('open');
}
menuToggle.addEventListener('click', () => {
  const open = menuToggle.getAttribute('aria-expanded') !== 'true';
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  nav.classList.toggle('open', open);
});
$$('a', nav).forEach(a => a.addEventListener('click', closeMenu));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { closeMenu(); menuToggle.focus(); } });
matchMedia('(min-width: 901px)').addEventListener('change', closeMenu);
const progress = $('.reading-progress');
const sections = ['work', 'expertise', 'experience', 'about', 'approach', 'contact'].map(id => document.getElementById(id));
let scrollQueued = false;
function updateScroll() {
  const max = document.documentElement.scrollHeight - innerHeight;
  progress.style.width = `${max > 0 ? Math.min(100, scrollY / max * 100) : 0}%`;
  let active = '';
  for (const section of sections) if (section.getBoundingClientRect().top < innerHeight * .42) active = section.id;
  if (max > 0 && scrollY > max - 16) active = sections.at(-1).id;
  for (const link of $$('a', nav)) {
    const selected = link.hash === '#' + active;
    link.classList.toggle('active', selected);
    if (selected) link.setAttribute('aria-current', 'location'); else link.removeAttribute('aria-current');
  }
  scrollQueued = false;
}
function queueScroll() { if (!scrollQueued) { scrollQueued = true; requestAnimationFrame(updateScroll); } }
addEventListener('scroll', queueScroll, {passive:true});
addEventListener('resize', queueScroll);
updateScroll();

// Accessible native dialog, with focus return and optional backdrop dismissal.
const dialog = $('#case-dialog');
let caseTrigger = null;
$$('.case-button').forEach(button => button.addEventListener('click', () => {
  caseTrigger = button;
  const card = button.closest('.project-card');
  const template = document.getElementById('case-' + button.dataset.case);
  $('#case-kicker').textContent = $('.project-meta > span:first-child', card).textContent;
  $('#case-title').textContent = $('h3', card).textContent;
  $('#case-content').replaceChildren(template.content.cloneNode(true));
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  $('.dialog-close', dialog).focus();
}));
$$('.dialog-close, .dialog-close-button', dialog).forEach(b => b.addEventListener('click', () => dialog.close()));
dialog.addEventListener('click', e => {
  if (e.target === dialog) {
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  }
});
dialog.addEventListener('close', () => caseTrigger?.focus({preventScroll:true}));

// Current footer year.
$('#year').textContent = String(new Date().getFullYear());

// Progressive scroll entrances. Content is visible by default and for reduced motion.
if ('IntersectionObserver' in window && !reducedMotion.matches) {
  const targets = $$('.section-heading, .project-card, .stack-grid, .experience-panel, .about-grid, .education, .process-grid, .contact-grid');
  for (const el of targets) if (el.getBoundingClientRect().top > innerHeight * 1.05) el.classList.add('reveal');
  document.body.classList.add('reveal-ready');
  const revealObserver = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) { entry.target.classList.add('in-view'); revealObserver.unobserve(entry.target); }
  }, {rootMargin:'0px 0px -25px 0px', threshold:0});
  $$('.reveal').forEach(el => revealObserver.observe(el));
  document.addEventListener('focusin', e => e.target.closest('.reveal')?.classList.add('in-view'));
}

/* Optical core: real 3D geometry projected onto a 2D canvas.
   No CDN, WebGL driver, external image, or framework required.
   Geometry is precomputed. Frames stop off screen and on reduced motion. */
const canvas = $('#signal-canvas');
const frame = $('#hero-visual');
const motionButton = $('#motion-toggle');
const ctx = canvas.getContext('2d', {alpha:true});
if (!ctx) {
  motionButton.hidden = true;
  frame.classList.add('no-canvas');
} else {
  const TAU = Math.PI * 2;
  let w = 1, h = 1, dpr = 1, scale = 1, cx = 0, cy = 0;
  let time = 0, last = 0, raf = 0, visible = true;
  let paused = reducedMotion.matches;
  let px = 0, py = 0, targetX = 0, targetY = 0;
  const rings = [], points = [], connectors = [];
  function ring(radius, z, count, phase = 0, wobble = 0) {
    return Array.from({length:count+1}, (_, i) => {
      const a = i / count * TAU + phase;
      const rr = radius + wobble * Math.cos(a * 8);
      return [rr * Math.cos(a), rr * Math.sin(a), z];
    });
  }
  // A hollow, multilayer optical instrument with tapered front and rear faces.
  const layers = [[.64,-.79],[.83,-.57],[1,-.29],[1.07,0],[1,.29],[.83,.57],[.64,.79]];
  layers.forEach(([r,z],i) => rings.push({vertices:ring(r,z,96), kind:i===3?'accent':'structure'}));
  for (const z of [-.8,.8]) {
    for (const r of [.18,.36,.48,.58]) rings.push({vertices:ring(r,z,72),kind:r===.48?'accent':'inner'});
  }
  for (let i=0;i<48;i++) {
    const a = i/48*TAU;
    connectors.push({vertices:layers.map(([r,z])=>[r*Math.cos(a),r*Math.sin(a),z]),kind:i%6===0?'accent':'structure'});
    for (const z of [-.8,.8]) {
      if (i%2===0) connectors.push({vertices:[[.48*Math.cos(a),.48*Math.sin(a),z],[.64*Math.cos(a+.08),.64*Math.sin(a+.08),z]],kind:'inner'});
    }
  }
  // Internal helical paths and orbital reference geometry.
  for(let k=0;k<3;k++) {
    const path=[];
    for(let i=0;i<=120;i++) {
      const t=i/120, a=t*TAU*1.3+k*TAU/3, r=.53 + .035*Math.sin(t*Math.PI);
      path.push([r*Math.cos(a),r*Math.sin(a),-.79+t*1.58]);
    }
    rings.push({vertices:path,kind:k===0?'accent':'inner'});
  }
  for(let i=0;i<72;i++) {
    const a = i/72*TAU;
    points.push({v:[1.16*Math.cos(a),1.16*Math.sin(a),0],bright:i%9===0});
  }
  function resize() {
    w=frame.clientWidth; h=frame.clientHeight;
    if (!w || !h) return;
    dpr=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(w*dpr); canvas.height=Math.round(h*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    cx=w*.50; cy=h*.48; scale=Math.min(w,h)*.287;
    draw();
  }
  function draw() {
    if (!w || !h) return;
    ctx.clearRect(0,0,w,h);
    const ax=.47+Math.sin(time*.37)*.14+py*.21;
    const ay=-.65+time*.23+px*.30;
    const az=-.20+Math.sin(time*.22)*.09;
    const sx=Math.sin(ax), cxr=Math.cos(ax), sy=Math.sin(ay), cyr=Math.cos(ay), sz=Math.sin(az), czr=Math.cos(az);
    function project(v) {
      let [x,y,z]=v;
      const yy=y*cxr-z*sx, zz=y*sx+z*cxr;
      const xx=x*cyr+zz*sy, depth=-x*sy+zz*cyr;
      const X=xx*czr-yy*sz, Y=xx*sz+yy*czr;
      const p=4.4/(4.4-depth);
      return [cx+X*scale*p,cy+Y*scale*p,depth,p];
    }
    // Outer instrument dial and calibration ticks, in screen space.
    ctx.save();ctx.translate(cx,cy);
    const radius=scale*1.43;
    ctx.strokeStyle='rgba(131,173,154,.17)';ctx.lineWidth=.7;
    ctx.setLineDash([3,6]);ctx.beginPath();ctx.arc(0,0,radius,0,TAU);ctx.stroke();ctx.setLineDash([]);
    ctx.beginPath();ctx.arc(0,0,radius*1.08,0,TAU);ctx.stroke();
    for(let i=0;i<60;i++) {
      const a=i/60*TAU, len=i%5===0?7:3;
      ctx.strokeStyle=i%5===0?'rgba(181,212,188,.40)':'rgba(131,173,154,.18)';
      ctx.beginPath();ctx.moveTo(Math.cos(a)*(radius+4),Math.sin(a)*(radius+4));ctx.lineTo(Math.cos(a)*(radius+4+len),Math.sin(a)*(radius+4+len));ctx.stroke();
    }
    ctx.strokeStyle='rgba(170,202,178,.18)';ctx.setLineDash([3,6]);ctx.beginPath();ctx.moveTo(-radius*1.16,0);ctx.lineTo(radius*1.16,0);ctx.moveTo(0,-radius*1.16);ctx.lineTo(0,radius*1.16);ctx.stroke();ctx.restore();
    const edges=[];
    for(const {vertices,kind} of [...rings,...connectors]) {
      let prev=project(vertices[0]);
      for(let i=1;i<vertices.length;i++) {
        const next=project(vertices[i]);
        edges.push({a:prev,b:next,z:(prev[2]+next[2])*.5,kind});prev=next;
      }
    }
    edges.sort((a,b)=>a.z-b.z);
    ctx.lineCap='round';
    for(const e of edges) {
      const f=Math.max(0,Math.min(1,(e.z+1.5)/3));
      const bright=e.kind==='accent';
      ctx.strokeStyle=bright?`rgba(211,250,130,${.20+f*.56})`:e.kind==='inner'?`rgba(128,179,158,${.13+f*.36})`:`rgba(139,184,163,${.14+f*.42})`;
      ctx.lineWidth=bright?1.35:0.75;
      ctx.beginPath();ctx.moveTo(e.a[0],e.a[1]);ctx.lineTo(e.b[0],e.b[1]);ctx.stroke();
    }
    for(const {v,bright} of points) {
      const p=project(v);ctx.fillStyle=bright?'#d4fa78':`rgba(159,205,179,${.20+(p[2]+1.2)*.17})`;
      ctx.beginPath();ctx.arc(p[0],p[1],bright?1.65:1,0,TAU);ctx.fill();
    }
    // A moving signal sweeps an internal helical path.
    const a=time*1.35, z=Math.sin(time*.6)*.7;
    const q=project([.53*Math.cos(a),.53*Math.sin(a),z]);
    const glow=ctx.createRadialGradient(q[0],q[1],0,q[0],q[1],16);
    glow.addColorStop(0,'rgba(213,250,120,.75)');glow.addColorStop(1,'rgba(213,250,120,0)');
    ctx.fillStyle=glow;ctx.beginPath();ctx.arc(q[0],q[1],16,0,TAU);ctx.fill();
    ctx.fillStyle='#e5ff9e';ctx.beginPath();ctx.arc(q[0],q[1],2.8,0,TAU);ctx.fill();
  }
  function loop(now) {
    raf=0;
    if(paused||!visible||document.hidden) { last=0; return; }
    time+=last?Math.min((now-last)/1000,.045):0; last=now;
    px+=(targetX-px)*.055;py+=(targetY-py)*.055;
    draw();raf=requestAnimationFrame(loop);
  }
  function sync() {
    if (raf) cancelAnimationFrame(raf);
    raf=0;last=0;
    if(!paused&&visible&&!document.hidden) raf=requestAnimationFrame(loop);
    else draw();
  }
  function updateMotionButton() {
    motionButton.setAttribute('aria-pressed',String(paused));
    motionButton.setAttribute('aria-label',paused?'Play animation':'Pause animation');
    $('.motion-label',motionButton).textContent=paused?'PLAY':'PAUSE';
    $('.pause-icon',motionButton).textContent=paused?'\u25b6':'\u2759\u2759';
    document.body.classList.toggle('motion-paused', paused);
    $('.visual-caption span:last-child').textContent=paused?'Animation paused':'Move pointer to explore';
  }
  motionButton.addEventListener('click',()=>{paused=!paused;updateMotionButton();sync();});
  reducedMotion.addEventListener('change',e=>{paused=e.matches;updateMotionButton();sync();});
  frame.addEventListener('pointermove',e=>{
    if(paused||e.pointerType==='touch')return;
    const r=frame.getBoundingClientRect();
    targetX=(e.clientX-r.left)/r.width*2-1;
    targetY=(e.clientY-r.top)/r.height*2-1;
  },{passive:true});
  frame.addEventListener('pointerleave',()=>{targetX=0;targetY=0;});
  if('ResizeObserver' in window) new ResizeObserver(resize).observe(frame); else addEventListener('resize',resize);
  if('IntersectionObserver' in window) new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync();},{threshold:.02}).observe(frame);
  document.addEventListener('visibilitychange',sync);
  updateMotionButton();resize();sync();
}
