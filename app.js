/**
 * The Membrane landing — gate visual + scroll reveals.
 * The hero background grid is plain CSS. The hero flow canvas draws agent calls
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

})();
