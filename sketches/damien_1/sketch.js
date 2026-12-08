// ═══════════════════════════════════════════════════════
//  COUNTDOWN — CHIFFRE 1 : le berger aide la brebis à mettre bas
// ═══════════════════════════════════════════════════════

// ─── MISE EN PLACE ───

import { createEngine } from "countdown-engine";
import { Spring } from "countdown-utils";

const { renderer, input, math, run, finish, audio } = createEngine();

const { ctx, canvas } = renderer;

run(update);

function charger(src) {
  const image = new Image();
  image.src = src;
  return image;
}

// ─── SON DU GANT ───
const sonsGrab = [];
for (let i = 1; i <= 2; i++) {
  audio.load("assets/01_Grab_" + i + ".mp3").then((son) => sonsGrab.push(son));
}
const volumeGrab = 0.75;
let dernierGrab = -1;
let gantFermeAvant = false;

// ─── SONS DE L'ÉTIREMENT ET DE LA NAISSANCE ───
let etirementSon = null;
audio.load({ src: "assets/01_Etirement.mp3", loop: true }).then((son) => {
  etirementSon = son.play({ volume: 0 });
});
let sonSortie = null;
let sonBebe = null;
audio.load("assets/00_Beee_1.mp3").then((son) => (sonBebe = son));
const volumeBebe = 0.6;
audio.load("assets/01_Sortie.mp3").then((son) => (sonSortie = son));
const sonEtirement = {
  volume: 0.8,
  volumeSortie: 0.9,
  volumeActuel: 0,
};

// ─── MÉMOIRE ───

const ressort = new Spring ({
  position: 103,
  frequency: 2,
  halfLife: 0.3,
})

// ─── CURSEUR ───
const curseur = {
  x: 0,
  y: 0,
  radius: 60,
  forcePush: 2,
};

// ─── LA MÈRE DESSINÉE ───
const imageMouton = charger("assets/01_Mouton.png");
const imageMouton2 = charger("assets/01_Mouton-02.png");
const imageMouton3 = charger("assets/01_Mouton-03.png");
const dureeImageMouton = 0.25;
let tempsMouton = 0;

// ─── LES CRIS DE LA MÈRE ───
const beees = [];
for (let i = 1; i <= 9; i++) {
  audio.load("assets/01_Beee_" + i + ".mp3").then((son) => beees.push(son));
}
const cri = {
  temps: 0,
  attente: 3,
  volumeMin: 0.3,
  volumeMax: 0.85,
  chanceRepos: 0.12,
  chanceTire: 1.5,
  pauseMin: 0.3,
  pauseMax: 1.2,
};

function crier(force) {
  if (beees.length === 0) {
    return;
  }
  const son = beees[Math.floor(Math.random() * beees.length)];
  const rate = 0.93 + Math.random() * 0.12;
  son.play({ volume: math.lerp(cri.volumeMin, cri.volumeMax, force), rate: rate });
  cri.temps = son.buffer.duration / rate;
  cri.attente = cri.temps + cri.pauseMin + Math.random() * (cri.pauseMax - cri.pauseMin);
}
const imageFesse = charger("assets/01_Mouton_Fesse.png");
const dessin = { echelle: 1.9, origineX: 972, origineY: 1103, taille: 2000 };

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

const prise = { x: 180, y: 290, rayon: 90 };

// ─── L'ÉTIREMENT DES FESSES ───
const etirement = {
  force: 0.6,
  angle: -35,
  pivot: 1060,
  largeur: 320,
  haut: 1350,
  plein: 1600,
  bande: 5,
};

const dirX = Math.cos((etirement.angle * Math.PI) / 180);
const dirY = Math.sin((etirement.angle * Math.PI) / 180);

