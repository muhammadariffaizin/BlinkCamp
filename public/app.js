// BlinkCamp - a dot moves around the screen, your eyes follow it.
// Positions are in screen percent (0-100), the center is 50/50.

const $ = (sel) => document.querySelector(sel);
const dotEl = $("#dot");
const titleEl = $(".routinename");
const speedSlider = $("#velocityslider");
const sizeSlider = $("#sizeslider");

const CENTER = 50;
const AMP = 25; // how far from the center the dot travels

let speed = Number(speedSlider.value);
let size = Number(sizeSlider.value);
let x = CENTER, y = CENTER;
let t = 0;          // phase, grows faster when speed is higher
let current = 0;    // index of the active routine
let paused = false;

// --- helpers ---------------------------------------------------------------
const rand = (min, max) => min + Math.random() * (max - min);
const clamp = (v, min, max) => Math.min(Math.max(v, min), max);

// Returns a function that flips between 1 and -1 every 0.5-2 seconds.
function randomFlipper() {
  let dir = 1, timer = rand(0.5, 2);
  return (dt) => {
    timer -= dt;
    if (timer <= 0) { dir = -dir; timer = rand(0.5, 2); }
    return dir;
  };
}

// Seconds between jumps for the saccade routines (speed 3 = one jump per 1.5 s).
const jumpInterval = () => Math.max(0.3, 4.5 / speed);

// --- routines --------------------------------------------------------------
// Each routine gets the frame time (dt, seconds) and moves x / y.
const flipRotation = randomFlipper();
const flipHorizontal = randomFlipper();
let bounceVX = 0, bounceVY = 0;
let peekTimer = 0;
let jumpTimer = 0, jumpIndex = 0;
let rampClock = 0;

// Fixed targets for "Saccade Jumps": left/right, top/bottom, then the corners.
const JUMP_POINTS = [
  [25, 50], [75, 50], [25, 50], [75, 50],
  [50, 25], [50, 75], [50, 25], [50, 75],
  [25, 25], [75, 75], [75, 25], [25, 75],
];

const routines = [
  { title: "Counter Clockwise Rotation", move(dt) {
      t += dt * speed;
      x = CENTER + AMP * Math.sin(t);
      y = CENTER + AMP * Math.cos(t);
  }},
  { title: "Clockwise Rotation", move(dt) {
      t += dt * speed;
      x = CENTER + AMP * Math.cos(t);
      y = CENTER + AMP * Math.sin(t);
  }},
  { title: "Direction Changing Rotations", move(dt) {
      t += dt * speed * flipRotation(dt);
      x = CENTER + AMP * Math.cos(t);
      y = CENTER + AMP * Math.sin(t);
  }},
  { title: "DVD",
    start() {
      const angle = Math.random() * 2 * Math.PI;
      bounceVX = Math.cos(angle) * 10;
      bounceVY = Math.sin(angle) * 10;
    },
    move(dt) {
      x += bounceVX * speed * dt;
      y += bounceVY * speed * dt;
      if (x + size >= 100 || x - size <= 0) { bounceVX = -bounceVX; x = clamp(x, size, 100 - size); }
      if (y + size >= 100 || y - size <= 0) { bounceVY = -bounceVY; y = clamp(y, size, 100 - size); }
  }},
  { title: "Left Right Left", move(dt) {
      t += dt * speed;
      x = CENTER + AMP * Math.cos(t);
      y = CENTER;
  }},
  { title: "Direction Changing Horizontal", move(dt) {
      t += dt * speed * flipHorizontal(dt);
      x = CENTER + AMP * Math.cos(t);
      y = CENTER;
  }},
  { title: "Yo-yo", move(dt) {
      t += dt * speed;
      x = CENTER;
      y = CENTER + AMP * Math.cos(t);
  }},
  { title: "Diagonal Upward", move(dt) {
      t += dt * speed;
      x = CENTER - AMP * Math.sin(t);
      y = CENTER + AMP * Math.sin(t);
  }},
  { title: "Diagonal Downward", move(dt) {
      t += dt * speed;
      x = CENTER + AMP * Math.sin(t);
      y = CENTER + AMP * Math.sin(t);
  }},
  { title: "To Infinity And Beyond", move(dt) {
      t += dt * speed;
      x = CENTER + AMP * Math.cos(t * 0.65);
      y = CENTER + AMP * Math.sin(t * 2 * 0.65);
  }},
  { title: "888哈哈", move(dt) {
      t += dt * speed;
      x = CENTER + AMP * Math.sin(t * 2 * 0.5);
      y = CENTER + AMP * Math.cos(t * 0.5);
  }},
  { title: "Peeka-boo!", move(dt) {
      peekTimer -= dt * speed;
      if (peekTimer <= 0) {
        peekTimer = 1.7;
        x = CENTER + Math.round(rand(-AMP, AMP));
        y = CENTER + Math.round(rand(-AMP, AMP));
      }
  }},
  { title: "Saccade Jumps",
    start() { jumpIndex = 0; jumpTimer = 0; },
    move(dt) {
      jumpTimer -= dt;
      if (jumpTimer <= 0) {
        [x, y] = JUMP_POINTS[jumpIndex];
        jumpIndex = (jumpIndex + 1) % JUMP_POINTS.length;
        jumpTimer = jumpInterval();
      }
  }},
  { title: "Random Saccades",
    start() { jumpTimer = 0; },
    move(dt) {
      jumpTimer -= dt;
      if (jumpTimer <= 0) {
        // Pick a new spot far enough from the last one to need a real eye jump.
        let nx, ny;
        do {
          nx = CENTER + rand(-AMP, AMP);
          ny = CENTER + rand(-AMP, AMP);
        } while (Math.hypot(nx - x, ny - y) < 15);
        x = nx; y = ny;
        jumpTimer = jumpInterval();
      }
  }},
  { title: "Smooth Pursuit Ramp",
    start() { rampClock = 0; },
    move(dt) {
      // Speed swells and settles over a ~16 s cycle, between 30% and 100%.
      rampClock += dt;
      const ramp = 0.65 - 0.35 * Math.cos(rampClock * 0.4);
      t += dt * speed * ramp * 0.6;
      x = CENTER + AMP * Math.cos(t);
      y = CENTER + AMP * 0.6 * Math.sin(t);
  }},
];

