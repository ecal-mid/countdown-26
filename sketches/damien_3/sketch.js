// ═══════════════════════════════════════════════════════
//  COUNTDOWN — CHIFFRE 3 : le berger fait passer ses moutons
// ═══════════════════════════════════════════════════════

import { createEngine } from "countdown-engine";

const { renderer, input, math, run, finish, audio } = createEngine();
const { ctx, canvas } = renderer;

canvas.style.cursor = "none";

run(update);

// ─── SONS ───
audio.load({ src: "assets/03_Ambiance_Foret.mp3", loop: true }).then((son) => son.play({ volume: 0.45 }));
audio.load({ src: "assets/03_Ambiance_Moutons.mp3", loop: true }).then((son) => son.play({ volume: 0.5 }));

const aboiements = [];
for (let i = 1; i <= 3; i++) {
  audio.load("assets/03_Aboiement_" + i + ".mp3").then((son) => aboiements.push(son));
}
const aboiement = { volume: 0.35, distance: 260, chance: 0.04, pauseMin: 0.5, pauseMax: 1.6, attente: 0 };
let ancienneDistanceChien = 9999;

let grincement = null;
audio.load("assets/03_Portail_Grince.mp3").then((son) => (grincement = son));
const grince = { volume: 0.5, vitesseMin: 0.4, vitessePleine: 3 };

// ─── RÉGLAGES ───
const marche = 0.1;
const dureeIntro = 6;
const errance = 0.6;
const curseur = { x: 0, y: 0, forcePush: 1, peur: 200 };
const instinct = 0.001;
const paturage = { x: -600, y: -430, rayon: 240 };
const rappel = 0.04;
const cachette = 0.3;
const recoin = 0.3;
const entree = { x: -230, y: -469, rayon: 380 };
const attirance = 0.1;
const avance = 0.06;
const tolerancePlace = 50;
const chanceBras = 0.15;
const appel = 0.08;
const vitesseCameraMax = 1.8;

const dureeFondu = 0.8;
const delaiApparition = 1.5;
const dureeApparition = 1.2;

// ─── MÉMOIRE ───
let camera = 1800;
let temps = 0;
let premiereImage = true;
let phase = "pature"; // pature → enclos → sortie → depart → partir → fini
let vitesseCamera = 0;
let nbEntres = 0;
let opaciteChien = 0;
let tempsFin = 0;
let fini = false;

// ─── IMAGES ───
function charger(nom) {
  const image = new Image();
  image.src = "assets/" + nom;
  return image;
}
const imageEnclos = charger("03_Enclos.png");
const imageChien = charger("03_Dog.png");
const imageMouton = charger("03_Sheep_TopView.png");
const dessin = { echelle: 1.568, origineX: 1085.4, origineY: 1069.5, taille: 2000 };

// ─── LE CHIEN ───
const tailleChien = 140;
const chien = { x: 0, y: 0, angle: 0 };
const suiviChien = 0.25;

// ─── LE TROUPEAU ───
const rayonMouton = 20;
const pousseMouton = 0.2;
const tailleMouton = 4;
const virage = 0.04;
const virageMax = 0.035;
const lissage = 0.06;
const vitesseMinTourne = 0.35;

const troupeau = [];
for (let i = 0; i < 100; i++) {
  troupeau.push({
    x: 0,
    y: math.map(Math.random(), 0, 1, -520, -300),
    vx: 0,
    vy: 0,
    angle: 0,
    marcheX: 0,
    marcheY: 0,
  });
}

// ─── CLÔTURE ───
const espacement = 30;

function planter(liste, x1, y1, x2, y2, force) {
  const nb = Math.max(2, Math.round(math.dist(x1, y1, x2, y2) / espacement));
  for (let i = 0; i < nb; i++) {
    const t = i / (nb - 1);
    liste.push({ x: math.lerp(x1, x2, t), y: math.lerp(y1, y2, t), forcePush: force });
  }
}

// chaque segment est planté séparément (les coins ont donc 2 piquets)
function planterChemin(liste, points, force) {
  for (let i = 0; i < points.length - 1; i++) {
    planter(liste, ...points[i], ...points[i + 1], force);
  }
}

