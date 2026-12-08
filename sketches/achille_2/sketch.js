import { createEngine } from "countdown-engine";

const SON = "assets/AVION.mp3";
const VOLUME = 0.2;
const SON_PILOTE = "assets/PILOTE.mp3";
const VOLUME_PILOTE = 1;

const { renderer, input, math, run, finish, audio } = createEngine();
const { ctx, canvas } = renderer;
const son = await audio.load({ src: SON, loop: true });
const musique = son.play({ volume: 0 });
const pilote = await audio.load(SON_PILOTE);
const avion = new Image();
avion.src = "assets/AVION.svg";

run(update);
const avions = [];
for (let i = 0; i < 3; i++) {
  const versDroite = Math.random() < 0.5;
  avions.push({
    x: Math.random() * canvas.width,
    y: canvas.height * (0.15 + Math.random() * 0.7),
    angle: versDroite ? 0 : Math.PI,
    sens: versDroite ? 1 : -1,
    vitesse: canvas.width * (0.09 + Math.random() * 0.03),
    trainee: [],
    fume: false,
    morceau: null,
    cible: 0,
    fini: false,
    parti: false,
  });
}
const morceaux = [
  {
    droite: [
      { x: -0.39, y: 0 },
      { x: -0.35, y: -0.15 },
      { x: -0.3, y: -0.33 },
      { x: -0.18, y: -0.45 },
      { x: 0, y: -0.5 },
      { x: 0.18, y: -0.45 },
      { x: 0.3, y: -0.33 },
      { x: 0.35, y: -0.15 },
      { x: 0.3, y: 0.02 },
    ],
    gauche: [
      { x: 0.26, y: 0.16 },
      { x: 0.3, y: 0.02 },
      { x: 0.35, y: -0.15 },
      { x: 0.3, y: -0.33 },
      { x: 0.18, y: -0.45 },
      { x: 0, y: -0.5 },
      { x: -0.18, y: -0.45 },
      { x: -0.3, y: -0.33 },
      { x: -0.35, y: -0.15 },
    ],
  },
  {
    droite: [
      { x: -0.47, y: 0.59 },
      { x: -0.35, y: 0.5 },
      { x: 0.3, y: 0.02 },
    ],
    gauche: [
      { x: 0.42, y: -0.07 },
      { x: 0.3, y: 0.02 },
      { x: -0.35, y: 0.5 },
    ],
  },
  {
    droite: [
      { x: -0.5, y: 0.5 },
      { x: -0.35, y: 0.5 },
      { x: 0.38, y: 0.5 },
    ],
    gauche: [
      { x: 0.53, y: 0.5 },
      { x: 0.38, y: 0.5 },
      { x: -0.35, y: 0.5 },
    ],
  },
];
let morceauSuivant = 0;

function versEcran(p) {
  const taille = canvas.height * 0.6;
  return {
    x: canvas.width / 2 + p.x * taille,
    y: canvas.height / 2 + p.y * taille,
  };
}
function estDevant(a, p) {
  const c = versEcran(p);
  return (c.x - a.x) * a.sens > 0;
}
let nuages = [];
for (let i = 0; i < 6; i++) {
  nuages.push(creerNuage(Math.random() * canvas.width));
}

function creerNuage(x) {
  const taille = canvas.height * (0.06 + Math.random() * 0.08);
  const image = document.createElement("canvas");
  image.width = taille * 5;
  image.height = taille * 3.5;
  const pinceau = image.getContext("2d");

  const bouffees = [];
  for (let i = 0; i < 20; i++) {
    const dx = (Math.random() - 0.5) * taille * 4;
    const r =
      taille * (1 - Math.abs(dx) / (taille * 3)) * (0.7 + Math.random() * 0.5);
    bouffees.push({
      x: taille * 2.5 + dx,
      y: taille * 2 - Math.random() * r * 0.6,
      r: r,
    });
  }
  for (const b of bouffees) {
    dessinerBouffee(pinceau, b.x, b.y + b.r * 0.2, b.r, "200, 215, 235");
  }
  for (const b of bouffees) {
    dessinerBouffee(pinceau, b.x, b.y, b.r, "255, 255, 255");
  }

  return {
    image: image,
    x: x,
    y: canvas.height * (0.1 + Math.random() * 0.7) - taille * 2,
    vitesse: taille * 0.2,
    opacite: 0.35 + Math.random() * 0.2,
  };
}

