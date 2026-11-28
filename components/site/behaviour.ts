/* Page behaviour, ported from the design's app.js.
   The markup is rendered on the server (Site.tsx). This adds: the nav indicator and scroll spy,
   stat count-up, the two rings, the logo diamond and its popover, scroll entrances,
   the message forms, the floating pfp button and the one-time popup.
   boot() returns a cleanup function so React can unmount it cleanly. */

type Opts = { email: string; subject: string; popupSeconds: number };

export function boot(opts: Opts): () => void {
  const ac = new AbortController();
  const sig = { signal: ac.signal } as AddEventListenerOptions;
  const passive = { signal: ac.signal, passive: true } as AddEventListenerOptions;
  const cleanups: Array<() => void> = [];
  let dead = false;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  const $ = <T extends Element = HTMLElement>(sel: string, root?: ParentNode | null) => (root || document).querySelector(sel) as T | null;
  const $$ = <T extends Element = HTMLElement>(sel: string, root?: ParentNode | null) => Array.from((root || document).querySelectorAll(sel)) as T[];
  function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string | null, text?: string | null) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
  const fontsReady = (fn: () => void) => {
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!dead) fn(); });
  };
  const observe = (cb: IntersectionObserverCallback, o?: IntersectionObserverInit) => {
    const io = new IntersectionObserver(cb, o);
    cleanups.push(() => io.disconnect());
    return io;
  };

  /* ---------- Nav ---------- */
  const links = $$<HTMLAnchorElement>("#navList a");
  const track = $("#track")!, trackIn = $("#trackIn")!, ind = $("#ind")!;
  function placeInd(instant: boolean) {
    const a = links.filter((l) => l.getAttribute("aria-current") === "true")[0];
    if (!a || a.offsetParent === null) { ind.classList.remove("on"); return; }
    const t = trackIn.getBoundingClientRect(), r = a.getBoundingClientRect();
    if (instant) ind.classList.add("still");
    ind.style.width = r.width + "px";
    ind.style.height = r.height + "px";
    ind.style.top = r.top - t.top + "px";
    ind.style.transform = "translateX(" + (r.left - t.left) + "px)";
    ind.classList.add("on");
    if (instant) { void ind.offsetWidth; ind.classList.remove("still"); }
    if (track.scrollWidth > track.clientWidth + 1) {
      const left = a.offsetLeft - (track.clientWidth - a.offsetWidth) / 2;
      track.scrollTo({ left: Math.max(0, left), behavior: instant || reduced.matches ? "auto" : "smooth" });
    }
  }

  /* ---------- Stats (count up when in view) ---------- */
  const statEls = $$<HTMLElement>(".stat-num");
  const fmt = (n: number, suffix: string) => Math.round(n).toLocaleString("en-US") + suffix;
  function countUp(num: HTMLElement) {
    if (num.dataset.done) return;
    num.dataset.done = "1";
    const target = Number(num.dataset.value), suffix = num.dataset.suffix || "";
    if (reduced.matches) { num.textContent = fmt(target, suffix); return; }
    const start = performance.now(), dur = 1700;
    const step = (now: number) => {
      if (dead) return;
      const p = clamp((now - start) / dur, 0, 1);
      const e = 1 - Math.pow(1 - p, 3);
      num.textContent = fmt(target * e, suffix);
      if (p < 1) requestAnimationFrame(step); else num.textContent = fmt(target, suffix);
    };
    step(start);
  }
  if (!reduced.matches) statEls.forEach((n) => { n.textContent = "0" + (n.dataset.suffix || ""); });
  const so = observe((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { countUp(en.target as HTMLElement); so.unobserve(en.target); } });
  }, { threshold: 0.6 });
  statEls.forEach((n) => so.observe(n));

  /* ---------- Viewer: the card a visitor picks opens slightly larger, with sound and full screen ---------- */
  const viewer = $("#viewer"), viewerMedia = $("#viewerMedia"), viewerTitle = $("#viewerTitle");
  const viewerOpenLink = $<HTMLAnchorElement>("#viewerOpen"), viewerFs = $<HTMLButtonElement>("#viewerFs"), viewerClose = $<HTMLButtonElement>("#viewerClose");
  let viewerReturn: HTMLElement | null = null;
  const viewerListeners: Array<(open: boolean) => void> = [];
  const viewerIsOpen = () => !!viewer && !viewer.hidden;
  function openViewer(card: HTMLElement) {
    if (!viewer || !viewerMedia) return;
    const kind = card.dataset.kind || "none", src = card.dataset.src || "", poster = card.dataset.poster || "", t = card.dataset.title || "";
    viewerMedia.textContent = "";
    viewerMedia.dataset.kind = kind;
    let fsTarget: HTMLElement | null = null;
    if (kind === "video") {
      const v = el("video");
      v.src = src; v.controls = true; v.autoplay = true; v.playsInline = true; v.preload = "auto";
      if (poster) v.poster = poster;
      v.setAttribute("aria-label", t);
      viewerMedia.appendChild(v); fsTarget = v;
      v.play().catch(() => {});
    } else if (kind === "embed") {
      const f = el("iframe");
      f.src = src; f.title = t; f.allow = "autoplay; fullscreen; picture-in-picture; encrypted-media"; f.allowFullscreen = true;
      f.referrerPolicy = "strict-origin-when-cross-origin";
      viewerMedia.appendChild(f); fsTarget = f;
    } else if (poster || kind === "image") {
      const img = el("img"); img.src = kind === "image" ? src : poster; img.alt = t;
      viewerMedia.appendChild(img); fsTarget = img;
    } else {
      viewerMedia.appendChild(el("span", "viewer-empty", kind === "link" ? "" : "Coming soon."));
    }
    if (viewerTitle) viewerTitle.textContent = t;
    if (viewerOpenLink) {
      viewerOpenLink.hidden = kind !== "link";
      if (kind === "link") viewerOpenLink.href = src;
    }
    if (viewerFs) {
      const canFs = !!fsTarget && (!!document.fullscreenEnabled || (fsTarget instanceof HTMLVideoElement && "webkitEnterFullscreen" in fsTarget));
      viewerFs.hidden = !canFs;
      viewerFs.onclick = () => {
        if (!fsTarget) return;
        if (document.fullscreenElement) { document.exitFullscreen().catch(() => {}); return; }
        if (fsTarget.requestFullscreen) fsTarget.requestFullscreen().catch(() => {});
        else (fsTarget as HTMLVideoElement & { webkitEnterFullscreen?: () => void }).webkitEnterFullscreen?.();
      };
    }
    viewerReturn = card;
    viewer.hidden = false;
    document.documentElement.classList.add("viewer-open");
    viewerListeners.forEach((fn) => fn(true));
    (kind === "link" && viewerOpenLink ? viewerOpenLink : viewerClose)?.focus({ preventScroll: true });
  }
  function closeViewer() {
    if (!viewerIsOpen() || !viewer || !viewerMedia) return;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    viewerMedia.querySelectorAll("video").forEach((v) => v.pause());
    viewerMedia.textContent = "";              // stops embeds and frees the video
    viewer.hidden = true;
    document.documentElement.classList.remove("viewer-open");
    viewerListeners.forEach((fn) => fn(false));
    try { viewerReturn?.focus({ preventScroll: true }); } catch {}
  }
  viewerClose?.addEventListener("click", closeViewer, sig);
  viewer?.addEventListener("click", (e) => { if (e.target === viewer) closeViewer(); }, sig);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && viewerIsOpen()) { e.stopImmediatePropagation(); closeViewer(); } }, { signal: ac.signal, capture: true });
  cleanups.push(() => { if (viewerIsOpen()) closeViewer(); });

  /* ---------- Rings ----------
     Normal sections: nothing pins and the page scrolls straight through.
     Each ring turns slowly on its own. Visitors drag/swipe it or use the arrows to browse
     back and forth; it pauses while they do (and while hovered), then picks up again.
     Tapping a side card swings it to the front; tapping the front card opens the viewer.
     Cards sit on a regular polygon so neighbours meet exactly at their edges:
       radius = (cardSize / 2) / tan(PI / cardCount)                                        */
  function makeRing(o: { ring: HTMLElement | null; sec: HTMLElement | null; stage: HTMLElement | null; axis: "x" | "y"; tilt: string }) {
    const { ring, sec, stage } = o;
    if (!ring || !sec || !stage) return;
    const wrap = ring.parentNode as HTMLElement;
    const cards = Array.from(ring.children) as HTMLElement[];
    const N = cards.length;
    if (!N) return;
    const vertical = o.axis === "x";
    const sgn = vertical ? 1 : -1;
    const n = Math.max(N, 3);
    const step = 360 / n;
    const AUTO = 0.11;                         // cards per second when turning on its own
    let R = 0, pos = 0, target: number | null = null, speed = AUTO;
    let intro = 160, introStart: number | null = null, introDone = false;
    let visible = false, running = false, last = 0;
    let pausedUntil = 0, hovering = false, dragging = false, viewerOpen = false;
    let front = -1;
    // Scroll-linked spin: the ring turns as its section passes through the screen (the page is never held),
    // and spins faster while the visitor is scrolling. Shown angle = pos (drift, drag, arrows) + off (scroll).
    const SCROLL_SPAN = 200 / step;            // cards turned over the section's whole pass through the screen
    const BOOST_MAX = 70 / step;               // extra cards per second at a fast scroll
    let off = -1, boost = 0, lastY = window.scrollY;

    const mod = (a: number, m: number) => ((a % m) + m) % m;
    const shown = () => pos + Math.max(0, off);
    const posFor = (i: number) => {              // nearest pos that puts card i in front
      const want = -sgn * i, cur = shown();
      return pos + ((((want - cur) % n) + n * 1.5) % n) - n / 2;
    };
    function scrollTarget() {
      if (reduced.matches) return 0;
      const r = sec!.getBoundingClientRect(), vh = window.innerHeight;
      return clamp((vh - r.top) / (vh + r.height), 0, 1) * SCROLL_SPAN;
    }

    function layout() {
      const cs = getComputedStyle(ring!);
      const w = parseFloat(cs.width), hgt = parseFloat(cs.height);
      const size = vertical ? hgt : w;
      R = size / 2 / Math.tan(Math.PI / n);
      ring!.dataset.radius = R.toFixed(3); ring!.dataset.size = size.toFixed(3); ring!.dataset.count = String(N);
      cards.forEach((c, i) => { c.style.transform = "rotate" + (vertical ? "X" : "Y") + "(" + i * step + "deg) translateZ(" + R + "px)"; });
      const circ = size / 2 / Math.sin(Math.PI / n);
      const need = (vertical ? 2 * circ + hgt * 0.2 : 2 * circ + w * 0.2) * 1.18;
      const have = (vertical ? stage!.clientHeight : stage!.clientWidth) * 0.96;
      let k = Math.min(1, have / need);
      if (vertical) k = Math.min(k, (stage!.clientWidth * 0.96) / (w * 1.28));
      wrap.style.transform = o.tilt + " scale3d(" + k.toFixed(4) + "," + k.toFixed(4) + "," + k.toFixed(4) + ")";
      draw();
    }
    function draw() {
      const ang = sgn * (shown() * step + intro);
      ring!.style.transform = "translateZ(" + -R + "px) rotate" + (vertical ? "X" : "Y") + "(" + ang + "deg)";
      let f = 0, best = -2;
      cards.forEach((c, i) => {
        const a = mod(i * step + ang + 180, 360) - 180;
        const cos = Math.cos((a * Math.PI) / 180);
        if (cos > best) { best = cos; f = i; }
        const isFront = cos > 0;
        c.style.opacity = (isFront ? 0.4 + 0.6 * Math.max(0, cos) : 0.2).toFixed(3);
        c.classList.toggle("is-back", !isFront);
      });
      if (f !== front) {
        front = f;
        cards.forEach((c, i) => {
          const me = i === f;
          c.classList.toggle("is-front", me);
          c.tabIndex = me ? 0 : -1;
          const v = c.querySelector("video");
          if (v) { if (me && visible && !reduced.matches) v.play().catch(() => {}); else v.pause(); }
        });
      }
    }
    function interact(ms = 3500) { pausedUntil = performance.now() + ms; speed = 0; start(); }
    function frame(now: number) {
      if (!running || dead) return;
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
      const hold = dragging || hovering || viewerOpen || now < pausedUntil;
      // scroll: follow the section's place on screen (smoothed), and measure how fast the page is moving
      const st = scrollTarget();
      off = off < 0 ? st : off + (st - off) * Math.min(1, dt * 10);
      const y = window.scrollY, v = Math.abs(y - lastY) / Math.max(dt, 0.001); lastY = y;
      boost += ((reduced.matches ? 0 : (Math.min(v, 2600) / 2600) * BOOST_MAX) - boost) * Math.min(1, dt * 4);
      if (target != null) {                                   // gliding to a chosen card
        const d = target - pos;
        pos += d * Math.min(1, dt * 9);
        if (Math.abs(d) < 0.002) { pos = target; target = null; }
      } else if (!hold && !reduced.matches) {                 // turning on its own, faster while the page scrolls
        speed += (AUTO - speed) * Math.min(1, dt * 1.5);
        pos += (speed + boost) * dt;
      }
      if (introStart != null && !introDone) {
        const t = clamp((now - introStart) / 1800, 0, 1), e = 1 - Math.pow(1 - t, 3);
        intro = 160 * (1 - e); wrap.style.opacity = String(Math.min(1, e * 2.2));
        if (t >= 1) { introDone = true; intro = 0; wrap.style.opacity = "1"; }
      }
      draw();
      requestAnimationFrame(frame);
    }
    function start() { if (running || dead || !visible) return; running = true; last = performance.now(); lastY = window.scrollY; requestAnimationFrame(frame); }
    function stop() { running = false; }
    function settle() { intro = 0; introDone = true; wrap.style.opacity = "1"; draw(); }
    function goTo(i: number) {
      target = posFor(mod(i, N));
      interact(5000);
      if (reduced.matches) { pos = target; target = null; draw(); }
    }

    /* Arrows */
    $$<HTMLButtonElement>(".ring-btn", sec).forEach((b) => {
      b.addEventListener("click", () => goTo(front + Number(b.dataset.dir)), sig);
    });

    /* Drag / swipe. Sideways moves turn both rings. The video wheel also follows up/down drags:
       with a mouse anywhere on it, with a finger on a video card (those cards have touch-action: none).
       A vertical swipe anywhere else (title, space around the wheel, the Motion ring) scrolls the page. */
    let downX = 0, downY = 0, downPos = 0, moved = false, lastX = 0, lastT = 0, vel = 0, pid = -1, axisLock: "x" | "y" | null = null;
    let downOnCard = false;
    const pxPerCard = () => (parseFloat(getComputedStyle(ring).width) || 300) * 0.9;
    const pxPerCardV = () => (parseFloat(getComputedStyle(ring).height) || 200) * 0.9;
    stage.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      pid = e.pointerId; downX = lastX = e.clientX; downY = e.clientY; downPos = pos; lastT = performance.now();
      moved = false; vel = 0; axisLock = null; target = null;
      downOnCard = !!(e.target as Element | null)?.closest?.(".rc");
    }, sig);
    stage.addEventListener("pointermove", (e) => {
      if (e.pointerId !== pid) return;
      const dx = e.clientX - downX, dy = e.clientY - downY;
      if (!axisLock) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        const canVertical = vertical && (e.pointerType === "mouse" || downOnCard);
        axisLock = Math.abs(dx) >= Math.abs(dy) ? "x" : canVertical ? "y" : null;
        if (!axisLock) { pid = -1; return; }                  // a vertical touch swipe off the cards: let the page scroll
        moved = true; dragging = true; stage.classList.add("is-dragging");
        try { stage.setPointerCapture(e.pointerId); } catch {}
        speed = 0;
      }
      const d = axisLock === "x" ? dx : -dy;
      pos = downPos + (sgn * d) / (axisLock === "x" ? pxPerCard() : pxPerCardV());
      const now = performance.now(), cur = axisLock === "x" ? e.clientX : -e.clientY;
      vel = (cur - lastX) / Math.max(1, now - lastT); lastX = cur; lastT = now;
      draw();
    }, sig);
    const endDrag = (e: PointerEvent) => {
      if (e.pointerId !== pid) return;
      pid = -1;
      if (dragging) {
        dragging = false; stage.classList.remove("is-dragging");
        const fling = (sgn * vel * 260) / (axisLock === "y" ? pxPerCardV() : pxPerCard());
        // snap so a card faces the visitor: the shown position (drag + scroll) lands on a whole card
        const o = Math.max(0, off);
        target = Math.round(pos + o + clamp(fling, -2, 2)) - o;
        interact(4000);
      }
    };
    stage.addEventListener("pointerup", endDrag, sig);
    stage.addEventListener("pointercancel", endDrag, sig);

    /* Hover pauses (desktop only) so a card can be picked calmly. */
    stage.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { hovering = true; speed = 0; } }, sig);
    stage.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { hovering = false; interact(1200); } }, sig);

    /* Tap: a side card swings to the front, the front card opens. */
    cards.forEach((c, i) => {
      c.addEventListener("click", (e) => {
        e.preventDefault();
        if (moved) { moved = false; return; }
        if (c.classList.contains("is-back")) return;
        if (i === front && target == null) openViewer(c);
        else goTo(i);
      }, sig);
      c.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openViewer(c); }
        else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); goTo(front + 1); requestAnimationFrame(() => cards[front]?.focus({ preventScroll: true })); }
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); goTo(front - 1); requestAnimationFrame(() => cards[front]?.focus({ preventScroll: true })); }
      }, sig);
      c.addEventListener("dragstart", (e) => e.preventDefault(), sig);
    });
    viewerListeners.push((open) => {
      viewerOpen = open;
      if (open) cards.forEach((c) => c.querySelector("video")?.pause());
      else { interact(2500); front = -1; draw(); }
    });

    layout();
    window.addEventListener("resize", layout, sig);
    fontsReady(layout);
    observe((en) => {
      visible = en[0].isIntersecting;
      if (visible) { start(); front = -1; draw(); }
      else { stop(); cards.forEach((c) => c.querySelector("video")?.pause()); }
    }, { rootMargin: "40% 0px" }).observe(sec);         // already turning as the section approaches
    const io = observe((en) => {
      if (!en[0].isIntersecting || introStart != null) return;
      introStart = performance.now();
      if (reduced.matches) settle();
      io.disconnect();
    }, { threshold: 0.3 });
    io.observe(stage);
    document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); else start(); }, sig);
    reduced.addEventListener("change", () => { if (reduced.matches) { speed = 0; settle(); } }, sig);
    if (reduced.matches) { speed = 0; settle(); }
    cleanups.push(stop);
  }
  makeRing({ ring: $("#ring"), sec: $("#motion"), stage: $("#mStage"), axis: "y", tilt: "rotateX(-14deg)" });
  makeRing({ ring: $("#vring"), sec: $("#videos"), stage: $("#vStage"), axis: "x", tilt: "rotateY(-12deg)" });

  /* ---------- Projects: a diamond of logos ----------
     Rows widen then narrow (1-2-3-2-1 ...), built from the number of projects.
     If the count does not fill a perfect diamond, the outer tips are dropped first. */
  (function projects() {
    const wrap = $("#projWrap"), ul = $("#projGrid");
    if (!wrap || !ul) return;
    const lis = $$<HTMLLIElement>(".proj", ul);
    const N = lis.length;
    if (!N) return;
    function diamondRows(n: number) {
      let k = 1; while (k * k < n) k++;
      const counts: number[] = [];
      for (let r = 0; r < 2 * k - 1; r++) counts.push(k - Math.abs(r - (k - 1)));
      for (let drop = k * k - n; drop > 0; drop--) {
        let best = -1, bestKey = -1;
        for (let r = 0; r < counts.length; r++) {
          if (counts[r] < 1) continue;
          const d = r - (k - 1);
          const key = Math.abs(d) * 1000 + counts[r] * 2 + (d > 0 ? 1 : 0);
          if (key > bestKey) { bestKey = key; best = r; }
        }
        counts[best]--;
      }
      return counts.filter((c) => c > 0);
    }
    const safeUrl = (u: string) => (/^(https?:|\/|#)/i.test(u || "") ? u : "#");
    type It = { li: HTMLLIElement; ctl: HTMLElement; name: string; posts: { title: string; url: string }[] };
    const items: It[] = lis.map((li) => {
      const ctl = $(".logo", li)!;
      const label = $(".p-label", li)!;
      let posts: It["posts"] = [];
      try { posts = JSON.parse(li.dataset.posts || "[]"); } catch {}
      const nudge = () => {
        label.style.removeProperty("--sh");
        const r = label.getBoundingClientRect(), vw = document.documentElement.clientWidth;
        let sh = 0;
        if (r.left < 8) sh = 8 - r.left; else if (r.right > vw - 8) sh = vw - 8 - r.right;
        if (sh) label.style.setProperty("--sh", sh + "px");
      };
      li.addEventListener("mouseenter", nudge, sig);
      ctl.addEventListener("focus", nudge, sig);
      return { li, ctl, name: li.dataset.name || "Project", posts };
    });

    function layout() {
      const W = wrap!.clientWidth || 300;
      const rows = diamondRows(N);
      const m = Math.max(...rows);
      const dMax = W < 600 ? 72 : 84;
      let g = 1.5;
      let D = m > 1 ? Math.min(dMax, W / ((m - 1) * g + 1)) : dMax;
      if (D < 44 && m > 1) { g = Math.max(1.1, (W / 44 - 1) / (m - 1)); D = Math.min(dMax, W / ((m - 1) * g + 1)); }
      const sx = D * g, sy = sx * 0.866;
      let idx = 0;
      rows.forEach((cnt, r) => {
        for (let j = 0; j < cnt; j++) {
          const it = items[idx++];
          const cx = W / 2 + (j - (cnt - 1) / 2) * sx, cy = D / 2 + r * sy;
          it.li.style.width = it.li.style.height = D + "px";
          it.li.style.left = cx - D / 2 + "px"; it.li.style.top = cy - D / 2 + "px";
        }
      });
      ul!.style.height = (rows.length - 1) * sy + D + "px";
      ul!.dataset.rows = rows.join("-"); ul!.dataset.size = D.toFixed(2); ul!.dataset.gap = sx.toFixed(2);
    }
    layout();
    let lt: ReturnType<typeof setTimeout> | undefined;
    window.addEventListener("resize", () => { closePop(false); clearTimeout(lt); lt = setTimeout(layout, 60); }, sig);
    cleanups.push(() => clearTimeout(lt));
    fontsReady(layout);

    const pop = el("div", "postpop");
    pop.id = "postPop"; pop.hidden = true; pop.tabIndex = -1; pop.setAttribute("role", "dialog");
    let open: It | null = null;
    wrap.appendChild(pop);
    cleanups.push(() => pop.remove());
    function closePop(returnFocus: boolean) {
      if (!open) return;
      const o = open; open = null;
      pop.hidden = true; o.ctl.setAttribute("aria-expanded", "false");
      if (returnFocus) { try { o.ctl.focus({ preventScroll: true }); } catch {} }
    }
    function place(o: It) {
      const vw = document.documentElement.clientWidth, vh = window.innerHeight, mobile = vw < 900;
      const nav = $(".nav")!.getBoundingClientRect();
      const top = mobile ? 12 : nav.bottom + 10, bottom = mobile ? nav.top - 10 : vh - 12;
      pop.style.maxHeight = ""; pop.style.visibility = "hidden"; pop.hidden = false;
      const pw = pop.offsetWidth, r = o.ctl.getBoundingClientRect(), gap = 12;
      let ph = pop.offsetHeight, x: number, y: number;
      if (!mobile && vw - r.right >= pw + gap + 12) { x = r.right + gap; y = r.top + r.height / 2 - ph / 2; }
      else if (!mobile && r.left >= pw + gap + 12) { x = r.left - gap - pw; y = r.top + r.height / 2 - ph / 2; }
      else {
        x = r.left + r.width / 2 - pw / 2;
        y = bottom - (r.bottom + gap) >= ph || bottom - r.bottom >= r.top - top ? r.bottom + gap : r.top - gap - ph;
      }
      x = Math.max(12, Math.min(x, vw - 12 - pw));
      const maxH = bottom - top; if (ph > maxH) { pop.style.maxHeight = maxH + "px"; ph = maxH; }
      y = Math.max(top, Math.min(y, bottom - ph));
      const wr = wrap!.getBoundingClientRect();
      pop.style.left = x - wr.left + "px"; pop.style.top = y - wr.top + "px";
      pop.style.visibility = "";
    }
    function openPop(o: It) {
      if (open === o) { closePop(true); return; }
      closePop(false);
      pop.textContent = "";
      pop.setAttribute("aria-label", o.name + ": posts");
      const head = el("div", "pp-head"); head.appendChild(el("h3", null, o.name));
      const x = el("button", "x", "×"); x.type = "button"; x.setAttribute("aria-label", "Close the list of posts");
      x.addEventListener("click", () => closePop(true));
      head.appendChild(x); pop.appendChild(head);
      const list = el("ul", "pp-list");
      o.posts.forEach((ps) => {
        const row = el("li", "pp-row");
        row.appendChild(el("span", "pp-title", ps.title || "Post"));
        const a = el("a", "btn", "Read"); a.href = safeUrl(ps.url); a.target = "_blank"; a.rel = "noopener noreferrer";
        a.setAttribute("aria-label", "Read: " + (ps.title || "post") + " (opens in a new tab)");
        row.appendChild(a); list.appendChild(row);
      });
      pop.appendChild(list);
      open = o; o.ctl.setAttribute("aria-expanded", "true");
      place(o);
      try { pop.focus({ preventScroll: true }); } catch {}
    }
    items.forEach((o) => { if (o.posts.length > 1) o.ctl.addEventListener("click", () => openPop(o), sig); });
    document.addEventListener("pointerdown", (e) => {
      if (!open) return;
      if (pop.contains(e.target as Node) || open.ctl.contains(e.target as Node)) return;
      closePop(false);
    }, sig);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && open) closePop(true); }, sig);
  })();

  /* ---------- Scroll entrances (each section its own, played once) ---------- */
  (function entrances() {
    if (!document.documentElement.classList.contains("js")) return;
    const lineEls = $$<HTMLParagraphElement>("#aboutBody p");
    function splitLines(p: HTMLParagraphElement) {
      const text = p.dataset.text || (p.dataset.text = p.textContent || "");
      const words = text.split(" ");
      p.textContent = "";
      // Measure a few px narrower than the real width so a joined line never re-wraps when rendered.
      p.style.width = Math.max(0, p.clientWidth - 6) + "px";
      const spans = words.map((w, i) => {
        const s = el("span", null, w); s.style.whiteSpace = "nowrap"; p.appendChild(s);
        if (i < words.length - 1) p.appendChild(document.createTextNode(" "));
        return s;
      });
      const lines: string[][] = [];
      let top: number | null = null;
      spans.forEach((sp, i) => {
        const t = sp.offsetTop;
        if (top === null || Math.abs(t - top) > 3) { lines.push([]); top = t; }
        lines[lines.length - 1].push(words[i]);
      });
      p.textContent = "";
      p.style.removeProperty("width");
      lines.forEach((ws, i) => {
        const ln = el("span", "ln"), inner = el("span", "ln-i", ws.join(" "));
        inner.style.setProperty("--i", String(i));
        ln.appendChild(inner); p.appendChild(ln);
      });
      p.dataset.w = String(p.clientWidth);
      p.classList.add("split");
    }
    lineEls.forEach((p) => { p.classList.add("rv", "rv-lines"); p.dataset.step = "0"; splitLines(p); });
    cleanups.push(() => lineEls.forEach((p) => { if (p.dataset.text != null) p.textContent = p.dataset.text; }));
    const resplit = () => lineEls.forEach((p) => { if (String(p.clientWidth) !== p.dataset.w || !p.classList.contains("split")) splitLines(p); });
    fontsReady(() => lineEls.forEach(splitLines));
    let rt: ReturnType<typeof setTimeout> | undefined;
    window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(resplit, 150); }, sig);
    cleanups.push(() => clearTimeout(rt));

    const tag = (sel: string, kind: string, step: number) =>
      $$(sel).forEach((n) => { n.classList.add("rv", kind); n.dataset.step = String(step || 0); });
    tag(".title", "rv-glow", 0);
    tag(".step", "rv-rise", 70);            // What I Do: rise, one after another
    tag(".stat", "rv-draw", 80);            // Stats: the rule draws, then the row settles
    tag(".t-row", "rv-slide", 80);          // Threads: slide in from the left
    tag(".build", "rv-scale", 90);          // Builds: settle into place
    tag(".proj", "rv-gather", 45);          // Collaborations: logos gather into the diamond
    tag(".note", "rv-focus", 140);          // Working on: come into focus, in order
    tag(".talk-intro, .c-row, #talkForm", "rv-lift", 70);   // Let's Talk: lift in
    // Logos start a little further out from the diamond's centre, then gather in.
    const grid = $("#projGrid");
    if (grid) {
      const gw = grid.clientWidth, gh = grid.clientHeight;
      $$<HTMLElement>(".proj", grid).forEach((li) => {
        const cx = li.offsetLeft + li.offsetWidth / 2 - gw / 2, cy = li.offsetTop + li.offsetHeight / 2 - gh / 2;
        li.style.setProperty("--gx", (cx * 0.35).toFixed(1) + "px");
        li.style.setProperty("--gy", (cy * 0.35).toFixed(1) + "px");
      });
    }

    const targets = $$(".rv");
    const order = (a: IntersectionObserverEntry, b: IntersectionObserverEntry) => (a.target.compareDocumentPosition(b.target) & 4 ? -1 : 1);
    const timers: ReturnType<typeof setTimeout>[] = [];
    cleanups.push(() => timers.forEach(clearTimeout));
    const io = observe((entries) => {
      entries.filter((e) => e.isIntersecting).sort(order).forEach((e, k) => {
        const t = e.target as HTMLElement;
        const st = Number(t.dataset.step) || 0;
        t.style.setProperty("--rv-delay", k * st + "ms");
        t.classList.add("in");
        timers.push(setTimeout(() => t.style.setProperty("--rv-delay", "0ms"), k * st + 1500));
        io.unobserve(t);
      });
    }, { threshold: 0.15, rootMargin: "0px 0px -12% 0px" });
    targets.forEach((t) => io.observe(t));
  })();

  /* ---------- Popup state (localStorage with in-memory fallback) ---------- */
  const KEY = "nimi_popup_done";
  let memDone = false;
  const popupDone = () => { if (memDone) return true; try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };
  const markPopupDone = () => { memDone = true; try { localStorage.setItem(KEY, "1"); } catch {} };

  /* ---------- Message form (used twice: section and panel) ---------- */
  const popup = $("#popup")!, panel = $("#panel")!;
  function buildForm(prefix: string) {
    const f = el("form", "cform"); f.noValidate = true;
    function field(id: string, label: string, type: string, ac?: AutoFill) {
      const w = el("div", "fld");
      const l = el("label", null, label); l.htmlFor = prefix + "-" + id;
      const i = type === "textarea" ? el("textarea") : el("input");
      if (i instanceof HTMLInputElement) { i.type = type; i.autocomplete = ac || "off"; }
      i.id = prefix + "-" + id; i.name = id;
      w.appendChild(l); w.appendChild(i); f.appendChild(w);
      return i;
    }
    const name = field("name", "Name", "text", "name");
    const email = field("email", "Email", "email", "email");
    const msg = field("message", "Message", "textarea");
    const btn = el("button", "btn btn-solid", "Send"); btn.type = "submit";
    const status = el("p", "c-status"); status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite");
    f.appendChild(btn); f.appendChild(status);
    f.addEventListener("submit", (e) => {
      e.preventDefault();
      const okName = name.value.trim().length > 0;
      const okEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim());
      const okMsg = msg.value.trim().length > 0;
      name.setAttribute("aria-invalid", String(!okName));
      email.setAttribute("aria-invalid", String(!okEmail));
      msg.setAttribute("aria-invalid", String(!okMsg));
      if (!(okName && okEmail && okMsg)) {
        status.textContent = "Add your name, a valid email and a message.";
        (!okName ? name : !okEmail ? email : msg).focus();
        return;
      }
      const body = "From: " + name.value.trim() + " (" + email.value.trim() + ")\n\n" + msg.value.trim();
      const url = "mailto:" + opts.email + "?subject=" + encodeURIComponent(opts.subject) + "&body=" + encodeURIComponent(body);
      try { window.location.href = url; } catch {}
      status.textContent = "Opening your email app. If nothing opens, write to " + opts.email + " and paste your message.";
      const cp = el("button", "copy", "Copy message"); cp.type = "button";
      cp.addEventListener("click", () => {
        try { navigator.clipboard.writeText(body).then(() => { cp.textContent = "Copied"; }, () => {}); } catch {}
      });
      status.appendChild(cp);
      markPopupDone();
      hidePopup();
    });
    return f;
  }
  const talkForm = $("#talkForm"), panelForm = $("#panelForm");
  talkForm?.appendChild(buildForm("main"));
  panelForm?.appendChild(buildForm("panel"));
  cleanups.push(() => { if (talkForm) talkForm.textContent = ""; if (panelForm) panelForm.textContent = ""; });

  /* ---------- Floating pfp button + panel ---------- */
  const fab = $("#fab")!, fabBtn = $<HTMLButtonElement>("#fabBtn")!;
  function openPanel() {
    panel.hidden = false; fabBtn.setAttribute("aria-expanded", "true");
    const first = $<HTMLInputElement>("input", panel); if (first) first.focus({ preventScroll: true });
  }
  function closePanel(returnFocus: boolean) {
    if (panel.hidden) return;
    panel.hidden = true; fabBtn.setAttribute("aria-expanded", "false");
    if (returnFocus) fabBtn.focus({ preventScroll: true });
  }
  fabBtn.addEventListener("click", () => { if (panel.hidden) openPanel(); else closePanel(true); }, sig);
  $("#panelClose")!.addEventListener("click", () => closePanel(true), sig);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!popup.hidden) dismissPopup();
    else if (!panel.hidden) closePanel(true);
  }, sig);

  const onScreen = (n: Element) => { const r = n.getBoundingClientRect(); return r.top < window.innerHeight && r.bottom > 0; };
  function openCompose() {
    const talk = $("#talk")!;
    if (onScreen(talk)) { const f = $<HTMLInputElement>("input", talkForm); if (f) f.focus({ preventScroll: false }); }
    else openPanel();
  }

  /* ---------- Popup: after N seconds of visible-tab time, shown once ---------- */
  let seconds = opts.popupSeconds || 180;
  const testFlag = Number(new URLSearchParams(location.search).get("popupTest"));
  if (testFlag > 0 && testFlag < 60) seconds = testFlag;
  let lastFocus: Element | null = null;
  function showPopup() {
    lastFocus = document.activeElement;
    popup.hidden = false;
    $<HTMLButtonElement>("#popYes")!.focus({ preventScroll: true });
  }
  function hidePopup() { popup.hidden = true; }
  function dismissPopup() {
    hidePopup(); markPopupDone();
    if (lastFocus && "focus" in lastFocus) { try { (lastFocus as HTMLElement).focus({ preventScroll: true }); } catch {} }
  }
  $("#popNo")!.addEventListener("click", dismissPopup, sig);
  $("#popYes")!.addEventListener("click", () => { hidePopup(); markPopupDone(); openCompose(); }, sig);
  popup.addEventListener("click", (e) => { if (e.target === popup) dismissPopup(); }, sig);

  let visibleMs = 0, lastTick: number | null = document.visibilityState === "visible" ? performance.now() : null;
  document.addEventListener("visibilitychange", () => {
    const now = performance.now();
    if (document.visibilityState === "hidden") { if (lastTick != null) visibleMs += now - lastTick; lastTick = null; }
    else lastTick = now;
  }, sig);
  const popTimer = setInterval(() => {
    if (popupDone()) { clearInterval(popTimer); return; }
    const now = performance.now();
    const total = visibleMs + (lastTick != null ? now - lastTick : 0);
    if (total >= seconds * 1000 && panel.hidden && !viewerIsOpen()) {
      clearInterval(popTimer);
      markPopupDone();
      showPopup();
    }
  }, 500);
  cleanups.push(() => clearInterval(popTimer));

  /* ---------- Drift, hero depth and the closing fill ----------
     One rAF loop that only runs while something is still settling. Every value is lerped
     so it glides just behind the scroll instead of snapping to it. Nothing here pins or hijacks scroll. */
  (function scrollScene() {
    if (reduced.matches) return;
    // How warm the ground is under each section (0 = the base sand, 1 = deepest). The rings get the warmest.
    const GROUND: Record<string, number> = {
      hero: 0, about: 0.12, what: 0.22, stats: 0.4, threads: 0.5, motion: 0.85, videos: 1,
      builds: 0.42, projects: 0.28, now: 0.18, closing: 0.6, talk: 0, footer: 0,
    };
    const bg = $(".bg"), heroEl = $("#hero"), closing = $<HTMLParagraphElement>(".closing p");
    const parts = $$<HTMLElement>("[data-sec]").filter((s) => s.id in GROUND);
    const em = closing ? $<HTMLElement>("em", closing) : null;
    let words: HTMLElement[] = [];

    // Closing line: wrap each word of the lead text so it can fill in under the scroll.
    if (closing && document.documentElement.classList.contains("js")) {
      const original = Array.from(closing.childNodes);
      original
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .forEach((n) => {
          const frag = document.createDocumentFragment();
          (n.textContent || "").split(/(\s+)/).forEach((w) => {
            if (!w) return;
            if (/^\s+$/.test(w)) { frag.appendChild(document.createTextNode(w)); return; }
            const sp = el("span", "cw", w);
            frag.appendChild(sp);
            words.push(sp);
          });
          n.replaceWith(frag);
        });
      cleanups.push(() => {
        closing.replaceChildren(...original);
        em?.style.removeProperty("--em");
        words = [];
      });
    }

    const cur = { g: 0, name: 0, pfp: 0, fill: -1 };
    let raf = 0;

    function targets() {
      const vh = window.innerHeight, mid = vh * 0.5;
      // Ground: the section under the middle of the screen, blending into the next over its last 35%.
      let g = 0;
      for (let i = 0; i < parts.length; i++) {
        const r = parts[i].getBoundingClientRect();
        if (r.top <= mid && r.bottom > mid) {
          const a = GROUND[parts[i].id];
          const nx = parts[i + 1] ? GROUND[parts[i + 1].id] : a;
          const t = clamp(((mid - r.top) / Math.max(1, r.height) - 0.65) / 0.35, 0, 1);
          g = a + (nx - a) * t;
          break;
        }
      }
      const y = window.scrollY;
      const hp = heroEl ? clamp(y / Math.max(1, heroEl.offsetHeight), 0, 1) : 1;
      let fill = 1;
      if (closing) {
        const r = closing.getBoundingClientRect();
        fill = clamp((vh * 0.92 - r.top) / (vh * 0.5), 0, 1);
      }
      // Side by side (desktop): name lifts away, portrait lags behind. Stacked (phone, portrait on top):
      // both rise, the portrait faster, so the two never converge.
      const stacked = window.innerWidth < 860;
      return { g, name: stacked ? -hp * 18 : -hp * 70, pfp: stacked ? -hp * 54 : hp * 46, fill };
    }

    function apply() {
      const t = targets();
      let moving = false;
      const step = (a: number, b: number, k: number, eps: number) => {
        const d = b - a;
        if (Math.abs(d) <= eps) return b;
        moving = true;
        return a + d * k;
      };
      cur.g = step(cur.g, t.g, 0.1, 0.002);
      cur.name = step(cur.name, t.name, 0.16, 0.05);
      cur.pfp = step(cur.pfp, t.pfp, 0.12, 0.05);
      cur.fill = cur.fill < 0 ? t.fill : step(cur.fill, t.fill, 0.18, 0.002);

      if (bg) {
        bg.style.setProperty("--warm", cur.g.toFixed(3));
      }
      if (heroEl) {
        heroEl.style.setProperty("--hy-name", cur.name.toFixed(1) + "px");
        heroEl.style.setProperty("--hy-pfp", cur.pfp.toFixed(1) + "px");
      }
      if (words.length) {
        const n = words.length, span = 1.15; // neighbours overlap so the fill reads as one sweep
        words.forEach((w, i) => {
          const local = clamp((cur.fill * (n + span) - i) / span, 0, 1);
          w.style.setProperty("--w", (0.2 + 0.8 * local).toFixed(3));
        });
        em?.style.setProperty("--em", clamp((cur.fill - 0.7) / 0.3, 0, 1).toFixed(3));
      }
      raf = moving && !dead ? requestAnimationFrame(apply) : 0;
    }

    const kick = () => { if (!raf && !dead) raf = requestAnimationFrame(apply); };
    window.addEventListener("scroll", kick, passive);
    window.addEventListener("resize", kick, sig);
    cleanups.push(() => { if (raf) cancelAnimationFrame(raf); });
    kick();
  })();

  /* ---------- Scroll watching: active link, floating button ---------- */
  const secs = $$("[data-sec]");
  const mapTo: Record<string, string | null> = { closing: "talk", hero: null, footer: "talk" };
  let current: string | null | undefined;
  const hero = $("#hero")!, talk = $("#talk")!;
  function spy() {
    const line = window.innerHeight * 0.38;
    let cur: string | null = null;
    secs.forEach((s) => { if (s.getBoundingClientRect().top <= line) cur = s.id; });
    const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
    if (atEnd) cur = "talk";
    const navId = cur != null && cur in mapTo ? mapTo[cur] : cur;
    if (navId !== current) {
      current = navId;
      links.forEach((l) => { if (l.dataset.target === navId) l.setAttribute("aria-current", "true"); else l.removeAttribute("aria-current"); });
      placeInd(false);
    }
    const past = hero.getBoundingClientRect().bottom < window.innerHeight * 0.45;
    const talkOn = onScreen(talk);
    fab.classList.toggle("is-on", past && !talkOn);
    if (talkOn) closePanel(false);
  }
  let ticking = false;
  window.addEventListener("scroll", () => {
    if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; if (!dead) spy(); }); }
  }, passive);
  window.addEventListener("resize", () => { placeInd(true); spy(); }, sig);
  fontsReady(() => placeInd(true));
  spy(); placeInd(true);

  return () => {
    dead = true;
    ac.abort();
    cleanups.forEach((fn) => { try { fn(); } catch {} });
  };
}
