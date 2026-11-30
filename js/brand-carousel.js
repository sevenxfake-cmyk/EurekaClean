(() => {
  const region = document.getElementById("homeBrands");
  const track = document.getElementById("brandLinks");
  const play = document.getElementById("brandsPlay");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let running = !motion.matches;
  let visible = false;

  function advance(direction) {
    const limit = track.scrollWidth - track.clientWidth;
    if (limit <= 1) return;
    const end = direction > 0 && track.scrollLeft >= limit - 2;
    const start = direction < 0 && track.scrollLeft <= 2;
    const left = end ? 0 : start ? limit : track.scrollLeft + direction * track.clientWidth;
    track.scrollTo({left, behavior: motion.matches ? "instant" : "smooth"});
  }

  function setRunning(value) {
    running = value;
    play.textContent = value ? "Pausar" : "Reproducir";
  }

  document.getElementById("brandsPrev").onclick = () => advance(-1);
  document.getElementById("brandsNext").onclick = () => advance(1);
  play.onclick = () => setRunning(!running);
  track.addEventListener("pointerdown", () => setRunning(false));
  motion.addEventListener("change", () => setRunning(!motion.matches));
  setRunning(running);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(track);
  window.setInterval(() => {
    if (running && visible && !document.hidden && !region.matches(":hover, :focus-within")) advance(1);
  }, 5000);
})();