function dessinerBouffee(pinceau, x, y, r, couleur) {
  const degrade = pinceau.createRadialGradient(x, y, 0, x, y, r);
  degrade.addColorStop(0, `rgba(${couleur}, 1)`);
  degrade.addColorStop(0.5, `rgba(${couleur}, 0.8)`);
  degrade.addColorStop(1, `rgba(${couleur}, 0)`);
  pinceau.fillStyle = degrade;
  pinceau.beginPath();
  pinceau.arc(x, y, r, 0, Math.PI * 2);
  pinceau.fill();
}

function dessinerNuages(dt) {
  for (const n of nuages) {
    n.x += n.vitesse * dt;
    if (n.x > canvas.width) n.x = -n.image.width;
    ctx.globalAlpha = n.opacite;
    ctx.drawImage(n.image, n.x, n.y);
  }
  ctx.globalAlpha = 1;
}

function update(dt) {
  const degrade = ctx.createLinearGradient(0, 0, 0, canvas.height);
  degrade.addColorStop(0, "#1E90FF");
  degrade.addColorStop(1, "#B0E2FF");
  ctx.fillStyle = degrade;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  dessinerNuages(dt);
  const hauteur = canvas.height * 0.05;
  const largeur = hauteur * (avion.naturalWidth / avion.naturalHeight);
  if (input.isDown() && morceauSuivant < morceaux.length) {
    for (const a of avions) {
      if (
        a.morceau === null &&
        !a.fini &&
        math.dist(input.getX(), input.getY(), a.x, a.y) < largeur / 2
      ) {
        const m = morceaux[morceauSuivant];
        a.morceau = a.sens > 0 ? m.droite : m.gauche;
        a.cible = 0;
        morceauSuivant++;
        pilote.play({ volume: VOLUME_PILOTE });
        break;
      }
    }
  }
  for (const a of avions) {
    if (a.morceau !== null && (a.cible > 0 || estDevant(a, a.morceau[0]))) {
      const c = versEcran(a.morceau[a.cible]);
      const cap = Math.atan2(c.y - a.y, c.x - a.x);
      const distance = math.dist(a.x, a.y, c.x, c.y);
      const virage = Math.min(dt * 10 * Math.max(1, hauteur / distance), 1);
      a.angle = math.lerpAngleRad(a.angle, cap, virage);

      if (distance < a.vitesse * dt) {
        if (a.cible > 0) a.fume = true;
        a.cible++;
        if (a.cible >= a.morceau.length) {
          a.morceau = null;
          a.fume = false;
          a.fini = true;
        }
      }
    } else {
      const horizontal = a.sens > 0 ? 0 : Math.PI;
      a.angle = math.lerpAngleRad(a.angle, horizontal, dt * 1.5);
    }

    if (a.fini) a.vitesse += canvas.width * 0.01 * dt;

    a.x += Math.cos(a.angle) * a.vitesse * dt;
    a.y += Math.sin(a.angle) * a.vitesse * dt;
    if (a.fume) {
      a.trainee.push({
        x: a.x,
        y: a.y,
        age: 0,
        grosseur: 0.6 + Math.random() * 0.8,
        dx: Math.random() - 0.5,
        dy: Math.random() - 0.5,
      });
    }

    ctx.fillStyle = "white";
    for (const p of a.trainee) {
      p.age += dt;
      const rayon =
        hauteur * p.grosseur * math.mapClamped(p.age, 0, 3, 0.03, 0.18);
      ctx.globalAlpha = math.mapClamped(p.age, 0, 3, 0.6, 0.2);
      ctx.beginPath();
      ctx.arc(p.x + p.dx * rayon, p.y + p.dy * rayon, rayon, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const tangage = a.sens > 0 ? a.angle : a.angle - Math.PI;

    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(tangage);
    ctx.scale(-a.sens, 1);
    ctx.drawImage(avion, -largeur / 2, -hauteur / 2, largeur, hauteur);
    ctx.restore();

    if (a.fini) {
      if (a.x < -largeur || a.x > canvas.width + largeur) a.parti = true;
    } else {
      if (a.x < -largeur) a.x = canvas.width + largeur;
      if (a.x > canvas.width + largeur) a.x = -largeur;
      if (a.y < -largeur) a.y = canvas.height + largeur;
      if (a.y > canvas.height + largeur) a.y = -largeur;
    }
  }
  if (avions.every((a) => a.parti)) finir();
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