function collerEtire(image, u, etire) {
  if (Math.abs(etire) < 0.5) {
    collerDessin(image, u);
    return;
  }
  const k = u / dessin.echelle;
  const ox = -dessin.origineX * k;
  const oy = -dessin.origineY * k;
  const p = etirement.pivot;
  const reste = dessin.taille - p;
  ctx.drawImage(image, 0, 0, dessin.taille, etirement.haut, ox, oy, dessin.taille * k, etirement.haut * k);
  for (let sy = etirement.haut; sy < dessin.taille; sy += etirement.bande) {
    let t = math.mapClamped(sy, etirement.haut, etirement.plein, 0, 1);
    t = t * t * (3 - 2 * t);
    const s = Math.max(1 + (etire * dirX * dessin.echelle * t) / etirement.largeur, 0.5);
    const g = (etire * dirY * dessin.echelle * t) / etirement.largeur;
    const h = Math.min(etirement.bande, dessin.taille - sy);
    const dy = oy + sy * k;
    ctx.drawImage(image, 0, sy, p, h, ox, dy, p * k + 0.5, h * k + 1);
    ctx.save();
    ctx.transform(s * k, g * k, 0, k, ox + p * k, dy);
    ctx.drawImage(image, p, sy, reste, h, 0, 0, reste, h + 1);
    ctx.restore();
  }
}

// ─── LE GANT ───
const imageGantOpen = charger("assets/01_Gant_Open.png");
const imageGantClose = charger("assets/01_Gant_Close.png");
const gant = { taille: 300, pointX: 220, pointY: 170 };
canvas.style.cursor = "none";

// ─── FONDUS DU GANT ───
let tempsTotal = 0;
let opaciteGant = 0;
const delaiApparition = 1.5;
const dureeApparition = 1.2;
const dureeDisparition = 0.8;

const gantRotation = {
  angle: 0,
  vitesse: 0,
  raideur: 0.12,
  amorti: 0.78,
  penche: 0.015,
  doigts: Math.atan2(80 - 420, 150 - 380),
};
let ancienX = 0;
let ancienY = 0;