const murs = [];
planterChemin(murs, [[-300, -529], [200, -529], [200, 300]], 1.5);
planterChemin(murs, [[200, 420], [-300, 420], [-300, 300], [80, 300], [80, 5], [-150, 5], [-150, -115], [80, -115], [80, -409], [-300, -409]], 1.5);

// ─── PORTES ───
const portes = [
  { charniereX: -331, charniereY: -533, longueur: 124, image: charger("03_Portail_Haut.png"), angleRepos: Math.PI / 2 },
  { charniereX: 231, charniereY: 424, longueur: 138, image: charger("03_Portail_Bas.png"), angleRepos: -Math.PI / 2 },
];
for (const porte of portes) {
  Object.assign(porte, { angle: 0, tenue: false, ancienAngle: 0, son: null, finSon: 0, volumeSon: 0 });
}
const angleMaxPorte = math.toRadian(140);

function placerBout(porte) {
  const direction = porte.angleRepos + porte.angle;
  porte.boutX = porte.charniereX + porte.longueur * Math.cos(direction);
  porte.boutY = porte.charniereY + porte.longueur * Math.sin(direction);
}

// ─── LE COULOIR DU 3 ───
function zoneDe(px, py) {
  if (py >= 300) return "bas";
  if (py <= -409) return "haut";
  if (px <= 80) return "bras";
  return "colonne";
}

function prochainPoint(px, py, cx, cy) {
  const zm = zoneDe(px, py);
  const zt = zoneDe(cx, cy);
  if (zm === zt) return { x: cx, y: cy };
  if (zm === "haut") return px < 120 ? { x: 140, y: -455 } : { x: 140, y: -300 };
  if (zm === "bas") {
    if (px < 120) return { x: 140, y: 330 };
    return zt === "haut" ? { x: 140, y: -300 } : { x: 100, y: -55 };
  }
  if (zm === "bras") return { x: 100, y: -55 };
  if (zt === "haut") return { x: 140, y: -440 };
  if (zt === "bas") return { x: 140, y: 330 };
  return { x: 100, y: -55 };
}

function choisirPlace(rang) {
  const decalage = math.map(Math.random(), 0, 1, -35, 35);
  if (Math.random() < chanceBras) {
    return { x: math.map(Math.random(), 0, 1, -110, 40), y: -55 + decalage };
  }
  const s = math.map((rang + Math.random()) / troupeau.length, 0, 1, 1569, 100);
  if (s < 370) return { x: -230 + s, y: -469 + decalage };
  if (s < 1199) return { x: 140 + decalage, y: -469 + (s - 370) };
  return { x: 140 - (s - 1199), y: 360 + decalage };
}

function dansRect(px, py, x1, y1, x2, y2) {
  return px > x1 && px < x2 && py > y1 && py < y2;
}
function estDansLe3(px, py) {
  return (
    dansRect(px, py, -300, -529, 200, -409) ||
    dansRect(px, py, 80, -529, 200, 420) ||
    dansRect(px, py, -150, -115, 200, 5) ||
    dansRect(px, py, -300, 300, 200, 420)
  );
}