function routineIndex(title) {
  return routines.findIndex((r) => r.title === title);
}

function selectRoutine(index) {
  current = (index + routines.length) % routines.length;
  routines[current].start?.();
  titleEl.textContent = routines[current].title;
}

// --- storage (IndexedDB) ---------------------------------------------------
// One object store of records: { id, type: "reaction" | "session", date, ... }
const store = (() => {
  let dbPromise = null;
  function open() {
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        if (!("indexedDB" in window)) return reject(new Error("no IndexedDB"));
        const req = indexedDB.open("blinkcamp", 1);
        req.onupgradeneeded = () => req.result.createObjectStore("records", { keyPath: "id" });
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    return dbPromise;
  }
  async function run(mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("records", mode);
      const req = fn(tx.objectStore("records"));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error);
    });
  }
  return {
    put: (record) => run("readwrite", (s) => s.put(record)),
    all: () => run("readonly", (s) => s.getAll()),
    clear: () => run("readwrite", (s) => s.clear()),
  };
})();

let storageWorks = true;
function save(record) {
  store.put({ ...record }).catch(() => { storageWorks = false; renderReadout(); });
}

// --- reaction mode ---------------------------------------------------------
// The dot briefly turns blue; press Space or click while it is blue.
const readoutEl = $(".reactionreadout");
const CUE_WINDOW = 1.2; // seconds the cue stays on
let reaction = null;    // the run being recorded, or null when the mode is off
let cueTimer = 0;       // counts down to the next cue
let cueAge = -1;        // seconds since the cue appeared, -1 = no cue showing
let cueShownAt = 0;     // performance.now() when the cue appeared

function toggleReaction() {
  if (reaction) {
    reaction = null;
    endCue();
  } else {
    const now = Date.now();
    reaction = { id: now, type: "reaction", date: new Date(now).toISOString(),
                 routine: routines[current].title, hits: 0, misses: 0, early: 0, totalMs: 0, avgMs: null };
    cueTimer = rand(1.5, 4);
  }
  renderReadout();
}

function endCue() {
  cueAge = -1;
  dotEl.classList.remove("cue");
}

function updateReaction(dt) {
  if (!reaction) return;
  if (cueAge >= 0) {
    cueAge += dt;
    if (cueAge > CUE_WINDOW) { reaction.misses++; endCue(); recordReaction(); }
  } else {
    cueTimer -= dt;
    if (cueTimer <= 0 && !dotEl.classList.contains("hidden")) {
      cueAge = 0;
      cueShownAt = performance.now();
      dotEl.classList.add("cue");
      cueTimer = rand(1.5, 4);
    }
  }
}

function react() {
  if (!reaction || paused) return;
  if (cueAge >= 0) {
    reaction.hits++;
    reaction.totalMs += performance.now() - cueShownAt;
    endCue();
  } else {
    reaction.early++;
  }
  recordReaction();
}

function recordReaction() {
  reaction.routine = routines[current].title;
  reaction.avgMs = reaction.hits ? Math.round(reaction.totalMs / reaction.hits) : null;
  save(reaction);
  renderReadout();
}

