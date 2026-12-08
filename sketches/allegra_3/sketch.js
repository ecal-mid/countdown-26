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
// run(draw)

const sonCorn1 = await audio.load(new URL("./Son/sonCorn_1.mp3", import.meta.url).href)
const sonCorn2 = await audio.load(new URL("./Son/sonCorn_2.mp3", import.meta.url).href)
const sonsCorn = [sonCorn1, sonCorn2];

const spring = new Spring({
  position: -largeurScene / 2 - 500, // start position
  target: 0,
  frequency: 1.2, // oscillations per second (approximate)
  halfLife: 0.25 // time until amplitude is halved
})

const jaune1 = new Image()
jaune1.src = new URL("./SVG_corn/jaune_1.svg", import.meta.url).href

const jaune2 = new Image()
jaune2.src = new URL("./SVG_corn/jaune_2.svg", import.meta.url).href

const jaune3 = new Image()
jaune3.src = new URL("./SVG_corn/jaune_3.svg", import.meta.url).href

const rose1 = new Image()
rose1.src = new URL("./SVG_corn/rose_1.svg", import.meta.url).href

const rose2 = new Image()
rose2.src = new URL("./SVG_corn/rose_2.svg", import.meta.url).href

const rose3 = new Image()
rose3.src = new URL("./SVG_corn/rose_3.svg", import.meta.url).href

const feuille = new Image()
feuille.src = new URL("./SVG_corn/feuille.svg", import.meta.url).href

const corn = [];

function numero(corn, cherche) {
  const n = corn.indexOf(cherche);
  return n;
}


const jaunes = [jaune1, jaune2, jaune3];
const roses = [rose1, rose2, rose3];


const casesDuDessin = [
  //[4, 1],
  [4, 2],
  [4, 3],
  [4, 3],
  //[4, 4],
  [5, 1],
  [5, 4],
  [6, 3],
  [7, 4],
  [8, 4],
  //[9, 4],
  [9, 3],
  [9, 2],
  //[9, 1],
  [8, 1],

];

const casesAMasquer = [
  [0, 0],
  [0, 1],
  [0, 5],
  [0, 4],
  [1, 0],
  [1, 5],
];

// grid setup
const rows = 20;
const cols = 6;
const cellWidth = 50;
const cellHeight = 50;

const offsetX = (- cols * cellWidth) / 2;
const offsetY = (- rows * cellHeight) / 2;



for (let row = 0; row < rows; row++) {
  for (let col = 0; col < cols; col++) {
    if (casesAMasquer.some(([ligne, colonne]) => ligne === row && colonne === col)) {
      continue;
    }

    const x = col * cellWidth + offsetX;
    const y = row * cellHeight + offsetY;

    corn.push({
      x: x,
      y: y,
      image: tirerImage(jaunes),
      peutChanger: casesDuDessin.some(
        ([ligne, colonne]) => ligne === row && colonne === col
      ),
      activee: false,
    });
  }
}

function tirerImage(liste) {
  const index = Math.floor(Math.random() * liste.length);
  return liste[index];
}

let timer = 0;

// draws every frame
function draw(deltaTime) {
  //timmer pour transition
  const tousActives = corn.every(caseActuelle => !caseActuelle.peutChanger || caseActuelle.activee)

  if (tousActives) {
    timer += deltaTime
  }

  if (timer >= 1) {
    finish()
    return
  }


  spring.step(deltaTime);
  const centerX = largeurScene / 2 + spring.position;
  const centerY = hauteurScene / 2;


  for (const caseActuelle of corn) {

    // input
    const objectCenterX = centerX + caseActuelle.x + cellWidth / 2;
    const objectCenterY = centerY + caseActuelle.y + cellHeight / 2;

    const distanceToMouse = math.dist(sourisSceneX, sourisSceneY, objectCenterX, objectCenterY);
    const sourisDessus = input.hasStarted() && distanceToMouse < 50

    if (sourisDessus && caseActuelle.peutChanger && !caseActuelle.activee) {
      caseActuelle.image = tirerImage(roses);
      caseActuelle.activee = true;
      tirerImage(sonsCorn).play({ volume: 0.4 });
    }

    // drawing
    placerSVG(caseActuelle.image, objectCenterX, objectCenterY, 1);

  }
  placerSVG(feuille, centerX + 35, centerY + 200, 1)
}

// foncion pur placer les svg avec paramêttres
function placerSVG(image, x, y, scale) {
  if (!image.complete || image.naturalWidth === 0) return;

  const largeur = image.naturalWidth * scale
  const hauteur = image.naturalHeight * scale
  ctx.drawImage(image, x - largeur / 2, y - hauteur / 2, largeur, hauteur)
}

run(dansCadre(draw));
