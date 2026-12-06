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
    id: "silent-choir", name: "The Silent Choir", kind: "anomaly", anomalyType: "alien-signal",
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
export function buildBackdrop(sector) {
  const seed = sector ? sector.seed : WORLD.seed;
  const hues = sector ? sector.hues : [265, 190, 320, 25, 150];
  const rand = mulberry32(seed);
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
  for (let i = 0; i < 9; i++) {
    nebulae.push({
      x: rand() * WORLD.width,
      y: rand() * WORLD.height,
      r: 420 + rand() * 520,
      hue: hues[i % hues.length],
    });
  }
  return { stars, nebulae };
}

// ------------------------------------------------------------------
// Three sectors. Kestrel-7 is home; Ember Veil burns red beyond the
// warp gate, and The Silent Choir is cold, dark deep space. Each
// sector is its own map with its own palette, its own station, its
// own sites — and its own buyers, who pay extra for one resource.
// Warp costs 30 fuel and lands the ship beside the far station.
// ------------------------------------------------------------------
export const SECTORS = [
  {
    id: "kestrel-7", name: "Kestrel-7", seed: 1337,
    hues: [265, 190, 320, 25, 150],
    bg: ["#050818", "#070b26", "#0a0d2b"],
    stationId: "kestrel-rest", bonus: "crystal", bonusMult: 1.2,
    bonusBlurb: "Kestrel's Rest pays ×1.2 on Star Crystal",
    sites: SITES,
    hazards: HAZARDS,
  },
  {
    id: "ember-veil", name: "Ember Veil", seed: 9021,
    hues: [20, 35, 350, 15, 280],
    bg: ["#180505", "#260a08", "#2b0d0a"],
    stationId: "ember-gate", bonus: "sulfur", bonusMult: 1.2,
    bonusBlurb: "Ember Gate pays ×1.2 on Sulfur",
    sites: [
      {
        id: "ember-gate", name: "Ember Gate", kind: "station",
        x: 2000, y: 1600, radius: 90, resource: null,
        palette: ["#ffc46b", "#c9522e", "#3d1a10"],
        blurb: "Ember Veil's station. Hot, loud, and paying well for sulfur.",
        survey: "Ember Gate: a forge-ring station glowing against the red dark.",
        known: true,
      },
      {
        id: "pyre-9", name: "Pyre-9", kind: "lava world",
        x: 700, y: 600, radius: 140, resource: "sulfur", yield: 30,
        palette: ["#ffc46b", "#e05a1e", "#4a0e02"],
        blurb: "A world of open lava lakes. Sulfur vents on every shore.",
        survey: "Pyre-9: lava lakes breathe sulfur into the red sky.",
      },
      {
        id: "cinder-reef", name: "Cinder Reef", kind: "crystal field",
        x: 3200, y: 700, radius: 120, resource: "crystal", yield: 24,
        palette: ["#ffb37a", "#d94f3d", "#4a1410"],
        blurb: "Crystal grown in a volcano's throat — hot, sharp, valuable.",
        survey: "Cinder Reef: red crystal, still warm from the vent.",
      },
      {
        id: "scorch-belt", name: "Scorch Belt", kind: "asteroid field",
        x: 1200, y: 2400, radius: 260, resource: "metal", yield: 38,
        palette: ["#e8b07a", "#8a5a3a", "#3a2010"],
        blurb: "Sun-baked rubble. Rare metals — and hull-ripping rock.",
        survey: "Scorch Belt: baked rubble, rich in forged metal.",
      },
      {
        id: "varnish", name: "Varnish", kind: "jungle world",
        x: 3400, y: 2400, radius: 150, resource: "spores", yield: 30,
        palette: ["#a8e05a", "#4a8a2e", "#142a08"],
        blurb: "A steaming jungle world. Its spores sell to every lab.",
        survey: "Varnish: steam-jungle, glowing with spores.",
      },
      {
        id: "dusk-wreck", name: "Dusk Wreck", kind: "wreck field",
        x: 2800, y: 2900, radius: 100, resource: "metal", yield: 30,
        palette: ["#ffd97a", "#a8823a", "#4a3a20"],
        blurb: "A freighter that burned up on entry. Metal glints in its ribs.",
        survey: "Dusk Wreck: a burned freighter, still glittering.",
      },
      {
        id: "ember-maw", name: "The Ember Maw", kind: "anomaly", anomalyType: "black-hole",
        x: 500, y: 2800, radius: 110, resource: "echo", yield: 14,
        palette: ["#ff8a5a", "#c93a1e", "#2a0500"],
        blurb: "A small black hole, ringed in fire. Its Echo Data is priceless.",
        survey: "The Ember Maw: a black hole wearing a ring of fire.",
      },
      {
        id: "back-door", name: "The Back Door", kind: "anomaly", anomalyType: "wormhole",
        x: 2000, y: 420, radius: 90, resource: "echo", yield: 10,
        palette: ["#9fd8ff", "#3d7ac9", "#0a1a3a"],
        blurb: "A wormhole mouth, humming. It shortcuts the long dark.",
        survey: "The Back Door: a wormhole, humming like a struck bell.",
      },
    ],
    hazards: [
      { id: "ember-rocks", x: 1200, y: 2400, radius: 300, dps: 3.5, label: "Asteroid field" },
      { id: "maw-pull", x: 500, y: 2800, radius: 220, dps: 2.5, label: "Black hole pull" },
    ],
  },
  {
    id: "silent-choir", name: "The Silent Choir", seed: 4771,
    hues: [190, 220, 280, 160, 240],
    bg: ["#02040a", "#04101e", "#061426"],
    stationId: "choir-anchorage", bonus: "echo", bonusMult: 1.2,
    bonusBlurb: "Choir Anchorage pays ×1.2 on Echo Data",
    sites: [
      {
        id: "choir-anchorage", name: "Choir Anchorage", kind: "station",
        x: 2000, y: 1600, radius: 90, resource: null,
        palette: ["#9fd8ff", "#3d7ac9", "#16283a"],
        blurb: "A quiet listening post. It pays a fortune for Echo Data.",
        survey: "Choir Anchorage: a listening post, patient and cold.",
        known: true,
      },
      {
        id: "the-listener", name: "The Listener", kind: "anomaly", anomalyType: "alien-signal",
        x: 900, y: 700, radius: 110, resource: "echo", yield: 16,
        palette: ["#ffb3e6", "#c95aa8", "#4a1e3e"],
        blurb: "An alien signal that answers in your own voice.",
        survey: "The Listener: a signal that answers in your own voice.",
      },
      {
        id: "hush-4", name: "Hush-4", kind: "dead moon",
        x: 3300, y: 800, radius: 120, resource: "ice", yield: 40,
        palette: ["#d8dee8", "#8a94a8", "#2e3442"],
        blurb: "A cratered dead moon. Pure ice in its shadowed pits.",
        survey: "Hush-4: a dead moon, ice hiding in every crater.",
      },
      {
        id: "veil-garden", name: "Veil Garden", kind: "jungle world",
        x: 600, y: 2500, radius: 140, resource: "spores", yield: 28,
        palette: ["#b6ff7a", "#5a9a3a", "#162a10"],
        blurb: "A dim jungle under a violet sky. Glow-spores everywhere.",
        survey: "Veil Garden: a violet jungle, thick with glow-spores.",
      },
      {
        id: "quiet-giant", name: "Quiet Giant", kind: "gas giant",
        x: 3000, y: 2600, radius: 210, resource: "gas", yield: 44,
        palette: ["#a8c8e8", "#4a7aa8", "#16283a"],
        blurb: "A pale giant, silent bands. Scoop helium from its clouds.",
        survey: "Quiet Giant: pale bands over an ocean of helium.",
      },
      {
        id: "pale-derelict", name: "The Pale Derelict", kind: "derelict station",
        x: 3600, y: 1600, radius: 110, resource: "relic", yield: 18,
        palette: ["#e8d8c8", "#8a7a6a", "#332a22"],
        blurb: "A silent derelict, older than the Choir itself. Relics inside.",
        survey: "The Pale Derelict: older than the Choir, full of relics.",
      },
      {
        id: "frostbite", name: "Frostbite", kind: "ice world",
        x: 1400, y: 3000, radius: 130, resource: "ice", yield: 36,
        palette: ["#e8f4ff", "#7ab8e8", "#1e3a5a"],
        blurb: "A blue-white ice world at the far edge. Rich, frozen, far.",
        survey: "Frostbite: an ice world at the far edge, worth the fuel.",
      },
    ],
    hazards: [
      { id: "choir-static-2", x: 900, y: 700, radius: 200, dps: 2.5, label: "Signal static" },
      { id: "frost-lane", x: 2400, y: 2200, radius: 240, dps: 2.0, label: "Frost lane" },
    ],
  },
];

export const WARP_COST = 30;
export const TOTAL_SITES = SECTORS.reduce((n, s) => n + s.sites.length, 0);

export function sectorById(id) {
  return SECTORS.find((s) => s.id === id) || SECTORS[0];
}

export function siteSector(siteId) {
  for (const s of SECTORS) if (s.sites.some((x) => x.id === siteId)) return s;
  return SECTORS[0];
}
