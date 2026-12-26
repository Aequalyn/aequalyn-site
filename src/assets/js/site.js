// Shared by every page: the theme (any built-in theme, dark or day, kept across pages),
// the nav bar, the effects, and the counters API (views, hearts, copies).
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const T = (s, ...a) => a.reduce((r, v, i) => r.split("%" + (i + 1)).join(v), (window.AE_T || {})[s] || s); // the page's language (tools/i18n.py)
  const B = window.AE_BASE || "";  // "" in English, "/ro" and so on: the language's pages
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
  };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = n => n == null ? "–" : n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? (n / 1e3).toFixed(1) + "k" : String(n);

  // ------------------------------------------------------------------ theme
  let themes = null;
  const loadThemes = () => themes ? Promise.resolve(themes)
    : fetch("/data/themes.json").then(r => r.json()).then(j => (themes = j)).catch(() => (themes = {}));

  function paint(t) {
    const root = document.documentElement;
    for (const [k, v] of Object.entries(t.palette)) root.style.setProperty("--ae-" + k, v);
    const edge = t.border && t.border.length ? t.border : [t.palette.accentPrimary, t.palette.accentCyan];
    root.style.setProperty("--ae-edgeA", edge[0]);
    root.style.setProperty("--ae-edgeB", edge[1] || edge[0]);
    root.dataset.variant = t.variant === "light" ? "light" : "dark";
    root.dataset.theme = t.id;
    t.effect ? root.dataset.effect = t.effect : delete root.dataset.effect; // season.js draws it
    const c = t.circles || [];
    for (let i = 0; i < 3; i++) c[i] ? root.style.setProperty(`--ae-c${i + 1}`, c[i]) : root.style.removeProperty(`--ae-c${i + 1}`);
    const wall = t.scene || t.preview; // a season's theme has a picture of its own for the page
    wall ? root.style.setProperty("--ae-wall", `url(${JSON.stringify(wall)})`) : root.style.removeProperty("--ae-wall");
    const meta = $('meta[name="theme-color"]'); if (meta) meta.content = t.palette.bgBase;
  }
  function wear(id, from) {
    loadThemes().then(all => {
      const t = all[id]; if (!t) return;
      store.set("ae-theme", { id, variant: t.variant, palette: t.palette, border: t.border, circles: t.circles, preview: t.preview, effect: t.effect, scene: t.scene });
      const go = () => { paint({ id, ...t }); syncPicker(); document.dispatchEvent(new CustomEvent("ae:theme", { detail: id })); };
      if (document.startViewTransition && !reduced) {
        if (from) { const r = from.getBoundingClientRect(); const s = document.documentElement.style;
          s.setProperty("--vx", (r.left + r.width / 2) + "px"); s.setProperty("--vy", (r.top + r.height / 2) + "px"); }
        document.startViewTransition(go);
      } else go();
    });
  }
  // Day and night: the same theme in its other variant (amber and amber-day). A theme
  // with only one variant stays on, and says so.
  function flip(btn) {
    loadThemes().then(all => {
      const cur = document.documentElement.dataset.theme || "aequalyn";
      const t = all[cur]; if (!t) return wear("aequalyn", btn);
      if (t.pair && all[t.pair]) return wear(t.pair, btn);
      toast(`${t.name} has no ${t.variant === "light" ? "night" : "day"} variant`);
    });
  }

  function buildPicker() {
    const box = $("#picker"); if (!box || box.dataset.built) return;
    box.dataset.built = "1";
    loadThemes().then(all => {
      const list = $(".list", box);
      list.innerHTML = Object.entries(all).map(([id, t]) => `
        <button class="swatch" type="button" data-id="${esc(id)}" data-variant="${t.variant}" aria-pressed="false" title="${esc(t.about || t.name)}">
          <span class="pic">${t.preview ? `<img src="${esc(t.preview)}" alt="" loading="lazy">` : ""}<span class="dot" style="background:conic-gradient(${esc(t.palette.bgBase)} 0 25%,${esc(t.palette.accentPrimary)} 0 50%,${esc(t.palette.accentCyan || t.palette.accentPrimary)} 0 75%,${esc(t.palette.textPrimary)} 0)"></span></span>
          <span>${esc(t.name)}</span><small>${t.variant === "light" ? T("Day") : T("Night")}</small>
        </button>`).join("");
      syncPicker(); filterPicker();
    });
  }
  function filterPicker() {
    const box = $("#picker"); if (!box) return;
    const q = ($("input", box).value || "").toLowerCase();
    $$(".swatch", box).forEach(s => { s.hidden = !s.textContent.toLowerCase().includes(q); });
  }
  function syncPicker() {
    const cur = document.documentElement.dataset.theme;
    $$("#picker .swatch").forEach(s => s.setAttribute("aria-pressed", String(s.dataset.id === cur)));
    const day = document.documentElement.dataset.variant === "light";
    $$("[data-flip]").forEach(b => { b.setAttribute("aria-pressed", String(day)); b.title = day ? T("Switch to night") : T("Switch to day"); });
  }

  // -------------------------------------------------------------- counters
  // /api/stats.php on the host keeps views, hearts and copies; without it (a local preview)
  // the counters stay empty and nothing breaks.
  const API = "/api/stats.php";
  let statsCache = null;
  const stats = {
    all() {
      if (!statsCache) statsCache = fetch(API, { credentials: "same-origin" })
        .then(r => r.ok ? r.json() : {}).then(j => j.items || {}).catch(() => ({}));
      return statsCache;
    },
    send(key, act, extra = {}) {
      return fetch(API, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, act, ...extra }) }).then(r => r.ok ? r.json() : null).catch(() => null);
    },
  };
  const hearted = () => new Set(store.get("ae-hearts", []));
  function setHeart(key, on) { const h = hearted(); on ? h.add(key) : h.delete(key); store.set("ae-hearts", [...h]); }

  // ----------------------------------------------------------------- effects
  function toast(msg) {
    let t = $(".toast"); if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.append(t); }
    t.textContent = msg; t.classList.add("show"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 1800);
  }
  function burst(el) {
    if (reduced) return;
    const r = el.getBoundingClientRect(), cs = getComputedStyle(document.documentElement);
    const colors = ["--ae-accentRed", "--ae-accentPrimary", "--ae-accentCyan", "--ae-accentOrange"].map(v => cs.getPropertyValue(v));
    for (let i = 0; i < 14; i++) {
      const p = document.createElement("i"), a = Math.PI * 2 * i / 14, d = 30 + Math.random() * 30;
      p.className = "burst"; p.style.left = r.left + r.width / 2 + "px"; p.style.top = r.top + r.height / 2 + "px";
      p.style.background = colors[i % colors.length];
      p.style.setProperty("--tx", Math.cos(a) * d + "px"); p.style.setProperty("--ty", Math.sin(a) * d + "px");
      document.body.append(p); setTimeout(() => p.remove(), 750);
    }
  }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); }
    catch { const ta = document.createElement("textarea"); ta.value = text; document.body.append(ta); ta.select(); document.execCommand("copy"); ta.remove(); }
    toast(T("Copied to the clipboard"));
  }
  // A card leans toward the pointer and catches the light.
  function tilt(root = document) {
    if (reduced || matchMedia("(hover: none)").matches) return;
    $$(".item[data-tilt], .card:not(.rating, .detail aside .card)", root).forEach(card => {
      if (card.dataset.tilted) return;
      card.dataset.tilted = "1";
      let r = null, frame = 0, px = 0, py = 0;
      const draw = () => {
        frame = 0;
        if (!r) return;
        const x = Math.min(1, Math.max(0, (px - r.left) / r.width)), y = Math.min(1, Math.max(0, (py - r.top) / r.height));
        // a wide card leans less: the same corner lift whatever its size
        const k = Math.min(1, 380 / r.width);
        card.style.setProperty("--ry", (x - .5) * 10 * k + "deg"); card.style.setProperty("--rx", (.5 - y) * 8 * k + "deg");
        card.style.setProperty("--gx", x * 100 + "%"); card.style.setProperty("--gy", y * 100 + "%");
      };
      card.addEventListener("pointerenter", () => { r = card.getBoundingClientRect(); });
      card.addEventListener("pointermove", e => {
        px = e.clientX; py = e.clientY;
        if (!r) r = card.getBoundingClientRect();
        if (!frame) frame = requestAnimationFrame(draw);
      }, { passive: true });
      card.addEventListener("pointerleave", () => {
        r = null;
        if (frame) { cancelAnimationFrame(frame); frame = 0; }
        card.style.setProperty("--rx", "0deg"); card.style.setProperty("--ry", "0deg");
      });
    });
  }
  // feature cards: a large faint copy of the icon in the corner (the light and the lean are
  // every card's, in tilt)
  function features(root = document) {
    $$(".feature", root).forEach(card => {
      const svg = $(".ico svg", card);
      if (svg && !$(".echo", card)) {
        const echo = document.createElement("span");
        echo.className = "echo"; echo.setAttribute("aria-hidden", "true");
        echo.append(svg.cloneNode(true));
        card.append(echo);
      }
    });
  }
  function reveal(root = document) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .12 });
    $$(".reveal", root).forEach(el => io.observe(el));
  }

  // ----------------------------------------------------------------- wiring
  document.addEventListener("DOMContentLoaded", () => {
    const nav = $(".nav");
    const burger = $(".nav-burger");
    const closeMenu = () => { if (nav?.classList.contains("open")) { nav.classList.remove("open"); burger?.setAttribute("aria-expanded", "false"); } };
    burger?.addEventListener("click", e => { e.stopPropagation(); const o = nav.classList.toggle("open"); burger.setAttribute("aria-expanded", String(o)); });
    // the phone menu closes on a tap outside it, and on a link in it (one to this page, too)
    document.addEventListener("click", e => { if (!e.target.closest(".nav")) closeMenu(); });
    // the language list closes on a tap outside it, and on Escape
    document.addEventListener("click", e => { $$(".lang-menu[open]").forEach(d => { if (!d.contains(e.target)) d.removeAttribute("open"); }); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") $$(".lang-menu[open]").forEach(d => { d.removeAttribute("open"); d.querySelector("summary").focus(); }); });
    $$(".nav-links a").forEach(a => a.addEventListener("click", closeMenu));
    $$(".nav-drop > button").forEach(b => b.addEventListener("click", () => {
      const o = b.parentElement.classList.toggle("open"); b.setAttribute("aria-expanded", String(o)); }));
    const here = location.pathname.replace(/index\.html$/, "");
    $$(".nav-links a").forEach(a => {
      const p = new URL(a.href, location.href).pathname;
      if (p === here || (p !== B + "/" && here.startsWith(p) && !a.closest(".menu"))) a.setAttribute("aria-current", "page");
    });
    if (here.startsWith(B + "/market/")) $(".nav-drop")?.classList.add("on");

    const picker = $("#picker"), pickBtn = $("[data-picker]");
    pickBtn?.addEventListener("click", e => {
      e.stopPropagation(); buildPicker(); const o = picker.classList.toggle("open"); pickBtn.setAttribute("aria-expanded", String(o));
      if (o) setTimeout(() => $("input", picker).focus(), 50);
    });
    picker?.addEventListener("click", e => { e.stopPropagation(); const s = e.target.closest(".swatch"); if (s) wear(s.dataset.id, s); });
    picker && $("input", picker).addEventListener("input", filterPicker);
    document.addEventListener("click", () => { picker?.classList.remove("open"); pickBtn?.setAttribute("aria-expanded", "false"); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") { picker?.classList.remove("open"); closeMenu(); } });
    $$("[data-flip]").forEach(b => b.addEventListener("click", () => flip(b)));
    // T: the next built-in theme (of the same night or day), D: day or night. Not while typing.
    document.addEventListener("keydown", e => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const el = document.activeElement;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      const k = e.key.toLowerCase();
      if (k === "d") { flip(); return; }
      if (k !== "t") return;
      loadThemes().then(all => {
        const cur = document.documentElement.dataset.theme || "aequalyn";
        const variant = (all[cur] || {}).variant === "light" ? "light" : "dark";
        const ids = Object.keys(all).filter(id => ((all[id].variant === "light") ? "light" : "dark") === variant).sort();
        if (!ids.length) return;
        const next = ids[(ids.indexOf(cur) + (e.shiftKey ? ids.length - 1 : 1)) % ids.length];
        wear(next);
        toast((all[next] || {}).name || next);
      });
    });
    syncPicker();
    // a theme chosen before the circles and the blurred wallpaper: give it both once
    const saved = store.get("ae-theme", null);
    if (saved && saved.id && !("preview" in saved && saved.circles)) loadThemes().then(all => {
      const t = all[saved.id]; if (!t) return;
      store.set("ae-theme", { ...saved, circles: t.circles, preview: t.preview }); paint({ id: saved.id, ...t });
    });

    document.addEventListener("pointerdown", e => {
      const b = e.target.closest(".btn"); if (!b || reduced) return;
      const r = b.getBoundingClientRect(), s = Math.max(r.width, r.height), i = document.createElement("span");
      i.className = "ripple"; i.style.width = i.style.height = s + "px";
      i.style.left = e.clientX - r.left - s / 2 + "px"; i.style.top = e.clientY - r.top - s / 2 + "px";
      b.append(i); setTimeout(() => i.remove(), 650);
    });
    const glow = $(".backdrop .glow");
    if (glow && !reduced) {
      let gf = 0, gx = 0, gy = 0;
      addEventListener("pointermove", e => {
        gx = e.clientX; gy = e.clientY;
        if (!gf) gf = requestAnimationFrame(() => { gf = 0; glow.style.setProperty("--mx", gx + "px"); glow.style.setProperty("--my", gy + "px"); });
      }, { passive: true });
    }
    $$("[data-copy]").forEach(b => b.addEventListener("click", () => copy(b.dataset.copy)));
    $$("#quick-themes [data-wear]").forEach(b => b.addEventListener("click", () => wear(b.dataset.wear, b)));
    $$("[data-year]").forEach(el => (el.textContent = new Date().getFullYear()));
    reveal(); tilt(); features(); rotor();
  });

  // A word that changes every five seconds, fading out and in ([data-rotate="a|b|c"]). With
  // reduced motion it keeps its first word; screen readers read the list beside it instead.
  function rotor() {
    if (reduced) return;
    $$("[data-rotate]").forEach(el => {
      const words = el.dataset.rotate.split("|").filter(Boolean); if (words.length < 2) return;
      let i = 0;
      setInterval(() => {
        if (document.hidden) return;
        el.classList.add("out");
        setTimeout(() => { i = (i + 1) % words.length; el.textContent = words[i]; el.classList.remove("out"); }, 500);
      }, 5000);
    });
  }

  window.AE = { T, B, $, $$, esc, num, store, stats, hearted, setHeart, toast, burst, copy, tilt, reveal, wear, loadThemes, reduced };
})();
