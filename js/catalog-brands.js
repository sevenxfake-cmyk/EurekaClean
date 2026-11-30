(() => {
  // The inventory identifies manufacturers in the product name.
  const featured = ["Daryza", "Sapolio", "Rey", "Hude", "Kaz", "Cleer", "Virutex", "Poett", "Clorox"];
  const names = [...featured, "3M", "Abro", "Basa", "Doña Mary", "Fabarli", "Glade", "Indulatex", "Jogransa", "Kayser", "Mafa", "Master Plus", "Mr Brillo", "Paracas", "Proserlim", "Shurtape", "Sonax", "Tekno", "Truper", "WD-40", "Wurth"];
  function normalize(value) {
    return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  }
  const labels = new Map(names.map(name => [normalize(name), name]));
  const pattern = new RegExp("\\b(" + Array.from(labels.keys()).join("|") + ")\\b");
  function identify(item) {
    const match = normalize(item.name).match(pattern);
    return match ? match[1] : "";
  }
  window.EUREKA_BRANDS = { featured, identify, labels, normalize };
})();
