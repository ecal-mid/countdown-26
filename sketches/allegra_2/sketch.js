import { createEngine } from "countdown-engine"
import { Spring } from "countdown-utils"

const { renderer, input, math, run, finish, audio } = createEngine()
const { ctx, canvas } = renderer

const largeurScene = 3840
const hauteurScene = 2160
let sourisSceneX
let sourisSceneY

function dansCadre(dessiner) {
  return deltaTime => {
    const echelle = Math.min(canvas.width / largeurScene, canvas.height / hauteurScene)
    if (echelle <= 0) return

    const margeX = (canvas.width - largeurScene * echelle) / 2
    const margeY = (canvas.height - hauteurScene * echelle) / 2
    const x = (input.getX() - margeX) / echelle
    const y = (input.getY() - margeY) / echelle
    const dansScene = x >= 0 && x < largeurScene && y >= 0 && y < hauteurScene
    sourisSceneX = dansScene ? x : NaN
    sourisSceneY = dansScene ? y : NaN

    ctx.save()
    ctx.setTransform(echelle, 0, 0, echelle, margeX, margeY)
    ctx.beginPath()
    ctx.rect(0, 0, largeurScene, hauteurScene)
    ctx.clip()
    ctx.beginPath()
    dessiner(deltaTime)
    ctx.restore()
  }
}
const sonArbre = await audio.load(new URL("./Son/sonArbre_1.mp3", import.meta.url).href)

const spring = new Spring({
  position: largeurScene / 2 + 500, // start position
  target: 0,
  frequency: 1.2, // oscillations per second (approximate)
  halfLife: 0.25 // time until amplitude is halved
})

const arbre = new Image()
arbre.src = new URL("./SVG_fruit/arbre.svg", import.meta.url).href

const tronc = new Image()
tronc.src = new URL("./SVG_fruit/tronc.svg", import.meta.url).href

const fruit1 = new Image()
fruit1.src = new URL("./SVG_fruit/fruit_1.svg", import.meta.url).href

const fruit2 = new Image()
fruit2.src = new URL("./SVG_fruit/fruit_2.svg", import.meta.url).href

const fruit3 = new Image()
fruit3.src = new URL("./SVG_fruit/fruit_3.svg", import.meta.url).href

const imagesFruits = [fruit1, fruit2, fruit3];
await Promise.all([arbre, tronc, ...imagesFruits].map((image) => image.decode()));

const centerX = largeurScene / 2;
const centerY = hauteurScene / 2;
const radius_3 = 40;

// Le feuillage et le tronc partagent la même échelle.
const hauteurComposition = 960;
const echelle = Math.min(largeurScene / arbre.naturalWidth, hauteurScene / hauteurComposition) * 0.9;
const arbreX = centerX - arbre.naturalWidth * echelle / 2;
const arbreY = centerY - hauteurComposition * echelle / 2;
const troncX = centerX - 344 * echelle;
const troncY = arbreY + (hauteurComposition - tronc.naturalHeight) * echelle;

function dessinerBuisson() {
  ctx.drawImage(tronc, troncX, troncY, tronc.naturalWidth * echelle, hauteurScene - troncY);
  ctx.drawImage(arbre, arbreX, arbreY, arbre.naturalWidth * echelle, arbre.naturalHeight * echelle);
}

function choisirImageFruit() {
  const index = Math.floor(Math.random() * imagesFruits.length);
  return imagesFruits[index];
}

function dessinerFruit(image, x, y) {
  const hauteur = 2 * radius_3;
  const largeur = hauteur * image.naturalWidth / image.naturalHeight;
  ctx.drawImage(image, x - largeur / 2, y - radius_3, largeur, hauteur);
}

class fruit {
  constructor(image, x, y) {
    this.image = image;
    this.x = x;
    this.y = y;
    this.activator = false;
  }
  draw(decalageX) {
    dessinerFruit(this.image, this.x + decalageX, this.y);
  }
}
// coordonée x et y pour les 2
const positionsFixes = [
  [-210, -392],
  [-161, -459],
  [24, -527],
  [113, -512],
  [225, -394],
  [207, -314],
  [73, -153],
  [12, -94],
  [-100, -60],
  [-181, 48],
  [-91, 85],
  [98, 100],
  [184, 67],
];

const imagesFixes = positionsFixes.map(choisirImageFruit);

