// sector.js — the star sector itself: a fixed seed, named sites worth
// reaching, asteroid fields that bite, and the flare clock. Everything
// about the map lives here and nowhere else.
export const WORLD = { width: 4000, height: 3200, seed: 1337 };

// Deterministic RNG (mulberry32) so the sector is the same every run.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const RESOURCES = {
  ice:     { name: "Water Ice",   short: "Ice",     color: "#9fd8ff", value: 6,  unit: "t" },
  ore:     { name: "Iron Ore",    short: "Ore",     color: "#e08a4e", value: 8,  unit: "t" },
  crystal: { name: "Star Crystal",short: "Crystal", color: "#7df0d4", value: 22, unit: "kg" },
  gas:     { name: "Helium Gas",  short: "Helium",  color: "#c9a7ff", value: 12, unit: "m³" },
  metal:   { name: "Rare Metals", short: "Metals",  color: "#f2c14e", value: 30, unit: "kg" },
  sulfur:  { name: "Sulfur",      short: "Sulfur",  color: "#e8e15a", value: 9,  unit: "t" },
  volatile:{ name: "Volatiles",   short: "Volatiles",color: "#8fd0ff", value: 14, unit: "t" },
  relic:   { name: "Old Relics",  short: "Relics",  color: "#ff9d7a", value: 40, unit: "kg" },
  spores:  { name: "Glow Spores", short: "Spores",  color: "#b6ff7a", value: 26, unit: "kg" },
  echo:    { name: "Echo Data",   short: "Echo",    color: "#ff7ad9", value: 55, unit: "TB" },
};

