// ═══════════════════════════════════════════════════════
//  COUNTDOWN — CHIFFRE 0 : le berger nourrit l'agneau au biberon
// ═══════════════════════════════════════════════════════

// ─── MISE EN PLACE ───

import { createEngine } from "countdown-engine";

// ─── DÉBLOQUER LE SON AU PREMIER GESTE ───
const ContexteAudioOriginal = window.AudioContext;
let contexteAudio = null;
window.AudioContext = class extends ContexteAudioOriginal {
  constructor(...options) {
    super(...options);
    contexteAudio = this;
  }
};
const { renderer, input, math, run, finish, audio } = createEngine();
window.AudioContext = ContexteAudioOriginal;

function debloquerSon() {
  if (contexteAudio && contexteAudio.state !== "running") {
    contexteAudio.resume();
  }
}
for (const geste of ["pointerdown", "mousedown", "keydown", "touchstart", "pointermove", "mousemove"]) {
  window.addEventListener(geste, debloquerSon);
}
debloquerSon();

function sonActif() {
  return contexteAudio === null || contexteAudio.state === "running";
}

const { ctx, canvas } = renderer;

canvas.style.cursor = "none";

run(update);

// ─── SONS ───
let horloge = 0;

function chargerSons(nom, combien) {
  const liste = [];
  for (let i = 1; i <= combien; i++) {
    audio.load("assets/" + nom + i + ".mp3").then((son) => liste.push(son));
  }
  return liste;
}
function jouerAuHasard(liste, volume) {
  if (!sonActif()) {
    return horloge;
  }
  const son = liste[Math.floor(Math.random() * liste.length)];
  const rate = 0.95 + Math.random() * 0.1;
  son.play({ volume: volume * (0.85 + Math.random() * 0.15), rate: rate });
  return horloge + son.buffer.duration / rate;
}

const beees = chargerSons("00_Beee_", 8);
const beee = {
  volume: 0.45,
  fin: 0,
  envie: false,
  prochain: 0,
  pauseMin: 1.2,
  pauseMax: 3,
};
let bouchaitOuverte = false;

const gloups = chargerSons("00_Gloup_", 8);
const gloup = {
  volume: 0.7,
  prochain: 0,
  ecartMin: 0.55,
  ecartMax: 0.9,
};
let buvaitAvant = false;

// ─── CURSEUR ───
const curseur = {
  x: 0,
  y: 0,
};

// ─── LE DESSIN DU BÉBÉ ───
const echelle = 2.1;
function charger(nom) {
  const image = new Image();
  image.src = "assets/" + nom;
  return image;
}
const imageCorps = charger("Bebe_Corps.png");
const imageCorps2 = charger("Bebe_Corps-02.png");
const imageTeteClose = charger("00_Bebe_Tete_Close.png");
const imageTeteClose2 = charger("00_Bebe_Tete_Close-02.png");
const imageTeteOpen = charger("00_Bebe_Tete_Open.png");
const imageTeteOpen2 = charger("00_Bebe_Tete_Open-02.png");
const imageTeteDrink = charger("00_Bebe_Tete_Drink.png");
const imageTeteDrink2 = charger("00_Bebe_Tete_Drink-02.png");
const dureeImageDrink = 0.25;

function collerPNG(image, px, py, u) {
  const k = u / echelle;
  ctx.drawImage(image, -px * k, -py * k, 2000 * k, 2000 * k);
}

// ─── LE CORPS ───
const corps = {
  x: 0,
  y: 90,
  centreX: 1046,
  centreY: 1120,
  gonflement: 1,
  gonflementMax: 1.4,
};

// ─── LA TÊTE ───
const tete = {
  couX: 0,
  couY: 0,
  couDessin: 455,
  angle: 0,
  regardeGauche: false,
  pivotX: 1150,
  pivotY: 1050,
  distanceBouche: 540 / echelle,
  boit: false,
  ouverte: false,
  distanceOuvre: 380,
};
const decalageTete = {
  close: { x: -7, y: -643 },
  close2: { x: -9, y: -643 },
  open: { x: -4, y: -642 },
  open2: { x: -6, y: -643 },
  drink: { x: -1, y: -641 },
};

