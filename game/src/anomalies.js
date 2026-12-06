// anomalies.js — strange things the scan finds, each with a real
// choice. A choice is not flavour text: it moves fuel, hull or
// credits, warps the ship, or pays out Echo Data. An anomaly site
// answers once; after that it is just another surveyed site.
export const ANOMALY_TYPES = {
  "black-hole": {
    title: "THE EMBER MAW",
    text: "A small black hole, ringed in fire. Its rim could slingshot the Kestrel — or tear her apart.",
    choices: [
      {
        id: "ride", label: "Ride the rim",
        detail: "Slingshot: +25 fuel, −15 hull",
        apply: (game) => {
          game.ship.fuel = Math.min(game.ship.fuelMax || 100, game.ship.fuel + 25);
          game.ship.hull = Math.max(1, game.ship.hull - 15);
          return "Slingshot round the Maw: tanks topped up, hull screaming. +25 fuel, −15 hull.";
        },
      },
      {
        id: "harvest", label: "Skim the echo",
        detail: "Take 14 Echo Data, −10 fuel",
        apply: (game) => {
          game.ship.fuel = Math.max(0, game.ship.fuel - 10);
          return "skimmed";
        },
      },
    ],
  },
  "alien-signal": {
    title: "THE SIGNAL ANSWERS",
    text: "The signal is not a beacon. It is a question — and it is addressed to you, by name.",
    choices: [
      {
        id: "answer", label: "Answer the signal",
        detail: "+300 credits, the Choir pays for first contact",
        apply: (game) => {
          game.ship.credits += 300;
          game.anomaliesAnswered = (game.anomaliesAnswered || 0) + 1;
          return "Answered. The signal goes quiet, satisfied — and the Choir pays +300 credits for first contact.";
        },
      },
      {
        id: "record", label: "Record and leave",
        detail: "+60 credits of clean Echo Data",
        apply: (game) => {
          game.ship.credits += 60;
          game.anomaliesAnswered = (game.anomaliesAnswered || 0) + 1;
          return "Recorded the signal and slipped away. Clean Echo Data, +60 credits.";
        },
      },
    ],
  },
  wormhole: {
    title: "THE BACK DOOR",
    text: "A wormhole mouth, humming like a struck bell. It shortcuts the long dark — to where, nobody logged.",
    choices: [
      {
        id: "jump", label: "Jump through",
        detail: "Free warp to another sector",
        apply: (game) => {
          game.anomaliesAnswered = (game.anomaliesAnswered || 0) + 1;
          return "jump";
        },
      },
      {
        id: "chart", label: "Chart it carefully",
        detail: "+120 credits for the survey data",
        apply: (game) => {
          game.ship.credits += 120;
          game.anomaliesAnswered = (game.anomaliesAnswered || 0) + 1;
          return "Charted the wormhole's mouth and sold the data: +120 credits.";
        },
      },
    ],
  },
};

// Derelict stations are the third anomaly family: no popup, but
// salvaging them (harvesting their relics) is a mission of its own.
export function isAnomalySite(site) {
  return site.kind === "anomaly" || site.kind === "derelict station";
}