function dessinerFruitsFixes() {
  for (const [i, [x, y]] of positionsFixes.entries()) {
    dessinerFruit(imagesFixes[i], centerX + x, centerY + y);
  }
}

const fruits_liste = [];
const placementsOccupes = positionsFixes.map(([x, y], i) => ({
  x: centerX + x,
  y: centerY + y,
  demiLargeur: radius_3 * imagesFixes[i].naturalWidth / imagesFixes[i].naturalHeight,
}));

// Le canal alpha du SVG distingue le feuillage des zones transparentes.
const masque = document.createElement("canvas");
masque.width = arbre.naturalWidth;
masque.height = arbre.naturalHeight;
const masqueCtx = masque.getContext("2d");
masqueCtx.drawImage(arbre, 0, 0);
const pixels = masqueCtx.getImageData(0, 0, masque.width, masque.height).data;

function fruitSurArbre(image, x, y) {
  const demiLargeur = radius_3 * image.naturalWidth / image.naturalHeight;
  const gauche = Math.floor((x - demiLargeur - arbreX) / echelle);
  const droite = Math.ceil((x + demiLargeur - arbreX) / echelle);
  const haut = Math.floor((y - radius_3 - arbreY) / echelle);
  const bas = Math.ceil((y + radius_3 - arbreY) / echelle);

  if (gauche < 0 || haut < 0 || droite > masque.width || bas > masque.height) {
    return false;
  }

  for (let ligne = haut; ligne < bas; ligne++) {
    for (let colonne = gauche; colonne < droite; colonne++) {
      const alpha = pixels[(ligne * masque.width + colonne) * 4 + 3];
      if (alpha < 128) {
        return false;
      }
    }
  }
  return true;
}

// La limite évite de bloquer si le feuillage est trop petit à l'écran.
let essais = 0;
while (fruits_liste.length < 50 && essais < 5000) {
  essais++;
  const x = arbreX + Math.random() * masque.width * echelle;
  const y = arbreY + Math.random() * masque.height * echelle;
  const image = choisirImageFruit();
  const demiLargeur = radius_3 * image.naturalWidth / image.naturalHeight;
  const chevauche = placementsOccupes.some((place) =>
    Math.abs(x - place.x) < demiLargeur + place.demiLargeur &&
    Math.abs(y - place.y) < 2 * radius_3
  );

  if (!chevauche && fruitSurArbre(image, x, y)) {
    fruits_liste.push(new fruit(image, x, y));
    placementsOccupes.push({ x, y, demiLargeur });
  }
}
////////////////
let timer = 0;
const dureeSecousse = 0.25;
let tempsSecousse = 0;
run(dansCadre(update))

function update(dt) {
  //timmer pour transition
  const tousActives = fruits_liste.every(fruit => fruit.activator && fruit.y - radius_3 >= hauteurScene)

  if (tousActives) {
    timer += dt
  }

  if (timer >= 1) {
    finish()
    return
  }

  tempsSecousse = Math.max(0, tempsSecousse - dt);
  if (input.isDown() && Number.isFinite(sourisSceneX)) {
    // crée liste temporaire ou mettre fruit dispo
    const disponibles = fruits_liste.filter((fruit) => !fruit.activator);
    if (disponibles.length > 0) {
      sonArbre.play();
      tempsSecousse = dureeSecousse;
    }
    // nombre de fruit qui tombent
    const nombre = 5 + Math.floor(Math.random() * 6);

    for (let i = 0; i < nombre && disponibles.length > 0; i++) {
      const index = Math.floor(Math.random() * disponibles.length);
      disponibles[index].activator = true;
      disponibles.splice(index, 1);
    }
  }
  //////////////
  // redsessinent a chaque frame sinon disparait 
  spring.step(dt);
  const progressionSecousse = tempsSecousse / dureeSecousse;
  const secousse = Math.sin(progressionSecousse * 4 * Math.PI) * progressionSecousse * 16;
  ctx.save();
  ctx.translate(spring.position, 0);
  ctx.save();
  ctx.translate(secousse, 0);
  dessinerBuisson();
  dessinerFruitsFixes();
  ctx.restore();

  for (const unFruit of fruits_liste) {
    if (unFruit.activator) {
      unFruit.y += 1000 * dt;
    }

    if (unFruit.y - radius_3 < hauteurScene) {
      unFruit.draw(unFruit.activator ? 0 : secousse);
    }
  }
  ctx.restore();
}

