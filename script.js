const CONFIG={name:"Junayed Hossain",role:"Web3 Community Manager",code:"ID · 2026 · JH-01",photo:"assets/me-card.webp",strapText:"WEB3 COMMUNITY MANAGER • JUNAYED HOSSAIN • "};
/* ID card */
/* ===== Physics: a rope made of points (Verlet integration) =====
     The strap is 12 points joined by "sticks". Every frame each point keeps its speed, gravity pulls it down,
     then the sticks are fixed back to their length. The card is 4 more points held in a rigid rectangle. */
  const SEGMENTS = 12;    // points in the strap
  const GRAVITY = 0.55;   // higher = heavier, faster drop
  const DAMPING = 0.982;  // lower = stops swinging sooner
  const MAX_SPEED = 16;   // speed limit so a hard throw can't fling the card off screen
  const CLIP_GAP = 16;

  const $ = (s) => document.querySelector(s);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // fill in the card
  $("#cardName").textContent = CONFIG.name;
  $("#cardRole").textContent = CONFIG.role;
  $("#cardCode").textContent = CONFIG.code;
  $("#cardPhoto").src = CONFIG.photo;
  $("#strapText").textContent = CONFIG.strapText.repeat(8);

  const stage = $("#stage"), card = $("#card"), inner = $(".card__inner"), holo = $(".card__holo"), strap = $("#strapPath"), hint = $("#hint");
  let W, H, anchor, segLen, pts = [], cons = [], drag = null, hasDragged = false, settled = 0;

  function build() {
    W = card.offsetWidth; H = card.offsetHeight;
    const sh = stage.clientHeight;
    const restTop = innerWidth>800 ? Math.max(130,(innerHeight-H)/2) : 90;      // where the card ends up
    const ropeLen = Math.max(60, restTop - CLIP_GAP + 20);
    anchor = { x: stage.clientWidth * (innerWidth>800?0.76:0.5), y: -20 };
    segLen = ropeLen / SEGMENTS;
    pts = []; cons = [];
    // start high above the screen so it drops in
    const lift = reduceMotion ? 0 : ropeLen + H + 60, sway = reduceMotion ? 0 : 90;
    for (let i = 0; i <= SEGMENTS; i++) {
      const t = i / SEGMENTS, x = anchor.x + sway * t, y = anchor.y + i * segLen - lift * t;
      pts.push({ x, y, px: x, py: y, w: i === 0 ? 0 : 1 }); // w = 0 means pinned (the anchor)
    }
    const clip = pts[SEGMENTS], top = clip.y + CLIP_GAP, cx = clip.x + (reduceMotion ? 0 : 30);
    [[cx - W / 2, top], [cx + W / 2, top], [cx + W / 2, top + H], [cx - W / 2, top + H]]
      .forEach(([x, y]) => pts.push({ x, y, px: x, py: y, w: 0.35 }));
    const [TL, TR, BR, BL] = [SEGMENTS + 1, SEGMENTS + 2, SEGMENTS + 3, SEGMENTS + 4];
    // strap: may go slack but never stretches (the jerk when it goes tight makes the bounce)
    for (let i = 0; i < SEGMENTS; i++) cons.push({ a: i, b: i + 1, len: segLen, stretchOnly: true });
    // clip to the two top corners, then a rigid card
    const d = Math.hypot(W / 2, CLIP_GAP), diag = Math.hypot(W, H);
    cons.push({ a: SEGMENTS, b: TL, len: d }, { a: SEGMENTS, b: TR, len: d },
      { a: TL, b: TR, len: W }, { a: TR, b: BR, len: H }, { a: BR, b: BL, len: W }, { a: BL, b: TL, len: H },
      { a: TL, b: BR, len: diag }, { a: TR, b: BL, len: diag });
    card.classList.add("ready");
  }

  const corners = () => pts.slice(SEGMENTS + 1, SEGMENTS + 5);

  function solve() {
    for (const c of cons) {
      const A = pts[c.a], B = pts[c.b];
      const dx = B.x - A.x, dy = B.y - A.y, dist = Math.hypot(dx, dy) || 0.0001;
      if (c.stretchOnly && dist <= c.len) continue;
      const diff = (dist - c.len) / dist, wsum = A.w + B.w;
      if (!wsum) continue;
      A.x += dx * diff * (A.w / wsum); A.y += dy * diff * (A.w / wsum);
      B.x -= dx * diff * (B.w / wsum); B.y -= dy * diff * (B.w / wsum);
    }
  }

  // a point on the card from (u, v) = (0..1 across, 0..1 down)
  function bilinear(u, v) {
    const [a, b, c, d] = corners();
    return {
      x: (1-u)*(1-v)*a.x + u*(1-v)*b.x + u*v*c.x + (1-u)*v*d.x,
      y: (1-u)*(1-v)*a.y + u*(1-v)*b.y + u*v*c.y + (1-u)*v*d.y,
      w: [(1-u)*(1-v), u*(1-v), u*v, (1-u)*v],
    };
  }

  function step() {
    for (const p of pts) {
      if (!p.w) continue;
      const vx = clamp((p.x - p.px) * DAMPING, -MAX_SPEED, MAX_SPEED);
      const vy = clamp((p.y - p.py) * DAMPING, -MAX_SPEED, MAX_SPEED);
      p.px = p.x; p.py = p.y;
      p.x += vx; p.y += vy + GRAVITY;
    }
    if (drag) { // pull the grabbed spot of the card toward the pointer
      const g = bilinear(drag.u, drag.v), dx = drag.x - g.x, dy = drag.y - g.y;
      corners().forEach((p, i) => { const k = g.w[i] * 1.6; p.x += dx * k; p.y += dy * k; p.px = lerp(p.px, p.x, 0.25); p.py = lerp(p.py, p.y, 0.25); });
    }
    for (let i = 0; i < 14; i++) solve();
  }

  function render() {
    const [TL, TR, , BL] = corners();
    const ax = (TR.x - TL.x) / W, ay = (TR.y - TL.y) / W, bx = (BL.x - TL.x) / H, by = (BL.y - TL.y) / H;
    card.style.transform = `matrix(${ax},${ay},${bx},${by},${TL.x},${TL.y})`;
    // small 3D tilt from how fast the card moves
    const cxv = (TL.x - TL.px + TR.x - TR.px) / 2, cyv = (TL.y - TL.py + BL.y - BL.py) / 2;
    const ry = clamp(cxv * 2.2, -40, 40), rx = clamp(-cyv * 1.2, -25, 25);
    inner.style.transform = `perspective(900px) rotateY(${ry}deg) rotateX(${rx}deg)`;
    holo.style.setProperty("--gx", `${50 + ry * 1.5 + Math.atan2(ay, ax) * 60}%`);
    holo.style.setProperty("--gy", `${50 + rx * 1.5}%`);
    // strap: a smooth curve through the rope points
    let d = `M ${pts[0].x} ${pts[0].y - 40} L ${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < SEGMENTS; i++) d += ` Q ${pts[i].x} ${pts[i].y} ${(pts[i].x + pts[i+1].x) / 2} ${(pts[i].y + pts[i+1].y) / 2}`;
    d += ` L ${pts[SEGMENTS].x} ${pts[SEGMENTS].y + 6}`;
    strap.setAttribute("d", d);
    if (!hasDragged) {
      const [, , BR, BL2] = corners();
      hint.style.left = `${(BR.x + BL2.x) / 2}px`; hint.style.top = `${Math.max(BR.y, BL2.y) + 22}px`;
      settled = Math.abs(cxv) + Math.abs(cyv) < 0.6 ? settled + 1 : 0;
      hint.classList.toggle("show", settled > 30);
    }
  }

  const loop = () => { step(); render(); requestAnimationFrame(loop); };

  // drag with mouse or finger
  const local = (e) => { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  card.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    const p = local(e), [TL, TR, , BL] = corners();
    const ux = TR.x - TL.x, uy = TR.y - TL.y, vx = BL.x - TL.x, vy = BL.y - TL.y, rx = p.x - TL.x, ry = p.y - TL.y;
    drag = { u: clamp((rx * ux + ry * uy) / (W * W), 0, 1), v: clamp((rx * vx + ry * vy) / (H * H), 0, 1), ...p };
    card.classList.add("dragging"); card.setPointerCapture(e.pointerId);
    if (!hasDragged) { hasDragged = true; hint.classList.remove("show"); }
  });
  card.addEventListener("pointermove", (e) => { if (drag) Object.assign(drag, local(e)); });
  const release = () => { drag = null; card.classList.remove("dragging"); pts.forEach((p) => { p.px = lerp(p.px, p.x, 0.6); p.py = lerp(p.py, p.y, 0.6); }); };
  card.addEventListener("pointerup", release);
  card.addEventListener("pointercancel", release);

  // keep the strap attached when the window size changes
  addEventListener("resize", () => {
    if (!anchor) return;
    const nx = stage.clientWidth * (innerWidth>800?0.76:0.5), dx = nx - anchor.x;
    pts.forEach((p) => { p.x += dx; p.px += dx; }); anchor.x = nx; pts[0].x = pts[0].px = nx;
  });
  

  setTimeout(()=>{build();render();if(!reduceMotion)requestAnimationFrame(loop)},800);
  
/* goo button (exteestudio, MIT) */
(()=>{const CONFIG={label:"let’s collab",link:"#contact",speedTest:true};

  const frame = $("#venomFrame"), hit = $("#venomHit"), status = {};
  hit.textContent = CONFIG.label;
  hit.href = CONFIG.link;
  if (/^https?:/.test(CONFIG.link)) { hit.target = "_blank"; hit.rel = "noopener"; }
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  
  let geo = null, ready = false, rect = null;

  // Time a few real goo frames. Smooth needs ~16 ms per frame for everything; the goo gets 10 ms at most.
  function gpuFastEnough() {
    try {
      const w = frame.contentWindow, v = w.VenomButton, cv = w.document.getElementById("stage");
      const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
      const sync = () => { probe.drawImage(cv, 0, 0, 1, 1); probe.getImageData(0, 0, 1, 1); }; // waits for the GPU
      v._debug.paused = true; sync();
      const t = [];
      for (let i = 0; i < 5; i++) { const s = performance.now(); v._debug.advance(1 / 240); sync(); t.push(performance.now() - s); }
      v._debug.paused = false;
      t.sort((a, b) => a - b);
      status.textContent = `goo frame: ${t[2].toFixed(1)} ms`;
      return t[2] < 10;
    } catch { return false; }
  }

  // put the invisible link exactly over the 3D pill
  const measure = () => { rect = frame.getBoundingClientRect(); };
  const place = () => {
    if (!geo || !ready) return;
    measure();
    Object.assign(hit.style, { left: `${rect.left + geo.cx - geo.hw}px`, top: `${rect.top + geo.cy - geo.hh}px`, width: `${geo.hw * 2}px`, height: `${geo.hh * 2}px` });
  };
  // forward the mouse to the frame (it can't see the mouse itself)
  const send = (t, e) => {
    if (!ready || !rect) return;
    frame.contentWindow.postMessage({ venom: "ptr", t, x: e ? e.clientX - rect.left : 0, y: e ? e.clientY - rect.top : 0, pt: e ? e.pointerType : "mouse" }, "*");
  };
  addEventListener("pointermove", (e) => send("move", e), { passive: true });
  addEventListener("pointerdown", (e) => send("down", e), { passive: true });
  addEventListener("pointerup", (e) => send("up", e), { passive: true });
  document.documentElement.addEventListener("pointerleave", () => send("leave"));
  addEventListener("blur", () => send("leave"));
  addEventListener("resize", () => { measure(); send("layout"); place(); });

  // messages from the frame: "ready", "layout" (where the pill is), "engaged" (goo is holding the cursor)
  addEventListener("message", (m) => {
    if (m.source !== frame.contentWindow || !m.data) return;
    const d = m.data;
    if (d.venom === "layout") { geo = d; place(); }
    if (d.venom === "ready") setTimeout(() => {
      if (CONFIG.speedTest && !gpuFastEnough()) { frame.remove(); status.textContent += " · too slow, using the simple pill"; return; }
      ready = true; measure(); document.documentElement.classList.add("goo-ready"); place();
    }, 400);
    if (d.venom === "engaged") document.documentElement.classList.toggle("venom-engaged", !!d.on);
  });

  // load the heavy 3D last, only on computers, once the page is idle
  if (finePointer && !reduceMotion) {
    const go = () => { frame.src = `collab/venom.html?label=${encodeURIComponent(CONFIG.label)}`; };
    setTimeout(() => ("requestIdleCallback" in window ? requestIdleCallback(go, { timeout: 3000 }) : go()), 800);
  } else {
    frame.remove();
    status.textContent = "Phone or reduced motion: showing the simple pill.";
  }
  })();
/* reveal */
const rv=$("#reveal");let tx=0,ty=0,x=0,y=0,tr=0,r=0;
const at=(e,k)=>{const b=rv.getBoundingClientRect();tx=e.clientX-b.left;ty=e.clientY-b.top;tr=b.width*k};
rv.onpointerenter=e=>{at(e,.2);x=tx;y=ty};rv.onpointermove=e=>at(e,e.buttons?.32:.2);rv.onpointerdown=e=>at(e,.32);rv.onpointerleave=rv.onpointercancel=()=>tr=0;
/* cursor ring */
const m={x:-99,y:-99},els=[[$(".dot"),1],[$(".ring"),.2],[$(".halo"),.12]].map(([el,k])=>({el,k,x:-99,y:-99}));
addEventListener("pointermove",e=>{m.x=e.clientX;m.y=e.clientY;document.body.classList.toggle("hot",!!e.target.closest("a,button,.card"))});
(function f(){els.forEach(o=>{o.x=lerp(o.x,m.x,o.k);o.y=lerp(o.y,m.y,o.k);o.el.style.transform=`translate3d(${o.x}px,${o.y}px,0)`});
x=lerp(x,tx,.18);y=lerp(y,ty,.18);r=lerp(r,tr,.18);rv.style.setProperty("--x",x+"px");rv.style.setProperty("--y",y+"px");rv.style.setProperty("--r",r+"px");requestAnimationFrame(f)})();
/* page */
let last=0;addEventListener("scroll",()=>{const s=scrollY;$("nav").classList.toggle("hide",s>last&&s>200);last=s;$(".bar").style.transform=`scaleX(${s/(document.body.scrollHeight-innerHeight)})`;document.querySelectorAll(".steps li").forEach(l=>l.classList.toggle("on",l.getBoundingClientRect().top<innerHeight*.7))},{passive:true});
document.querySelectorAll("[data-copy]").forEach(b=>b.onclick=()=>navigator.clipboard.writeText(b.dataset.copy).then(()=>b.textContent="Copied"));
