// The season's live backdrops: snow (Christmas) and fireworks (New Year), behind the page.
// Everything is a function of the clock and nothing is kept between frames, so it never ends,
// never jumps at a loop point, and goes on where it was when another page opens.
(() => {
  "use strict";
  const root = document.documentElement, host = document.querySelector(".backdrop");
  if (!host) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const TAU = Math.PI * 2, frac = x => x - Math.floor(x), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  let cv = null, c = null, W = 0, H = 0, raf = 0, day = false, fine = 1.5, since = 0, frames = 0;

  // the same numbers for the same seed, on every page and every visit
  function random(seed) {
    let a = (seed * 2654435761) >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  // small pictures drawn once and stamped many times
  const kept = {};
  function sprite(name, px, draw) {
    if (kept[name]) return kept[name];
    const k = document.createElement("canvas"); k.width = k.height = px;
    draw(k.getContext("2d"), px / 2); return (kept[name] = k);
  }
  const spot = (g, r, stops, x = r, y = r, R = r) => {
    const f = g.createRadialGradient(x, y, 0, x, y, R); stops.forEach(([p, col]) => f.addColorStop(p, col));
    g.fillStyle = f; g.fillRect(0, 0, r * 2, r * 2);
  };
  const stamp = (k, x, y, w, h = w) => c.drawImage(k, x - w / 2, y - h / 2, w, h);

  // ------------------------------------------------------------------- snow
  // Three depths, as a camera sees them: far flakes small, slow and many; the ones in focus
  // crisp and uneven; the nearest large, fast and out of focus.
  const flake = n => sprite("flake" + day + n, 48, (g, r) => { // a clump of crystals, no two the same
    const q = random(n + 91), rgb = day ? "255,255,255" : "236,243,250";
    if (day) spot(g, r, [[0, "rgba(112,142,170,.42)"], [.55, "rgba(112,142,170,.26)"], [1, "rgba(112,142,170,0)"]]);
    for (let i = 0; i < 9; i++) { const a = q() * TAU, d = q() * r * .34, s = r * (.26 + q() * .3);
      spot(g, r, [[0, `rgba(${rgb},.8)`], [.5, `rgba(${rgb},.45)`], [1, `rgba(${rgb},0)`]], r + Math.cos(a) * d, r + Math.sin(a) * d, s); }
  });
  const blurred = () => sprite("blurred" + day, 96, (g, r) => { // out of focus: a flat, faint disc with a soft edge
    const rgb = day ? "255,255,255" : "222,234,245";
    if (day) spot(g, r, [[0, "rgba(120,150,178,.3)"], [.8, "rgba(120,150,178,.24)"], [1, "rgba(120,150,178,0)"]]);
    spot(g, r, [[0, `rgba(${rgb},.55)`], [.62, `rgba(${rgb},.5)`], [.8, `rgba(${rgb},.2)`], [.95, `rgba(${rgb},0)`]]);
  });
  const LAYERS = [ // share, size, speed (screens a second), sway, strength
    { n: 1, size: [1.6, 3], fall: [.03, .045], sway: .006, alpha: [.35, .6] },
    { n: .42, size: [4, 8.5], fall: [.06, .095], sway: .013, alpha: [.65, .95] },
    { n: .05, size: [20, 46], fall: [.13, .19], sway: .02, alpha: [.16, .34] },
  ].map((l, k) => ({ ...l, flakes: Array.from({ length: Math.ceil(420 * l.n) }, (_, i) => {
    const r = random(i * 7 + k * 5003 + 1), z = r(), mix = ([a, b]) => a + (b - a) * z;
    return { x: r(), y: r(), size: mix(l.size), fall: mix(l.fall) * (.92 + r() * .16), alpha: mix(l.alpha), a: r() * TAU, b: r() * TAU,
      fa: .25 + r() * .5, fb: .8 + r() * 1.1, turn: r() * TAU, spin: (r() - .5) * 1.6, kind: i % 6 };
  }) }));
  // the wind's push so far: slow gusts laid over each other, so it leans, eases and turns
  const wind = t => t * .006 + .05 * Math.sin(t * .11) + .022 * Math.sin(t * .29 + 1.3) + .008 * Math.sin(t * .83 + .4);
  function snow(t) {
    const much = clamp(W * H / 1500000, .3, 1), blow = wind(t);
    LAYERS.forEach((l, k) => {
      const far = [.45, 1, 1.9][k], n = Math.ceil(l.flakes.length * much);
      for (let i = 0; i < n; i++) {
        const f = l.flakes[i], m = 1.12; // a little past every edge, so none appears or goes in sight
        const x = (frac(f.x + blow * far + l.sway * (Math.sin(t * f.fa + f.a) + .35 * Math.sin(t * f.fb + f.b))) * m - .06) * W;
        const y = (frac(f.y + t * f.fall + .004 * Math.sin(t * f.fb + f.a)) * m - .06) * H;
        c.globalAlpha = f.alpha;
        if (k === 2) { stamp(blurred(), x, y, f.size); continue; }
        if (k === 0) { stamp(flake(0), x, y, f.size * 1.6); continue; }
        // tumbling: a flake seen from its side is thinner
        const s = f.size * 1.6, turn = f.turn + t * f.spin; c.save(); c.translate(x, y); c.rotate(turn);
        c.drawImage(flake(f.kind), -s / 2, -s * .5 * (.72 + .28 * Math.cos(turn * 1.7)), s, s * (.72 + .28 * Math.cos(turn * 1.7))); c.restore();
      }
    });
  }

  // -------------------------------------------------------------- fireworks
  const EVERY = 1.05, RISE = 1.5, LIFE = 4.6, YEAR = 8; // seconds between two; one in eight writes the year
  const NIGHT = ["255,196,92", "255,92,86", "120,170,255", "96,232,160", "226,120,255", "255,150,70", "200,225,255"];
  const DAY = ["186,100,0", "212,58,70", "58,96,206", "24,146,110", "168,64,176", "214,100,26", "96,84,190"];
  const spark = rgb => sprite("spark" + day + rgb, 48, (g, r) => day
    ? spot(g, r, [[0, `rgba(${rgb},1)`], [.22, `rgba(${rgb},.85)`], [.4, `rgba(${rgb},.22)`], [1, `rgba(${rgb},0)`]])
    : spot(g, r, [[0, "rgba(255,255,255,1)"], [.1, "rgba(255,250,235,.95)"], [.22, `rgba(${rgb},.6)`], [.5, `rgba(${rgb},.13)`], [1, `rgba(${rgb},0)`]]));
  const puff = (rgb, n) => sprite("puff" + rgb + n, 128, (g, r) => { // smoke: many soft lumps
    const q = random(n + 311);
    for (let i = 0; i < 26; i++) { const a = q() * TAU, d = Math.sqrt(q()) * r * .58, s = r * (.2 + q() * .24);
      spot(g, r, [[0, `rgba(${rgb},.11)`], [1, `rgba(${rgb},0)`]], r + Math.cos(a) * d, r + Math.sin(a) * d, s); }
  });
  const light = rgb => sprite("light" + rgb, 128, (g, r) => spot(g, r, [[0, `rgba(${rgb},.5)`], [.25, `rgba(${rgb},.2)`], [.6, `rgba(${rgb},.05)`], [1, `rgba(${rgb},0)`]]));

  let digits = null;
  function year() { // the points of "2027", from the site's own letters
    if (digits) return digits;
    const k = document.createElement("canvas"); k.width = 300; k.height = 110;
    const g = k.getContext("2d", { willReadFrequently: true }), q = random(2027);
    g.font = "600 104px Aequalyn, system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("2027", 150, 58, 290);
    const d = g.getImageData(0, 0, 300, 110).data, out = [];
    for (let y = 2; y < 110; y += 4) for (let x = 2; x < 300; x += 4) if (d[(y * 300 + x) * 4 + 3] > 120)
      out.push([(x - 150 + (q() - .5) * 2.4) / 150, (y - 55 + (q() - .5) * 2.4) / 150, q()]);
    return (digits = out);
  }
  document.fonts?.load("600 104px Aequalyn").then(() => { digits = null; if (still.matches) start(); }).catch(() => {});

  // the kinds of shell: how many sparks, how far, how the air holds them, how they fall, how
  // long each lives and how long a trail it leaves
  const SHELLS = {
    peony: { n: 90, reach: .25, drag: 2.5, fall: .03, life: 2.3, trail: .16 },
    chrysanthemum: { n: 100, reach: .29, drag: 2, fall: .035, life: 3, trail: .42 },
    willow: { n: 72, reach: .27, drag: 1.7, fall: .05, life: 4.4, trail: .85, gold: true },
    palm: { n: 22, reach: .29, drag: 1.7, fall: .055, life: 3.3, trail: .7, thick: 1.8 },
    crackle: { n: 80, reach: .23, drag: 2.7, fall: .025, life: 3.2, trail: .1, crackle: true },
  };
  const KINDS = ["peony", "chrysanthemum", "willow", "peony", "palm", "crackle", "chrysanthemum"];

  function rocket(slot, age) {
    const r = random(slot % 100000 + 7), colors = day ? DAY : NIGHT, isYear = slot % YEAR === 0, small = Math.min(W, H * 1.2);
    const shell = SHELLS[KINDS[Math.floor(r() * KINDS.length)]], hue = Math.floor(r() * colors.length);
    const color = isYear || shell.gold ? colors[0] : colors[hue], other = colors[(hue + 1 + Math.floor(r() * 3)) % colors.length];
    // around the year the others keep to the other side of the sky
    // on a wide screen they open at the sides, clear of the words in the middle; a phone has no
    // sides, so there they are fainter and the year is written low
    const turn = Math.round(slot / YEAR), beside = Math.abs(slot - turn * YEAR) <= 4, draw = r() < .5;
    const wide = W > 900, side = beside ? turn % 2 === 1 : draw, u = r(), v = r(), soft = wide ? 1 : .6;
    const x = isYear ? W * (wide ? (turn % 2 ? .13 : .87) : .5) : wide ? W * (side ? .75 + u * .2 : .05 + u * .2) : W * (.1 + u * .8);
    const y = H * (isYear ? (wide ? .25 : .8) : .13 + v * .34), lean = (r() - .5) * W * .07;
    if (age < RISE) { // the shell climbs, slower and slower, shedding a thin tail of embers
      const at = a => { const p = 1 - (1 - a / RISE) ** 2.1; return [x - lean * (1 - p) + Math.sin(a * 9 + slot) * 1.2, H * 1.02 + (y - H * 1.02) * p]; };
      const dim = soft * (1 - .75 * (age / RISE) ** 3), head = at(age), ember = spark(colors[0]);
      for (let k = 0; k < 26; k++) {
        const a = age - k * .022; if (a < 0) break;
        const p = at(a), f = 1 - k / 26; c.globalAlpha = dim * f * f * (.45 + .3 * Math.sin(k * 7.3 + age * 40));
        stamp(ember, p[0] + Math.sin(k * 5.1 + slot) * k * .1, p[1] + k * k * .03, 2.5 + 4 * f);
      }
      c.globalAlpha = dim * .9; stamp(ember, head[0], head[1], 11); return;
    }
    const a = age - RISE; if (a >= LIFE) return;
    const R = small * (isYear ? .2 : shell.reach);
    // smoke stays behind, drifts with the wind and is lit by its own burst
    const add = c.globalCompositeOperation; c.globalCompositeOperation = "source-over";
    const grey = day ? "142,134,160" : "118,112,140", lit = Math.exp(-a * 1.5), smoke = clamp(a / .6) * (1 - a / LIFE) ** 1.3;
    for (let k = 0; k < 3; k++) {
      const s = R * (.7 + a * .16 + k * .16), sx = x + (k - 1) * R * .3 + a * W * .006, sy = y + R * (.04 + k % 2 * .18) + a * a * H * .001;
      c.globalAlpha = soft * smoke * (day ? .5 : .3); stamp(puff(grey, k), sx, sy, s * 1.5, s * 1.25);
      if (lit > .03) { c.globalCompositeOperation = add; c.globalAlpha = soft * smoke * lit * .8; stamp(puff(color, k), sx, sy, s * 1.5, s * 1.25); c.globalCompositeOperation = "source-over"; }
    }
    c.globalCompositeOperation = add;
    // the light of the burst on the air around it: it swells and fades, never a flash
    const bloom = clamp(a / .14) * Math.exp(-a * 2.4);
    if (bloom > .01) { c.globalAlpha = soft * bloom * (day ? .3 : .75); stamp(light(color), x, y, R * 4.4); }

    if (isYear) {
      const w = wide ? Math.min(W * .1, 210) : Math.min(W * .4, 170), open = 1 - Math.exp(-4 * a), late = Math.max(0, a - 2.3), px = Math.max(3.4, w / 24) * (day ? 1.35 : 1);
      const main = spark(color), warm = spark(colors[5]);
      for (const [dx, dy, q] of year()) {
        const f = clamp((3.1 + q * 1.4 - a) / 1.1); if (!f) continue;
        c.globalAlpha = (wide ? 1 : .8) * f * (.68 + .32 * Math.sin(a * (9 + q * 9) + q * 40));
        stamp(q < .25 ? warm : main, x + dx * w * open + Math.sin(q * 90) * late * 3, y + dy * w * open + late * late * H * (.012 + q * .02), px * (.8 + q * .5));
      }
      return;
    }
    // sparks leave the shell in every direction of a ball, the air slows them, they fall
    const fall = H * shell.fall, sparks = [], steps = Math.max(2, Math.round(shell.trail / .085));
    for (let i = 0; i < shell.n; i++) {
      const up = 1 - 2 * (i + .5) / shell.n, turn = i * 2.39996 + r() * .5, flat = Math.sqrt(1 - up * up), speed = R * (.86 + r() * .2), q = r();
      sparks.push([Math.cos(turn) * flat * speed, up * speed, q, shell.life * (.72 + q * .28), Math.sin(turn) * flat]);
    }
    const at = (p, s) => { const o = 1 - Math.exp(-shell.drag * s), z = 1 + p[4] * o * .12; return [x + p[0] * o * z + s * W * .004, y + p[1] * o * z + fall * s * s]; };
    // trails, one stroke for every stretch of time behind the spark, thinner and fainter
    const gone = clamp(1 - a / shell.life);
    c.lineCap = "round";
    for (let k = steps - 1; k >= 0; k--) {
      const s1 = a - k * shell.trail / steps, s0 = Math.max(0, s1 - shell.trail / steps); if (s1 <= 0) continue;
      const f = 1 - k / steps; c.strokeStyle = `rgb(${a > shell.life * .55 && !day ? "255,168,84" : color})`;
      c.beginPath();
      for (const p of sparks) { if (a > p[3]) continue; const m = at(p, s0), n = at(p, s1); c.moveTo(m[0], m[1]); c.lineTo(n[0], n[1]); }
      if (!day) { c.globalAlpha = soft * f * gone * .16; c.lineWidth = 5 * (shell.thick || 1); c.stroke(); }
      c.globalAlpha = soft * f * f * gone ** .8 * (day ? .8 : .72); c.lineWidth = (.5 + f * .9) * (shell.thick || 1); c.stroke();
    }
    // the burning heads: white hot at first, then their colour, then flickering embers
    const hot = spark("255,240,214"), own = spark(color), second = spark(shell.gold ? colors[5] : other);
    for (let i = 0; i < sparks.length; i++) {
      const p = sparks[i], left = 1 - a / p[3]; if (left <= 0) continue;
      const m = at(p, a), late = left < .5, flick = late ? .5 + .5 * Math.sin(a * (17 + p[2] * 22) + i * 2.1) : 1;
      const pop = shell.crackle && left < .55 ? (Math.sin(a * 31 + i * 12.9898) > .72 ? 1.7 : .12) : flick;
      c.globalAlpha = clamp(soft * Math.min(1, left * 2.2) * pop);
      const s = (day ? 6.5 : 8.5) * (shell.thick || 1) * (.75 + .4 * p[2]) * (.55 + .45 * left);
      stamp(a < .22 && !day ? hot : shell.crackle && left < .55 ? hot : i % 4 === 0 && !shell.gold ? second : own, m[0], m[1], s * (a < .22 ? 1.35 : 1));
    }
  }
  function fireworks(t) {
    c.globalCompositeOperation = day ? "source-over" : "lighter";
    const last = Math.floor(t / EVERY);
    for (let s = last - Math.ceil((RISE + LIFE) / EVERY); s <= last; s++) rocket(s, t - s * EVERY);
    c.globalCompositeOperation = "source-over";
  }

  // ------------------------------------------------------------------ stage
  const EFFECTS = { snow, fireworks };
  function size() {
    const k = Math.min(devicePixelRatio || 1, fine);
    W = innerWidth; H = innerHeight; cv.width = Math.round(W * k); cv.height = Math.round(H * k); c.setTransform(k, 0, 0, k, 0, 0);
  }
  function draw(t) { c.clearRect(0, 0, W, H); EFFECTS[root.dataset.effect](t); c.globalAlpha = 1; }
  function frame(now) {
    // a computer that cannot keep up gets the same picture in fewer points
    if (now - since > 2000) {
      if (since && now - since < 2600 && frames < 70 && fine > .5) { fine = Math.max(.5, Math.min(fine, devicePixelRatio || 1) * .75); size(); }
      since = now; frames = 0;
    }
    frames++; draw(Date.now() / 1000); raf = requestAnimationFrame(frame);
  }
  function start() {
    cancelAnimationFrame(raf); raf = 0;
    day = root.dataset.variant === "light";
    if (!EFFECTS[root.dataset.effect]) { cv?.remove(); cv = c = null; return; }
    if (!cv) { cv = document.createElement("canvas"); cv.className = "season"; c = cv.getContext("2d"); host.append(cv); }
    size();
    // less motion asked for: one still picture, with the year in the sky
    since = 0;
    if (still.matches) draw(YEAR * 40 * EVERY + RISE + 1.6); else raf = requestAnimationFrame(frame);
  }
  addEventListener("resize", () => { if (cv) { size(); if (still.matches) start(); } });
  document.addEventListener("ae:theme", start);
  still.addEventListener?.("change", start);
  start();
})();
