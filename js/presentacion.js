(() => {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("ec-enter");
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.08 });
    document.querySelectorAll("[data-appear]").forEach(section => observer.observe(section));
  }

  const strip = document.querySelector(".ec-brandwindow");
  if (!strip) return;
  let frame = 0;
  let position = 0;
  let previous = 0;
  let visible = false;
  let direction = 1;
  function advance(now) {
    if (previous) position += direction * Math.min(now - previous, 80) * 0.026;
    previous = now;
    const end = strip.scrollWidth - strip.clientWidth;
    if (position >= end || position <= 0) { direction = position >= end ? -1 : 1; position = Math.max(0, Math.min(position,end)); }
    strip.scrollLeft = position;
    frame = requestAnimationFrame(advance);
  }
  function sync() {
    cancelAnimationFrame(frame);
    previous = 0;
    position = strip.scrollLeft;
    if (visible && !motion.matches && !document.hidden && !strip.matches(":hover, :focus-within")) {
      frame = requestAnimationFrame(advance);
    }
  }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(strip);
  }
  ["pointerenter","pointerleave","focusin","focusout"].forEach(event => strip.addEventListener(event, () => requestAnimationFrame(sync)));
  document.querySelectorAll("[data-dir]").forEach(button => {
    button.onclick = () => {
      cancelAnimationFrame(frame);
      strip.scrollBy({left:Number(button.dataset.dir)*strip.clientWidth*.75,behavior: motion.matches ? "instant" : "smooth"});
    };
    button.addEventListener("blur",sync);
  });
  document.addEventListener("visibilitychange", sync);
  motion.addEventListener("change", sync);
})();