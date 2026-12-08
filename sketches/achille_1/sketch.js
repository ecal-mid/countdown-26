import { createEngine } from "countdown-engine";

const SON = "assets/PLUIE.mp3";
const VOLUME = 0.2;
const SON_FEU = "assets/FEU.mp3";
const VOLUME_FEU = 1;
const SONS_FOUDRE = [
  "assets/FOUDRE1.mp3",
  "assets/FOUDRE2.mp3",
  "assets/FOUDRE3.mp3",
];
const VOLUME_FOUDRE = 0.6;
const LATENCE_FOUDRE = 300;
const SON_FAAH = "assets/FAAH.mp3";
const VOLUME_FAAH = 0;

const { renderer, input, math, run, finish, audio } = createEngine();
const { ctx, canvas } = renderer;
const son = await audio.load({ src: SON, loop: true });
const musique = son.play({ volume: 0 });
const sonFeu = await audio.load({ src: SON_FEU, loop: true });
const feu = sonFeu.play({ volume: 0 });
const foudres = [];
for (const s of SONS_FOUDRE) foudres.push(await audio.load(s));
let derniereFoudre = -1;
const faah = await audio.load(SON_FAAH);
run(update);
const gouttes = [];

let eclair = null;
const morceaux1 = [
  [
    { x: -0.2, y: -0.3 },
    { x: 0, y: -0.5 },
  ],
  [
    { x: 0, y: -0.5 },
    { x: 0, y: 0 },
  ],
  [
    { x: 0, y: 0 },
    { x: 0, y: 0.5 },
  ],
];
const brulures = [];
let tempsFin = 0;
function versEcran(p) {
  const taille = canvas.height * 0.6;
  return {
    x: canvas.width / 2 + p.x * taille,
    y: canvas.height / 2 + p.y * taille,
  };
}

for (let i = 0; i < 200; i++) {
  gouttes.push({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    vitesse: 600 + Math.random() * 1000,
    longueur: 40 + Math.random() * 40,
  });
}
function dansLaZone(x, y) {
  const coin1 = versEcran({ x: -0.3, y: -0.6 });
  const coin2 = versEcran({ x: 0.1, y: 0.6 });
  return x > coin1.x && x < coin2.x && y > coin1.y && y < coin2.y;
}

const calque = document.createElement("canvas");
calque.width = canvas.width;
calque.height = canvas.height;
const pinceau = calque.getContext("2d");
const braises = [];
const fumees = [];

function creerBrulure(m) {
  const a = versEcran(m[0]);
  const b = versEcran(m[1]);
  const e = canvas.height * 0.04;
  for (let i = 0; i < 30; i++) {
    const p = pointAuHasard(a, b, e);
    tache(pinceau, p.x, p.y, e * (1.5 + Math.random()), "90, 50, 20", 0.12);
  }
  for (let i = 0; i < 60; i++) {
    const p = pointAuHasard(a, b, e * 0.8);
    tache(pinceau, p.x, p.y, e * (0.3 + Math.random() * 0.5), "12, 6, 2", 0.7);
  }
  for (let i = 0; i < 25; i++) {
    const p = pointAuHasard(a, b, e * 0.6);
    p.r = e * (0.05 + Math.random() * 0.1);
    p.chaleur = 1;
    p.refroidit = 0.05 + Math.random() * 0.4;
    braises.push(p);
  }
  return m;
}

function pointAuHasard(a, b, ecart) {
  const t = Math.random();
  return {
    x: a.x + (b.x - a.x) * t + (Math.random() - 0.5) * ecart,
    y: a.y + (b.y - a.y) * t + (Math.random() - 0.5) * ecart,
  };
}

function tache(c, x, y, r, couleur, opacite) {
  const degrade = c.createRadialGradient(x, y, 0, x, y, r);
  degrade.addColorStop(0, `rgba(${couleur}, ${opacite})`);
  degrade.addColorStop(1, `rgba(${couleur}, 0)`);
  c.fillStyle = degrade;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

function dessinerFeu(dt) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const b of braises) {
    b.chaleur = Math.max(0, b.chaleur - b.refroidit * dt);
    const couleur = `rgb(255, ${40 + 200 * b.chaleur}, ${80 * b.chaleur ** 2})`;
    ctx.fillStyle = couleur;
    ctx.shadowColor = couleur;
    ctx.shadowBlur = b.r * 6;
    ctx.globalAlpha = b.chaleur * (0.7 + Math.random() * 0.3);
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    if (Math.random() < b.chaleur * 0.01)
      fumees.push({ x: b.x, y: b.y, age: 0 });
  }
  ctx.restore();
  for (const f of fumees) {
    f.age += dt;
    f.x += canvas.height * 0.02 * dt;
    f.y -= canvas.height * 0.05 * dt;
    const r = canvas.height * (0.01 + f.age * 0.015);
    tache(ctx, f.x, f.y, r, "160, 160, 160", Math.max(0, 0.2 - f.age * 0.07));
  }
  while (fumees.length > 0 && fumees[0].age > 3) fumees.shift();
}
function zigzag(x1, y1, x2, y2, force = 0.25) {
  let points = [
    { x: x1, y: y1 },
    { x: x2, y: y2 },
  ];
  let ecart = math.dist(x1, y1, x2, y2) * force;
  for (let n = 0; n < 6; n++) {
    const nouveaux = [points[0]];
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      nouveaux.push({
        x: (a.x + b.x) / 2 + (Math.random() - 0.5) * ecart,
        y: (a.y + b.y) / 2 + (Math.random() - 0.5) * ecart,
      });
      nouveaux.push(b);
    }
    points = nouveaux;
    ecart = ecart / 2;
  }
  return points;
}