// Every site is a place on the map: a name, a kind, a resource, and the
// words the log prints when the crew first scans it.
export const SITES = [
  {
    id: "kestrel-rest", name: "Kestrel's Rest", kind: "station",
    x: 2000, y: 1600, radius: 90, resource: null,
    palette: ["#f2c14e", "#8a6d2f", "#3d3a2a"],
    blurb: "Home station. Refuel here, sell cargo for credits, repair the hull.",
    survey: "Kestrel's Rest: a battered ring station, docking lights still warm.",
    known: true,
  },
  {
    id: "thessa-3", name: "Thessa-3", kind: "ice world",
    x: 620, y: 520, radius: 130, resource: "ice", yield: 34,
    palette: ["#cfeaff", "#7fb8e8", "#2e5f8a"],
    blurb: "Glacier world. Water ice under a cracked blue shell.",
    survey: "Thessa-3: deep ice shelves, pure enough to drink and to burn.",
  },
  {
    id: "vermilion", name: "Vermilion Reach", kind: "desert planet",
    x: 3300, y: 640, radius: 150, resource: "ore", yield: 28,
    palette: ["#ffb37a", "#c96a2e", "#6e2f14"],
    blurb: "Rust-red dunes hide rich iron ore veins.",
    survey: "Vermilion Reach: iron dunes stretch to every horizon.",
  },
  {
    id: "shattered-belt", name: "The Shattered Belt", kind: "asteroid field",
    x: 1150, y: 2350, radius: 260, resource: "metal", yield: 40,
    palette: ["#d8c9a3", "#8a7a52", "#4a4030"],
    blurb: "A broken planet's bones. Rare metals — and hull-ripping rock.",
    survey: "The Shattered Belt: a dead world's bones, rich and dangerous.",
  },
  {
    id: "halcyon", name: "Halcyon Deep", kind: "gas giant",
    x: 3450, y: 2500, radius: 210, resource: "gas", yield: 46,
    palette: ["#d9b8ff", "#8a5fc9", "#3d2a6e"],
    blurb: "Banded giant. Scoop helium from its upper clouds.",
    survey: "Halcyon Deep: violet storms over an ocean of helium.",
  },
  {
    id: "aurum-veil", name: "Aurum Veil", kind: "crystal field",
    x: 2550, y: 420, radius: 120, resource: "crystal", yield: 22,
    palette: ["#a9ffe9", "#3fd9c2", "#14594f"],
    blurb: "A drifting reef of star crystal, the richest find in the sector.",
    survey: "Aurum Veil: crystal reefs glow teal in the dark. Jackpot.",
  },
  {
    id: "pallas", name: "Pallas Drift", kind: "comet",
    x: 480, y: 1750, radius: 80, resource: "volatile", yield: 26,
    palette: ["#bfe3ff", "#6aa8d8", "#2a4a6e"],
    blurb: "A slow comet, tail full of frozen volatiles.",
    survey: "Pallas Drift: a comet's tail, thick with volatiles.",
  },
  {
    id: "ember-hollow", name: "Ember Hollow", kind: "volcanic world",
    x: 2750, y: 2900, radius: 140, resource: "sulfur", yield: 30,
    palette: ["#ffc46b", "#c9522e", "#571b0e"],
    blurb: "A young world of lava lakes and sulfur vents.",
    survey: "Ember Hollow: lava lakes breathe sulfur into the black.",
  },
  {
    id: "long-night", name: "The Long Night", kind: "derelict station",
    x: 3650, y: 1500, radius: 110, resource: "relic", yield: 16,
    palette: ["#ffb59a", "#8a4a3a", "#33201c"],
    blurb: "A silent derelict. Its vaults hold Old Relics — the survey's prize.",
    survey: "The Long Night: a derelict station, cold, silent, full of relics.",
  },
  {
    id: "gilded-wreck", name: "The Gilded Wreck", kind: "wreck field",
    x: 3100, y: 1000, radius: 100, resource: "metal", yield: 36,
    palette: ["#ffd97a", "#a8823a", "#4a3a20"],
    blurb: "A gilded freighter torn open. Rare metals glint in its ribs.",
    survey: "The Gilded Wreck: a freighter's ribs, still glittering with metal.",
  },
  {
    id: "pale-garden", name: "The Pale Garden", kind: "fungal world",
    x: 1500, y: 2900, radius: 130, resource: "spores", yield: 26,
    palette: ["#d8ffb6", "#7ac95a", "#2a4a1e"],
    blurb: "A dim world of glowing fungi. Its spores sell to every lab.",
    survey: "The Pale Garden: whole forests of glow-spores under a grey sky.",
  },
  {
    id: "kargath", name: "Kargath's Anvil", kind: "forge asteroid",
    x: 950, y: 2950, radius: 110, resource: "metal", yield: 34,
    palette: ["#ffc46b", "#9a5a2e", "#3a2010"],
    blurb: "A smelted asteroid, still warm. Forged metal, ready to cut.",
    survey: "Kargath's Anvil: an asteroid smelted by its own impacts.",
  },
  {
    id: "silent-choir", name: "The Silent Choir", kind: "anomaly",
    x: 3350, y: 2950, radius: 100, resource: "echo", yield: 12,
    palette: ["#ffb3e6", "#c95aa8", "#4a1e3e"],
    blurb: "A signal that sings back. Its Echo Data is worth a fortune.",
    survey: "The Silent Choir: a signal that answers in your own voice.",
  },
  {
    id: "nix-9", name: "Nix-9", kind: "rogue ice planet",
    x: 320, y: 2900, radius: 120, resource: "ice", yield: 44,
    palette: ["#e8f4ff", "#9fc4e8", "#33507a"],
    blurb: "A frozen rogue at the sector's edge. The richest ice anywhere.",
    survey: "Nix-9: a rogue ice world, far out — and worth every drop of fuel.",
    ring: true,
  },
];

// Hazard zones: drifting inside one grinds the hull.
export const HAZARDS = [
  { id: "belt-rocks", x: 1150, y: 2350, radius: 300, dps: 3.5, label: "Asteroid field" },
  { id: "flare-lane", x: 2900, y: 1900, radius: 240, dps: 2.0, label: "Flare lane" },
  { id: "choir-static", x: 3350, y: 2950, radius: 180, dps: 2.5, label: "Choir static" },
];

// Solar flares: every ~45 s a flare washes the sector for 6 s.
export const FLARE_PERIOD = 45;
export const FLARE_LENGTH = 6;

export function siteById(id) {
  return SITES.find((s) => s.id === id) || null;
}

// Stars and nebulae for the backdrop, placed once from the seed.
export function buildBackdrop() {
  const rand = mulberry32(WORLD.seed);
  const stars = [];
  for (let i = 0; i < 900; i++) {
    stars.push({
      x: rand() * WORLD.width,
      y: rand() * WORLD.height,
      r: 0.5 + rand() * 1.6,
      tw: rand() * Math.PI * 2,
      warm: rand() < 0.25,
    });
  }
  const nebulae = [];
  const hues = [265, 190, 320, 25, 150];
  for (let i = 0; i < 7; i++) {
    nebulae.push({
      x: rand() * WORLD.width,
      y: rand() * WORLD.height,
      r: 420 + rand() * 520,
      hue: hues[i % hues.length],
    });
  }
  return { stars, nebulae };
}
