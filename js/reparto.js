(() => {
  const video = document.getElementById("deliveryVideo");
  if (!video || typeof video.play !== "function") return;
  const frame = document.getElementById("reparto");
  const bar = frame.querySelector(".film-controls");
  const play = document.getElementById("filmPlay");
  const audio = document.getElementById("filmAudio");
  const expand = document.getElementById("filmExpand");
  const seek = document.getElementById("filmSeek");
  const clock = document.getElementById("filmTime");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let visible = false;
  let auto = !motion.matches && !navigator.connection?.saveData;

  function label(button, title) {
    button.title = title;
    button.setAttribute("aria-label", title);
  }
  function controls() {
    play.classList.toggle("on", !video.paused);
    audio.classList.toggle("on", !video.muted);
    label(play, video.paused ? "Reproducir video" : "Pausar video");
    label(audio, video.muted ? "Activar sonido" : "Silenciar video");
    label(expand, document.fullscreenElement === frame ? "Salir de pantalla completa" : "Pantalla completa");
    expand.querySelector("use").setAttribute("href", document.fullscreenElement === frame ? "#i-collapse" : "#i-expand");
  }
  function formatTime(seconds) {
    return Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
  }
  function updateDuration() {
    if (!Number.isFinite(video.duration) || video.duration <= 0) return;
    seek.max = video.duration;
    document.getElementById("filmDuration").textContent = formatTime(video.duration);
    progress();
  }
  function progress() {
    const seconds = video.currentTime;
    clock.textContent = formatTime(seconds);
    seek.value = seconds;
    seek.style.setProperty("--played", (seconds / Number(seek.max) * 100) + "%");
    seek.setAttribute("aria-valuetext", Math.floor(seconds) + " de " + Math.floor(Number(seek.max)) + " segundos");
  }
  function start() {
    video.play().catch(() => {
      // El navegador puede requerir que la persona inicie la reproducción.
      controls();
    });
  }
  function toggle() {
    auto = video.paused;
    if (auto) start();
    else video.pause();
  }
  function sync() {
    if (document.hidden || (!visible && document.fullscreenElement !== frame)) {
      video.pause();
    } else if (auto && video.paused) {
      start();
    }
  }
  function fallback() {
    auto = false;
    video.hidden = bar.hidden = true;
    frame.querySelector(".film-fallback").hidden = false;
    frame.classList.add("film-unavailable");
  }

  video.addEventListener("error", fallback);
  if (video.error) return fallback();
  video.controls = false;
  video.muted = true;
  bar.hidden = false;
  play.onclick = video.onclick = toggle;
  audio.onclick = () => { video.muted = !video.muted; };
  seek.oninput = () => {
    video.currentTime = Number(seek.value);
    progress();
  };
  expand.hidden = !document.fullscreenEnabled && !video.webkitEnterFullscreen;
  expand.onclick = async () => {
    try {
      if (document.fullscreenElement === frame) await document.exitFullscreen();
      else if (document.fullscreenEnabled) await frame.requestFullscreen();
      else video.webkitEnterFullscreen();
    } catch {
      video.onclick = null;
      video.controls = true;
      bar.hidden = true;
    }
  };
  video.addEventListener("play", controls);
  video.addEventListener("pause", controls);
  video.addEventListener("volumechange", controls);
  video.addEventListener("durationchange", updateDuration);
  video.addEventListener("timeupdate", progress);
  document.addEventListener("fullscreenchange", controls);
  document.addEventListener("visibilitychange", sync);
  motion.addEventListener("change", () => {
    if (motion.matches) {
      auto = false;
      video.pause();
    }
  });
  controls();
  updateDuration();
  progress();
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= .25;
      sync();
    }, { threshold: [.25] }).observe(frame);
  }
})();
