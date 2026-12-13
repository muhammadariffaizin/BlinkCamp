// BlinkCamp - a dot moves around the screen, your eyes follow it.
// Positions are in screen percent (0-100), the center is 50/50.

const dotEl = document.getElementById("dot");
const titleEl = document.querySelector(".routinename");
const speedSlider = document.getElementById("velocityslider");
const sizeSlider = document.getElementById("sizeslider");

const CENTER = 50;
const AMP = 25; // how far from the center the dot travels

let speed = Number(speedSlider.value);
let size = Number(sizeSlider.value);
let x = CENTER, y = CENTER;
let t = 0;          // phase, grows faster when speed is higher
let current = 0;    // index of the active routine

// --- helpers ---------------------------------------------------------------
const rand = (min, max) => min + Math.random() * (max - min);

// Returns a function that flips between 1 and -1 every 0.5-2 seconds.
function randomFlipper() {
  let dir = 1, timer = rand(0.5, 2);
  return (dt) => {
    timer -= dt;
    if (timer <= 0) { dir = -dir; timer = rand(0.5, 2); }
    return dir;
  };
}

// --- routines --------------------------------------------------------------
// Each routine gets the frame time (dt, seconds) and moves x / y.
const flipRotation = randomFlipper();
const flipHorizontal = randomFlipper();
let bounceVX = 0, bounceVY = 0;
let peekTimer = 0;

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
      if (x + size >= 100 || x - size <= 0) { bounceVX = -bounceVX; x = Math.min(Math.max(x, size), 100 - size); }
      if (y + size >= 100 || y - size <= 0) { bounceVY = -bounceVY; y = Math.min(Math.max(y, size), 100 - size); }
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
];

function selectRoutine(index) {
  current = (index + routines.length) % routines.length;
  routines[current].start?.();
  titleEl.textContent = routines[current].title;
}

// --- controls --------------------------------------------------------------
document.querySelector(".arrow.left").addEventListener("click", () => selectRoutine(current - 1));
document.querySelector(".arrow.right").addEventListener("click", () => selectRoutine(current + 1));
speedSlider.addEventListener("input", () => (speed = Number(speedSlider.value)));
sizeSlider.addEventListener("input", () => {
  size = Number(sizeSlider.value);
  dotEl.style.setProperty("--radius", size);
});

// --- main loop -------------------------------------------------------------
let last = performance.now();
function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.1); // cap so a hidden tab doesn't make the dot jump
  last = now;
  routines[current].move(dt);
  dotEl.style.setProperty("--x", x);
  dotEl.style.setProperty("--y", y);
  requestAnimationFrame(loop);
}

selectRoutine(0);
requestAnimationFrame(loop);
