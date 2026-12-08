// ═══════════════════════════════════════════════════════
//  COUNTDOWN — CHIFFRE 2 : le berger tond le mouton
// ═══════════════════════════════════════════════════════

import { createEngine } from "countdown-engine";

const { renderer, input, math, run, finish, audio } = createEngine();

const { ctx, canvas } = renderer;

run(update);

function charger(src) {
  const image = new Image();
  image.src = src;
  return image;
}

// ─── SONS ───
let tondeuse = null;
audio.load({ src: "assets/02_Tondeuse.mp3", loop: true }).then((son) => {
  tondeuse = son.play({ volume: 0 });
});
const sonTondeuse = {
  volume: 0.45,
  volumeActuel: 0,
  rateActuel: 1,
  rateCoupe: 0.92,
};

const beees = [];
for (let i = 1; i <= 9; i++) {
  audio.load("assets/02_Beee_" + i + ".mp3").then((son) => beees.push(son));
}
const beee = {
  volume: 0.4,
  attente: 2,
  pauseMin: 3,
  pauseMax: 8,
  chanceCoupe: 0.4,
};
let coupaitAvant = false;
let tempsCri = 0;

function beler() {
  if (beees.length === 0) {
    return;
  }
  const son = beees[Math.floor(Math.random() * beees.length)];
  const rate = 0.93 + Math.random() * 0.15;
  son.play({ volume: beee.volume * (0.8 + Math.random() * 0.2), rate: rate });
  tempsCri = son.buffer.duration / rate;
  beee.attente =
    son.buffer.duration / rate + beee.pauseMin + Math.random() * (beee.pauseMax - beee.pauseMin);
}

// ─── TONDEUSE (curseur) ───
const curseur = { x: 0, y: 0, radius: 60, forcePush: 8 };

const imageRazor = charger("assets/02_Razor.png");
const imageRazorOn = charger("assets/02_Razor_ON.png");
const razor = { taille: 340, boutX: 250, boutY: 95 };
canvas.style.cursor = "none";

const razorRotation = { angle: 0, suivi: 0.15, seuil: 3 };
let ancienX = 0;
let ancienY = 0;

