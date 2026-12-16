(() => {
  const featured = ["Daryza", "Sapolio", "Rey", "Hude", "Kaz", "Cleer", "Virutex", "Poett", "Clorox"];
  // Sólo logotipos independientes guardados en img/marcas.
  const withLogo = [...featured, "3M", "Abro", "Basa", "Fabarli", "Glade", "Indulatex", "Jogransa",
    "Mafa", "Mr Brillo", "Paracas", "Proserlim", "Shurtape", "Sonax", "Tekno", "Truper", "WD-40", "Wurth",
    "Ebriel", "Knauff", "Abralit", "Eterna", "Prolimso", "Elite", "Dkasa", "Sumac", "Aval", "Sika",
    "Scotch Brite", "Scott", "Protex", "Protex Guantes", "Brisol", "Raid", "Vistony", "Martell", "Baygon",
    "Pantene", "Patito", "Limpia Max", "Rendipel", "Tecseg", "Premio", "Ayudín", "Bolívar", "Downy",
    "Harpic", "Nivea", "Duracell"];
  const names = [...withLogo, "Doña Mary", "Kayser", "Master Plus", "Titos", "Ecobasa", "Solaris",
    "Relima", "Mr Cleaner", "Lorito", "Samson", "Ariel", "Ace", "Suavitel", "Lysoform", "Vanish",
    "Rexona", "Colgate", "Johnson", "Dove", "Gillette"];
  const logoKeys = new Set(withLogo.map(normalize));
  function logoUrl(key) {
    if (!logoKeys.has(key)) return "";
    return `img/marcas/${key.replace(/ /g, "-")}.webp?v=2`;
  }
  function normalize(value) {
    return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  }
  const labels = new Map(names.map(name => [normalize(name), name]));
  const pattern = new RegExp("\\b(" + Array.from(labels.keys()).sort((a,b) => b.length-a.length).join("|") + ")\\b");
  function identify(item) {
    const name = normalize(item.name);
    const match = name.match(pattern);
    if (!match) return "";
    // Los guantes Protex y el jabón Protex tienen marcas distintas.
    if (match[1] === "protex" && /\bguantes?\b/.test(name)) return "protex guantes";
    return match[1];
  }
  window.EUREKA_BRANDS = { featured, identify, labels, logoUrl, normalize };
})();
