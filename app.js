/**
 * The Membrane landing — gate visual + scroll reveals.
 * Background canvas draws a quiet grid. The hero flow canvas draws agent calls
 * converging on the Membrane, then released to a model, tool, API or database,
 * or refused at the gate. No live demo controls.
 */
(function () {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Scroll reveals ---------- */
  const reveals = document.querySelectorAll(".reveal");
  if (reveals.length && "IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }
    );
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("is-visible"));
  }

  /* ---------- Demo chain step stagger ---------- */
  const steps = document.querySelectorAll(".demo-chain .step");
  if (steps.length && "IntersectionObserver" in window && !reduceMotion) {
    const stepIo = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const list = entry.target.querySelectorAll(".step");
          list.forEach((step, i) => {
            step.style.transitionDelay = `${i * 70}ms`;
            step.classList.add("is-visible");
          });
          stepIo.unobserve(entry.target);
        }
      },
      { threshold: 0.2 }
    );
    const chain = document.querySelector(".demo-chain");
    if (chain) {
      steps.forEach((s) => {
        s.style.opacity = "0";
        s.style.transform = "translateX(-10px)";
        s.style.transition = "opacity 0.55s cubic-bezier(0.22,1,0.36,1), transform 0.55s cubic-bezier(0.22,1,0.36,1)";
      });
      const style = document.createElement("style");
      style.textContent = `.demo-chain .step.is-visible { opacity: 1 !important; transform: none !important; }`;
      document.head.appendChild(style);
      stepIo.observe(chain);
    }
  }

  /* ---------- Gate canvas visual ---------- */
  const canvas = document.querySelector(".gate-canvas");
  if (!canvas || !(canvas instanceof HTMLCanvasElement)) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  let w = 0;
  let h = 0;
  let dpr = 1;
  let raf = 0;
  let t0 = performance.now();

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw(now) {
    const time = now - t0;
    ctx.clearRect(0, 0, w, h);

    // Atmospheric grid — sparse, structural
    ctx.save();
    ctx.strokeStyle = "rgba(158, 196, 210, 0.06)";
    ctx.lineWidth = 1;
    const grid = 56;
    const ox = (time * 0.008) % grid;
    for (let x = -grid + ox; x < w + grid; x += grid) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += grid) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.restore();

    if (!reduceMotion) raf = requestAnimationFrame(draw);
  }

  function start() {
    resize();
    cancelAnimationFrame(raf);
    t0 = performance.now();
    if (reduceMotion) {
      draw(t0);
    } else {
      raf = requestAnimationFrame(draw);
    }
  }

  window.addEventListener("resize", () => {
    resize();
    if (reduceMotion) draw(performance.now());
  });

  // Pause when tab hidden
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      cancelAnimationFrame(raf);
    } else {
      start();
    }
  });

  start();
})();