function renderReadout() {
  readoutEl.hidden = !reaction;
  if (!reaction) return;
  const avg = reaction.avgMs == null ? "–" : `${reaction.avgMs} ms`;
  readoutEl.innerHTML =
    `Hits ${reaction.hits} &middot; Misses ${reaction.misses} &middot; Avg ${avg}` +
    (reaction.early ? ` <span class="muted">&middot; ${reaction.early} too early</span>` : "") +
    `<br><span class="muted">${storageWorks ? "Press Space or click when the dot turns blue" : "This browser blocked storage, so this run is not saved"}</span>`;
}

// --- guided session --------------------------------------------------------
const SESSION_ROUTINES = ["Smooth Pursuit Ramp", "Saccade Jumps", "Clockwise Rotation",
                          "Random Saccades", "To Infinity And Beyond", "Direction Changing Rotations"];
const MOVE_SECONDS = 40, REST_SECONDS = 20;
// Steps: move, rest, move, rest, ... move (no rest after the last one).
const SESSION_STEPS = SESSION_ROUTINES.flatMap((title, i) =>
  i < SESSION_ROUTINES.length - 1
    ? [{ kind: "move", title, seconds: MOVE_SECONDS }, { kind: "rest", seconds: REST_SECONDS }]
    : [{ kind: "move", title, seconds: MOVE_SECONDS }]);
const SESSION_TOTAL = SESSION_STEPS.reduce((sum, s) => sum + s.seconds, 0);

const barEl = $(".sessionbar"), barFillEl = $(".sessionbar-fill"), labelEl = $(".sessionlabel");
const overlayEl = $(".overlay"), overlayTitle = $(".overlay-title"), overlayText = $(".overlay-text");
const overlayActions = $(".overlay-actions");

let session = null; // { step, left, elapsed, startedAt }

function startSession() {
  closeOverlay();
  session = { step: -1, left: 0, elapsed: 0, startedAt: Date.now() };
  barEl.hidden = labelEl.hidden = false;
  goToStep(0);
}

function goToStep(i) {
  if (i < 0) i = 0;
  if (i >= SESSION_STEPS.length) return finishSession();
  // Elapsed time follows the step, so skipping keeps the bar honest.
  session.elapsed = SESSION_STEPS.slice(0, i).reduce((sum, s) => sum + s.seconds, 0);
  session.step = i;
  const step = SESSION_STEPS[i];
  session.left = step.seconds;
  const moveNumber = SESSION_STEPS.slice(0, i + 1).filter((s) => s.kind === "move").length;
  if (step.kind === "move") {
    selectRoutine(routineIndex(step.title));
    dotEl.classList.remove("hidden");
    closeOverlay();
    labelEl.innerHTML = `Routine ${moveNumber} of ${SESSION_ROUTINES.length} &middot; ${step.title} <span class="muted">&middot; Esc to leave</span>`;
  } else {
    endCue();
    dotEl.classList.add("hidden");
    showOverlay("", "Rest. Look at something far away and blink a few times.");
    labelEl.innerHTML = `Rest <span class="muted">&middot; next: ${SESSION_STEPS[i + 1].title}</span>`;
  }
  renderSession();
}

function updateSession(dt) {
  if (!session) return;
  session.left -= dt;
  session.elapsed += dt;
  if (session.left <= 0) goToStep(session.step + 1);
  else renderSession();
}

function renderSession() {
  barFillEl.style.width = `${Math.min(100, (session.elapsed / SESSION_TOTAL) * 100)}%`;
  if (SESSION_STEPS[session.step].kind === "rest") overlayTitle.textContent = Math.ceil(session.left);
}

function finishSession() {
  save({ id: session.startedAt, type: "session", date: new Date(session.startedAt).toISOString(),
         seconds: SESSION_TOTAL, completed: true });
  stopSession();
  dotEl.classList.add("hidden"); // keep the dot out of the way until this closes
  showOverlay("Session done", "Nice work. Your session is saved in Progress.", true);
}

function stopSession() {
  session = null;
  barEl.hidden = labelEl.hidden = true;
  dotEl.classList.remove("hidden");
  closeOverlay();
}

function showOverlay(title, text, withActions = false) {
  overlayEl.hidden = false;
  overlayTitle.textContent = title;
  overlayText.textContent = text;
  overlayActions.hidden = !withActions;
  if (withActions) $("#again-button").focus();
}

function closeOverlay() {
  overlayEl.hidden = true;
  if (!session) dotEl.classList.remove("hidden");
}

$("#again-button").addEventListener("click", startSession);
$("#close-session-button").addEventListener("click", closeOverlay);

// --- pause -----------------------------------------------------------------
function togglePause() {
  paused = !paused;
  if (paused) {
    showOverlay("Paused", "Press P to continue.");
  } else if (session && SESSION_STEPS[session.step].kind === "rest") {
    showOverlay("", "Rest. Look at something far away and blink a few times.");
    renderSession();
  } else {
    closeOverlay();
  }
}