function angleCourt(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

// ─── DESSINS DU MOUTON ───
const imageCorps = charger("assets/02_Mouton_Corps.png");
const imageCorps2 = charger("assets/02_Mouton_Corps-02.png");
const imageTete = charger("assets/02_Mouton_Tete.png");
const imageTete2 = charger("assets/02_Mouton_Tete-02.png");
const imageTete3 = charger("assets/02_Mouton_Tete-03.png");
const dureeImageTete = 0.25;
let tempsTete = 0;
const dessin = { echelle: 1.884, origineX: 889.7, origineY: 1108.5, taille: 2000 };

function collerDessin(image, u) {
  const taille = (dessin.taille / dessin.echelle) * u;
  ctx.drawImage(
    image,
    (-dessin.origineX / dessin.echelle) * u,
    (-dessin.origineY / dessin.echelle) * u,
    taille,
    taille,
  );
}

// ─── SQUELETTE DU 2 ───
const squelette = [
  { x: -186, y: -393 }, { x: -183, y: -410 }, { x: -135, y: -450 }, { x: 3, y: -516 },
  { x: 160, y: -495 }, { x: 218, y: -459 }, { x: 262, y: -395 }, { x: 284, y: -327 },
  { x: 284, y: -257 }, { x: 273, y: -219 }, { x: 255, y: -180 }, { x: 220, y: -117 },
  { x: 88, y: 15 }, { x: -133, y: 284 }, { x: -150, y: 331 }, { x: -126, y: 361 },
  { x: -77, y: 371 }, { x: 97, y: 361 }, { x: 152, y: 369 },
];

// ─── PHYSIQUE DES TOUFFES ───
const gravite = 0.1;
const freinAir = 0.96;
const balancement = 0.05;

// ─── DÉPART ───
let decalage = 0;
let attente = 0;
const pause = 1;
let vitesse = 0;
const vitesseMax = 5;
const acceleration = 0.08;
const rebond = 44;
const pas = 200;
let fini = false;

// ─── FONDUS DE LA TONDEUSE ───
let tempsTotal = 0;
let opaciteRazor = 0;
const delaiApparition = 1.5;
const dureeApparition = 1.2;
const dureeDisparition = 0.8;

// ─── ENTRÉE ───
let entree = null;
let arrive = false;
const freinEntree = 0.02;

// ─── LAINE ───
const boule = { x: 10, y: -50, rayon: 580 };
const espacement = 45;
const dispersion = 15;
const rayonMin = 25;
const rayonMax = 85;
const rayonCoeur = 45;

const laine = [];

function poserTouffe(px, py, rayon, coeur) {
  laine.push({
    coeur: coeur,
    x: px,
    y: py,
    vx: 0,
    vy: 0,
    radius: rayon,
    isFixed: true,
    phase: Math.random() * Math.PI * 2,
  });
}

for (let gx = -boule.rayon; gx <= boule.rayon; gx = gx + espacement) {
  for (let gy = -boule.rayon; gy <= boule.rayon; gy = gy + espacement) {
    if (math.dist(0, 0, gx, gy) <= boule.rayon) {
      const px = boule.x + gx + math.map(Math.random(), 0, 1, -dispersion, dispersion);
      const py = boule.y + gy + math.map(Math.random(), 0, 1, -dispersion, dispersion);
      poserTouffe(px, py, math.map(Math.random() * Math.random(), 0, 1, rayonMin, rayonMax), false);
    }
  }
}

for (let i = 0; i < squelette.length - 1; i++) {
  const a = squelette[i];
  const b = squelette[i + 1];
  const longueur = math.dist(a.x, a.y, b.x, b.y);
  const nbTouffes = Math.ceil(longueur / (rayonCoeur * 0.8));
  for (let k = 0; k <= nbTouffes; k++) {
    const t = k / nbTouffes;
    poserTouffe(math.lerp(a.x, b.x, t), math.lerp(a.y, b.y, t), rayonCoeur, true);
  }
}

const pattes = [
  { x: -200, y: 340 }, { x: -250, y: 380 }, { x: -280, y: 415 }, { x: -230, y: 420 },
  { x: 150, y: -200 }, { x: 95, y: -170 },
];
for (const patte of pattes) {
  poserTouffe(patte.x, patte.y, rayonCoeur, true);
}

// ─── FORME DES TOUFFES ───
const nbFormes = 16;
const bossesMin = 5;
const bossesMax = 8;
const tourne = 0.04;

function creerForme() {
  const forme = [{ angle: 0, loin: 0, taille: 0.6 }];
  const nbBosses = Math.round(math.map(Math.random(), 0, 1, bossesMin, bossesMax));
  for (let k = 0; k < nbBosses; k++) {
    forme.push({
      angle: ((k + math.map(Math.random(), 0, 1, -0.3, 0.3)) / nbBosses) * Math.PI * 2,
      loin: math.map(Math.random(), 0, 1, 0.45, 0.65),
      taille: math.map(Math.random(), 0, 1, 0.3, 0.45),
    });
  }
  return forme;
}

// ─── PLANCHE D'IMAGES DES TOUFFES ───
const rayonPlanche = 100;
const case_ = Math.ceil(rayonPlanche * 1.1) * 2 + 4;
const planche = document.createElement("canvas");
planche.width = case_ * nbFormes;
planche.height = case_ * 2;
const cp = planche.getContext("2d");

for (let f = 0; f < nbFormes; f++) {
  const forme = creerForme();
  for (let ligne = 0; ligne < 2; ligne++) {
    cp.fillStyle = ligne === 0 ? "black" : "white";
    cp.beginPath();
    for (const bosse of forme) {
      const bx = f * case_ + case_ / 2 + Math.cos(bosse.angle) * bosse.loin * rayonPlanche;
      const by = ligne * case_ + case_ / 2 + Math.sin(bosse.angle) * bosse.loin * rayonPlanche;
      const r = bosse.taille * rayonPlanche;
      cp.moveTo(bx + r, by);
      cp.arc(bx, by, r, 0, Math.PI * 2);
    }
    cp.fill();
  }
}

function collerTouffe(touffe, ligne, rayon, u) {
  const taille = (case_ * rayon * u) / rayonPlanche;
  const sx = touffe.forme * case_;
  const sy = ligne * case_;
  if (touffe.rotation === 0) {
    ctx.drawImage(planche, sx, sy, case_, case_,
      touffe.x * u - taille / 2, touffe.y * u - taille / 2, taille, taille);
  } else {
    ctx.save();
    ctx.translate(touffe.x * u, touffe.y * u);
    ctx.rotate(touffe.rotation);
    ctx.drawImage(planche, sx, sy, case_, case_, -taille / 2, -taille / 2, taille, taille);
    ctx.restore();
  }
}

for (const touffe of laine) {
  touffe.maisonX = touffe.x;
  touffe.maisonY = touffe.y;
  touffe.forme = Math.floor(Math.random() * nbFormes);
  touffe.rotation = 0;
  touffe.spin = 0;
}

// ─── ACCROCHE AU 2 ───
const collage = 0.6;

for (const touffe of laine) {
  touffe.voisines = [];
}
for (let i = 0; i < laine.length; i++) {
  for (let j = i + 1; j < laine.length; j++) {
    const a = laine[i];
    const b = laine[j];
    if (math.dist(a.x, a.y, b.x, b.y) < (a.radius + b.radius) * collage) {
      a.voisines.push(b);
      b.voisines.push(a);
    }
  }
}

function marquerCeQuiTient() {
  const aVisiter = [];
  for (const touffe of laine) {
    touffe.tient = false;
    if (touffe.isFixed && touffe.coeur) {
      touffe.tient = true;
      aVisiter.push(touffe);
    }
  }
  while (aVisiter.length > 0) {
    const touffe = aVisiter.pop();
    for (const voisine of touffe.voisines) {
      if (voisine.isFixed && !voisine.tient) {
        voisine.tient = true;
        aVisiter.push(voisine);
      }
    }
  }
}

marquerCeQuiTient();
for (const touffe of laine) {
  if (touffe.tient) {
    continue;
  }
  let plusProche = null;
  let distanceMin = Infinity;
  for (const autre of laine) {
    if (!autre.tient) {
      continue;
    }
    const d = math.dist(touffe.x, touffe.y, autre.x, autre.y);
    if (d < distanceMin) {
      distanceMin = d;
      plusProche = autre;
    }
  }
  touffe.voisines.push(plusProche);
  plusProche.voisines.push(touffe);
}

function verifierAccroche() {
  marquerCeQuiTient();
  for (const touffe of laine) {
    if (touffe.isFixed && !touffe.tient) {
      touffe.isFixed = false;
      touffe.vx = math.map(Math.random(), 0, 1, -1, 1);
      touffe.spin = math.map(Math.random(), 0, 1, -tourne, tourne) * 0.5;
    }
  }
}

// ─── BOUCLE D'ANIMATION ───
function update(dt) {
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const x = canvas.width / 2;
  const y = canvas.height / 2;

  const u = canvas.height / 1360;

  ctx.translate(x, y);

  // ─── CURSEUR ───
  curseur.x = (input.getX() - x) / u;
  curseur.y = (input.getY() - y) / u;

  // ─── ENTRÉE ───
  if (entree === null) {
    entree = x / u + 620;
  }
  let sautEntree = 0;
  if (!arrive) {
    const reste = entree;
    const vitesseEntree = Math.min(vitesseMax, reste * freinEntree + 0.3);
    entree = entree - vitesseEntree;
    sautEntree =
      -Math.abs(Math.sin((entree / pas) * Math.PI)) * rebond * (vitesseEntree / vitesseMax);
    if (entree <= 0) {
      entree = 0;
      arrive = true;
    }
  }

  // ─── TONTE ───
  let attachees = 0;
  let coupe = false;
  for (const touffe of laine) {
    const distance = math.dist(touffe.x, touffe.y, curseur.x, curseur.y);
    const dx = touffe.x - curseur.x;
    const dy = touffe.y - curseur.y;

    if (distance < touffe.radius + curseur.radius) {
      if (arrive && input.isPressed() && touffe.isFixed) {
        touffe.isFixed = false;
        coupe = true;
        touffe.spin = math.map(Math.random(), 0, 1, -tourne, tourne);
        const d0 = Math.max(distance, 1);
        touffe.vx = touffe.vx + (dx / d0) * curseur.forcePush;
        touffe.vy = touffe.vy + (dy / d0) * curseur.forcePush;

      }
    }

    if (touffe.isFixed) {
      attachees = attachees + 1;
    } else {
      touffe.phase = touffe.phase + 0.05;
      touffe.vy = touffe.vy + gravite;
      touffe.vx = touffe.vx + Math.sin(touffe.phase) * balancement;
      touffe.vx = touffe.vx * freinAir;
      touffe.vy = touffe.vy * freinAir;
      touffe.x = touffe.x + touffe.vx;
      touffe.y = touffe.y + touffe.vy;
      touffe.rotation = touffe.rotation + touffe.spin;
    }
  }
  // ─── SONS ───
  const tond = input.isPressed();
  const volumeVise = tond ? sonTondeuse.volume : 0;
  sonTondeuse.volumeActuel = math.lerp(sonTondeuse.volumeActuel, volumeVise, tond ? 0.35 : 0.15);
  sonTondeuse.rateActuel = math.lerp(sonTondeuse.rateActuel, coupe ? sonTondeuse.rateCoupe : 1, 0.1);
  if (tondeuse) {
    tondeuse.setVolume(sonTondeuse.volumeActuel);
    tondeuse.setRate(sonTondeuse.rateActuel);
  }
  beee.attente = beee.attente - dt;
  const commenceACouper = coupe && !coupaitAvant;
  coupaitAvant = coupe;
  if (beee.attente <= 0) {
    beler();
  } else if (commenceACouper && beee.attente < beee.pauseMin && Math.random() < beee.chanceCoupe) {
    beler();
  }

  if (coupe) {
    verifierAccroche();
  }

  // ─── DÉPART ───
  let saut = 0;
  if (attachees === 0) {
    attente = attente + dt;
    if (attente > pause) {
      vitesse = Math.min(vitesse + acceleration, vitesseMax);
      decalage = decalage - vitesse;
      saut = -Math.abs(Math.sin((decalage / pas) * Math.PI)) * rebond;
    }
  }
  if (!fini && 380 + decalage < -x / u) {
    fini = true;
    finish();
  }

  ctx.save();
  ctx.translate(entree * u, sautEntree * u);

  // ─── CORPS ───
  ctx.save();
  ctx.translate(decalage * u, saut * u);
  const imageC = Math.floor(tempsTete / dureeImageTete) % 2 === 0 ? imageCorps : imageCorps2;
  collerDessin(imageC, u);
  ctx.restore();

  for (let i = laine.length - 1; i >= 0; i--) {
    const touffe = laine[i];
    if (!touffe.isFixed && touffe.y - touffe.radius > y / u) {
      laine.splice(i, 1);
    }
  }

  // ─── LAINE (contours noirs puis blanc) ───
  for (const touffe of laine) {
    collerTouffe(touffe, 0, touffe.radius + 3, u);
  }
  for (const touffe of laine) {
    collerTouffe(touffe, 1, touffe.radius, u);
  }

  // ─── TÊTE ───
  ctx.save();
  ctx.translate(decalage * u, saut * u);
  tempsTete = tempsTete + dt;
  tempsCri = tempsCri - dt;
  let imageT = Math.floor(tempsTete / dureeImageTete) % 2 === 0 ? imageTete : imageTete2;
  if (tempsCri > 0) {
    imageT = imageTete3;
  }
  collerDessin(imageT, u);
  ctx.restore();

  ctx.restore();

  // ─── TONDEUSE ───
  const vitesseX = curseur.x - ancienX;
  const vitesseY = curseur.y - ancienY;
  ancienX = curseur.x;
  ancienY = curseur.y;
  if (math.dist(0, 0, vitesseX, vitesseY) > razorRotation.seuil) {
    const cible = Math.atan2(vitesseY, vitesseX) + Math.PI / 2;
    razorRotation.angle = razorRotation.angle + angleCourt(cible - razorRotation.angle) * razorRotation.suivi;
  }

  tempsTotal = tempsTotal + dt;
  if (attachees === 0) {
    opaciteRazor = Math.max(opaciteRazor - dt / dureeDisparition, 0);
  } else {
    opaciteRazor = math.mapClamped(tempsTotal, delaiApparition, delaiApparition + dureeApparition, 0, 1);
  }

  const imageR = input.isPressed() ? imageRazorOn : imageRazor;
  const k = (razor.taille / 500) * u;
  ctx.save();
  ctx.globalAlpha = opaciteRazor;
  ctx.translate(curseur.x * u, curseur.y * u);
  ctx.rotate(razorRotation.angle);
  ctx.drawImage(imageR, -razor.boutX * k, -razor.boutY * k, 500 * k, 500 * k);
  ctx.restore();
}