// ─── OUTILS ───
function angleCourt(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

// pousse le mouton dans la direction (dx, dy) divisée par d, multipliée par force
function pousser(mouton, dx, dy, d, force) {
  mouton.vx = mouton.vx + (dx / d) * force;
  mouton.vy = mouton.vy + (dy / d) * force;
}

// pousse le mouton vers le point (cx, cy) (en passant par le couloir du 3)
function guiderVers(mouton, cx, cy, force) {
  const pt = prochainPoint(mouton.x - camera, mouton.y, cx, cy);
  const d = Math.max(math.dist(mouton.x, mouton.y, pt.x + camera, pt.y), 1);
  pousser(mouton, pt.x + camera - mouton.x, pt.y - mouton.y, d, force);
}

function collerDessin(image, decalageX, decalageY, taille, u) {
  ctx.drawImage(
    image,
    (-dessin.origineX / dessin.echelle - decalageX) * u,
    (-dessin.origineY / dessin.echelle - decalageY) * u,
    taille,
    taille,
  );
}

// ─── BOUCLE D'ANIMATION ───
function update(dt) {
  const x = canvas.width / 2;
  const y = canvas.height / 2;
  const u = canvas.height / 1360;
  ctx.translate(x, y);

  curseur.x = (input.getX() - x) / u;
  curseur.y = (input.getY() - y) / u;
  temps = temps + dt;

  // ─── DÉBUT : écran blanc ───
  if (premiereImage) {
    premiereImage = false;
    for (const mouton of troupeau) {
      mouton.x = -x / u - 120 - Math.random() * 900;
    }
    camera = Math.max(camera, x / u + 750);
    chien.x = curseur.x;
    chien.y = curseur.y;
  }

  // ─── CAMÉRA ───
  if (temps > 3 && (phase === "pature" || phase === "enclos" || phase === "sortie")) {
    camera = math.lerp(camera, 0, 0.002);
  }
  if (phase === "depart") {
    vitesseCamera = Math.min(vitesseCamera + 0.02, vitesseCameraMax);
    camera = camera - vitesseCamera;
    for (const mouton of troupeau) {
      mouton.x = mouton.x - vitesseCamera;
    }
    if (345 + camera < -x / u - 20) {
      phase = "partir";
    }
  }

  // ─── ENCLOS ───
  ctx.save();
  ctx.translate(camera * u, 0);
  const tailleDessin = (dessin.taille / dessin.echelle) * u;
  collerDessin(imageEnclos, 0, 0, tailleDessin, u);

  // ─── PORTES ───
  const clotures = murs.slice();
  for (const porte of portes) {
    placerBout(porte);
    if (input.isDown() && math.dist(porte.boutX + camera, porte.boutY, curseur.x, curseur.y) < 50) {
      porte.tenue = true;
    }
    if (!input.isPressed()) {
      porte.tenue = false;
    }

    if (porte.tenue) {
      const angle = Math.atan2(curseur.y - porte.charniereY, curseur.x - (porte.charniereX + camera)) - porte.angleRepos;
      const milieu = angleMaxPorte / 2;
      porte.angle = math.clamp(math.wrap(angle - milieu, Math.PI * 2) + milieu, 0, angleMaxPorte);
      placerBout(porte);
    }
    if (!porte.tenue && porte.angle > math.toRadian(45)) {
      porte.angle = math.lerp(porte.angle, math.toRadian(138), 0.08);
      placerBout(porte);
    }

    // grincement
    const vitessePorte = Math.abs(porte.angle - porte.ancienAngle) / Math.max(dt, 0.001);
    porte.ancienAngle = porte.angle;
    if (grincement && vitessePorte > grince.vitesseMin && temps > porte.finSon) {
      const rate = 0.9 + Math.random() * 0.2;
      porte.son = grincement.play({ volume: porte.volumeSon, rate: rate });
      porte.finSon = temps + grincement.buffer.duration / rate;
    }
    const volumeVise = math.mapClamped(vitessePorte, grince.vitesseMin, grince.vitessePleine, 0, grince.volume);
    porte.volumeSon = math.lerp(porte.volumeSon, volumeVise, volumeVise > porte.volumeSon ? 0.4 : 0.08);
    if (porte.son) {
      porte.son.setVolume(porte.volumeSon);
    }

    ctx.save();
    ctx.translate(porte.charniereX * u, porte.charniereY * u);
    ctx.rotate(porte.angle);
    collerDessin(porte.image, porte.charniereX, porte.charniereY, tailleDessin, u);
    ctx.restore();

    planter(clotures, porte.charniereX, porte.charniereY, porte.boutX, porte.boutY, 3);
  }
  ctx.restore();

  // ─── TROUPEAU ───
  let centreX = 0;
  let centreY = 0;
  let nbDehors = 0;
  for (const mouton of troupeau) {
    if (!estDansLe3(mouton.x - camera, mouton.y)) {
      centreX = centreX + mouton.x;
      centreY = centreY + mouton.y;
      nbDehors = nbDehors + 1;
    }
  }
  if (nbDehors > 0) {
    centreX = centreX / nbDehors;
    centreY = centreY / nbDehors;
  }

  const entreeOuverte = portes[0].angle > math.toRadian(45);
  const enSortie = phase !== "pature" && phase !== "enclos";
  let dedans = 0;
  let sortis = 0;
  let horsEcran = 0;

  for (const mouton of troupeau) {
    // peur du chien
    const distance = math.dist(mouton.x, mouton.y, curseur.x, curseur.y);
    if (distance < curseur.peur) {
      pousser(mouton, mouton.x - curseur.x, mouton.y - curseur.y, distance, curseur.forcePush * (1 - distance / curseur.peur));
    }

    // clôture
    for (const piquet of clotures) {
      const px = piquet.x + camera;
      const d = math.dist(mouton.x, mouton.y, px, piquet.y);
      if (d < rayonMouton + 10) {
        pousser(mouton, mouton.x - px, mouton.y - piquet.y, d, piquet.forcePush);
      }
    }

    // bousculade
    for (const autre of troupeau) {
      if (autre === mouton) continue;
      const d = math.dist(mouton.x, mouton.y, autre.x, autre.y);
      if (d < rayonMouton * 2) {
        pousser(mouton, mouton.x - autre.x, mouton.y - autre.y, d, pousseMouton);
      }
    }

    // arrivée du troupeau
    if (temps < dureeIntro && mouton.x < paturage.x) {
      mouton.vx = mouton.vx + marche;
    }

    const estDedans = estDansLe3(mouton.x - camera, mouton.y);
    if (estDedans) {
      dedans = dedans + 1;
    }

    if (enSortie) {
      // sortie par la porte du bas, puis vers la droite
      if (mouton.x < 200 + camera) {
        guiderVers(mouton, 260, 360, appel);
      } else if (phase !== "sortie" || mouton.x < 200 + camera + 300) {
        mouton.vx = mouton.vx + appel;
      }
    } else if (!estDedans) {
      // instinct de troupeau
      const d = math.dist(mouton.x, mouton.y, centreX, centreY);
      if (d > 80) {
        pousser(mouton, centreX - mouton.x, centreY - mouton.y, d, instinct);
      }

      // pâturage
      const dp = math.dist(mouton.x, mouton.y, paturage.x, paturage.y);
      if (dp > paturage.rayon && temps > dureeIntro) {
        pousser(mouton, paturage.x - mouton.x, paturage.y - mouton.y, dp, rappel);
      }

      // envie d'entrer par la porte du haut
      const de = math.dist(mouton.x, mouton.y, entree.x + camera, entree.y);
      const devantLaPorte = mouton.x < -300 + camera;
      const guide = distance < curseur.peur * 1.4;
      if (entreeOuverte && devantLaPorte && de < entree.rayon && (guide || de < 100)) {
        pousser(mouton, entree.x + camera - mouton.x, entree.y - mouton.y, de, attirance);
      }

      // recoin derrière la porte du haut
      const rx = mouton.x - camera;
      if (entreeOuverte && rx > portes[0].boutX - 40 && rx < -290 && mouton.y < -540) {
        mouton.vx = mouton.vx - recoin;
      }

      // pas de cachette sous ou au-dessus du 3
      const aHauteurDePorte = mouton.y > -529 && mouton.y < -409;
      if (mouton.x > -330 + camera && !aHauteurDePorte) {
        mouton.vx = mouton.vx - cachette;
      }
    } else {
      // dedans : chacun rejoint sa place
      if (!mouton.place) {
        mouton.place = choisirPlace(nbEntres);
        nbEntres = nbEntres + 1;
      }
      if (math.dist(mouton.x - camera, mouton.y, mouton.place.x, mouton.place.y) > tolerancePlace) {
        guiderVers(mouton, mouton.place.x, mouton.place.y, avance);
      }
    }

    // errance
    if (Math.random() < 0.02) {
      const direction = Math.random() * Math.PI * 2;
      mouton.vx = mouton.vx + Math.cos(direction) * errance;
      mouton.vy = mouton.vy + Math.sin(direction) * errance;
    }

    // mouvement
    mouton.vx = mouton.vx * 0.96;
    mouton.vy = mouton.vy * 0.96;
    mouton.x = mouton.x + mouton.vx;
    mouton.y = math.clamp(mouton.y + mouton.vy, -y / u + rayonMouton, y / u - rayonMouton);

    // orientation
    mouton.marcheX = math.lerp(mouton.marcheX, mouton.vx, lissage);
    mouton.marcheY = math.lerp(mouton.marcheY, mouton.vy, lissage);
    if (math.dist(0, 0, mouton.marcheX, mouton.marcheY) > vitesseMinTourne) {
      const ecart = angleCourt(Math.atan2(mouton.marcheY, mouton.marcheX) - mouton.angle);
      mouton.angle = mouton.angle + math.clamp(ecart * virage, -virageMax, virageMax);
    }

    // dessin
    const taille = rayonMouton * tailleMouton * u;
    ctx.save();
    ctx.translate(mouton.x * u, mouton.y * u);
    ctx.rotate(mouton.angle);
    ctx.drawImage(imageMouton, -taille / 2, -taille / 2, taille, taille);
    ctx.restore();

    if (mouton.x - rayonMouton > 200 + camera) {
      sortis = sortis + 1;
    }
    if (mouton.x - (rayonMouton * tailleMouton) / 2 > x / u) {
      horsEcran = horsEcran + 1;
    }
  }

  // ─── ABOIEMENTS ───
  let plusProche = 9999;
  for (const mouton of troupeau) {
    plusProche = Math.min(plusProche, math.dist(mouton.x, mouton.y, curseur.x, curseur.y));
  }
  const sApproche = plusProche < ancienneDistanceChien - 0.5;
  ancienneDistanceChien = plusProche;
  aboiement.attente = aboiement.attente - dt;
  if (
    phase !== "fini" &&
    aboiements.length > 0 &&
    plusProche < aboiement.distance &&
    sApproche &&
    aboiement.attente <= 0 &&
    Math.random() < aboiement.chance
  ) {
    const son = aboiements[Math.floor(Math.random() * aboiements.length)];
    const rate = 0.92 + Math.random() * 0.16;
    son.play({ volume: aboiement.volume * (0.8 + Math.random() * 0.2), rate: rate });
    aboiement.attente =
      son.buffer.duration / rate + aboiement.pauseMin + Math.random() * (aboiement.pauseMax - aboiement.pauseMin);
  }

  // ─── DÉROULEMENT ───
  if (phase === "pature" && dedans === troupeau.length) phase = "enclos";
  if (phase === "enclos" && portes[1].angle > math.toRadian(45)) phase = "sortie";
  if (phase === "sortie" && sortis === troupeau.length) phase = "depart";
  if (phase === "partir" && horsEcran === troupeau.length) phase = "fini";
  if (phase === "fini") {
    tempsFin = tempsFin + dt;
    if (tempsFin > dureeFondu + 0.3 && !fini) {
      fini = true;
      finish();
    }
  }

  // ─── LE CHIEN ───
  const cdx = curseur.x - chien.x;
  const cdy = curseur.y - chien.y;
  if (math.dist(0, 0, cdx, cdy) > 3) {
    chien.angle = chien.angle + angleCourt(Math.atan2(cdy, cdx) - chien.angle) * 0.15;
  }
  chien.x = math.lerp(chien.x, curseur.x, suiviChien);
  chien.y = math.lerp(chien.y, curseur.y, suiviChien);

  if (phase === "fini") {
    opaciteChien = Math.max(opaciteChien - dt / dureeFondu, 0);
  } else {
    opaciteChien = math.mapClamped(temps, delaiApparition, delaiApparition + dureeApparition, 0, 1);
  }
  if (opaciteChien > 0) {
    ctx.save();
    ctx.globalAlpha = opaciteChien;
    ctx.translate(chien.x * u, chien.y * u);
    ctx.rotate(chien.angle);
    ctx.drawImage(imageChien, (-tailleChien / 2) * u, (-tailleChien / 2) * u, tailleChien * u, tailleChien * u);
    ctx.restore();
  }
}