// --- eye test (tumbling E) -------------------------------------------------
// A white E points right, down, left or up; the user presses the matching arrow.
// Letter sizes follow the clinical logMAR scale: 5 letters per line, each line
// 0.1 logMAR smaller, scored letter by letter (0.02 per letter).
const EYE_NAME = { right: "Right", left: "Left" };
const CARD_MM = 85.6;        // width of a standard bank/ID card
const MIN_E_PX = 10;         // below this the screen can't draw an E reliably
const LETTERS_PER_LINE = 5;
const DIRS = { ArrowRight: 0, ArrowDown: 90, ArrowLeft: 180, ArrowUp: 270 };
const SNELLEN = [10, 12.5, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 320, 400, 500, 630, 800];

const fmtLogmar = (v) => (Math.abs(v) < 0.005 ? 0 : v).toFixed(2);
function snellen(logmar) {
  const target = Math.log10(20 * Math.pow(10, logmar));
  const best = SNELLEN.reduce((b, d) => (Math.abs(Math.log10(d) - target) < Math.abs(Math.log10(b) - target) ? d : b));
  return `about 20/${best}`;
}
const fmtWhen = (ms) => new Date(ms).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const etEl = $("#eyetest");
const etE = $(".et-e");
const cardSlider = $("#card-slider");
const distanceInput = $("#distance-input");
let et = null; // the open test, or null

const getPxPerMm = () => Number(localStorage.getItem("blinkcamp-px-per-mm")) || null;

// Letter height in CSS px for a logMAR value (in tenths) at a distance.
function ePx(tenths, distanceMm, pxPerMm) {
  const arcmin = 5 * Math.pow(10, tenths / 10);
  return distanceMm * Math.tan((arcmin / 60) * Math.PI / 180) * pxPerMm;
}

// Which lines this screen can show at this distance: start (largest) and floor (smallest).
function lineRange(distanceMm, pxPerMm) {
  let start = 10; // 20/200
  while (start > -3 && ePx(start, distanceMm, pxPerMm) > window.innerHeight * 0.6) start--;
  let floor = -3; // 20/10
  while (floor < start && ePx(floor, distanceMm, pxPerMm) < MIN_E_PX) floor++;
  return { start, floor };
}

function openEyeTest() {
  if (session) stopSession();
  if (!panelEl.hidden) panelEl.hidden = true;
  endCue();
  et = { eye: "right", results: {} };
  etEl.hidden = false;
  showStep(getPxPerMm() ? "setup" : "calibrate");
}

function closeEyeTest() {
  et = null;
  etEl.hidden = true;
  $("#eyetest-button").focus();
}

function showStep(name) {
  et.step = name;
  etEl.querySelectorAll(".et-step").forEach((el) => el.classList.toggle("active", el.dataset.step === name));
  if (name === "calibrate") {
    const saved = getPxPerMm();
    if (saved) cardSlider.value = Math.round(saved * CARD_MM);
    updateCard();
    cardSlider.focus();
  } else if (name === "setup") {
    distanceInput.value = localStorage.getItem("blinkcamp-distance-cm") || 200;
    updateLimit();
    distanceInput.focus();
  } else if (name === "cover") {
    $(".et-cover-title").textContent =
      `${EYE_NAME[et.eye]} eye: cover your ${et.eye === "right" ? "left" : "right"} eye with your palm`;
    $("#cover-ready").focus();
  } else if (name === "result") {
    $(".et-results").innerHTML = ["right", "left"].map((eye) => {
      const r = et.results[eye];
      return `<div><dt>${EYE_NAME[eye]} eye</dt><dd>${fmtLogmar(r.logmar)}${r.limited ? "*" : ""}<small>${snellen(r.logmar)}</small></dd></div>`;
    }).join("") + (Object.values(et.results).some((r) => r.limited)
      ? `<p class="et-hint" style="grid-column:1/-1">* You read the smallest letters this screen can show at that distance. Sit farther away to measure further.</p>` : "");
    $("#result-progress").focus();
  }
}

function updateCard() {
  $(".et-card").style.setProperty("--card-px", `${cardSlider.value}px`);
}

function readDistanceMm() {
  const cm = Number(distanceInput.value);
  return cm >= 30 && cm <= 600 ? cm * 10 : null;
}

function updateLimit() {
  const el = $(".et-limit"), mm = readDistanceMm();
  $("#setup-start").disabled = !mm;
  if (!mm) { el.textContent = "Enter a distance between 30 and 600 cm."; el.classList.add("warn"); return; }
  const pxPerMm = getPxPerMm();
  const { floor } = lineRange(mm, pxPerMm);
  if (floor > 0) {
    // Distance needed for the 20/20 line to reach MIN_E_PX.
    const needCm = Math.ceil((MIN_E_PX / pxPerMm) / Math.tan((5 / 60) * Math.PI / 180) / 10);
    el.textContent = `At ${mm / 10} cm, this screen can only measure down to ${snellen(floor / 10).replace("about ", "")}. ` +
                     `Sit at least ${needCm} cm away to measure 20/20. You can still go ahead.`;
    el.classList.add("warn");
  } else {
    el.textContent = `Good: at this distance the test can measure down to ${snellen(floor / 10).replace("about ", "")}.`;
    el.classList.remove("warn");
  }
}

