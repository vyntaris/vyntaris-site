// What makes the page behave like the desktop. Without it everything is still there: the panels one
// under the other, every picture shown at once, the commands to be selected by hand.
(() => {
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const NS = "http://www.w3.org/2000/svg";
  const svgEl = (name, attrs) => { const e = document.createElementNS(NS, name); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
  const f = n => n.toFixed(1);

  // the bar's line, dipping under the island
  const bar = $(".bar"), island = $(".island");
  const edge = svgEl("svg", { class: "edge", "aria-hidden": "true" }), edgeFill = svgEl("path", { class: "fill" }), edgeLine = svgEl("path", { class: "line" });
  edge.append(edgeFill, edgeLine); bar.prepend(edge);
  // the island as the shell draws it: a slanted dip of 11, its corners rounded (BarShape.qml, slant)
  const drawEdge = () => {
    const b = bar.getBoundingClientRect(), r = island.getBoundingClientRect(), y = b.height, B = y + 11, lean = 13.2, sh = 12.8;
    const L = r.left - b.left, R = r.right - b.left;
    const pts = [[L - lean - sh, y], [L - lean, y], [L, B], [R, B], [R + lean, y], [R + lean + sh, y]], round = [0, sh, 6.6, 6.6, sh, 0];
    let dip = "";
    for (let i = 1; i < 5; i++) {
      const [x, z] = pts[i], to = (p, k) => { const d = Math.hypot(p[0] - x, p[1] - z); return `${f(x + (p[0] - x) / d * k)} ${f(z + (p[1] - z) / d * k)}`; };
      const k = Math.min(round[i], ...[pts[i - 1], pts[i + 1]].map(p => Math.hypot(p[0] - x, p[1] - z) / 2));
      dip += `L${to(pts[i - 1], k)}Q${f(x)} ${f(z)} ${to(pts[i + 1], k)}`;
    }
    edgeLine.setAttribute("d", `M0 ${y}${dip}L${b.width} ${y}`);
    edgeFill.setAttribute("d", `M${f(L - lean - sh)} 0L${f(L - lean - sh)} ${y}${dip}L${f(R + lean + sh)} ${y}L${f(R + lean + sh)} 0Z`);
    bar.classList.add("edged");
  };
  const edges = new ResizeObserver(drawEdge);
  edges.observe(bar); edges.observe(island);
  document.fonts && document.fonts.ready.then(drawEdge);

  // the clock, the visitor's own
  const clock = $("#clock");
  const fmt = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });
  const tick = () => {
    const d = new Date();
    clock.dateTime = d.toISOString();
    const day = document.createElement("span"), time = document.createElement("span");
    day.textContent = fmt.format(d).replace(",", "");
    time.textContent = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    clock.replaceChildren(...innerWidth < 350 ? [time] : [day, time]); // no room for the day on the smallest phones
    setTimeout(tick, (60 - d.getSeconds()) * 1000);
  };
  tick();

  // a jump to a section far away goes straight there: scrolling past everything on the way shows an empty screen
  document.addEventListener("click", e => {
    const a = e.target.closest('a[href*="#"]');
    if (!a || a.pathname !== location.pathname || a.hash.length < 2) return;
    const to = document.getElementById(decodeURIComponent(a.hash.slice(1)));
    if (to) document.documentElement.style.scrollBehavior = Math.abs(to.getBoundingClientRect().top) > innerHeight * 2 ? "auto" : "";
  });

  // side menus: one page at a time, the next picture already here when it's asked for
  $$(".switcher").forEach(sw => {
    const nav = $(".nav", sw), pages = $$("[data-page]", sw);
    if (!nav) return;
    nav.hidden = false; nav.parentElement.classList.add("on");
    const buttons = $$("button", nav);
    buttons.forEach(b => { b.id = "tab-" + b.dataset.for; b.setAttribute("aria-controls", b.dataset.for); });
    pages.forEach(p => { p.id = p.dataset.page; p.setAttribute("role", "tabpanel"); p.setAttribute("aria-labelledby", "tab-" + p.id); p.tabIndex = 0; });
    // pictures of the same desktop: one screen, its wallpaper still, only the panel changing
    let screen = null;
    const shots = $$(".stage img", sw);
    if (shots.length) {
      screen = document.createElement("div");
      screen.className = "screen waiting";
      const base = new Image();
      base.src = "/shots/island-desktop.webp"; base.alt = ""; base.width = 1216; base.height = 760;
      screen.append(base);
      shots.forEach(img => { img.classList.add("shot"); img.dataset.of = img.closest("[data-page]").dataset.page; img.src = img.dataset.cut; img.loading = "eager"; screen.append(img); });
      $(".panes", sw).prepend(screen);
    }
    let wanted = null, entered = !screen;
    // a panel only ever moves once its picture is ready to draw
    const show = id => {
      const img = shots.find(i => i.dataset.of === id);
      const go = () => { if (wanted === id && entered) shots.forEach(i => i.classList.toggle("on", i === img)); };
      if (img) img.decode().then(go, go); else go();
    };
    const open = id => {
      wanted = id;
      buttons.forEach(b => { const on = b.dataset.for === id; b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; });
      pages.forEach(p => { p.hidden = p.dataset.page !== id; });
      if (screen) show(id);
    };
    nav.addEventListener("click", e => { const b = e.target.closest("button"); if (b) open(b.dataset.for); });
    nav.addEventListener("keydown", e => {
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const i = buttons.indexOf(document.activeElement), b = buttons[(i + step + buttons.length) % buttons.length];
      b.focus(); open(b.dataset.for);
    });
    open(buttons[0].dataset.for);
    if (screen) {
      // first the wallpaper; the panel comes out of the island once you're looking at it
      const base = screen.firstElementChild;
      const wallpaper = base.decode().catch(() => {});
      wallpaper.then(() => screen.classList.remove("waiting"));
      new IntersectionObserver((es, o) => {
        if (!es.some(e => e.isIntersecting)) return;
        o.disconnect();
        wallpaper.then(() => { entered = true; show(wanted); });
      }, { threshold: .45 }).observe(screen);
    }
  });

  // the copy buttons
  const status = $("#status");
  $$("[data-copy]").forEach(b => {
    const word = $("span", b) || b, was = word.textContent;
    b.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText($("#" + b.dataset.copy).textContent); word.textContent = "Copied"; status.textContent = "Copied"; }
      catch (e) { word.textContent = "Select it"; }
      setTimeout(() => { word.textContent = was; }, 2000);
    });
  });

  // the menu closes when you go somewhere else
  const menu = $(".menu");
  if (menu) {
    menu.addEventListener("click", e => { if (e.target.closest("a")) menu.open = false; });
    document.addEventListener("click", e => { if (menu.open && !menu.contains(e.target)) menu.open = false; });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && menu.open) { menu.open = false; $("summary", menu).focus(); } });
  }

  // a picture, as large as the screen
  let large;
  $$("[data-zoom]").forEach(a => {
    a.setAttribute("aria-label", "Enlarge: " + $("img", a).alt);
    a.addEventListener("click", e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      if (!large) {
        large = document.createElement("dialog");
        large.className = "big-picture"; large.setAttribute("aria-label", "Picture");
        large.innerHTML = '<button type="button">Close</button><div tabindex="0"><img alt=""></div>';
        large.addEventListener("click", e => { if (e.target.tagName !== "IMG") large.close(); });
        document.body.append(large);
      }
      const img = $("img", large);
      img.src = a.href; img.alt = $("img", a).alt;
      large.showModal();
    });
  });

  // an app's short film takes the place of its picture, fetched when asked for
  $$("[data-clip]").forEach(b => {
    const shot = $(".zoom", b.closest("figure")), was = b.innerHTML, label = b.getAttribute("aria-label");
    b.addEventListener("click", () => {
      const now = $("video", b.closest("figure"));
      if (now) { now.remove(); shot.hidden = false; b.innerHTML = was; b.setAttribute("aria-label", label); return; }
      const v = document.createElement("video");
      Object.assign(v, { src: b.dataset.clip, muted: true, loop: true, playsInline: true, controls: true });
      v.setAttribute("aria-label", label.replace("Play", "Film of"));
      shot.after(v); shot.hidden = true;
      v.play().catch(() => {});
      b.innerHTML = "Show the picture"; b.setAttribute("aria-label", "Show the picture again");
    });
  });

  // the demo, fetched when someone wants it
  let demo;
  const tries = $$("[data-demo]");
  tries.forEach(b => b.addEventListener("click", async () => {
    tries.forEach(t => t.setAttribute("aria-busy", "true"));
    try {
      await (demo ??= new Promise((ok, no) => { const s = document.createElement("script"); s.src = "/js/os.js"; s.onload = ok; s.onerror = no; document.head.append(s); }));
      window.vyntarisDemo.start();
    } catch (e) { demo = null; status.textContent = "The demo didn't load. Try again."; }
    tries.forEach(t => t.removeAttribute("aria-busy"));
  }));

  // an update that undoes itself, played start by start
  const again = $("#break");
  if (again) {
    const boots = $(".boots"), starts = [...boots.children];
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const say = $("span", again);
    again.addEventListener("click", async () => {
      if (again.disabled) return;
      again.disabled = true;
      boots.classList.add("playing");
      starts.forEach(li => li.classList.add("ahead"));
      for (const li of starts) {
        li.classList.replace("ahead", "now");
        await wait($(".bad", li) ? 950 : 500);
        li.classList.remove("now");
        status.textContent = `${$("h3", li).textContent}: ${$("i", li).textContent}`;
        await wait(350);
      }
      boots.classList.remove("playing");
      again.disabled = false; say.textContent = "Break it again";
    });
  }

  // the bar's title is the window you're in; a workspace under the pointer says its name there
  const title = $(".bar .title");
  let current = title ? title.textContent : "";
  const entitle = s => { if (title && s && title.textContent !== s) { title.textContent = s; title.classList.remove("swap"); void title.offsetWidth; title.classList.add("swap"); } };
  $$(".ws a").forEach(a => {
    const name = a.title;
    a.removeAttribute("title");
    ["pointerenter", "focus"].forEach(e => a.addEventListener(e, () => $("span", a).offsetWidth || entitle(name)));
    ["pointerleave", "blur"].forEach(e => a.addEventListener(e, () => entitle(current)));
  });

  // the bar says where you are, while you're inside one of its sections
  const links = $$('.ws a[href^="#"], .menu a[href^="#"], .mod[href^="#"]');
  if (links.length) {
    const stops = [...new Set(links.map(a => a.hash))].map(h => $(h)).filter(Boolean);
    const named = $$("[data-title]");
    let waiting = false;
    const where = () => {
      waiting = false;
      const win = named.filter(s => s.getBoundingClientRect().top <= innerHeight * .45).at(-1);
      if (win && win.dataset.title !== current) entitle(current = win.dataset.title);
      const at = stops.find(s => { const r = s.getBoundingClientRect(); return r.top <= innerHeight * .45 && r.bottom > innerHeight * .45; });
      links.forEach(a => at && a.hash === "#" + at.id ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
    };
    addEventListener("scroll", () => { if (!waiting) { waiting = true; requestAnimationFrame(where); } }, { passive: true });
    where();
  }

  // the wiki: Contents follow where you are, closed on a phone; the search looks through every section
  const tocLinks = $$(".toc a");
  if (tocLinks.length) {
    const toc = $(".toc");
    if (matchMedia("(max-width: 860px)").matches) toc.open = false;
    tocLinks[0].setAttribute("aria-current", "");
    const here = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      tocLinks.forEach(a => {
        const on = a.hash === "#" + e.target.id;
        a.toggleAttribute("aria-current", on);
        if (on) { const side = $(".side"), r = a.getBoundingClientRect(), b = side.getBoundingClientRect(); if (r.top < b.top + 60 || r.bottom > b.bottom - 20) side.scrollTop += r.top - b.top - b.height / 2; }
      });
    }), { rootMargin: "-20% 0px -75% 0px" });
    tocLinks.forEach(a => { const s = document.getElementById(a.hash.slice(1)); if (s) here.observe(s); });

    const sections = $$(".doc h2, .doc h3").map(h => {
      const parts = [];
      for (let n = h.nextElementSibling; n && !/^H[23]$/.test(n.tagName); n = n.nextElementSibling) parts.push(n.textContent);
      return { id: h.id, title: h.textContent.replace(/^[\d.]+/, "").trim(), text: parts.join(" ").replace(/\s+/g, " ") };
    });
    const faq = $$(".doc details").map((d, i) => { d.id ||= "q" + (i + 1); return { id: d.id, title: $("summary", d).textContent, text: d.textContent.replace(/\s+/g, " "), details: d }; });
    const pool = [...faq, ...sections];
    const input = $("#wiki-search"), hits = $("#wiki-hits"), count = $("#wiki-count");
    let shown = [], picked = 0;
    const esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const mark = (s, words) => words.reduce((out, w) => out.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "ig"), m => `<mark>${m}</mark>`), esc(s));
    const go = hit => {
      if (hit.details) hit.details.open = true;
      input.value = ""; list();
      if (matchMedia("(max-width: 860px)").matches) toc.open = false;
      location.hash = hit.id;
    };
    function list() {
      const words = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const asking = words.length > 0;
      hits.hidden = !asking; toc.hidden = asking; count.hidden = !asking;
      if (!asking) return;
      shown = pool.filter(p => words.every(w => (p.title + " " + p.text).toLowerCase().includes(w)))
        .map(p => ({ ...p, score: words.filter(w => p.title.toLowerCase().includes(w)).length })).sort((a, b) => b.score - a.score).slice(0, 8);
      picked = Math.min(picked, Math.max(0, shown.length - 1));
      count.textContent = shown.length;
      if (!shown.length) { hits.innerHTML = "<p>No pages found</p>"; return; }
      hits.replaceChildren(...shown.map((p, i) => {
        const a = document.createElement("a");
        a.href = "#" + p.id;
        a.toggleAttribute("data-on", i === picked);
        const at = Math.max(0, p.text.toLowerCase().indexOf(words[0]) - 24);
        a.innerHTML = mark(p.title, words) + `<small>${mark(p.text.slice(at, at + 90), words)}</small>`;
        a.addEventListener("click", e => { e.preventDefault(); go(p); });
        return a;
      }));
    }
    input.addEventListener("input", () => { picked = 0; list(); });
    input.addEventListener("keydown", e => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (shown.length) { picked = (picked + (e.key === "ArrowDown" ? 1 : -1) + shown.length) % shown.length; list(); } }
      else if (e.key === "Enter") { e.preventDefault(); if (shown[picked]) go(shown[picked]); }
      else if (e.key === "Escape") { input.value = ""; list(); }
    });
    const openHash = () => { const t = location.hash && document.getElementById(location.hash.slice(1)); if (t && t.tagName === "DETAILS") t.open = true; };
    addEventListener("hashchange", openHash); openHash();
  }

  // the laptop: three.js and its scene loaded only as it comes near; without WebGL, its picture and labels
  const xp = $("#inside");
  if (xp) {
    const gl = (() => { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (e) { return false; } })();
    const still = () => {
      xp.classList.add("nogl");
      const lead = $(".xp-head .lead", xp);
      if (lead) lead.textContent = "Everything on the screen, and what runs under it.";
    };
    if (!gl) still();
    else {
      const load = src => new Promise((ok, no) => { const el = document.createElement("script"); el.src = src; el.onload = ok; el.onerror = no; document.head.append(el); });
      const near = new IntersectionObserver(es => {
        if (!es.some(e => e.isIntersecting)) return;
        near.disconnect();
        load("/js/three.min.js").then(() => load("/js/laptop.js")).catch(still);
      }, { rootMargin: "800px 0px" });
      near.observe(xp);
    }
  }
})();
