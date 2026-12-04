/**
 * Hero flow: agent calls converge on the Membrane, are checked at the gate, and
 * are released to a model, tool, API or database, or refused. Canvas, no deps.
 */
(function () {
  "use strict";

  const canvas = document.querySelector(".flow-canvas");
  if (!(canvas instanceof HTMLCanvasElement)) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const SOURCES = ["Coding agent", "Ops agent", "Support agent", "Data agent"];
  const SOURCES_SHORT = ["Coding", "Ops", "Support", "Data"];
  const DESTS = ["Model", "Tools", "APIs", "Databases"];
  const CYCLE = 7600; // ms per packet
  const PACKETS = 4;
  const FONT = "'Space Grotesk', 'Avenir Next', 'Segoe UI', sans-serif";
  const MONO = "'IBM Plex Mono', ui-monospace, Menlo, monospace";

  const mark = new Image();
  mark.src = "assets/logo.svg";

  let w = 0;
  let h = 0;
  let dpr = 1;
  let raf = 0;
  let running = false;
  let t0 = performance.now();
  let L = null;

  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const ease = (v) => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(v));
  const bez = (p0, p1, p2, p3, t) => {
    const u = 1 - t;
    const a = u * u * u;
    const b = 3 * u * u * t;
    const c = 3 * u * t * t;
    const d = t * t * t;
    return { x: a * p0.x + b * p1.x + c * p2.x + d * p3.x, y: a * p0.y + b * p1.y + c * p2.y + d * p3.y };
  };

  function pillPath(x, y, pw, ph) {
    const r = ph / 2;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + pw, y, x + pw, y + ph, r);
    ctx.arcTo(x + pw, y + ph, x, y + ph, r);
    ctx.arcTo(x, y + ph, x, y, r);
    ctx.arcTo(x, y, x + pw, y, r);
    ctx.closePath();
  }

  function layout() {
    const small = w < 480;
    const fs = small ? 11 : 12.5;
    const ph = small ? 26 : 32;
    ctx.font = `500 ${fs}px ${FONT}`;
    const padX = small ? 10 : 14;
    const margin = small ? 6 : 12;
    const cx = w / 2;
    const cy = h * 0.5;
    const gateR = small ? 30 : 40;
    const logoSize = gateR * 4.3;
    const ys = h * 0.1;
    const yd = h * 0.9 - ph;

    const place = (labels, y) => {
      const widths = labels.map((s) => ctx.measureText(s).width + padX * 2);
      const total = widths.reduce((a, b) => a + b, 0);
      const gap = Math.max(4, (w - margin * 2 - total) / (labels.length - 1));
      let x = margin + Math.max(0, (w - margin * 2 - total - gap * (labels.length - 1)) / 2);
      return labels.map((label, i) => {
        const o = { label, x, y, pw: widths[i], ph, mx: x + widths[i] / 2 };
        x += widths[i] + gap;
        return o;
      });
    };
    const src = place(small ? SOURCES_SHORT : SOURCES, ys);
    const dst = place(DESTS, yd);
    const top = { x: cx, y: cy - gateR };
    const bot = { x: cx, y: cy + gateR };
    const reach = h * 0.2;
    src.forEach((s) => {
      s.curve = [
        { x: s.mx, y: s.y + ph },
        { x: s.mx, y: s.y + ph + reach },
        { x: cx, y: top.y - reach * 1.1 },
        top,
      ];
    });
    dst.forEach((d) => {
      d.curve = [
        bot,
        { x: cx, y: bot.y + reach * 1.1 },
        { x: d.mx, y: d.y - reach },
        { x: d.mx, y: d.y },
      ];
    });
    L = { small, fs, ph, cx, cy, gateR, logoSize, src, dst, margin };
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!w || !h) return;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    layout();
  }

  function packetState(k, time) {
    const local = time - (k * CYCLE) / PACKETS;
    if (local < 0) return null;
    const cycle = Math.floor(local / CYCLE);
    const p = (local % CYCLE) / CYCLE;
    const si = (k + cycle) % SOURCES.length;
    const di = (si * 3 + cycle * 2 + k) % DESTS.length;
    const blocked = (cycle * 7 + k * 5) % 5 === 0;
    return { p, si, di, blocked };
  }

  function drawPill(o, glow, tint) {
    pillPath(o.x, o.y, o.pw, o.ph);
    ctx.fillStyle = `rgba(${14 + glow * 4}, ${34 + glow * 40}, ${44 + glow * 20}, 0.88)`;
    ctx.fill();
    ctx.strokeStyle = glow > 0.02 ? `rgba(${tint}, ${0.25 + glow * 0.6})` : "rgba(158, 196, 210, 0.24)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = `rgba(222, 234, 240, ${0.82 + glow * 0.18})`;
    ctx.font = `500 ${L.fs}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(o.label, o.mx, o.y + o.ph / 2 + 0.5);
  }

  function strokeCurve(c, alpha) {
    ctx.beginPath();
    ctx.moveTo(c[0].x, c[0].y);
    ctx.bezierCurveTo(c[1].x, c[1].y, c[2].x, c[2].y, c[3].x, c[3].y);
    ctx.strokeStyle = `rgba(158, 196, 210, ${alpha})`;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function dot(x, y, r, rgb, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(0.3, `rgba(${rgb}, ${a * 0.85})`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  function draw(now) {
    const time = now - t0 + 2600;
    ctx.clearRect(0, 0, w, h);
    if (!L) return;

    const states = [];
    for (let k = 0; k < PACKETS; k++) {
      const s = packetState(k, time);
      if (s) states.push(s);
    }

    // Wires
    L.src.forEach((s) => strokeCurve(s.curve, 0.2));
    L.dst.forEach((d) => strokeCurve(d.curve, 0.2));

    // Gate plane
    let hold = 0;
    let released = 0;
    let refused = 0;
    states.forEach((s) => {
      if (s.p > 0.34 && s.p < 0.52) hold = Math.max(hold, Math.sin(Math.PI * clamp01((s.p - 0.34) / 0.18)));
      if (!s.blocked && s.p >= 0.5 && s.p < 0.68) released = Math.max(released, 1 - (s.p - 0.5) / 0.18);
      if (s.blocked && s.p >= 0.5 && s.p < 0.72) refused = Math.max(refused, 1 - (s.p - 0.5) / 0.22);
    });
    const m = L.margin + 2;
    const pg = ctx.createLinearGradient(m, 0, w - m, 0);
    pg.addColorStop(0, "rgba(158, 212, 200, 0)");
    pg.addColorStop(0.2, `rgba(158, 212, 200, ${0.2 + hold * 0.25})`);
    pg.addColorStop(0.8, `rgba(158, 212, 200, ${0.2 + hold * 0.25})`);
    pg.addColorStop(1, "rgba(158, 212, 200, 0)");
    ctx.strokeStyle = pg;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(m, L.cy);
    ctx.lineTo(w - m, L.cy);
    ctx.stroke();

    ctx.font = `500 ${L.small ? 9 : 10}px ${MONO}`;
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    ctx.fillStyle = `rgba(196, 224, 214, ${0.5 + hold * 0.45})`;
    ctx.fillText("SCOPE CHECKED", m + 2, L.cy - 8);
    ctx.textAlign = "right";
    ctx.fillStyle = `rgba(${released > 0 ? "140, 226, 178" : "196, 224, 214"}, ${0.5 + released * 0.45})`;
    ctx.fillText("RECEIPT SIGNED", w - m - 2, L.cy - 8);

    // Mark
    const breath = 0.5 + 0.5 * Math.sin(time * 0.0016);
    const gr = ctx.createRadialGradient(L.cx, L.cy, 0, L.cx, L.cy, L.gateR * 2.6);
    gr.addColorStop(0, `rgba(92, 140, 255, ${0.22 + breath * 0.1 + hold * 0.15})`);
    gr.addColorStop(1, "rgba(92, 140, 255, 0)");
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(L.cx, L.cy, L.gateR * 2.6, 0, Math.PI * 2);
    ctx.fill();
    if (mark.complete && mark.naturalWidth) {
      ctx.drawImage(mark, L.cx - L.logoSize / 2, L.cy - L.logoSize * 0.585, L.logoSize, L.logoSize);
    }
    if (refused > 0) {
      ctx.beginPath();
      ctx.arc(L.cx, L.cy, L.gateR + (1 - refused) * L.gateR * 1.1, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(214, 84, 76, ${refused * 0.7})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Destination and source pills
    const dGlow = DESTS.map(() => 0);
    states.forEach((s) => {
      if (!s.blocked && s.p > 0.86) dGlow[s.di] = Math.max(dGlow[s.di], 1 - (s.p - 0.86) / 0.14);
    });
    const sGlow = SOURCES.map(() => 0);
    states.forEach((s) => {
      if (s.p < 0.08) sGlow[s.si] = Math.max(sGlow[s.si], 1 - s.p / 0.08);
    });
    L.src.forEach((s, i) => drawPill(s, sGlow[i] * 0.6, "158, 196, 255"));
    L.dst.forEach((d, i) => drawPill(d, dGlow[i], "110, 220, 160"));

    // Packets
    states.forEach((s) => {
      const src = L.src[s.si].curve;
      const dst = L.dst[s.di].curve;
      const at = (p) => {
        if (p < 0.35) return bez(src[0], src[1], src[2], src[3], ease(p / 0.35));
        if (p < 0.5) return { x: L.cx, y: L.cy - L.gateR };
        if (p < 0.88 && !s.blocked) return bez(dst[0], dst[1], dst[2], dst[3], ease((p - 0.5) / 0.38));
        return null;
      };
      const intro = clamp01(s.p / 0.04);
      const rgbIn = "150, 190, 255";
      const rgbOk = "110, 224, 164";

      // trail
      for (let j = 7; j >= 1; j--) {
        const pp = s.p - j * 0.012;
        if (pp < 0) continue;
        const q = at(pp);
        if (!q) continue;
        const col = pp < 0.5 ? rgbIn : rgbOk;
        dot(q.x, q.y, 2.2 - j * 0.15, col, (1 - j / 8) * 0.35 * intro);
      }
      const head = at(s.p);
      if (head) {
        const col = s.p < 0.5 ? rgbIn : rgbOk;
        const fade = s.p > 0.84 ? 1 - (s.p - 0.84) / 0.04 : 1;
        dot(head.x, head.y, 3.4, col, 0.95 * intro * clamp01(fade));
      }

      // refused: red sparks that scatter and dissolve at the gate
      if (s.blocked && s.p >= 0.5 && s.p < 0.74) {
        const q = (s.p - 0.5) / 0.24;
        for (let i = 0; i < 7; i++) {
          const ang = -Math.PI * 0.95 + (i / 6) * Math.PI * 0.9;
          const dist = ease(q) * L.gateR * (0.9 + (i % 3) * 0.35);
          dot(L.cx + Math.cos(ang) * dist, L.cy - L.gateR + Math.sin(ang) * dist * 0.7, 1.6, "224, 96, 88", (1 - q) * 0.9);
        }
      }
    });
  }

  function loop(now) {
    if (!running) return;
    draw(now);
    raf = requestAnimationFrame(loop);
  }

  function start() {
    if (running || reduceMotion) return;
    running = true;
    raf = requestAnimationFrame(loop);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  resize();
  if ("ResizeObserver" in window) {
    new ResizeObserver(() => {
      resize();
      if (reduceMotion) draw(performance.now());
    }).observe(canvas);
  } else {
    window.addEventListener("resize", resize);
  }
  mark.addEventListener("load", () => reduceMotion && draw(performance.now()));

  if (reduceMotion) {
    draw(t0 + 1200);
    return;
  }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? start() : stop()));
    }).observe(canvas);
  } else {
    start();
  }
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
})();