function beginEye() {
  const mm = readDistanceMm(), pxPerMm = getPxPerMm();
  const { start, floor } = lineRange(mm, pxPerMm);
  Object.assign(et, { distanceMm: mm, pxPerMm, start, floor, line: start, shown: 0, lineCorrect: 0, totalCorrect: 0, dir: null });
  showStep("test");
  nextLetter();
}

function nextLetter() {
  const options = Object.values(DIRS).filter((d) => d !== et.dir);
  et.dir = options[Math.floor(Math.random() * options.length)];
  et.waiting = true; // a short blank so each new letter is clearly new
  etE.style.visibility = "hidden";
  $(".et-status").textContent =
    `${EYE_NAME[et.eye]} eye · line ${et.start - et.line + 1} · letter ${et.shown + 1} of ${LETTERS_PER_LINE}`;
  setTimeout(() => {
    if (!et || et.step !== "test") return;
    const px = ePx(et.line, et.distanceMm, et.pxPerMm);
    etE.style.setProperty("--e-px", `${px}px`);
    etE.style.transform = `rotate(${et.dir}deg)`;
    etE.style.visibility = "visible";
    et.waiting = false;
  }, 250);
}

function answer(dir) {
  if (et.waiting) return;
  et.shown++;
  if (dir === et.dir) { et.lineCorrect++; et.totalCorrect++; }
  if (et.shown < LETTERS_PER_LINE) return nextLetter();
  const passed = et.lineCorrect >= 3;
  if (passed && et.line > et.floor) {
    et.line--;
    et.shown = et.lineCorrect = 0;
    return nextLetter();
  }
  finishEye(passed); // passed here means they passed the smallest line the screen can show
}

function finishEye(limited) {
  // Letter-by-letter score: start line + 0.1, minus 0.02 for every letter read.
  const logmar = Math.round(((et.start + 1) / 10 - 0.02 * et.totalCorrect) * 100) / 100;
  const id = Date.now();
  const record = { id, type: "acuity", date: new Date(id).toISOString(), eye: et.eye, logmar,
                   distanceCm: et.distanceMm / 10, limited };
  save(record);
  et.results[et.eye] = record;
  if (et.eye === "right") { et.eye = "left"; showStep("cover"); }
  else showStep("result");
}

function eyeTestKey(e) {
  if (e.key === "Escape") { e.preventDefault(); closeEyeTest(); return; }
  if (et.step === "test") {
    if (e.key in DIRS) { e.preventDefault(); if (!e.repeat) answer(DIRS[e.key]); }
    else if (e.key === " ") { e.preventDefault(); if (!e.repeat) answer(null); }
  } else if (et.step === "cover" && e.key === "Enter" && !e.target.matches?.("button")) {
    beginEye();
  }
}

cardSlider.addEventListener("input", updateCard);
distanceInput.addEventListener("input", updateLimit);
$("#calibrate-save").addEventListener("click", () => {
  localStorage.setItem("blinkcamp-px-per-mm", String(Number(cardSlider.value) / CARD_MM));
  showStep("setup");
});
$("#setup-start").addEventListener("click", () => {
  localStorage.setItem("blinkcamp-distance-cm", String(readDistanceMm() / 10));
  et.eye = "right";
  et.results = {};
  showStep("cover");
});
$("#setup-recalibrate").addEventListener("click", () => showStep("calibrate"));
$("#cover-ready").addEventListener("click", beginEye);
$("#result-progress").addEventListener("click", () => { closeEyeTest(); openPanel(); });
etEl.querySelectorAll("[data-et-cancel]").forEach((b) => b.addEventListener("click", closeEyeTest));
$("#eyetest-button").addEventListener("click", openEyeTest);

// --- progress panel --------------------------------------------------------
const panelEl = $("#progress-panel");
const DAY_MS = 86400000;
const dayKey = (d) => { const z = new Date(d); z.setHours(0, 0, 0, 0); return z.getTime(); };
const fmtDay = (ms) => new Date(ms).toLocaleDateString(undefined, { day: "numeric", month: "short" });
const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

async function openPanel() {
  panelEl.hidden = false;
  $("#close-progress-button").focus();
  let records;
  try {
    records = await store.all();
  } catch {
    showPanelEmpty("This browser blocked storage, so BlinkCamp can't save or show your progress here.");
    return;
  }
  renderPanel(records);
}

function closePanel() {
  panelEl.hidden = true;
  $("#progress-button").focus();
}