// ─── LE BIBERON ───
const imageBiberon = charger("00_Biberon.png");
const dessinBiberon = {
  pointX: 250,
  pointY: 150,
  laitHaut: 200,
  laitBas: 431,
};
const interieurBiberon = [
  [200, 182, 317], [212, 181, 319], [224, 183, 318], [236, 187, 314], [248, 191, 309],
  [260, 195, 304], [272, 198, 301], [284, 200, 299], [296, 201, 300], [308, 200, 302],
  [320, 198, 305], [332, 194, 309], [344, 189, 314], [356, 183, 318], [368, 179, 322],
  [380, 176, 328], [392, 173, 331], [404, 171, 332], [416, 172, 330], [424, 178, 322],
  [430, 195, 305],
];

const biberon = {
  x: 420,
  y: -320,
  angle: Math.PI * 0.8,
  taille: 450,
  lait: 1,
  colle: false,
  aimant: 120,
  arrachement: 300,
  souplesse: 0.15,
  vitesseBoire: 0.2,
};

let fin = false;
// ─── LA FIN ───
let attente = 0;
const pause = 0.6;
let decalage = 0;
let vitesse = 0;
const acceleration = 0.12;
const vitesseMax = 16;
const rayonRoule = 480;
let elan = 0;
let fini = false;

// ─── L'ENTRÉE ───
let entree = null;
let arrive = false;
const vitesseEntree = 12;
const freinEntree = 0.025;

// ─── DESSIN DU CORPS ───
function dessinerCorps(u) {
  const image = Math.floor(horloge / dureeImageDrink) % 2 === 0 ? imageCorps : imageCorps2;
  ctx.save();
  ctx.translate(corps.x * u, corps.y * u);
  ctx.scale(corps.gonflement, corps.gonflement);
  collerPNG(image, corps.centreX, corps.centreY, u);
  ctx.restore();
}

// ─── DESSIN DE LA TÊTE ───
function dessinerTete(u) {
  const frame1 = Math.floor(horloge / dureeImageDrink) % 2 === 0;
  let image = frame1 ? imageTeteClose : imageTeteClose2;
  let decale = frame1 ? decalageTete.close : decalageTete.close2;
  if (tete.boit) {
    image = Math.floor(horloge / dureeImageDrink) % 2 === 0 ? imageTeteDrink : imageTeteDrink2;
    decale = decalageTete.drink;
  } else if (tete.ouverte) {
    if (Math.floor(horloge / dureeImageDrink) % 2 === 0) {
      image = imageTeteOpen;
      decale = decalageTete.open;
    } else {
      image = imageTeteOpen2;
      decale = decalageTete.open2;
    }
  }
  ctx.save();
  ctx.translate(tete.couX * u, tete.couY * u);
  ctx.rotate(tete.angle);
  ctx.scale(corps.gonflement, corps.gonflement);
  if (tete.regardeGauche) {
    ctx.scale(1, -1);
  }
  ctx.scale(-1, 1);
  ctx.rotate(-0.04);
  collerPNG(image, tete.pivotX + decale.x, tete.pivotY + decale.y, u);
  ctx.restore();
}

