// input.js — keyboard and mouse, nothing else. WASD/arrows steer,
// Space scans, E harvests/interacts, M toggles the big map, N mutes,
// R restarts. Buttons on screen call the same actions.
export function createInput() {
  return {
    keys: new Set(),
    thrust: 0,          // -1..1, forward positive
    turn: 0,            // -1..1, right positive
    scanPressed: false, // edge-triggered, consumed by the loop
    harvestHeld: false, // E key OR the on-screen button, either held
    btnHarvest: false,  // the on-screen HARVEST button's own state
    mapPressed: false,
    mutePressed: false,
    restartPressed: false,
  };
}

const KEYMAP = {
  ArrowUp: "up", KeyW: "up",
  ArrowDown: "down", KeyS: "down",
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
  Space: "scan",
  KeyE: "harvest",
  KeyG: "warp",
  KeyM: "map",
  KeyN: "mute",
  KeyR: "restart",
};

export function bindInput(input, actions) {
  window.addEventListener("keydown", (event) => {
    const name = KEYMAP[event.code];
    if (!name) return;
    if (name === "scan" || name === "map" || name === "mute" || name === "restart") {
      event.preventDefault();
    }
    if (event.repeat) return;
    input.keys.add(name);
    if (name === "scan") { input.scanPressed = true; actions.onScan(); }
    if (name === "warp") { actions.onWarp(); }
    if (name === "map") { input.mapPressed = true; actions.onMap(); }
    if (name === "mute") { input.mutePressed = true; actions.onMute(); }
    if (name === "restart") { input.restartPressed = true; actions.onRestart(); }
    refreshAxes(input);
  });
  window.addEventListener("keyup", (event) => {
    const name = KEYMAP[event.code];
    if (!name) return;
    input.keys.delete(name);
    refreshAxes(input);
  });
  window.addEventListener("blur", () => {
    input.keys.clear();
    refreshAxes(input);
  });

  const bindButton = (id, down, up) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("mousedown", (e) => { e.preventDefault(); down(); });
    el.addEventListener("mouseup", () => up && up());
    el.addEventListener("mouseleave", () => up && up());
    el.addEventListener("click", () => { if (!up) down(); });
  };
  bindButton("btnScan", () => { input.scanPressed = true; actions.onScan(); });
  bindButton("btnWarp", () => actions.onWarp());
  bindButton("btnHarvest",
    () => { input.btnHarvest = true; refreshAxes(input); actions.onHarvestStart(); },
    () => { input.btnHarvest = false; refreshAxes(input); actions.onHarvestEnd(); });
  bindButton("btnMap", () => actions.onMap());
  bindButton("btnSound", () => actions.onMute());
}

function refreshAxes(input) {
  const k = input.keys;
  input.thrust = (k.has("up") ? 1 : 0) + (k.has("down") ? -0.6 : 0);
  input.turn = (k.has("right") ? 1 : 0) + (k.has("left") ? -1 : 0);
  // Harvest holds while EITHER the E key or the button is held, so
  // pressing another key mid-harvest no longer drops the beam.
  input.harvestHeld = k.has("harvest") || input.btnHarvest;
}
