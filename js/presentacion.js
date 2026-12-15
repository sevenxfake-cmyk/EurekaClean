(() => {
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
})();