function showPanelEmpty(message) {
  $(".panel-empty").hidden = false;
  $(".panel-empty").textContent = message;
  $(".panel-body").hidden = true;
}

function renderPanel(records) {
  const runs = records.filter((r) => r.type === "reaction" && r.hits + r.misses > 0).sort((a, b) => b.id - a.id);
  const sessions = records.filter((r) => r.type === "session");
  const tests = records.filter((r) => r.type === "acuity").sort((a, b) => b.id - a.id);
  if (!runs.length && !sessions.length && !tests.length) {
    showPanelEmpty("Nothing saved yet. Press V to take the eye test: that's how you track your vision. Reaction mode (R) scores also show up here.");
    return;
  }
  $(".panel-empty").hidden = true;
  $(".panel-body").hidden = false;
  renderVision(tests);
  renderReaction(runs, sessions, records);
}

// Average a list of { day, value } into one point per day.
function perDay(items) {
  const days = new Map();
  for (const { day, value, weight = 1 } of items) {
    const d = days.get(day) || { sum: 0, n: 0 };
    d.sum += value * weight; d.n += weight;
    days.set(day, d);
  }
  return [...days].map(([day, d]) => ({ day, value: d.sum / d.n, count: d.n })).sort((a, b) => a.day - b.day);
}

function renderVision(tests) {
  const section = $(".vision-section");
  if (!tests.length) {
    $(".vision-stats").innerHTML = "";
    $(".vision-chart").innerHTML = `<p class="chart-single">No eye tests yet. Press V (or the Eye test button) to take your first one.</p>`;
    $(".vision-runs tbody").innerHTML = `<tr><td colspan="5">No eye tests yet.</td></tr>`;
    return;
  }
  const latest = (eye) => tests.find((t) => t.eye === eye);
  $(".vision-stats").innerHTML = ["right", "left"].map((eye) => {
    const t = latest(eye);
    return `<div><dt>${EYE_NAME[eye]} eye, latest</dt><dd>${t ? `${fmtLogmar(t.logmar)}<small>${snellen(t.logmar)}</small>` : "–"}</dd></div>`;
  }).join("");

  const since = dayKey(Date.now()) - 89 * DAY_MS;
  const series = ["right", "left"].map((eye) => ({
    name: `${EYE_NAME[eye]} eye`, cls: `eye-${eye}`,
    points: perDay(tests.filter((t) => t.eye === eye && t.id >= since).map((t) => ({ day: dayKey(t.id), value: t.logmar }))),
  })).filter((s) => s.points.length);
  const totalDays = new Set(series.flatMap((s) => s.points.map((p) => p.day))).size;
  if (totalDays < 2) {
    $(".vision-chart").innerHTML = `<p class="chart-single">Take the test again on another day to see your trend here.</p>`;
  } else {
    lineChart($(".vision-chart"), series, { days: 90, step: 0.1, fmt: (v) => v.toFixed(1),
      tip: (day, es) => `<strong>${fmtDay(day)}</strong>` + es.map(({ s, p }) => `<br>${s.name}: ${fmtLogmar(p.value)} (${snellen(p.value)})`).join(""),
      label: "Vision score per day for each eye, last 90 days. Lower is sharper. The recent eye tests table lists the numbers." });
  }

  $(".vision-runs tbody").innerHTML = tests.slice(0, 10).map((t) =>
    `<tr><td>${fmtWhen(t.id)}</td><td>${EYE_NAME[t.eye]}</td><td>${fmtLogmar(t.logmar)}${t.limited ? "*" : ""}</td>` +
    `<td>${snellen(t.logmar)}</td><td>${Math.round(t.distanceCm)} cm</td></tr>`).join("");
  section.querySelector(".limited-note")?.remove();
  if (tests.slice(0, 10).some((t) => t.limited)) {
    section.insertAdjacentHTML("beforeend", `<p class="panel-note limited-note">* You read the smallest letters this screen could show at that distance. Sit farther away next time to measure further.</p>`);
  }
}

