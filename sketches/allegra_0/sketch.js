import { createEngine } from "countdown-engine"
import { createSpringSettings, Spring } from "countdown-utils"

const { renderer, input, math, run, finish, audio } = createEngine()
const { ctx, canvas } = renderer

const largeurScene = 3840
const hauteurScene = 2160
const zoomScene = 1.1
let sourisSceneX
let sourisSceneY

function dansCadre(dessiner) {
  return deltaTime => {
    const echelle = zoomScene * Math.max(canvas.width / largeurScene, canvas.height / hauteurScene)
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

const [sonAmbiant, ...sonsBiscuits] = await Promise.all([
  audio.load({
    src: new URL("./son/sonAmbiant.mp3", import.meta.url).href,
    loop: true
  }),
  audio.load(new URL("./son/sonBiscuit_1.mp3", import.meta.url).href),
  audio.load(new URL("./son/sonBiscuit_2.mp3", import.meta.url).href),
  audio.load(new URL("./son/sonBiscuit_3.mp3", import.meta.url).href)
])

const entreeHotdog = new Spring({
  position: -largeurScene - 500,
  target: 0,
  frequency: 1.2,
  halfLife: 0.25
})

const entreeCorn = new Spring({
  position: largeurScene + 500,
  target: 0,
  frequency: 1.2,
  halfLife: 0.25
})

const entreeFruits = new Spring({
  position: -hauteurScene - 500,
  target: 0,
  frequency: 1.2,
  halfLife: 0.25
})

const entreeBiscuits = new Spring({
  position: hauteurScene + 500,
  target: 0,
  frequency: 1.2,
  halfLife: 0.25
})

const entreeCouverts = new Spring({
  position: hauteurScene + 500,
  target: 0,
  frequency: 1.2,
  halfLife: 0.25
})

const amande1 = new Image()
amande1.src = new URL("./SVG/Amande_1.svg", import.meta.url).href

const amande2 = new Image()
amande2.src = new URL("./SVG/Amande_2.svg", import.meta.url).href

const amande3 = new Image()
amande3.src = new URL("./SVG/Amande_3.svg", import.meta.url).href

const amande4 = new Image()
amande4.src = new URL("./SVG/Amande_4.svg", import.meta.url).href

const carre1 = new Image()
carre1.src = new URL("./SVG/Carre_1.svg", import.meta.url).href

const carre2 = new Image()
carre2.src = new URL("./SVG/Carre_2.svg", import.meta.url).href

const carre3 = new Image()
carre3.src = new URL("./SVG/Carre_3.svg", import.meta.url).href

const carre4 = new Image()
carre4.src = new URL("./SVG/Carre_4.svg", import.meta.url).href

const rond1 = new Image()
rond1.src = new URL("./SVG/Rond_1svg.svg", import.meta.url).href

const rond2 = new Image()
rond2.src = new URL("./SVG/Rond_2.svg", import.meta.url).href

const rond3 = new Image()
rond3.src = new URL("./SVG/Rond_3.svg", import.meta.url).href

const rond4 = new Image()
rond4.src = new URL("./SVG/Rond_4.svg", import.meta.url).href

const plate1 = new Image()
plate1.src = new URL("./SVG/plate_1.svg", import.meta.url).href

const plate2 = new Image()
plate2.src = new URL("./SVG/plate_2.svg", import.meta.url).href

const plate3 = new Image()
plate3.src = new URL("./SVG/plate_3.svg", import.meta.url).href

const couteau = new Image()
couteau.src = new URL("./SVG/couteau.svg", import.meta.url).href

const saucisse = new Image()
saucisse.src = new URL("./SVG/saucisse.svg", import.meta.url).href

const fruit1 = new Image()
fruit1.src = new URL("./SVG/fruit_1.svg", import.meta.url).href

const fruit2 = new Image()
fruit2.src = new URL("./SVG/fruit_2.svg", import.meta.url).href

const fruit3 = new Image()
fruit3.src = new URL("./SVG/fruit_3.svg", import.meta.url).href

const fourchette = new Image()
fourchette.src = new URL("./SVG/fourchette.svg", import.meta.url).href

const corn = new Image()
corn.src = new URL("./SVG/corn.svg", import.meta.url).href

//setup grille 
const afficherGrille = false
const lignes = 7
const colonnes = 6
const tailleCase = 150

// bicuits activables
const casesActivables = [
  [1, 2],
  [1, 3],
  [2, 1],
  [2, 4],
  [3, 1],
  [3, 4],
  [4, 1],
  [4, 4],
  [5, 2],
  [5, 3],
]

const amandes = [amande1, amande2, amande3, amande4]
const carres = [carre1, carre2, carre3, carre4]
const ronds = [rond1, rond2, rond3, rond4]
const typesBiscuits = [amandes, carres, ronds]
const biscuits = []
const densite = 1
const decalageMax = 10

for (let ligne = 0; ligne < lignes; ligne++) {
  for (let colonne = 0; colonne < colonnes; colonne++) {
    const activable = casesActivables.some(
      ([l, c]) => l === ligne && c === colonne
    )

    if (!activable && Math.random() >= densite) continue

    biscuits.push({
      ligne,
      colonne,
      activable,
      images: typesBiscuits[Math.floor(Math.random() * typesBiscuits.length)],
      etape: 0,
      decalageX: (Math.random() * 2 - 1) * decalageMax,
      decalageY: (Math.random() * 2 - 1) * decalageMax,
    })
  }
}

///delais pour transitions 
let tempsEntree = 0

const entrees = [
  { ressort: entreeHotdog, delai: 0 },
  { ressort: entreeCorn, delai: 0.2 },
  { ressort: entreeFruits, delai: 0.4 },
  { ressort: entreeBiscuits, delai: 0.6 },
  { ressort: entreeCouverts, delai: 0.8 }
]

let timer = 0
let ambiance

run(dansCadre(update))

function update(deltaTime) {
  ambiance ??= sonAmbiant.play({ volume: 0.2 })

  const tousEcrases = biscuits.every(biscuit =>
    !biscuit.activable || biscuit.etape === biscuit.images.length - 1
  )

  if (tousEcrases) {
    timer += deltaTime
  }

  if (timer >= 1) {
    ambiance.setVolume(0)
    finish()
    return
  }

  tempsEntree += deltaTime

  for (const { ressort, delai } of entrees) {
    if (tempsEntree > delai) {
      ressort.step(Math.min(deltaTime, tempsEntree - delai))
    }
  }

  const x = largeurScene / 2
  const y = hauteurScene / 2
  const decalageHotdog = entreeHotdog.position
  const decalageCorn = entreeCorn.position
  const decalageFruits = entreeFruits.position
  const decalageBiscuits = entreeBiscuits.position
  const decalageCouverts = entreeCouverts.position

  placerSVG(plate1, x - 1600 + decalageHotdog, y - 400, 1.5)
  placerSVG(plate2, x + 500, y - 1200 + decalageFruits, 1.5)
  placerSVG(plate2, x + 1828 + decalageCorn, y + 300, 1.5)
  placerSVG(plate3, x - 250, y + 165 + decalageBiscuits, 1.65)
  placerSVG(couteau, x + 600, y + 200 + decalageCouverts, 1.4)
  placerSVG(fourchette, x - 1100, y + 600 + decalageCouverts, 1.4)
  placerSVG(corn, x + 1728 + decalageCorn, y + 400, 1.5)
  placerSVG(saucisse, x - 1600 + decalageHotdog, y - 370, 1.4)
  placerSVG(fruit1, x + 300, y - 900 + decalageFruits, 5)
  placerSVG(fruit2, x + 500, y - 800 + decalageFruits, 5)
  placerSVG(fruit3, x + 900, y - 900 + decalageFruits, 5)
  //////
  const grilleX = x - 700
  const grilleY = y - 370 + decalageBiscuits

  if (afficherGrille) {
    ctx.strokeStyle = "#777"
    ctx.lineWidth = 1

    for (let ligne = 0; ligne < lignes; ligne++) {
      for (let colonne = 0; colonne < colonnes; colonne++) {
        ctx.strokeRect(
          grilleX + colonne * tailleCase,
          grilleY + ligne * tailleCase,
          tailleCase,
          tailleCase
        )
      }
    }
  }
  const ligneClic = Math.floor((sourisSceneY - grilleY) / tailleCase)
  const colonneClic = Math.floor((sourisSceneX - grilleX) / tailleCase)
  for (const biscuit of biscuits) {
    const centreX = grilleX + (biscuit.colonne + 0.5) * tailleCase
    const centreY = grilleY + (biscuit.ligne + 0.5) * tailleCase

    if (input.isDown()
      && biscuit.activable
      && biscuit.etape < biscuit.images.length - 1
      && biscuit.ligne === ligneClic
      && biscuit.colonne === colonneClic) {
      biscuit.etape = Math.min(biscuit.etape + 1, biscuit.images.length - 1)
      const indexSon = Math.floor(Math.random() * sonsBiscuits.length)
      sonsBiscuits[indexSon].play()
    }
    placerSVG(
      biscuit.images[biscuit.etape],
      centreX + biscuit.decalageX,
      centreY + biscuit.decalageY,
      0.79
    )

  }
  ///////
}

// foncion pur placer les svg avec paramêttres
function placerSVG(image, x, y, scale) {
  const largeur = image.naturalWidth * scale
  const hauteur = image.naturalHeight * scale
  ctx.drawImage(image, x - largeur / 2, y - hauteur / 2, largeur, hauteur)
}
