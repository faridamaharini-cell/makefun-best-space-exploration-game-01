// missions.js — contracts the survey company pays for. Each mission is a
// visible goal with live progress and a credit reward; completing one pays
// out at once and writes to the log, so the next move always has a
// reason. Progress is always computed from the game state, so the demo
// autopilot and live play show the same numbers.
export const MISSIONS = [
  { id: "first-light", title: "First Light", detail: "Scan 3 sites", reward: 60 },
  { id: "ice-run", title: "Ice Run", detail: "Deliver 20t Water Ice to Kestrel's Rest", reward: 120 },
  { id: "crystal-rush", title: "Crystal Rush", detail: "Harvest 20kg Star Crystal", reward: 200 },
  { id: "long-night", title: "The Long Night", detail: "Survey the derelict and bring 10kg Old Relics", reward: 350 },
  { id: "full-chart", title: "Full Chart", detail: "Survey all 14 sites in the sector", reward: 500 },
];

// Live progress for every mission: current amount against its target.
export function missionProgress(game) {
  const surveyed = game.surveyed.size;
  const harvested = game.harvested || {};
  const delivered = game.delivered || {};
  const relics = Math.floor(harvested.relic || 0);
  return {
    "first-light": { current: Math.min(surveyed, 3), target: 3 },
    "ice-run": { current: Math.min(Math.floor(delivered.ice || 0), 20), target: 20 },
    "crystal-rush": { current: Math.min(Math.floor(harvested.crystal || 0), 20), target: 20 },
    "long-night": {
      current: game.surveyed.has("long-night") ? Math.min(relics, 10) : 0,
      target: 10,
    },
    "full-chart": { current: surveyed, target: 14 },
  };
}

export function missionStates(game) {
  const prog = missionProgress(game);
  return MISSIONS.map((m) => {
    const p = prog[m.id];
    return { ...m, current: p.current, target: p.target, done: p.current >= p.target };
  });
}

export function allMissionsDone(game) {
  return missionStates(game).every((m) => m.done);
}

// Credit value of the missions already finished, for the end screen.
export function missionsEarned(game) {
  return missionStates(game)
    .filter((m) => m.done)
    .reduce((sum, m) => sum + m.reward, 0);
}
