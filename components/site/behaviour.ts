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

  /* ---------- Rings ----------
     Cards sit on a regular polygon so neighbours meet exactly at their edges:
       radius = (cardSize / 2) / tan(PI / cardCount)
     cardSize = card width for the Motion ring (turns around Y), card height for the Video wheel (turns around X). */
  function makeRing(o: { ring: HTMLElement | null; sec: HTMLElement | null; stage: HTMLElement | null; axis: "x" | "y"; tilt: string }) {
    const { ring, sec, stage } = o;
    if (!ring || !sec || !stage) return;
    const wrap = ring.parentNode as HTMLElement;
    const cards = Array.from(ring.children) as HTMLElement[];
    const N = cards.length;
    if (!N) return;
    const vertical = o.axis === "x";
    const sgn = vertical ? 1 : -1;
    let R = 0, step = 360, drift = 0, boost = 0, intro = 160, introStart: number | null = null, introDone = false;
    let running = false, last = 0, lastY = window.scrollY;

    function layout() {
      const cs = getComputedStyle(ring!);
      const w = parseFloat(cs.width), hgt = parseFloat(cs.height);
      const size = vertical ? hgt : w;
      const n = Math.max(N, 3);
      step = 360 / n;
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
    function progress() {
      const r = sec!.getBoundingClientRect();
      const span = Math.max(1, sec!.offsetHeight - window.innerHeight);
      return clamp(-r.top / span, 0, 1);
    }
    function draw() {
      const p = progress();
      const ang = sgn * (drift + intro + p * 240);
      ring!.style.transform = "translateZ(" + -R + "px) rotate" + (vertical ? "X" : "Y") + "(" + ang + "deg)";
      cards.forEach((c, i) => {
        const a = (((i * step + ang) % 360) + 540) % 360 - 180;
        const cos = Math.cos((a * Math.PI) / 180);
        const front = cos > 0;
        c.style.opacity = (front ? 0.4 + 0.6 * Math.max(0, cos) : 0.2).toFixed(3);
        c.classList.toggle("is-back", !front);
      });
    }
    function frame(now: number) {
      if (!running || dead) return;
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
      const y = window.scrollY, v = Math.abs(y - lastY) / Math.max(dt, 0.001); lastY = y;
      const targetBoost = (Math.min(v, 2600) / 2600) * 70;
      boost += (targetBoost - boost) * Math.min(1, dt * 5);
      drift += (6 + boost) * dt;
      if (introStart != null && !introDone) {
        const t = clamp((now - introStart) / 1800, 0, 1), e = 1 - Math.pow(1 - t, 3);
        intro = 160 * (1 - e); wrap.style.opacity = String(Math.min(1, e * 2.2));
        if (t >= 1) { introDone = true; intro = 0; wrap.style.opacity = "1"; }
      }
      draw();
      requestAnimationFrame(frame);
    }
    function start() { if (running || reduced.matches || dead) return; running = true; last = performance.now(); lastY = window.scrollY; requestAnimationFrame(frame); }
    function stop() { running = false; }
    function settle() { drift = -18; intro = 0; introDone = true; wrap.style.opacity = "1"; draw(); }
    function begin() {
      if (introStart != null) return;
      introStart = performance.now();
      if (reduced.matches) { settle(); return; }
      start();
    }
    layout();
    window.addEventListener("resize", layout, sig);
    fontsReady(layout);
    window.addEventListener("scroll", () => { if (!running) draw(); }, passive);
    observe((en) => { if (en[0].isIntersecting) start(); else stop(); }, { rootMargin: "200px 0px" }).observe(sec);
    const io = observe((en) => { if (en[0].isIntersecting) { begin(); io.disconnect(); } }, { threshold: 0.3 });
    io.observe(stage);
    reduced.addEventListener("change", () => { if (reduced.matches) { stop(); settle(); } else start(); }, sig);
    if (reduced.matches) settle();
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
      const spans = words.map((w, i) => {
        const s = el("span", null, w); p.appendChild(s);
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
    tag(".step", "rv-rise", 130);
    tag(".t-row", "rv-slide", 120);
    tag(".build", "rv-scale", 120);
    tag(".proj", "rv-fade", 140);
    tag(".note", "rv-focus", 200);
    tag(".talk-intro, .c-row, #talkForm", "rv-lift", 110);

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
    }, { threshold: 0.2, rootMargin: "0px 0px -5% 0px" });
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
    if (total >= seconds * 1000 && panel.hidden) {
      clearInterval(popTimer);
      markPopupDone();
      showPopup();
    }
  }, 500);
  cleanups.push(() => clearInterval(popTimer));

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
