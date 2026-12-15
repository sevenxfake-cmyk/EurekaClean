(() => {
  // The inventory identifies manufacturers in the product name.
  const featured = ["Daryza", "Sapolio", "Rey", "Hude", "Kaz", "Cleer", "Virutex", "Poett", "Clorox"];
  const names = [...featured, "3M", "Abro", "Basa", "Doña Mary", "Fabarli", "Glade", "Indulatex", "Jogransa", "Kayser", "Mafa", "Master Plus", "Mr Brillo", "Paracas", "Proserlim", "Shurtape", "Sonax", "Tekno", "Truper", "WD-40", "Wurth"];
  const logoKeys = new Set(names.map(normalize));
  names.push("Ebriel", "Knauff", "Abralit", "Eterna", "Titos", "Prolimso", "Elite", "Dkasa", "Sumac",
    "Rino", "Aval", "Solaris", "Sika", "Scotch Brite", "Scott", "Protex", "Brisol", "Raid", "Vistony",
    "Martell", "Relima", "Mr Cleaner", "Baygon", "Pantene", "Patito", "Limpia Max", "Lorito", "Rendipel",
    "Tecseg", "Samson", "Premio", "Ayudín", "Bolívar", "Ariel", "Ace", "Downy", "Suavitel", "Harpic",
    "Lysoform", "Vanish", "Rexona", "Nivea", "Colgate", "Johnson", "Dove", "Gillette", "Duracell");
  const externalLogos = {
    "3m": "https://upload.wikimedia.org/wikipedia/commons/1/15/3M_wordmark.svg",
    "abro": "https://www.fullenergy.com.ec/wp-content/uploads/2024/07/LOGO-ABRO-.png",
    "basa": "https://media.falabella.com/falabellaCL/brand_media/basa_01/public",
    "fabarli": "https://www.fabarli.com/wp-content/uploads/fabarli_logo.svg",
    "glade": "https://www.comercialfila.com.do/wp-content/uploads/2023/06/Logo-Glade.jpg",
    "kayser": "https://www.ciakayser.com/wp-content/uploads/2023/02/logo-kayser.svg",
    "shurtape": "https://shurtape.eu/wp-content/uploads/2023/07/shurtape-true-to-your-work.jpeg",
    "sonax": "https://detailculture.com/cdn/shop/collections/sonax_logo.png?v=1671802682",
    "tekno": "https://www.logo9.net/userfiles/images/9TEKNO.jpg",
    "truper": "https://logospng.org/download/truper/truper-4096.png",
    "wurth": "https://www.toolcraft.co.za/cdn/shop/collections/logo.png?v=1688047674"
  };
  function logoUrl(key) {
    if (!logoKeys.has(key)) return "";
    return externalLogos[key] || `img/marcas/${key.replace(/ /g, "-")}.webp`;
  }
  function normalize(value) {
    return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  }
  const labels = new Map(names.map(name => [normalize(name), name]));
  const pattern = new RegExp("\\b(" + Array.from(labels.keys()).sort((a,b) => b.length-a.length).join("|") + ")\\b");
  function identify(item) {
    const match = normalize(item.name).match(pattern);
    return match ? match[1] : "";
  }
  window.EUREKA_BRANDS = { featured, identify, labels, logoUrl, normalize };
})();