function tracer(points, epaisseur) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (const p of points) {
    ctx.lineTo(p.x, p.y);
  }
  ctx.strokeStyle = "rgba(142, 197, 255, 0.6)";
  ctx.lineWidth = epaisseur * 3.5;
  ctx.stroke();
  ctx.strokeStyle = "white";
  ctx.lineWidth = epaisseur;
  ctx.stroke();
}

function update(dt) {
  const degrade = ctx.createLinearGradient(0, 0, 0, canvas.height);
  degrade.addColorStop(0, "#2C3E50");
  degrade.addColorStop(1, "#7F8C8D");
  ctx.fillStyle = degrade;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (input.isDown()) {
    let cibleX = input.getX();
    let cibleY = input.getY();

    if (dansLaZone(cibleX, cibleY) && brulures.length < morceaux1.length) {
      const m = morceaux1[brulures.length];
      const a = versEcran(m[0]);
      const b = versEcran(m[1]);
      cibleX = (a.x + b.x) / 2;
      cibleY = (a.y + b.y) / 2;
      brulures.push(creerBrulure(m));
      if (brulures.length === morceaux1.length) {
        setTimeout(() => faah.play({ volume: VOLUME_FAAH }), LATENCE_FOUDRE);
      }
    }

    const departX = cibleX + (Math.random() - 0.5) * 400;
    const points = zigzag(departX, 0, cibleX, cibleY);

    const branches = [];
    for (let i = 0; i < 3; i++) {
      const debut = points[Math.floor(Math.random() * points.length * 0.7)];
      const angle = Math.PI / 2 + (Math.random() - 0.5) * 1.5;
      const longueur = canvas.height * (0.1 + Math.random() * 0.15);
      const finX = debut.x + Math.cos(angle) * longueur;
      const finY = debut.y + Math.sin(angle) * longueur;
      branches.push(zigzag(debut.x, debut.y, finX, finY));
    }

    eclair = { points: points, branches: branches, vie: 1 };
    let n = Math.floor(Math.random() * foudres.length);
    if (n === derniereFoudre) n = (n + 1) % foudres.length;
    derniereFoudre = n;
    const foudre = foudres[n];
    setTimeout(() => foudre.play({ volume: VOLUME_FOUDRE }), LATENCE_FOUDRE);
  }

  ctx.drawImage(calque, 0, 0);
  dessinerFeu(dt);

  if (brulures.length === morceaux1.length) {
    tempsFin += dt;
    if (tempsFin > 5) finir();
  }

  if (eclair !== null) {
    eclair.vie -= dt;
    if (eclair.vie <= 0.01) {
      eclair = null;
    } else {
      ctx.fillStyle = "white";
      ctx.globalAlpha = eclair.vie;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = 1;

      ctx.save();
      ctx.globalAlpha = eclair.vie * (0.6 + Math.random() * 0.4);
      ctx.shadowColor = "#8ec5ff";
      ctx.shadowBlur = 40;
      ctx.lineJoin = "round";
      tracer(eclair.points, 4);
      for (const b of eclair.branches) {
        tracer(b, 2);
      }
      ctx.restore();
    }
  }

  ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
  ctx.lineWidth = 2;
  for (const g of gouttes) {
    g.y += g.vitesse * dt;
    ctx.beginPath();
    ctx.moveTo(g.x, g.y);
    ctx.lineTo(g.x, g.y + g.longueur);
    ctx.stroke();

    if (g.y > canvas.height) {
      g.y = -g.longueur;
      g.x = Math.random() * canvas.width;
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
  feu.setVolume(brulures.length > 0 ? VOLUME_FEU * (1 - voile) : 0);
  if (blancFin >= 1) finish();
}
