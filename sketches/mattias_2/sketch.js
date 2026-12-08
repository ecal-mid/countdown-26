import { createEngine } from "countdown-engine";

const { renderer, run, finish } = createEngine();
const { ctx, canvas } = renderer;
run(update);

const imgTile = new Image();
imgTile.src = "./tile.png";

const imgBug = new Image();
imgBug.src = "./bug.png";

const cx = canvas.width / 2, cy = canvas.height / 2;
const tile = { x: cx - 200, y: cy - 200, w: 475, h: 364 };
const bug = { x: cx, y: cy, vx: 0, vy: 0, wait: 0, fleeing: false, gone: false, t: 0 };
let grab = null;

// Variables pour le fondu au blanc
let fading = false;
let fadeAlpha = 0;
let finished = false;

function mouse(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - r.left) * canvas.width / r.width,
    y: (e.clientY - r.top) * canvas.height / r.height,
  };
}

function init() {
  canvas.addEventListener("mousedown", (e) => {
    if (fading) return; // Empêche de bouger pendant le fondu
    const m = mouse(e);
    if (m.x > tile.x && m.x < tile.x + tile.w && m.y > tile.y && m.y < tile.y + tile.h)
      grab = { x: m.x - tile.x, y: m.y - tile.y };
  });
  window.addEventListener("mousemove", (e) => {
    if (!grab || fading) return;
    const m = mouse(e);
    tile.x = m.x - grab.x;
    tile.y = m.y - grab.y;
  });
  window.addEventListener("mouseup", () => (grab = null));
}

function flee() {
  const dx = bug.x - (tile.x + tile.w / 2);
  const dy = bug.y - (tile.y + tile.h / 2);
  const d = Math.hypot(dx, dy) || 1;
  bug.vx = (dx / d) * 800;
  bug.vy = (dy / d) * 800;
  bug.fleeing = true;
}

function update(dt) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (!bug.gone) {
    const lifted = Math.hypot(tile.x + tile.w / 2 - cx, tile.y + tile.h / 2 - cy) > 60;
    if (lifted && !bug.fleeing && (bug.wait += dt) >= 1) flee();

    let wx = 0, wy = 0;
    let angle = 0;
    if (bug.fleeing) {
      bug.x += bug.vx * dt;
      bug.y += bug.vy * dt;
      bug.t += dt;
      const w = Math.sin(bug.t * 25) * 6;
      wx = -bug.vy / 200 * w;
      wy = bug.vx / 200 * w;
      bug.gone = bug.x < -20 || bug.x > canvas.width + 20 || bug.y < -20 || bug.y > canvas.height + 20;

      // dérivée du wiggle pour suivre la direction instantanée
      const dw = Math.cos(bug.t * 25) * 2 * 25;
      const dwx = -bug.vy / 200 * dw;
      const dwy = bug.vx / 200 * dw;
      // direction effective = vélocité + wiggle, + offset 90°
      angle = Math.atan2(bug.vy + dwy, bug.vx + dwx) + Math.PI / 2;

      // Déclenche le fondu dès que l'insecte est parti
      if (bug.gone) {
        fading = true;
      }
    }

    ctx.save();
    ctx.translate(bug.x + wx, bug.y + wy);
    ctx.rotate(angle);
    ctx.drawImage(imgBug, -100, -100, 240, 195);
    ctx.restore();
  }

  ctx.drawImage(imgTile, tile.x, tile.y, tile.w, tile.h);

  // Gestion du rendu du fondu au blanc
  if (fading) {
    fadeAlpha += dt * 2; // Ajustez ce multiplicateur pour changer la vitesse du fondu (ici ~0.5 seconde)
    if (fadeAlpha > 1) fadeAlpha = 1;

    ctx.fillStyle = `rgba(255, 255, 255, ${fadeAlpha})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Une fois le fondu entièrement blanc, on appelle finish() une seule fois
    if (fadeAlpha >= 1 && !finished) {
      finished = true;
        finish();
    }
  }
}

init();