// ─── DESSIN DU BIBERON ───
function dessinerBiberon(u) {
  const k = (biberon.taille / 500) * u;
  ctx.save();
  ctx.translate(biberon.x * u, biberon.y * u);
  ctx.rotate(biberon.angle + Math.PI / 2);
  ctx.scale(k, k);
  ctx.translate(-dessinBiberon.pointX, -dessinBiberon.pointY);

  ctx.save();
  ctx.beginPath();
  for (const [py, gauche] of interieurBiberon) {
    ctx.lineTo(gauche, py);
  }
  for (let i = interieurBiberon.length - 1; i >= 0; i--) {
    const [py, , droite] = interieurBiberon[i];
    ctx.lineTo(droite, py);
  }
  ctx.closePath();
  ctx.clip();

  const niveau = math.lerp(dessinBiberon.laitBas, dessinBiberon.laitHaut, biberon.lait);
  ctx.fillStyle = "lightgray";
  ctx.fillRect(0, niveau, 500, 500 - niveau);
  ctx.beginPath();
  ctx.moveTo(0, niveau);
  ctx.lineTo(500, niveau);
  ctx.strokeStyle = "black";
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.restore();

  ctx.drawImage(imageBiberon, 0, 0, 500, 500);
  ctx.restore();
}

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

  // LAINE GONFLE -----------
  const gonflementVise = math.map(biberon.lait, 1, 0, 1, corps.gonflementMax);
  corps.gonflement = math.lerp(corps.gonflement, gonflementVise, 0.1);
  // ─── LA FIN ───
  if (fin) {
    attente = attente + dt;
    if (attente < pause) {
      elan = math.lerp(elan, -25, 0.08);
    } else {
      vitesse = Math.min(vitesse + acceleration, vitesseMax);
      decalage = decalage + vitesse;
      elan = math.lerp(elan, 0, 0.1);
    }
    if (decalage + elan - 700 > x / u && !fini) {
      fini = true;
      finish();
    }
  }
  // ─── L'ENTRÉE ───
  if (entree === null) {
    entree = -x / u - 720;
  }
  if (!arrive) {
    const reste = -entree;
    entree = entree + Math.min(vitesseEntree, reste * freinEntree + 0.4);
    if (entree >= 0) {
      entree = 0;
      arrive = true;
    }
  }

  const avance = decalage + elan + entree;
  const roulade = avance / rayonRoule;

  tete.couX = corps.x;
  tete.couY = corps.y + ((tete.couDessin - corps.centreY) / echelle) * corps.gonflement;

  //TÊTE ---------
  const dx = curseur.x - tete.couX;
  const dy = curseur.y - tete.couY;
  if (!fin && arrive) {
    tete.angle = Math.atan2(dy, dx);
    tete.regardeGauche = false;
    if (dx < 0) {
      tete.regardeGauche = true;
    }
  }

  const bouche = tete.distanceBouche * corps.gonflement;
  const boucheX = tete.couX + Math.cos(tete.angle) * bouche;
  const boucheY = tete.couY + Math.sin(tete.angle) * bouche;

  //BIBERON -----------
  const distance = math.dist(curseur.x, curseur.y, boucheX, boucheY);
  if (distance < biberon.aimant && arrive) {
    biberon.colle = true;
  }
  if (biberon.colle) {
    biberon.x = math.lerp(boucheX, curseur.x, biberon.souplesse);
    biberon.y = math.lerp(boucheY, curseur.y, biberon.souplesse);
  } else {
    biberon.x = curseur.x;
    biberon.y = curseur.y;
  }
  if (distance > biberon.arrachement) {
    biberon.colle = false;
  }

  // ORIENTATION BIBERON ---------
  biberon.angle = tete.angle + Math.PI;
  if (!arrive) {
    const relX = tete.couX - corps.x;
    const relY = tete.couY - corps.y;
    const couX = corps.x + avance + relX * Math.cos(roulade) - relY * Math.sin(roulade);
    const couY = corps.y + relX * Math.sin(roulade) + relY * Math.cos(roulade);
    biberon.angle = Math.atan2(couY - biberon.y, couX - biberon.x);
  }

  // FAIRE BOIRE ---------
  tete.boit = false;
  if (biberon.colle && biberon.lait > 0) {
    tete.boit = true;
  }
  if (tete.boit) {
    biberon.lait = Math.max(biberon.lait - dt * biberon.vitesseBoire, 0);
  }
  if (biberon.lait === 0) {
    fin = true;
  }

  // BOUCHE ---------
  tete.ouverte = arrive && !biberon.colle && distance < tete.distanceOuvre;
  if (fin) {
    tete.ouverte = true;
  }

  // ─── SONS ───
  horloge = horloge + dt;
  if (tete.ouverte && !bouchaitOuverte) {
    beee.envie = true;
  }
  if (!tete.ouverte) {
    beee.envie = false;
  }
  bouchaitOuverte = tete.ouverte;
  const beeeFini = horloge >= beee.fin;
  const rebeee = tete.ouverte && horloge >= beee.prochain;
  if (beees.length > 0 && beeeFini && (beee.envie || rebeee)) {
    beee.fin = jouerAuHasard(beees, beee.volume);
    beee.envie = false;
    beee.prochain = beee.fin + beee.pauseMin + Math.random() * (beee.pauseMax - beee.pauseMin);
  }

  if (tete.boit && !buvaitAvant) {
    gloup.prochain = horloge;
  }
  buvaitAvant = tete.boit;
  if (gloups.length > 0 && tete.boit && horloge >= gloup.prochain) {
    jouerAuHasard(gloups, gloup.volume);
    gloup.prochain = horloge + gloup.ecartMin + Math.random() * (gloup.ecartMax - gloup.ecartMin);
  }

  // ─── DESSIN ───
  ctx.save();
  ctx.translate((corps.x + avance) * u, corps.y * u);
  ctx.rotate(roulade);
  ctx.translate(-corps.x * u, -corps.y * u);
  dessinerCorps(u);
  if (!fin && arrive) {
    dessinerBiberon(u);
  }
  dessinerTete(u);
  ctx.restore();

  if (!arrive) {
    dessinerBiberon(u);
  }
}
