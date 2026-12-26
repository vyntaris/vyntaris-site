// The demo: a desktop to try in the page, with the island, windows that tile, workspaces and four small apps.
// Colours and measures are the shell's own. Loaded only when someone asks for it (js/desk.js).
(() => {
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const root = document.documentElement, desk = $("#desk"), area = $("#os"), isle = $(".island");
  if (!desk || !area || !isle) return;
  const ic = n => `<svg class="ic" aria-hidden="true"><use href="/shots/ui.svg?v=2#${n}"/></svg>`;
  const el = html => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const cap = s => s[0].toUpperCase() + s.slice(1);

  const island = el(`<button class="island-btn" type="button" aria-label="Open the control center" aria-expanded="false" aria-controls="os-panel"></button>`);

  /* ---- what the desktop remembers ---- */
  const ACCENTS = { pink: "#f5c2e7", mauve: "#cba6f7", red: "#f38ba8", peach: "#fab387", yellow: "#f9e2af", green: "#a6e3a1", sky: "#89dceb", blue: "#89b4fa" };
  const FRESH = { theme: "Dark", accent: "mauve", wall: "", size: "Normal", open: "Rise", volume: 64, brightness: 100, wifi: true, bluetooth: false, night: false, awake: false, mic: true, vpn: false, game: false, gameAuto: true, gameQuiet: true, gameFps: true, gamePerf: true };
  const state = { ...FRESH };
  const heard = [];
  const changed = () => heard.forEach(f => f());

  // the accent as text on a light page: the same hue, only as dark as it takes to read (Palettes.js, deepen)
  const lin = v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  const deepen = hex => {
    const rgb = [1, 3, 5].map(i => parseInt(hex.substr(i, 2), 16) / 255);
    for (let k = 1; k > 0; k -= .02) {
      const c = rgb.map(v => v * k * (1 - (1 - k) * (1 - v)));
      const L = .2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2]);
      if (1.02 / (L + .05) >= 4.7) return "#" + c.map(v => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
    }
    return "#000000";
  };
  const wall = $(".wall", desk), picture = n => n === "mauve" ? "/shots/xp-wall.webp" : `/shots/wall/${n}.webp`;
  const dress = () => {
    const light = state.theme === "Light" || (state.theme === "Auto" && matchMedia("(prefers-color-scheme: light)").matches);
    const a = ACCENTS[state.accent];
    root.dataset.scheme = light ? "light" : "dark";
    root.style.setProperty("--accent", a);
    root.style.setProperty("--ink", light ? deepen(a) : a);
    const src = picture(state.wall || state.accent);
    if (!wall.src.endsWith(src)) { const i = new Image(); i.src = src; i.decode().catch(() => {}).then(() => { if (picture(state.wall || state.accent) === src) wall.src = src; }); }
    logo(a);
    dispatchEvent(new Event("vyntaris-accent"));
    changed();
  };
  // the mark at the end of the page, its shades of the accent
  let mark;
  const logo = async a => {
    const img = $(".get-logo");
    mark ??= fetch("/shots/logo.svg").then(r => r.text());
    const svg = await mark.catch(() => "");
    if (!svg || !img || a !== ACCENTS[state.accent]) return;
    const shade = k => "#" + [1, 3, 5].map(i => Math.round(parseInt(a.substr(i, 2), 16) * k).toString(16).padStart(2, "0")).join("");
    const tint = "#" + [1, 3, 5].map(i => { const v = parseInt(a.substr(i, 2), 16); return Math.round(v + (255 - v) * .35).toString(16).padStart(2, "0"); }).join("");
    img.src = "data:image/svg+xml," + encodeURIComponent(svg.replaceAll("#cba6f7", a).replaceAll("#a688cb", shade(.82)).replaceAll("#8b73ac", shade(.685)).replaceAll("#756293", shade(.578)).replaceAll("#ddc5fa", tint));
  };
  const setNight = on => { state.night = on; root.classList.toggle("night", on); changed(); };
  const setBrightness = v => { state.brightness = v; desk.style.setProperty("--dim", ((100 - v) / 100 * .75).toFixed(2)); changed(); };

  /* ---- the island tells you what's going on ---- */
  const clock = $("#clock"), say = el(`<span id="island-say" role="status" hidden></span>`);
  let sayTimer;
  // with a game on, the island says so until it ends
  const rest = () => {
    const on = state.game && state.gameFps;
    clearTimeout(sayTimer); sayTimer = 0;
    say.textContent = on ? "Game mode" : ""; say.hidden = !on; clock.hidden = on;
  };
  const tell = (text, ms = 2600) => {
    say.textContent = text; say.hidden = false; clock.hidden = true;
    clearTimeout(sayTimer);
    if (ms) sayTimer = setTimeout(rest, ms);
  };

  /* ---- the windows ---- */
  const APPS = {
    store: { name: "Store", icon: "package_2", about: "Install apps with a click" },
    settings: { name: "Settings", icon: "settings", about: "Colours, theme, text size, backups" },
    doctor: { name: "Dr. Help", icon: "monitor_heart", about: "Checks your system and fixes what it can" },
    terminal: { name: "Terminal", icon: "terminal", about: "A shell to type in" },
  };
  const all = [];
  let ws = 1;
  const here = () => all.filter(w => w.ws === ws);
  let full = false;
  const narrow = () => area.clientWidth < 640;
  const beside = () => getComputedStyle(desk).display === "grid";
  // Hyprland's dwindle: each new window halves the last one, along its longer side
  const dwindle = (r, n) => {
    if (n <= 1) return [r];
    const g = 8, wide = r.w > r.h;
    const a = wide ? { ...r, w: (r.w - g) / 2 } : { ...r, h: (r.h - g) / 2 };
    const b = wide ? { ...r, x: r.x + a.w + g, w: a.w } : { ...r, y: r.y + a.h + g, h: a.h };
    return [a, ...dwindle(b, n - 1)];
  };
  const place = () => {
    const wins = here(), W = area.clientWidth, H = area.clientHeight;
    let r = { x: 0, y: 0, w: W, h: H };
    const big = !narrow() && wins.find(w => w.max);
    if (beside() && !full) {
      const left = area.getBoundingClientRect().left;
      // two windows leave the middle to the island and the wallpaper; more of them take it
      const from = wins.length < 3 && !big ? innerWidth / 2 + PANELS.control.width / 2 + lean(560) + 12 : $(".pitch", desk).getBoundingClientRect().right + 28;
      r = { x: from - left, y: 0, w: W - (from - left), h: H };
    }
    const one = narrow(), rects = one ? wins.map(() => r) : dwindle(r, wins.length);
    all.forEach(w => { if (w.ws !== ws) w.node.hidden = true; });
    wins.forEach((w, i) => {
      const { x, y, w: ww, h } = w === big ? r : rects[i];
      w.node.classList.toggle("max", w === big);
      $(".os-max", w.node).setAttribute("aria-pressed", String(w === big));
      Object.assign(w.node.style, { left: x + "px", top: y + "px", width: ww + "px", height: h + "px" });
      w.node.hidden = one && w !== wins.at(-1);
      w.node.inert = !!big && w !== big;
      $(".os-move", w.node).hidden = one || wins.length < 2 || !!big;
      $(".os-max", w.node).hidden = one;
    });
  };
  const focus = w => all.forEach(o => o.node.toggleAttribute("data-on", o === w));
  const enter = n => { n.className = "os-win"; void n.offsetWidth; n.classList.add("opening", state.open.toLowerCase()); };
  const close = w => {
    const i = all.indexOf(w);
    if (i < 0) return;
    const had = w.node.contains(document.activeElement);
    all.splice(i, 1);
    heard.splice(0, heard.length, ...heard.filter(f => f.win !== w.id));
    w.node.remove();
    place(); marks();
    const next = here().at(-1);
    if (next) focus(next);
    if (had) $("[data-open]", dock).focus({ preventScroll: true });
  };
  const goto = n => {
    if (n === ws) return;
    ws = n; place(); marks();
    here().forEach(w => { if (!w.node.hidden) enter(w.node); });
    if (here().length) focus(here().at(-1));
    status.textContent = `Workspace ${n}, ${here().length ? here().map(w => APPS[w.id].name).join(", ") : "empty"}`;
  };
  // one window over the others, and back
  const maximize = w => { const on = !w.max; here().forEach(o => { o.max = false; }); w.max = on; if (on) hide(); place(); focus(w); };
  // two windows change places
  const swap = (a, b) => { const i = all.indexOf(a), j = all.indexOf(b); all[i] = b; all[j] = a; place(); focus(a); };
  const drag = w => {
    w.node.addEventListener("pointerdown", e => {
      if (e.button || w.max || e.pointerType === "touch" || narrow() || e.target.closest("input, a, li, .os-term, button:not(.os-move)")) return;
      const x0 = e.clientX, y0 = e.clientY;
      let moving = false, over = null;
      const no = n => n.preventDefault(); // the browser would drag a picture or select text instead
      addEventListener("dragstart", no); addEventListener("selectstart", no);
      const move = m => {
        if (!moving && Math.hypot(m.clientX - x0, m.clientY - y0) < 6) return;
        if (!moving) { moving = true; w.node.classList.add("moving"); getSelection().removeAllRanges(); }
        m.preventDefault();
        w.node.style.transform = `translate(${m.clientX - x0}px, ${m.clientY - y0}px)`;
        over = here().find(o => { const r = o.node.getBoundingClientRect(); return o !== w && m.clientX > r.left && m.clientX < r.right && m.clientY > r.top && m.clientY < r.bottom; });
        here().forEach(o => o.node.classList.toggle("target", o === over));
      };
      const drop = () => {
        removeEventListener("pointermove", move); removeEventListener("pointerup", drop); removeEventListener("pointercancel", drop);
        removeEventListener("dragstart", no); removeEventListener("selectstart", no);
        w.node.classList.remove("moving"); w.node.style.transform = "";
        here().forEach(o => o.node.classList.remove("target"));
        if (moving) { w.moved = true; setTimeout(() => { w.moved = false; }); if (over) swap(w, over); }
      };
      addEventListener("pointermove", move); addEventListener("pointerup", drop); addEventListener("pointercancel", drop);
    });
  };
  const open = (id, page) => {
    let w = all.find(o => o.id === id);
    all.forEach(o => { if (o !== w) o.max = false; });
    if (w) { if (w.ws !== ws) goto(w.ws); if (narrow()) all.push(...all.splice(all.indexOf(w), 1)); }
    else {
      if (here().length === 4) close(here()[0]);
      const name = APPS[id].name;
      const node = el(`<section class="os-win" data-app="${id}" aria-label="${name}"><div class="os-body"></div><span class="os-ends"><button class="os-move" type="button" aria-label="Move ${name}" title="Drag to move, or press to change places">${ic("select_window")}</button><button class="os-max" type="button" aria-pressed="false" aria-label="Maximize ${name}" title="Maximize, or double-click the top">${ic("open_in_full")}</button><button class="os-x" type="button" aria-label="Close ${name}">${ic("close")}</button></span></section>`);
      w = { id, node, ws };
      all.push(w);
      area.append(node);
      BUILD[id]($(".os-body", node), w);
      enter(node);
      node.addEventListener("animationend", e => { if (e.target === node) node.classList.remove("opening"); });
      node.addEventListener("pointerdown", () => focus(w));
      node.addEventListener("focusin", () => focus(w));
      $(".os-x", node).addEventListener("click", () => close(w));
      $(".os-move", node).addEventListener("click", () => { const l = here(); if (!w.moved && l.length > 1) { swap(w, l[(l.indexOf(w) + 1) % l.length]); $(".os-move", node).focus({ preventScroll: true }); } });
      $(".os-max", node).addEventListener("click", () => maximize(w));
      node.addEventListener("dblclick", e => { if (!narrow() && e.target.closest(".os-side, .os-title, .os-verdict") && !e.target.closest("button, input")) maximize(w); });
      drag(w);
    }
    place(); focus(w); marks();
    if (crowded()) hide(); // the panel would cover them
    if (page && w.go) w.go(page);
    return w;
  };
  const crowded = () => full || here().length > 2 || here().some(w => w.max);
  const launch = (id, page) => {
    const w = open(id, page);
    if (!beside() || scrollY > innerHeight * .4) (beside() ? desk : area).scrollIntoView({ block: beside() ? "start" : "center" });
    const first = $(".os-body :is(input, button)", w.node);
    if (first) first.focus({ preventScroll: true });
  };
  const onChange = (w, f) => { f.win = w.id; heard.push(f); f(); };

  // three things to try: each opens its app and marks what to press
  let task = "";
  const TASKS = {
    install: { label: "Install an app", app: "store", say: "Press Install", at: w => $(".os-list li:not([hidden]) button:not(.have, .busy)", w.node) },
    colour: { label: "Change the colour", app: "settings", page: "Appearance", say: "Pick a colour", at: w => $(".os-swatches", w.node) },
    fix: { label: "Fix a problem", app: "doctor", say: "Press Fix it", at: w => $(".os-do", w.node) },
  };
  const unhint = () => $$("[data-hint]", area).forEach(n => n.removeAttribute("data-hint"));
  const guide = k => {
    const t = TASKS[k];
    let w = all.find(o => o.id === t.app);
    if (w && k === "fix" && !t.at(w)) close(w); // already fixed: a new problem
    unhint(); hide();
    w = open(t.app, t.page);
    const search = $(".os-find input", w.node);
    if (search) { search.value = ""; $("[data-cat]", w.node).click(); }
    task = k; tell(t.say, 6000);
    const n = t.at(w);
    if (n) { n.setAttribute("data-hint", ""); (n.matches("button") ? n : $("button", n)).focus({ preventScroll: true }); }
    if (!beside() && !full) area.scrollIntoView({ block: "center" });
  };
  const did = k => {
    const b = $(`[data-task="${k}"]`, dock);
    b.classList.add("done"); b.setAttribute("aria-label", TASKS[k].label + ", done");
    if (task === k) { task = ""; unhint(); }
  };

  // under the desktop: the apps, the workspaces, and what this is
  const dock = el(`<div class="os-dock">
    <p>This is a simulation, not a real Linux session.</p>
    <nav aria-label="Open an app">${Object.entries(APPS).map(([k, a]) => `<button type="button" data-open="${k}" title="${a.name}" aria-label="${a.name}">${ic(a.icon)}<span>${a.name}</span></button>`).join("")}</nav>
    <div class="os-spaces" role="group" aria-label="Workspaces">${[1, 2, 3].map(n => `<button type="button" data-ws="${n}" aria-label="Workspace ${n}">${n}</button>`).join("")}</div>
    <div class="os-try" role="group" aria-label="Things to try">${Object.entries(TASKS).map(([k, t]) => `<button type="button" data-task="${k}">${ic("check")}<span>${t.label}</span></button>`).join("")}</div>
    <div class="os-ways"><button type="button" data-way="stop">${ic("close")}<span>Back to the site</span></button><button type="button" data-way="full">${ic("fullscreen")}<span>Full screen</span></button><button type="button" data-way="reset">${ic("restart_alt")}<span>Reset</span></button></div>
  </div>`);
  const status = $("#status");
  dock.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.open) open(b.dataset.open); else if (b.dataset.ws) goto(+b.dataset.ws); else if (b.dataset.task) guide(b.dataset.task);
    else ({ reset, stop, full: () => fill(!full) })[b.dataset.way]();
  });
  const marks = () => {
    $$("[data-open]", dock).forEach(b => b.setAttribute("aria-pressed", String(narrow() ? here().at(-1)?.id === b.dataset.open : here().some(w => w.id === b.dataset.open))));
    $$("[data-ws]", dock).forEach(b => { b.setAttribute("aria-pressed", String(+b.dataset.ws === ws)); b.toggleAttribute("data-used", all.some(w => w.ws === +b.dataset.ws)); });
  };

  const seg = (label, options, get, set) => {
    const n = el(`<div class="os-row"><span>${label}</span><div class="os-seg" role="group" aria-label="${label}">${options.map(o => `<button type="button">${o}</button>`).join("")}</div></div>`);
    $$("button", n).forEach(b => b.addEventListener("click", () => set(b.textContent)));
    return [n, () => $$("button", n).forEach(b => b.setAttribute("aria-pressed", String(b.textContent === get())))];
  };

  const STORE = [
    ["firefox", "Firefox", "Fast, Private & Safe Web Browser", "Internet"], ["chromium", "Chromium Web Browser", "The web browser from the Chromium projects", "Internet"],
    ["thunderbird", "Thunderbird", "Email, newsfeed, chat and calendaring client", "Internet"], ["libreoffice", "LibreOffice", "Text documents, spreadsheets and presentations", "Office"],
    ["code-oss", "Code - OSS", "Visual Studio Code. Code editing. Redefined.", "Development"], ["gimp", "GNU Image Manipulation Program", "High-end image creation and manipulation", "Graphics"],
    ["inkscape", "Inkscape", "Vector Graphics Editor", "Graphics"], ["krita", "Krita", "Digital Painting, Creative Freedom", "Graphics"],
    ["blender", "Blender", "Free and open source 3D creation suite", "Graphics"], ["kdenlive", "Kdenlive", "Video editor", "Music & video"],
    ["obs", "OBS Studio", "Live stream and record videos", "Music & video"], ["vlc", "VLC", "The open-source multimedia player", "Music & video"],
    ["audacity", "Audacity", "Audio editing and recording app", "Music & video"], ["steam", "Steam", "Launcher for the Steam software distribution service", "Games"],
    ["discord", "Discord", "Voice and text chat", "Internet"], ["telegram", "Telegram", "New era of messaging", "Internet"], ["signal", "Signal", "Private Messenger", "Internet"],
  ];
  const installed = new Set(["firefox", "code-oss"]), busy = new Map();
  const install = (id, name) => {
    busy.set(id, 0);
    const step = () => {
      if (!busy.has(id)) return;
      const p = busy.get(id) + 1;
      if (p > 8) {
        busy.delete(id); installed.add(id);
        tell(`${name} installed`); changed(); did("install");
        return;
      }
      busy.set(id, p); tell(`${Math.round(p / 8 * 100)}%  Installing ${name}`, 0); changed();
      setTimeout(step, 190);
    };
    step();
  };

  const BUILD = {
    store(body, w) {
      const cats = [["Popular", "grid_view"], ["Installed", "check"], ["Internet", "language"], ["Office", "edit"], ["Graphics", "image"], ["Music & video", "music_note"], ["Games", "sports_esports"], ["Development", "terminal"]];
      let cat = "Popular", q = "";
      body.append(el(`<div class="os-side"><p class="os-name">Store<small>Arch · AUR</small></p><label class="os-find">${ic("search")}<input type="text" placeholder="Search apps" aria-label="Search apps" autocomplete="off" spellcheck="false"></label><div class="os-nav">${cats.map(c => `<button type="button" data-cat="${esc(c[0])}">${ic(c[1])}${esc(c[0])}</button>`).join("")}</div></div>`),
        el(`<div class="os-main"><p class="os-title"><b></b><small></small></p><ul class="os-list"></ul></div>`));
      const list = $(".os-list", body);
      const rows = STORE.map(([id, name, about, c]) => {
        const n = el(`<li><img src="/shots/icons/${id}.svg" alt="" width="36" height="36" loading="lazy"><p>${esc(name)}<small>${esc(about)}</small></p><button type="button"></button></li>`);
        $("button", n).addEventListener("click", () => {
          if (busy.has(id)) return;
          if (installed.has(id)) tell(`${name} isn't part of this demo`); else install(id, name);
        });
        list.append(n);
        return { id, name, c, n, find: (name + " " + about + " " + c).toLowerCase() };
      });
      const none = el(`<li class="os-none">No apps found</li>`);
      list.append(none);
      const draw = () => {
        let count = 0;
        rows.forEach(r => {
          const on = q ? r.find.includes(q) : cat === "Popular" || (cat === "Installed" ? installed.has(r.id) : r.c === cat);
          r.n.hidden = !on; count += on;
          const b = $("button", r.n), at = busy.get(r.id);
          b.className = at !== undefined ? "busy" : installed.has(r.id) ? "have" : "";
          b.textContent = at !== undefined ? "" : installed.has(r.id) ? "Open" : "Install";
          b.setAttribute("aria-label", `${at !== undefined ? "Installing" : b.textContent} ${r.name}`);
          b.style.setProperty("--p", at ?? 0);
        });
        none.hidden = count > 0;
        $(".os-title b", body).textContent = q ? "Results" : cat;
        $(".os-title small", body).textContent = `${count} ${count === 1 ? "app" : "apps"}`;
        $$(".os-nav button", body).forEach(b => b.setAttribute("aria-pressed", String(!q && b.dataset.cat === cat)));
      };
      $("input", body).addEventListener("input", e => { q = e.target.value.trim().toLowerCase(); draw(); });
      $(".os-nav", body).addEventListener("click", e => { const b = e.target.closest("button"); if (b) { cat = b.dataset.cat; q = $("input", body).value = ""; list.scrollTop = 0; draw(); } });
      onChange(w, draw);
    },

    settings(body, w) {
      const pages = [["Appearance", "palette"], ["Wallpaper", "image"], ["Backups", "history"], ["About", "info"]];
      body.append(el(`<div class="os-side"><p class="os-name">Settings<small>Vyntaris</small></p><div class="os-nav">${pages.map(p => `<button type="button" data-cat="${p[0]}">${ic(p[1])}${p[0]}</button>`).join("")}</div></div>`), el(`<div class="os-main"><p class="os-title"><b></b></p><div class="os-page"></div></div>`));
      const host = $(".os-page", body);
      let redraw = () => {};
      const make = {
        Appearance() {
          const swatches = el(`<div class="os-row"><span>Accent</span><div class="os-swatches" role="group" aria-label="Accent"><small></small>${Object.entries(ACCENTS).map(([n, c]) => `<button type="button" data-accent="${n}" aria-label="${cap(n)}" title="${cap(n)}" style="--c:${c}">${ic("check")}</button>`).join("")}</div></div>`);
          $$("button", swatches).forEach(b => b.addEventListener("click", () => { state.accent = b.dataset.accent; dress(); did("colour"); }));
          const segs = [seg("Theme", ["Dark", "Light", "Auto"], () => state.theme, v => { state.theme = v; dress(); }),
            seg("Text size", ["Small", "Normal", "Large"], () => state.size, v => { state.size = v; area.dataset.size = v; changed(); }),
            seg("Windows open", ["Rise", "Pop", "Fade"], () => state.open, v => { state.open = v; changed(); enter(w.node); })];
          host.append(segs[0][0], swatches, segs[1][0], segs[2][0]);
          return () => {
            segs.forEach(s => s[1]());
            $("small", swatches).textContent = cap(state.accent);
            $$("button", swatches).forEach(b => b.setAttribute("aria-pressed", String(b.dataset.accent === state.accent)));
          };
        },
        Wallpaper() {
          const n = el(`<div class="os-walls" role="group" aria-label="Wallpaper"><button type="button" data-wall="">Follow the accent</button>${Object.keys(ACCENTS).map(a => `<button type="button" data-wall="${a}" aria-label="Floating Cubes, ${a}"><img src="${picture(a)}" alt="" width="160" height="90" loading="lazy"></button>`).join("")}</div>`);
          n.addEventListener("click", e => { const b = e.target.closest("button"); if (b) { state.wall = b.dataset.wall; dress(); } });
          host.append(n);
          return () => $$("button", n).forEach(b => b.setAttribute("aria-pressed", String(b.dataset.wall === state.wall)));
        },
        Backups() {
          host.append(el(`<ul class="os-list plain"><li>${ic("history")}<p>Before upgrade<small>Today. The menu at start can go back to this one.</small></p></li><li>${ic("history")}<p>Before upgrade<small>4 days ago</small></p></li><li>${ic("history")}<p>Installed<small>3 weeks ago. Always kept.</small></p></li></ul>`), el(`<a class="os-link" href="#updates">See an update undo itself</a>`));
          return () => {};
        },
        About() {
          host.append(el(`<dl class="os-facts"><dt>System</dt><dd>Vyntaris, on Arch Linux</dd><dt>Kernel</dt><dd>linux, straight from Arch</dd><dt>Windows</dt><dd>Hyprland</dd><dt>Shell</dt><dd>Quickshell</dd><dt>Disk</dt><dd>Btrfs with zstd</dd></dl>`), el(`<a class="os-link" href="https://github.com/vyntaris/vyntaris">Source on GitHub</a>`));
          return () => {};
        },
      };
      w.go = name => {
        host.replaceChildren();
        redraw = make[name]();
        $(".os-title b", body).textContent = name;
        $$(".os-nav button", body).forEach(b => b.setAttribute("aria-pressed", String(b.dataset.cat === name)));
        redraw();
      };
      $(".os-nav", body).addEventListener("click", e => { const b = e.target.closest("button"); if (b) w.go(b.dataset.cat); });
      w.go("Appearance");
      onChange(w, () => redraw());
    },

    doctor(body) {
      body.append(el(`<div class="os-main solo"><div class="os-verdict"><i>${ic("warning")}</i><p><b></b><small></small></p><button type="button" class="os-do">Fix it</button></div><ul class="os-list plain">
        <li data-fix>${ic("warning")}<p>1 service stopped working<small>The printer service failed and isn't running.</small></p></li>
        <li>${ic("check")}<p>No crashes this week<small>No program has crashed in the last seven days.</small></p></li>
        <li>${ic("check")}<p>Disk health: no errors<small>The disk reported no read or write errors since the last start.</small></p></li>
        <li>${ic("check")}<p>Safe updates: on<small>If an update keeps Vyntaris from starting, it undoes itself.</small></p></li></ul></div>`));
      const now = new Date().toTimeString().slice(0, 5), b = $(".os-verdict b", body), s = $(".os-verdict small", body), fix = $(".os-do", body), row = $("[data-fix]", body);
      b.textContent = "1 thing needs a look"; s.textContent = `Checked at ${now}`;
      fix.addEventListener("click", () => {
        fix.disabled = true; s.textContent = "Starting it again";
        tell("Dr. Help is fixing 1 thing", 1100);
        setTimeout(() => {
          fix.remove(); body.firstElementChild.classList.add("well");
          b.textContent = "Everything's fine"; s.textContent = "Fixed just now";
          $(".os-verdict use", body).setAttribute("href", "/shots/ui.svg?v=2#check"); $("use", row).setAttribute("href", "/shots/ui.svg?v=2#check");
          $("p", row).innerHTML = "Printer service: running<small>It was started again.</small>";
          did("fix");
        }, 1100);
      });
    },

    terminal(body, w) {
      const term = el(`<div class="os-term" tabindex="-1"><div class="os-out" aria-live="polite"></div><form><label><i>~</i><input type="text" aria-label="Type a command" autocomplete="off" autocapitalize="off" spellcheck="false"></label></form></div>`);
      body.append(term);
      const out = $(".os-out", term), input = $("input", term);
      const print = html => { out.append(el(`<div>${html}</div>`)); term.scrollTop = term.scrollHeight; };
      const fetch = () => print(`<div class="os-fetch">${$(".brand svg").outerHTML}<dl><dt>OS</dt><dd>Vyntaris</dd><dt>Kernel</dt><dd>linux</dd><dt>WM</dt><dd>Hyprland</dd><dt>Shell</dt><dd>Quickshell</dd><dt>Disk</dt><dd>Btrfs</dd><dt>Theme</dt><dd>${state.theme}, ${state.accent}</dd></dl></div>`);
      const run = {
        help: () => print("fastfetch, store, settings, doctor, light, dark, pacman -Syu, clear, exit"),
        fastfetch: fetch, clear: () => out.replaceChildren(), exit: () => close(w),
        store: () => launch("store"), settings: () => launch("settings"), doctor: () => launch("doctor"),
        light: () => { state.theme = "Light"; dress(); }, dark: () => { state.theme = "Dark"; dress(); },
        "pacman -syu": () => { print(":: Saving a snapshot of the system (Timeshift)..."); setTimeout(() => print("   before upgrade [ok]"), 600); setTimeout(() => print(":: Starting full system upgrade...\n there is nothing to do"), 1100); },
      };
      $("form", term).addEventListener("submit", e => {
        e.preventDefault();
        const line = input.value.trim(), cmd = line.toLowerCase().replace(/^sudo\s+/, "").replace(/\s+/g, " ");
        input.value = "";
        if (!cmd) return;
        if (cmd !== "clear") print(`<i>~</i> ${esc(line)}`);
        (run[cmd] || (() => print(`command not found: ${esc(line)}. Try help.`)))();
        term.scrollTop = term.scrollHeight;
      });
      term.addEventListener("click", e => { if (e.target.closest("a, button") || String(getSelection())) return; input.focus({ preventScroll: true }); });
      fetch(); print("Type <b>help</b> to see what works here.");
    },
  };

  /* ---- the panels that come out of the island ---- */
  // how far a panel's top is wider than its foot, on each side (components/Slant.js)
  const lean = hang => innerWidth < 640 ? 8 : Math.min(hang * 1.2, 26 + hang * .05);
  const PANELS = { control: { width: 372, title: "Control center", icon: "tune" }, search: { width: 440, title: "Search", icon: "search" }, game: { width: 340, title: "Game mode", icon: "sports_esports" } };
  const panel = el(`<div class="os-panel" id="os-panel" role="dialog" hidden><svg class="os-shape" aria-hidden="true"><path class="fill"/><path class="line"/></svg><div class="os-in"></div></div>`);
  const inside = $(".os-in", panel);
  let showing = null, redrawPanel = () => {}, openedAt = 0;

  const shape = () => {
    if (!showing) return;
    const w = Math.min(PANELS[showing].width, innerWidth - 48);
    panel.style.width = w + "px";
    const h = panel.offsetHeight, bar = isle.offsetHeight, l = lean(h - bar), r = 18, k = r / Math.hypot(l, h - bar), sx = l * k, sy = (h - bar) * k;
    const down = `L${sx * -1} ${h - sy}`, svg = $(".os-shape", panel);
    svg.setAttribute("viewBox", `${-l - 2} 0 ${w + 2 * l + 4} ${h + 2}`);
    Object.assign(svg.style, { left: -l - 2 + "px", width: w + 2 * l + 4 + "px", height: h + 2 + "px" });
    const foot = `${down}Q0 ${h} ${r} ${h}L${w - r} ${h}Q${w} ${h} ${w + sx} ${h - sy}L${w + l} ${bar - .5}`;
    $(".fill", svg).setAttribute("d", `M${-l} 0L${-l} ${bar}${foot}L${w + l} 0Z`);
    $(".line", svg).setAttribute("d", `M${-l} ${bar - .5}${foot}`);
    // rows near the top reach out as far as the slant lets them
    $$("[data-flare]", inside).forEach(n => { const y = n.offsetTop + n.offsetHeight; n.style.marginInline = -Math.max(0, l * (h - Math.max(y, bar)) / (h - bar) - 4) + "px"; });
  };

  const head = (name, buttons) => `<div class="os-head" data-flare><span>${ic(PANELS[name].icon)}${PANELS[name].title}</span><span>${buttons}<button type="button" data-do="close" aria-label="Close">${ic("close")}</button></span></div>`;

  const control = () => {
    const tiles = [["wifi", "signal_wifi_4_bar", "Wi-Fi", "Home"], ["bluetooth", "bluetooth", "Bluetooth", "On"], ["night", "wb_twilight", "Night light", "On"], ["awake", "coffee", "Keep awake", "On"], ["mic", "mic", "Microphone", "On"], ["vpn", "vpn_key", "VPN", "On"]];
    const tile = t => `<button type="button" class="os-tile" data-tile="${t[0]}"><i>${ic(t[1])}</i><span>${t[2]}<small></small></span></button>`;
    const d = new Date(), y = d.getFullYear(), m = d.getMonth(), first = (new Date(y, m, 1).getDay() + 6) % 7;
    const thu = new Date(y, m, d.getDate() - (d.getDay() + 6) % 7 + 3), jan4 = new Date(thu.getFullYear(), 0, 4);
    const week = 1 + Math.round((thu - new Date(thu.getFullYear(), 0, 4 - (jan4.getDay() + 6) % 7 + 3)) / 6048e5);
    const name = (o, x = d) => new Intl.DateTimeFormat("en-GB", o).format(x);
    const days = Array.from({ length: 42 }, (_, i) => { const x = new Date(y, m, i - first + 1); return `<span${x.getMonth() !== m ? ' class="off"' : x.getDate() === d.getDate() ? ' class="on"' : ""}>${x.getDate()}</span>`; }).slice(0, first + new Date(y, m + 1, 0).getDate() > 35 ? 42 : 35).join("");
    inside.innerHTML = head("control", `<button type="button" data-do="game" aria-label="Game mode">${ic("sports_esports")}</button><button type="button" data-do="search" aria-label="Search apps and settings">${ic("grid_view")}</button>`)
      + [0, 2, 4].map(i => `<div class="os-tiles" data-flare>${tile(tiles[i])}${tile(tiles[i + 1])}</div>`).join("")
      + [["volume", "volume_up", "Volume"], ["brightness", "light_mode", "Brightness"]].map(s => `<label class="os-slide">${ic(s[1])}<span class="os-cells"><input type="range" min="0" max="100" step="4" data-slide="${s[0]}" aria-label="${s[2]}"></span><output></output></label>`).join("")
      + `<div class="os-month" aria-hidden="true"><div><small>${name({ weekday: "long" })}</small><b>${d.getDate()}</b><span>${name({ month: "long" })}<br>Week ${week}</span></div><div class="os-days">${["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map(x => `<em>${x}</em>`).join("")}${days}</div></div>`
      + `<div class="os-note"><p>This desktop works<small>Open apps, change the colour, or just start typing.</small></p><button type="button" class="os-do" data-do="search">Show apps</button></div>`;
    const draw = () => {
      tiles.forEach(t => { const b = $(`[data-tile="${t[0]}"]`, inside); b.setAttribute("aria-pressed", String(state[t[0]])); $("small", b).textContent = state[t[0]] ? t[3] : "Off"; });
      $$("[data-slide]", inside).forEach(i => { const v = state[i.dataset.slide]; i.value = v; i.parentElement.style.setProperty("--v", v); i.closest("label").querySelector("output").textContent = v; });
    };
    $$("[data-tile]", inside).forEach(b => b.addEventListener("click", () => { const k = b.dataset.tile; if (k === "night") setNight(!state.night); else { state[k] = !state[k]; changed(); } }));
    $$("[data-slide]", inside).forEach(i => i.addEventListener("input", () => { if (i.dataset.slide === "brightness") setBrightness(Math.max(12, +i.value)); else { state.volume = +i.value; changed(); } }));
    return draw;
  };

  const game = () => {
    const rows = [["game", "Game mode"], ["gameAuto", "Start by itself"], ["gameQuiet", "Silence notifications"], ["gameFps", "Show it in the island"], ["gamePerf", "Performance mode"]];
    inside.innerHTML = head("game", "") + rows.map(r => `<button type="button" role="switch" class="os-switch" data-flare data-key="${r[0]}"><span>${r[1]}</span><i></i></button>`).join("");
    $$("[data-key]", inside).forEach(b => b.addEventListener("click", () => { state[b.dataset.key] = !state[b.dataset.key]; rest(); changed(); }));
    return () => $$("[data-key]", inside).forEach(b => b.setAttribute("aria-checked", String(state[b.dataset.key])));
  };

  const search = start => {
    inside.innerHTML = head("search", "") + `<label class="os-find big" data-flare><i>${ic("search")}</i><input type="text" aria-label="Search apps, settings and commands" role="combobox" aria-expanded="true" aria-controls="os-hits" placeholder="Apps, settings, “volume 40”, “12*8”" autocomplete="off" autocapitalize="off" spellcheck="false"></label><div class="os-hits" id="os-hits" role="listbox" aria-label="Results"></div>`;
    const input = $("input", inside), hits = $(".os-hits", inside);
    const theme = v => () => { state.theme = v; dress(); };
    const pool = [
      ...Object.entries(APPS).map(([k, a]) => ({ icon: a.icon, name: a.name, about: a.about, kind: "App", run: () => launch(k) })),
      { icon: "light_mode", name: "Light mode", about: "Settings · Appearance", kind: "Setting", run: theme("Light") },
      { icon: "dark_mode", name: "Dark mode", about: "Settings · Appearance", kind: "Setting", run: theme("Dark") },
      { icon: "wb_twilight", name: "Night light", about: "Turn it on or off", kind: "Setting", run: () => setNight(!state.night) },
      { icon: "sports_esports", name: "Game mode", about: "Quiet, fast, and shown in the island", kind: "Setting", run: () => show("game") },
      { icon: "image", name: "Wallpaper", about: "Settings · Wallpaper", kind: "Setting", run: () => launch("settings", "Wallpaper") },
      { icon: "history", name: "Backups", about: "Settings · Snapshots and updates", kind: "Setting", run: () => launch("settings", "Backups") },
      ...Object.keys(ACCENTS).map(a => ({ icon: "palette", name: `${cap(a)} accent`, about: "Settings · Colour", kind: "Setting", run: () => { state.accent = a; dress(); } })),
      ...STORE.map(s => ({ img: s[0], name: s[1], about: installed.has(s[0]) ? "Installed" : "In the Store", kind: s[3], late: true, run: () => { const w = open("store"); launch("store"); const i = $("input", w.node); i.value = s[1]; i.dispatchEvent(new Event("input")); } })),
      { icon: "download", name: "Download Vyntaris", about: "This page", kind: "Page", late: true, run: () => $("#download").scrollIntoView() },
      { icon: "info", name: "How to install", about: "Wiki", kind: "Page", late: true, run: () => { location.href = "/wiki/#install"; } },
    ];
    let shown = [], at = 0;
    const draw = () => {
      const q = input.value.trim().toLowerCase(), words = q.split(/\s+/).filter(Boolean);
      const extra = [];
      const v = q.match(/^(volume|brightness)\s+(\d{1,3})$/);
      if (v) { const n = Math.min(100, +v[2]); extra.push({ icon: v[1] === "volume" ? "volume_up" : "light_mode", name: `${cap(v[1])} ${n}`, about: "Set it now", kind: "Command", run: () => { if (v[1] === "volume") { state.volume = n; changed(); } else setBrightness(Math.max(12, n)); tell(`${cap(v[1])} ${n}`); } }); }
      const c = q.match(/^(-?\d+(?:\.\d+)?)\s*([-+*/x])\s*(-?\d+(?:\.\d+)?)$/);
      if (c) { const [a, b] = [+c[1], +c[3]], r = { "+": a + b, "-": a - b, "*": a * b, x: a * b, "/": a / b }[c[2]]; if (Number.isFinite(r)) extra.push({ icon: "tune", name: String(+r.toFixed(6)), about: q, kind: "Calculator", run: () => tell(`${q} = ${+r.toFixed(6)}`) }); }
      const score = p => { const n = p.name.toLowerCase(); return (n.startsWith(q) ? 4 : 0) + (n.includes(q) ? 2 : 0) - (p.late ? 1 : 0); };
      const found = words.length ? pool.filter(p => words.every(x => `${p.name} ${p.about} ${p.kind}`.toLowerCase().includes(x))).sort((a, b) => score(b) - score(a)) : pool;
      shown = [...extra, ...found].slice(0, 7);
      at = Math.min(at, Math.max(0, shown.length - 1));
      hits.replaceChildren(...shown.map((p, i) => {
        const b = el(`<button type="button" role="option" tabindex="-1" id="os-hit-${i}" aria-selected="${i === at}">${p.img ? `<img src="/shots/icons/${p.img}.svg" alt="" width="24" height="24">` : ic(p.icon)}<span>${esc(p.name)}<small>${esc(p.about)}</small></span><em>${i === at ? "Open ↵" : esc(p.kind)}</em></button>`);
        b.addEventListener("click", () => pick(p));
        return b;
      }));
      if (!shown.length) hits.append(el(`<p>Nothing found for “${esc(input.value)}”</p>`));
      input.setAttribute("aria-activedescendant", shown.length ? `os-hit-${at}` : "");
      shape();
    };
    const pick = p => { hide(); p.run(); };
    input.addEventListener("input", () => { at = 0; draw(); });
    input.addEventListener("keydown", e => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (shown.length) { at = (at + (e.key === "ArrowDown" ? 1 : -1) + shown.length) % shown.length; draw(); } }
      else if (e.key === "Enter") { e.preventDefault(); if (shown[at]) pick(shown[at]); }
    });
    input.value = start || "";
    draw();
    return () => {};
  };

  const show = (name, start, quiet) => {
    const fresh = !showing;
    showing = name; openedAt = scrollY;
    panel.hidden = false;
    panel.setAttribute("aria-label", PANELS[name].title);
    panel.dataset.panel = name;
    redrawPanel = name === "control" ? control() : name === "game" ? game() : search(start);
    redrawPanel(); shape();
    if (fresh) { panel.classList.remove("coming"); void panel.offsetWidth; panel.classList.add("coming"); }
    island.setAttribute("aria-expanded", "true");
    if (!quiet) $({ search: "input", control: ".os-tile", game: ".os-switch" }[name], inside).focus({ preventScroll: true });
  };
  const hide = back => {
    if (!showing) return;
    const had = panel.contains(document.activeElement);
    showing = null; panel.hidden = true; inside.replaceChildren(); redrawPanel = () => {};
    island.setAttribute("aria-expanded", "false");
    if (back && had) island.focus({ preventScroll: true });
  };
  heard.push(() => redrawPanel());

  island.addEventListener("click", () => showing ? hide(true) : show("control"));
  panel.addEventListener("click", e => { const b = e.target.closest("[data-do]"); if (b) b.dataset.do === "close" ? hide(true) : show(b.dataset.do); });
  document.addEventListener("pointerdown", e => { if (showing && !e.composedPath().includes(panel) && !island.contains(e.target) && !e.target.closest(crowded() ? ".os-dock" : "#os, .os-dock")) hide(); });
  document.addEventListener("keydown", e => {
    if (!showing) { if (e.key === "Escape" && full) fill(false); return; }
    if (e.key === "Escape") hide(true);
    // as on the desktop: with the control center open, the first letter already searches
    else if (showing === "control" && /^[a-z0-9]$/i.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) { e.preventDefault(); show("search", e.key); }
  });
  addEventListener("scroll", () => { if (showing && Math.abs(scrollY - openedAt) > 160) hide(); }, { passive: true });
  matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => { if (running && state.theme === "Auto") dress(); });

  /* ---- start, reset, stop ---- */
  let running = false;
  const clean = () => {
    hide(); [...all].forEach(close); ws = 1;
    Object.assign(state, FRESH);
    installed.clear(); ["firefox", "code-oss"].forEach(a => installed.add(a)); busy.clear();
    delete area.dataset.size;
    task = ""; $$("[data-task]", dock).forEach(b => { b.classList.remove("done"); b.removeAttribute("aria-label"); });
    rest(); setNight(false); setBrightness(100); dress();
  };
  const begin = () => { open("store"); open("settings"); if (beside()) setTimeout(() => { if (running && !showing && !crowded()) show("control", "", true); }, calm.matches ? 0 : 350); };
  // the demo over the whole page, and over the whole screen where the browser allows it
  const fill = on => {
    if (on === full) return;
    full = on; hide();
    scrollTo({ top: 0, behavior: "instant" });
    root.classList.toggle("demo-full", on);
    $('[data-way="full"] span', dock).textContent = on ? "Leave full screen" : "Full screen";
    if (on) root.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) document.exitFullscreen();
    place(); marks();
    if (!on && !beside()) area.scrollIntoView({ block: "center" });
  };
  document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && running) fill(false); });
  const reset = () => { clean(); begin(); status.textContent = "The demo is back to how it started"; };
  const stop = () => {
    fill(false); clean(); running = false;
    desk.classList.remove("demo"); area.hidden = true;
    dock.remove(); island.remove(); say.remove(); panel.remove();
    delete root.dataset.scheme; root.style.removeProperty("--accent"); root.style.removeProperty("--ink");
    $(".pitch [data-demo]").focus({ preventScroll: true });
  };
  const start = () => {
    if (running) { if (!beside()) area.scrollIntoView({ block: "center" }); return; }
    running = true;
    desk.classList.add("demo"); area.hidden = false; area.after(dock);
    isle.append(say, island); $(".bar").append(panel);
    begin();
    if (beside()) scrollTo({ top: 0 }); else area.scrollIntoView({ block: "center" });
    status.textContent = "The demo is open. It's a simulation, not a real Linux session.";
    island.focus({ preventScroll: true });
  };
  new ResizeObserver(() => { if (running) { place(); marks(); shape(); } }).observe(area);
  document.fonts?.ready.then(shape);
  window.vyntarisDemo = { start };
})();
