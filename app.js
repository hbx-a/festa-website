(() => {
  const { people } = window.PLAN;
  const $ = id => document.getElementById(id);
  const input = $("kerko");
  const phone = matchMedia("(max-width: 600px), (pointer: coarse)");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- search ---------- */
  // Lower-case, without accents or dots, so "eda" finds "Ëda".
  const words = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z]+/g, " ").trim().split(" ").filter(Boolean);
  const index = people.map(([name, table]) => ({ name, table, key: words(name) }));

  // Every typed word must begin one of the person's names, in any order.
  const matches = (key, typed) => typed.every(w => key.some(k => k.startsWith(w)));

  function find() {
    const typed = words(input.value);
    if (typed.join("").length < 2) return null;
    // exact first names first, then first names that begin this way, then surnames
    const rank = p => p.key[0] === typed[0] ? 0 : p.key[0].startsWith(typed[0]) ? 1 : 2;
    return index.filter(p => matches(p.key, typed)).sort((a, b) => rank(a) - rank(b));
  }

  function showMatches() {
    const found = find();
    $("matches").replaceChildren(...(found || []).map(p => {
      const li = document.createElement("li"), b = document.createElement("button");
      b.type = "button";
      b.textContent = p.name;
      b.onclick = () => open(p);
      li.append(b);
      return li;
    }));
    $("status").textContent =
      found === null ? "" :
      found.length ? "Zgjidh emrin tënd" :
      "Nuk e gjetëm këtë emër. Provo vetëm emrin ose vetëm mbiemrin.";
  }

  input.addEventListener("input", showMatches);

  // On phones the keyboard covers half the screen, so while typing the logo and title
  // step aside and the field moves to the top. This stays on after the field loses
  // focus if there is text, otherwise the names would move away under the finger.
  const typing = on => document.body.classList.toggle("typing", on);
  input.addEventListener("focus", () => {
    if (!phone.matches || document.body.classList.contains("typing")) return;
    typing(true);
    scrollTo(0, 0);
    // the browser may scroll once more when the keyboard has opened
    window.visualViewport?.addEventListener("resize", () => scrollTo(0, 0), { once: true });
  });
  input.addEventListener("blur", () => { if (!input.value) typing(false); });
  $("form").addEventListener("submit", e => {
    e.preventDefault();
    const found = find();
    if (found === null) $("status").textContent = "Shkruaj të paktën 2 shkronja.";
    else if (found.length === 1) open(found[0]);
    else if (found.length) $("matches").querySelector("button").focus();
  });

  /* ---------- result ---------- */
  function open(person) {
    history.pushState({ open: true }, ""); // the phone's back button returns to the search
    input.blur();
    $("who").textContent = person.name;
    $("number").textContent = person.table;
    drawMap(person.table);
    typing(false);
    toggle(true);
    $("who").focus({ preventScroll: true });
    scrollTo(0, 0);
    celebrate();
  }
  function toggle(found) {
    $("search").hidden = found;
    $("result").hidden = !found;
    document.body.classList.toggle("found", found);
  }
  function reset() {
    input.value = "";
    showMatches();
    toggle(false);
    typing(false);
    rockets = [];
    if (!phone.matches) input.focus(); // do not pop up the keyboard
  }
  addEventListener("popstate", reset);

  /* ---------- room map: table -> [column, row] ---------- */
  const PLACES = {
    2: [1, 0], 3: [2, 0], 4: [3, 0],
    5: [1, 1], 6: [2, 1], 7: [3, 1],
    1: [0, 2], 13: [4, 2],
    8: [1, 3], 9: [2, 3], 10: [3, 3], 14: [4, 3],
    11: [2, 4], 12: [3, 4],
  };
  const svg = (tag, attrs, text) => {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    if (text !== undefined) el.textContent = text;
    return el;
  };

  function drawMap(mine) {
    const map = $("map");
    const halo = svg("radialGradient", { id: "halo" });
    halo.append(
      svg("stop", { offset: "35%", "stop-color": "#ff8a3c", "stop-opacity": .75 }),
      svg("stop", { offset: "100%", "stop-color": "#ff8a3c", "stop-opacity": 0 }));
    map.replaceChildren(halo);
    map.setAttribute("aria-label", `Harta e sallës: tavolina ${mine} është e ndriçuar`);
    map.append(
      svg("rect", { class: "band", x: 413, y: 418, width: 74, height: 64, rx: 6 }),
      svg("text", { class: "band-label", x: 450, y: 458 }, "Band"));
    // the guest's table is drawn last, above its neighbours
    const order = Object.keys(PLACES).map(Number).sort((a, b) => (a === mine) - (b === mine));
    for (const t of order) {
      const x = PLACES[t][0] * 100 + 50, y = PLACES[t][1] * 100 + 50;
      const g = svg("g", t === mine ? { class: "mine" } : {});
      if (t === mine) g.append(
        svg("circle", { class: "glow", cx: x, cy: y, r: 88 }),
        svg("image", { class: "star", href: "star.png", x: x - 66, y: y - 66, width: 132, height: 132 }));
      g.append(
        svg("circle", { class: "table", cx: x, cy: y, r: t === mine ? 36 : 34 }),
        svg("text", { x, y: y + 10 }, t));
      map.append(g);
    }
  }

  /* ---------- string lights ---------- */
  const lights = $("lights"), colors = ["#f6c667", "#ff561e", "#fff1d6"];
  for (let s = 0; s < 6; s++) {
    const x0 = s * 200;
    lights.append(svg("path", { d: `M${x0} 8 Q${x0 + 100} 96 ${x0 + 200} 8` }));
    for (let i = 1; i < 6; i++) {
      const t = i / 6, x = x0 + 200 * t, y = 8 + 176 * t * (1 - t);
      const color = colors[(s * 5 + i) % 3];
      const bulb = svg("g", { class: "bulb", style: `animation-delay:${-(s * 5 + i) * 0.77 % 5.6}s` });
      bulb.append(
        svg("circle", { cx: x, cy: y + 9, r: 15, fill: color, opacity: .22 }),
        svg("ellipse", { cx: x, cy: y + 9, rx: 5.5, ry: 8, fill: color }));
      lights.append(bulb);
    }
  }

  /* ---------- snow and fireworks ---------- */
  let rockets = [], sparks = [], flakes = [], W, H, last = 0;
  function celebrate() {
    if (calm) return;
    const now = performance.now();
    rockets = Array.from({ length: 9 }, (_, i) => ({
      at: now + i * 380, x: W * (.12 + Math.random() * .76), y: H * (.1 + Math.random() * .4),
    }));
  }
  if (calm) return;

  const canvas = $("sky"), ctx = canvas.getContext("2d");
  function resize() {
    // the keyboard and address bar only change the height: keep the canvas as it is
    if (innerWidth === W && innerHeight <= H) return;
    const d = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    canvas.style.height = H + "px";
    canvas.width = W * d; canvas.height = H * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    const n = Math.min(110, Math.round(W * H / 7000));
    while (flakes.length < n) flakes.push({
      x: Math.random(), y: Math.random() * H, r: .8 + Math.random() * 2.2, p: Math.random() * 7,
    });
    flakes.length = n;
  }
  addEventListener("resize", resize);
  resize();

  function burst({ x, y }) {
    const color = colors[Math.floor(Math.random() * 3)];
    for (let i = 0; i < 60; i++) {
      const a = Math.random() * Math.PI * 2, v = 50 + Math.random() * 170;
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, color });
    }
  }

  function frame(now) {
    const dt = Math.min((now - last) / 1000, .05);
    last = now;
    ctx.clearRect(0, 0, W, H);
    if (document.body.classList.contains("typing")) return requestAnimationFrame(frame); // keep typing smooth
    ctx.fillStyle = "#fff";
    for (const f of flakes) {
      f.y += (14 + f.r * 16) * dt;
      if (f.y > H + 5) { f.y = -5; f.x = Math.random(); }
      ctx.globalAlpha = .25 + f.r * .18;
      ctx.beginPath();
      ctx.arc(f.x * W + Math.sin(now / 1800 + f.p) * 14, f.y, f.r, 0, 7);
      ctx.fill();
    }
    rockets = rockets.filter(r => r.at > now || burst(r));
    sparks = sparks.filter(s => (s.life -= dt * .7) > 0);
    ctx.lineWidth = 2.2;
    for (const s of sparks) {
      s.vx *= 1 - 1.3 * dt;
      s.vy = s.vy * (1 - 1.3 * dt) + 70 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
      ctx.globalAlpha = s.life;
      ctx.strokeStyle = s.color;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * .07, s.y - s.vy * .07);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