function angleCourt(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

let tire = false;
const resistance = 0.5;

// ─── LE PETIT ───
const imageBebe = charger("assets/01_Bebe_Mouton.png");
const imageBebe2 = charger("assets/01_Bebe_Mouton-02.png");
const bebeDessin = { taille: 2000, tailleDebut: 230, tailleFin: 360, pointX: 1050, pointY: 1840 };
let tailleBebe = bebeDessin.tailleDebut;

const bebe = {
  x: 60,
  y: 390,
  vx: 0,
  vy: 0,
  auSol: false,
};
const sol = 425;
const gravite = 0.9;
const elan = { x: 7, y: -12 };

let largeurBebe = 1;

// NE ---------
let ne = false

// ─── SORTIE ───
let attente = 0;
let decalage = 0;
let decalageBebe = 0;

// ─── LA ROULADE DU PETIT ───
let vitesseBebe = 0;
const accelerationBebe = 0.06;
const vitesseMaxBebe = 5.5;
const tourneBebe = 0.5;
const pauseSortie = 2;
const vitesseSortie = 3.5;
const centreBebeY = 969;
let fini = false;

// ─── ENTRÉE ───
let entree = null;
let arrive = false;

// ─── MARCHE ───
const vitesseMax = 5;
const acceleration = 0.08;
let vitesse = 0;
const rebond = 44;
const pas = 200;
const freinEntree = 0.03;

// ─── BOUCLE D'ANIMATION ───
function update(dt) {
  // ─── ÉCRAN ───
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
    entree = x / u + 270;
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

  let etire = (ressort.position - 103) * etirement.force;

  if (
    arrive &&
    input.isDown() &&
    math.dist(prise.x + etire * dirX, prise.y + etire * dirY, curseur.x, curseur.y) < prise.rayon
  ) {
    tire = true;
  }
  if (!input.isPressed()) {
    tire = false;
  }
  if (tire && !ne) {
    const tirage = (curseur.x - prise.x) * dirX + (curseur.y - prise.y) * dirY;
    ressort.target = 103 + math.clamp(tirage * resistance, 0, 400);
    if (Math.random() < 0.01) {
    ressort.velocity = ressort.velocity - 300;
  }
  }
  else {
    ressort.target = 103;
  }

  ressort.step(dt);
  etire = Math.max((ressort.position - 103) * etirement.force, -20);

  // ─── LE PETIT ───
  const progression = math.mapClamped(ressort.position, 103, 503, 0, 1);
  if (!ne) {
    const sortie = Math.max(etire, 0);
    bebe.x = 60 + sortie * dirX + progression * 60;
    bebe.y = 390 + sortie * dirY * 0.8;
    tailleBebe = math.lerp(bebeDessin.tailleDebut, bebeDessin.tailleFin, progression);
    largeurBebe = 1 + 0.25 * progression;
    if (progression > 0.9) {
      ne = true;
      if (sonSortie) {
        sonSortie.play({ volume: sonEtirement.volumeSortie });
      }
      if (sonBebe) {
        sonBebe.play({ volume: volumeBebe });
      }
      bebe.vx = elan.x;
      bebe.vy = elan.y;
    }
  } else {
    tailleBebe = bebeDessin.tailleFin;
    largeurBebe = math.lerp(largeurBebe, 1, 0.15);
    if (!bebe.auSol) {
      bebe.vy = bebe.vy + gravite;
      bebe.x = bebe.x + bebe.vx;
      bebe.y = bebe.y + bebe.vy;
      bebe.vx = bebe.vx * 0.97;
      if (bebe.y >= sol) {
        bebe.y = sol;
        bebe.auSol = true;
      }
    }
  }

  // ─── SORTIE ───
  if (ne) {
    attente = attente + dt;
    if (attente > pauseSortie) {
      vitesse = Math.min(vitesse + acceleration, vitesseSortie);
      decalage = decalage - vitesse;
    }
    if (attente > pauseSortie + 0.3 && bebe.auSol) {
      vitesseBebe = Math.min(vitesseBebe + accelerationBebe, vitesseMaxBebe);
      decalageBebe = decalageBebe + vitesseBebe;
    }
  }
  const rayonBebe = ((bebeDessin.pointY - 91) / 2) * (tailleBebe / bebeDessin.taille);
  const rouladeBebe = (decalageBebe / rayonBebe) * tourneBebe;

  let saut = 0;
  if (decalage < 0) {
    saut = -Math.abs(Math.sin((decalage / pas) * Math.PI)) * rebond;
  }

  if (!fini && 230 + decalage < -x / u && bebe.x - rayonBebe + decalageBebe > x / u) {
    fini = true;
    finish();
  }

  // FESSE (derrière)
  ctx.save();
  ctx.translate((decalage + entree) * u, (saut + sautEntree) * u);
  collerEtire(imageFesse, u, etire);
  ctx.restore();

  // BÉBÉ
  ctx.save();
  ctx.translate(
    (bebe.x + decalageBebe + entree) * u,
    (bebe.y + sautEntree) * u,
  );
  const kb = (tailleBebe / bebeDessin.taille) * u;
  const hauteurCentre = (bebeDessin.pointY - centreBebeY) * kb;
  ctx.translate(0, -hauteurCentre);
  ctx.rotate(rouladeBebe);
  ctx.translate(0, hauteurCentre);
  ctx.scale(largeurBebe, 1 / largeurBebe);
  const imageB = Math.floor(tempsMouton / dureeImageMouton) % 2 === 0 ? imageBebe : imageBebe2;
  ctx.drawImage(imageB, -bebeDessin.pointX * kb, -bebeDessin.pointY * kb, bebeDessin.taille * kb, bebeDessin.taille * kb);
  ctx.restore();

  // MÈRE (devant)
  ctx.save();
  ctx.translate((decalage + entree) * u, (saut + sautEntree) * u);
  tempsMouton = tempsMouton + dt;
  let imageM = Math.floor(tempsMouton / dureeImageMouton) % 2 === 0 ? imageMouton : imageMouton2;
  if (cri.temps > 0) {
    imageM = imageMouton3;
  }
  collerEtire(imageM, u, etire);
  ctx.restore();

  // ─── CRIS DE LA MÈRE ───
  cri.temps = cri.temps - dt;
  cri.attente = cri.attente - dt;
  const forceTire = tire && !ne ? math.mapClamped(ressort.position, 103, 503, 0.3, 1) : 0;
  const chanceCri = forceTire > 0 ? cri.chanceTire * forceTire : cri.chanceRepos;
  if (cri.attente <= 0 && Math.random() < chanceCri * dt) {
    crier(forceTire);
  }

  // ─── SON DE L'ÉTIREMENT ───
  const tension = math.mapClamped(ressort.position, 103, 503, 0, 1);
  const volumeEtirement = tire && !ne ? sonEtirement.volume * (0.35 + 0.65 * tension) : 0;
  sonEtirement.volumeActuel = math.lerp(
    sonEtirement.volumeActuel,
    volumeEtirement,
    volumeEtirement > sonEtirement.volumeActuel ? 0.3 : 0.25,
  );
  if (etirementSon) {
    etirementSon.setVolume(sonEtirement.volumeActuel);
    etirementSon.setRate(0.9 + 0.3 * tension);
  }

  // ─── LE GANT ───
  const gantFerme = input.isPressed();
  const gantBouge = gantFerme !== gantFermeAvant;
  gantFermeAvant = gantFerme;
  if (gantBouge && sonsGrab.length > 0) {
    let n = Math.floor(Math.random() * sonsGrab.length);
    if (n === dernierGrab && sonsGrab.length > 1) {
      n = (n + 1) % sonsGrab.length;
    }
    dernierGrab = n;
    sonsGrab[n].play({ volume: volumeGrab * (0.85 + Math.random() * 0.15), rate: 0.95 + Math.random() * 0.1 });
  }
  const vitesseX = curseur.x - ancienX;
  const vitesseY = curseur.y - ancienY;
  ancienX = curseur.x;
  ancienY = curseur.y;
  let cible = math.clamp(vitesseX * gantRotation.penche - vitesseY * gantRotation.penche * 0.5, -0.7, 0.7);
  const priseX = prise.x + etire * dirX + decalage + entree;
  const priseY = prise.y + etire * dirY;
  const distancePrise = math.dist(curseur.x, curseur.y, priseX, priseY);
  if (tire && !ne && distancePrise > 30) {
    const versPrise = Math.atan2(priseY - curseur.y, priseX - curseur.x);
    cible = angleCourt(versPrise - gantRotation.doigts);
  }
  gantRotation.vitesse =
    (gantRotation.vitesse + angleCourt(cible - gantRotation.angle) * gantRotation.raideur) *
    gantRotation.amorti;
  gantRotation.angle = gantRotation.angle + gantRotation.vitesse;

  tempsTotal = tempsTotal + dt;
  if (ne) {
    opaciteGant = Math.max(opaciteGant - dt / dureeDisparition, 0);
  } else {
    opaciteGant = math.mapClamped(tempsTotal, delaiApparition, delaiApparition + dureeApparition, 0, 1);
  }

  const imageG = input.isPressed() ? imageGantClose : imageGantOpen;
  ctx.save();
  ctx.globalAlpha = opaciteGant;
  ctx.translate(curseur.x * u, curseur.y * u);
  ctx.rotate(gantRotation.angle);
  const k = (gant.taille / 500) * u;
  ctx.drawImage(imageG, -gant.pointX * k, -gant.pointY * k, 500 * k, 500 * k);
  ctx.restore();
}