function renderReaction(runs, sessions, records) {
  $(".reaction-section").hidden = !runs.length && !sessions.length;
  const daily = perDay(runs.filter((r) => r.hits > 0).map((r) => ({ day: dayKey(r.id), value: r.totalMs / r.hits, weight: r.hits })));
  const best = daily.reduce((b, d) => (!b || d.value < b.value ? d : b), null);

  // Streak: days in a row with any activity, ending today or yesterday.
  const active = new Set(records.map((r) => dayKey(r.id)));
  let streak = 0, cursor = dayKey(Date.now());
  if (!active.has(cursor)) cursor -= DAY_MS;
  while (active.has(cursor)) { streak++; cursor -= DAY_MS; }

  $(".reaction-stats").innerHTML = [
    ["Best day", best ? `${Math.round(best.value)} ms` : "–"],
    ["Day streak", `${streak} ${streak === 1 ? "day" : "days"}`],
    ["Reaction runs", runs.length],
    ["Guided sessions done", sessions.length],
  ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");

  const recent = daily.filter((d) => d.day >= dayKey(Date.now()) - 29 * DAY_MS);
  const box = $(".reaction-chart");
  if (recent.length === 0) box.innerHTML = `<p class="chart-single">No reaction runs in the last 30 days.</p>`;
  else if (recent.length === 1) box.innerHTML = `<p class="chart-single">One day so far: ${Math.round(recent[0].value)} ms on ${fmtDay(recent[0].day)}. Practise on another day to see your trend.</p>`;
  else lineChart(box, [{ name: "Reaction time", cls: "", points: recent }], { days: 30, step: 10, fmt: (v) => Math.round(v),
    tip: (day, es) => `<strong>${fmtDay(day)}</strong><br>${Math.round(es[0].p.value)} ms average`,
    label: "Average reaction time per day, last 30 days. Lower is faster. The recent runs table lists the numbers." });

  $(".reaction-runs tbody").innerHTML = runs.slice(0, 10).map((r) =>
    `<tr><td>${fmtWhen(r.id)}</td><td>${escapeHtml(r.routine)}</td><td>${r.hits}</td><td>${r.misses}</td>` +
    `<td>${r.avgMs == null ? "–" : r.avgMs + " ms"}</td></tr>`).join("") || `<tr><td colspan="5">No reaction runs yet.</td></tr>`;
}

// Line chart over the last `days` days. One or more series of { day, value }.
// Lower values sit lower on the chart. Two series get a legend and end labels.
function lineChart(box, series, { days, step, fmt, tip, label }) {
  const W = 380, H = 200, L = 44, R = series.length > 1 ? 44 : 12, T = 12, B = 26;
  const end = dayKey(Date.now()), start = end - (days - 1) * DAY_MS;
  const values = series.flatMap((s) => s.points.map((p) => p.value));
  const lo = Math.min(...values), hi = Math.max(...values);
  const pad = Math.max(step * 2, (hi - lo) * 0.15);
  const yMin = Math.floor((lo - pad) / step) * step, yMax = Math.ceil((hi + pad) / step) * step;
  const px = (day) => L + ((day - start) / (end - start)) * (W - L - R);
  const py = (v) => T + (1 - (v - yMin) / (yMax - yMin)) * (H - T - B);

  const ticks = [yMin, (yMin + yMax) / 2, yMax];
  let svg = ticks.map((v) =>
    `<line class="grid" x1="${L}" x2="${W - R}" y1="${py(v)}" y2="${py(v)}"/>` +
    `<text class="axis" x="${L - 6}" y="${py(v) + 4}" text-anchor="end">${fmt(v)}</text>`).join("");
  svg += `<text class="axis" x="${L}" y="${H - 6}">${fmtDay(start)}</text>` +
         `<text class="axis" x="${W - R}" y="${H - 6}" text-anchor="end">Today</text>` +
         `<line class="crosshair" y1="${T}" y2="${H - B}" visibility="hidden"/>`;
  // Draw end labels apart from each other when two lines finish close together.
  const ends = series.map((s) => { const p = s.points[s.points.length - 1]; return { s, x: px(p.day), y: py(p.value) }; });
  if (ends.length === 2 && Math.abs(ends[0].y - ends[1].y) < 14) {
    const [a, b] = ends[0].y <= ends[1].y ? ends : [ends[1], ends[0]];
    const mid = (a.y + b.y) / 2; a.y = mid - 7; b.y = mid + 7;
  }
  const byDay = new Map(); // day -> [{ s, p }]
  series.forEach((s, si) => {
    const d = s.points.map((p, i) => `${i ? "L" : "M"}${px(p.day).toFixed(1)},${py(p.value).toFixed(1)}`).join("");
    svg += `<path class="series ${s.cls}" d="${d}"/>`;
    svg += s.points.map((p) => `<circle class="marker ${s.cls}" cx="${px(p.day)}" cy="${py(p.value)}" r="4"/>`).join("");
    if (series.length > 1) svg += `<text class="endlabel" x="${ends[si].x + 8}" y="${ends[si].y + 4}">${s.name.split(" ")[0]}</text>`;
    s.points.forEach((p) => byDay.set(p.day, [...(byDay.get(p.day) || []), { s, p }]));
  });
  // Hit targets: one column per point, wider than the marker.
  const colW = Math.max(8, (W - L - R) / (days - 1));
  const hitDays = [...byDay.keys()];
  svg += hitDays.map((day, i) =>
    `<rect class="hit" data-i="${i}" x="${px(day) - colW / 2}" y="${T}" width="${colW}" height="${H - T - B}"/>`).join("");

  const legend = series.length > 1
    ? `<p class="legend">${series.map((s) => `<span class="${s.cls}"><i></i>${s.name}</span>`).join("")}</p>`
    : "";
  box.innerHTML = `${legend}<div style="position:relative"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">${svg}</svg>` +
                  `<div class="chart-tooltip" hidden></div></div>`;

  const svgEl = box.querySelector("svg"), tipEl = box.querySelector(".chart-tooltip"), cross = box.querySelector(".crosshair");
  svgEl.addEventListener("pointerover", (e) => {
    const i = e.target.dataset?.i;
    if (i === undefined) return;
    const day = hitDays[i], entries = byDay.get(day);
    const scale = svgEl.getBoundingClientRect().width / W;
    cross.setAttribute("x1", px(day)); cross.setAttribute("x2", px(day));
    cross.setAttribute("visibility", "visible");
    tipEl.hidden = false;
    tipEl.innerHTML = tip(day, entries);
    tipEl.style.left = `${px(day) * scale}px`;
    tipEl.style.top = `${Math.min(...entries.map((e) => py(e.p.value))) * scale}px`;
    const edge = px(day) / W;
    tipEl.style.transform = `translate(${edge > 0.7 ? "-100%" : edge < 0.3 ? "0%" : "-50%"}, calc(-100% - 12px))`;
  });
  svgEl.addEventListener("pointerleave", () => { tipEl.hidden = true; cross.setAttribute("visibility", "hidden"); });
}

$("#progress-button").addEventListener("click", openPanel);
$("#close-progress-button").addEventListener("click", closePanel);
$("#clear-history-button").addEventListener("click", async () => {
  if (!confirm("Delete all saved eye tests, runs and sessions from this browser? Your card check is kept. This can't be undone.")) return;
  await store.clear().catch(() => {});
  if (reaction) { reaction = null; endCue(); renderReadout(); }
  openPanel();
});

// --- controls --------------------------------------------------------------
function changeRoutine(delta) {
  if (session) goToStep(session.step + delta * (SESSION_STEPS[session.step].kind === "move" ? 2 : 1));
  else selectRoutine(current + delta);
}

function setSpeed(value) {
  speed = clamp(value, Number(speedSlider.min), Number(speedSlider.max));
  speedSlider.value = speed;
}

function setSize(value) {
  size = clamp(value, Number(sizeSlider.min), Number(sizeSlider.max));
  sizeSlider.value = size;
  dotEl.style.setProperty("--radius", size);
}

$(".arrow.left").addEventListener("click", () => changeRoutine(-1));
$(".arrow.right").addEventListener("click", () => changeRoutine(1));
speedSlider.addEventListener("input", () => setSpeed(Number(speedSlider.value)));
sizeSlider.addEventListener("input", () => setSize(Number(sizeSlider.value)));

// A click anywhere on the open play area counts as a reaction.
document.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 || e.target.closest(".ui, .progresspanel, .eyetest, .overlay-actions, a, button, input")) return;
  react();
});

