import { createEngine } from "countdown-engine";

const SON = "assets/NUIT.mp3";
const VOLUME = 0.4;

const { renderer, input, math, run, finish, audio } = createEngine();
const { ctx, canvas } = renderer;
const son = await audio.load({ src: SON, loop: true });
const musique = son.play({ volume: 0 });

const points = [
  { x: -0.28, y: -0.48 },
  { x: 0.28, y: -0.24 },
  { x: -0.12, y: 0 },
  { x: 0.28, y: 0.16 },
  { x: -0.28, y: 0.48 },
];

function versEcran(p) {
  const taille = canvas.height * 0.7;
  return {
    x: canvas.width / 2 + p.x * taille,
    y: canvas.height / 2 + p.y * taille,
  };
}

const etoiles = [];
for (let i = 0; i < 150; i++) {
  etoiles.push({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    taille: 1 + Math.random() * 3,
    vitesse: 1 + Math.random() * 0.5,
    decalage: Math.random() * Math.PI * 2,
  });
}

let temps = 0;
let depart = -1;
const lignes = [false, false, false, false];
let tempsFin = 0;

run(draw);

function draw(dt) {
  temps += dt;
  const rayon = canvas.height * 0.03;
  const mx = input.getX();
  const my = input.getY();
  const eclat = math.mapClamped(tempsFin, 0, 1.5, 0, 1);

  const gradient = ctx.createLinearGradient(0, canvas.height, 0, 0);
  gradient.addColorStop(0.1, "midnightblue");
  gradient.addColorStop(0.8, "black");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "white";
  for (const e of etoiles) {
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(temps * e.vitesse + e.decalage);
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.taille, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (input.isDown()) {
    for (let i = 0; i < points.length; i++) {
      const p = versEcran(points[i]);
      if (math.dist(mx, my, p.x, p.y) < rayon) depart = i;
    }
  }

  if (input.isUp() && depart !== -1) {
    for (let i = 0; i < points.length; i++) {
      const p = versEcran(points[i]);
      const voisin = Math.abs(i - depart) === 1;
      if (voisin && math.dist(mx, my, p.x, p.y) < rayon) {
        lignes[Math.min(i, depart)] = true;
      }
    }
    depart = -1;
  }

  ctx.save();
  ctx.strokeStyle = "rgba(188, 212, 255, 0.8)";
  ctx.lineWidth = 3 + eclat * 4;
  ctx.lineCap = "round";
  ctx.shadowColor = "#bcd4ff";
  ctx.shadowBlur = 15 + eclat * 40;
  for (let i = 0; i < lignes.length; i++) {
    if (lignes[i]) {
      const a = versEcran(points[i]);
      const b = versEcran(points[i + 1]);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
  if (depart !== -1) {
    const d = versEcran(points[depart]);
    ctx.beginPath();
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(mx, my);
    ctx.stroke();
  }

  ctx.fillStyle = "white";
  ctx.shadowColor = "#bcd4ff";
  ctx.shadowBlur = 30 + eclat * 60;
  for (let i = 0; i < points.length; i++) {
    const pos = versEcran(points[i]);
    let taille = rayon * 0.3;
    if (depart !== -1 && Math.abs(i - depart) > 1) taille = rayon * 0.1;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, taille, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  if (!lignes.includes(false)) {
    tempsFin += dt;
    if (tempsFin > 1.5) {
      finir();
    }
  }
  blanc(dt);
}

let blancDebut = 1;
let blancFin = -1;

function finir() {
  if (blancFin < 0) blancFin = 0;
}

function blanc(dt) {
  blancDebut = Math.max(0, blancDebut - dt);
  if (blancFin >= 0) blancFin += dt;
  const voile = Math.min(1, Math.max(blancDebut, blancFin));
  ctx.fillStyle = "white";
  ctx.globalAlpha = voile;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalAlpha = 1;
  musique.setVolume(VOLUME * (1 - voile));
  if (blancFin >= 1) finish();
}