document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (et) return eyeTestKey(e); // the eye test takes over the keyboard while open
  const onSlider = e.target.matches?.("input");
  const onButton = e.target.matches?.("button, a");
  const panelOpen = !panelEl.hidden;
  const key = e.key;

  if (key === "Escape") {
    if (panelOpen) closePanel();
    else if (session) stopSession();
    else closeOverlay();
    return;
  }
  if (key === "s" || key === "S") { panelOpen ? closePanel() : openPanel(); return; }
  if (panelOpen) return; // the panel is open: leave the rest to it

  switch (key) {
    case "ArrowLeft":  if (!onSlider) { e.preventDefault(); changeRoutine(-1); } break;
    case "ArrowRight": if (!onSlider) { e.preventDefault(); changeRoutine(1); } break;
    case "ArrowUp":    if (!onSlider) { e.preventDefault(); setSpeed(speed * 1.25); } break;
    case "ArrowDown":  if (!onSlider) { e.preventDefault(); setSpeed(speed / 1.25); } break;
    case "+": case "=": setSize(size + 0.5); break;
    case "-": case "_": setSize(size - 0.5); break;
    case "p": case "P": togglePause(); break;
    case "r": case "R": toggleReaction(); break;
    case "g": case "G": if (!session) startSession(); break;
    case "v": case "V": openEyeTest(); break;
    case " ":
      if (onButton) return; // let Space press the focused button
      e.preventDefault();
      if (!e.repeat) react();
      break;
  }
});

// --- main loop -------------------------------------------------------------
let last = performance.now();
function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.1); // cap so a hidden tab doesn't make the dot jump
  last = now;
  if (!paused && !et) {
    updateSession(dt);
    if (!dotEl.classList.contains("hidden")) routines[current].move(dt);
    updateReaction(dt);
  }
  dotEl.style.setProperty("--x", x);
  dotEl.style.setProperty("--y", y);
  requestAnimationFrame(loop);
}

selectRoutine(0);
requestAnimationFrame(loop);
