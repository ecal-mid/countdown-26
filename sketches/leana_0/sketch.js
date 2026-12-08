import { createEngine } from "countdown-engine"
import { Spring } from "countdown-utils"

const { renderer, input, math, run, finish, } = createEngine()
// LE CANVAS ///////////////////////////////////

const canvas = document.querySelector("canvas")
const ctx = canvas.getContext("2d")

// Calque de la trace
const calque = document.createElement("canvas")
calque.width = 0
calque.height = 0
const cctx = calque.getContext("2d")
const facteurCalqueTrace = 2
let origineTraceX = 0
let origineTraceY = 0

// LA NETTETÉ ///////////////////////////////////

const ratio = window.devicePixelRatio || 1
let largeurEcran = window.innerWidth
let hauteurEcran = window.innerHeight

// IMAGE DU SAVON ///////////////////////////////

const savonImage = new Image()
savonImage.src = new URL("./savon_wiggle_1.svg", import.meta.url).href

// Le décor est séparé en fond, eau et avant-plan (sans le papier toilette)
const fondImage = new Image()
fondImage.src = new URL("./salle_de_bain_fond.svg", import.meta.url).href

const eauImage = new Image()
eauImage.src = new URL("./salle_de_bain_eau.svg", import.meta.url).href

const salleDeBainImage = new Image()
salleDeBainImage.src = new URL("./salle_de_bain_decor.svg", import.meta.url).href

const imageApresCrash = new Image()
imageApresCrash.src = new URL("./salle de bain en desous desouus.svg", import.meta.url).href
const zoomImageFin = 1.2     // 1 = remplit juste l'écran
const decalageImageFinX = 0  // 0.02 = 2 % vers la droite
const decalageImageFinY = 0  // 0.02 = 2 % vers le bas

// Le papier toilette seul (même viewBox que le décor), dessiné et animé en code
const urlPQ = new URL("./salle_de_bain_pq.svg", import.meta.url).href

function creeSon(fichier) {
  const son = new Audio(new URL(`./${fichier}`, import.meta.url).href)
  son.preload = "auto"
  return son
}

const sonsRebond = [
  creeSon("crack.mp3"),
  creeSon("crack3.mp3")
]
const sonSortiePQ = creeSon("glass bre.mp3")
const sonPQ = creeSon("sonpq.mp3")
const sonBain = creeSon("bain.mp3")
const sonEau = creeSon("water .mp3")
const sonCrash = creeSon("car crash.mp3")
const sonCri = creeSon("scream.mp3")
const sonKid = creeSon("kid-2.mp3")
sonEau.loop = true
const contexteAudio = new AudioContext()
const sourceSonEau = contexteAudio.createMediaElementSource(sonEau)
const gainSonEau = contexteAudio.createGain()
gainSonEau.gain.value = 1.6
sourceSonEau.connect(gainSonEau)
gainSonEau.connect(contexteAudio.destination)
contexteAudio.createMediaElementSource(sonCrash).connect(contexteAudio.destination)
contexteAudio.createMediaElementSource(sonCri).connect(contexteAudio.destination)
contexteAudio.createMediaElementSource(sonKid).connect(contexteAudio.destination)
let sonBainDemarre = false
let sonEauDemarre = false
let sceneApresCrash = false
let debutFonduApresCrash = 0
const dureeFonduApresCrash = 350
const sketchDansSequence = window.self !== window.top
let blancSequence = 1
let cibleBlancSequence = sketchDansSequence ? 1 : 0
let imageApresCrashTerminee = false
let attenteApresKidTerminee = false
let finishEnvoye = false
const delaiAvantSonKid = 500
const delaiApresSonKid = 2500
const delaiApresLancementCrashAvantCri = 1000

if (sketchDansSequence) {
  window.addEventListener("message", (event) => {
    if (event.source === window.parent && event.data === "started") {
      cibleBlancSequence = 0
    }
  })
}

sonKid.addEventListener("ended", () => {
  setTimeout(() => {
    attenteApresKidTerminee = true
    if (imageApresCrashTerminee) requestAnimationFrame(animation)
  }, delaiApresSonKid)
}, { once: true })

function joueSon(son, enCasErreur = null) {
  if (!son.paused || son.ended) son.currentTime = 0
  son.play().catch(erreur => {
    console.error(`Impossible de lire le son ${son.src}`, erreur)
    if (enCasErreur) enCasErreur()
  })
}

function joueSonRebond() {
  const son = sonsRebond[Math.floor(Math.random() * sonsRebond.length)]
  joueSon(son)
}

function joueSonVerreBrise() {
  setTimeout(() => joueSon(sonSortiePQ), delaiVerreBrise)
}

function demarreSonEau() {
  if (sonEauDemarre) return
  sonEauDemarre = true
  joueSon(sonEau)
}

sonBain.addEventListener("ended", demarreSonEau, { once: true })
sonCri.addEventListener("ended", demarreSceneApresCrash, { once: true })

function demarreSceneApresCrash() {
  if (sceneApresCrash) return
  fondNoir = false
  sceneApresCrash = true
  debutFonduApresCrash = performance.now()
  setTimeout(() => joueSon(sonKid), delaiAvantSonKid)
}

// LE CADRAGE (la caméra) //////////////////////////
// x et y = le point du dessin qui est au CENTRE de l'écran
// (en unités du SVG : le dessin fait 929.81 x 591.23)
// zoom 1 = le dessin remplit l'écran, 2 = deux fois plus près, etc.

const largeurDessin = 929.81
const hauteurDessin = 591.23
const ligneCarrelageY = 353.17 // bord inférieur des carreaux dans le SVG

// Contours du bain et des toilettes, en unités du SVG
const contourBaignoire = [
  [459.5, 302.5],
  [461.5, 322.1],
  [466, 341.4],
  [474.4, 359.5],
  [486.3, 375.5],
  [501.9, 387.7],
  [520.3, 394.6],
  [540.1, 395.7],
  [560, 397],
  [599.5, 395.9],
  [639.3, 396.7],
  [679.1, 395.8],
  [718.6, 396.5],
  [756.6, 387.2],
  [772, 374.9],
  [782.8, 358.3],
  [791.7, 340.6],
  [795.6, 321],
  [796.8, 302.6],
  [776.9, 302.4],
  [757.1, 303.1],
  [737.4, 303],
  [717.5, 302.6],
  [697.6, 302.1],
  [677.8, 303.4],
  [657.8, 302.7],
  [638, 303],
  [618.3, 302],
  [598.5, 303],
  [578.5, 303.4],
  [558.7, 302.2],
  [538.8, 302.9],
  [518.9, 302.1],
  [499.2, 303.9],
  [479.4, 302.3],
  [459.5, 302.5]
]

const contourReservoir = [
  [131.6, 191.8], [131.5, 210], [130.9, 230], [132.1, 250.5],
  [132.4, 260.4], [136, 266.3], [145.7, 268.1], [175.1, 267.2],
  [204.5, 267.6], [214.3, 267], [219.8, 262], [218.1, 252.3],
  [218.5, 232.8], [219.4, 213.2], [218.9, 193.5], [209.9, 192],
  [180.6, 191.8], [151.2, 193.1], [131.6, 191.8]
]

const contourCouvercle = [
  [118.9, 179.1], [138.1, 180.6], [157.2, 178.9], [176.4, 179.6],
  [195.8, 179.4], [215.1, 180], [231.6, 182.3], [230.3, 191.9],
  [211.4, 192], [192.1, 193.5], [172.9, 192.3], [153.6, 193.1],
  [134.3, 191.8], [119.1, 192.5], [118.9, 179.1]
]

const contourAbattant = [
  [106.5, 270.1], [111.2, 262.7], [120.8, 261.7], [140.2, 261.2],
  [159.6, 261], [178.7, 260.6], [198, 261.5], [217.5, 261.4],
  [236.8, 261], [244, 267.2], [243.4, 275.9], [235.4, 281.4],
  [216.2, 282.1], [196.9, 281.8], [177.7, 283.2], [158.3, 281.7],
  [138.9, 282.1], [119.5, 282.3], [110.7, 278.5], [106.5, 270.1]
]

const contourCuvette = [
  [117.5, 279.6], [118.4, 299.5], [122.6, 318.8], [130.5, 336.9],
  [144.1, 351.2], [153.2, 354.1], [173, 353.8], [192.9, 353.4],
  [210.5, 347.3], [223.3, 332.5], [229.4, 313.5], [232.8, 304.2],
  [233.1, 284.3], [216.7, 279.8], [196.8, 280.1], [177, 281.1],
  [157.2, 279.7], [137.3, 280.4], [117.5, 279.6]
]

const contourPiedToilette = [
  [148.3, 353.2], [146.2, 372.9], [143.4, 392.6], [143.6, 402.5],
  [148.1, 407.1], [167.9, 407.6], [187.6, 406.5], [206.7, 406.2],
  [207.3, 396.3], [205.6, 376.6], [203.3, 356.9], [197.8, 352.4],
  [177.9, 353.5], [158.2, 352.3], [148.3, 353.2]
]

const contoursToilette = [
  contourReservoir,
  contourCouvercle,
  contourAbattant,
  contourCuvette,
  contourPiedToilette
]

const cadrageDepart = { x: 200, y: 495, zoom: 2.2 }   // zone violette : le savon reste au centre
const cadrageFin    = { x: 508, y: 330, zoom: 1.1 }   // dézoom final après le dernier clic

function cadrageIntermediaire(p) {
  return {
    x: cadrageDepart.x + (cadrageFin.x - cadrageDepart.x) * p,
    y: cadrageDepart.y + (cadrageFin.y - cadrageDepart.y) * p,
    zoom: cadrageDepart.zoom * Math.pow(cadrageFin.zoom / cadrageDepart.zoom, p)
  }
}

const cadragePQ = cadrageIntermediaire(0.25)
const cadrageEau = cadrageIntermediaire(0.65)
const cadragePremierClic = cadrageIntermediaire(0.82)
const cadrageDeuxiemeClic = cadrageFin

// L'EAU //////////////////////////////////////////

const dureeArriveeEau = 2200
const delaiAvantDezoom = 250
const eauMinX = 323
const margeEau = 20

// LE PAPIER TOILETTE /////////////////////////////

const rayonPQ = 120             // seuls les morceaux à cette distance du savon arrivent
const dureeArriveePQ = 1500     // ms pour rouler jusqu'à sa place
const delaiApresSortiePQ = 1000 // ms après que le savon a quitté l'écran
const retardEntreMorceaux = 100 // ms entre deux morceaux
const forceSerpent = 18         // hauteur des vagues
const longueurSerpent = 90      // distance entre deux vagues
const nombreDeVagues = 3        // combien de fois il ondule en arrivant
const montrerLesAutres = false  // true = les autres apparaissent pendant le dézoom
const delaiDezoom = 1300        // délai avant les deux dézooms au clic
const dureeDezoom = 2400        // ms du dézoom
const dureeDezoomEau = 1500

// LES RÉGLAGES //////////////////////////////////

const tailleDuSavon = 0.14
const forceDeGlisse = 24
const multiplicateurGlisseNormale = 1.3
const frottement = 0.990
const vitesseDeSortie = forceDeGlisse * 2

const tempsDehors = 1000
const delaiVerreBrise = 220
const delaiSortieBloquee = 1500

const couleurTrace = "#4a9cf4"
const opaciteTrace = 0.12

const usureParClic = 0.98
const forceEcrasement = 0.4

// RÉGLAGES DU WIGGLE ////////////////////////////

const largeurTrace = 0.65
const forceWiggle = 0.12

// CE QUI CHANGE //////////////////////////////////

let savonX = window.innerWidth / 2
let savonY = window.innerHeight / 2

let vitesseX = 0
let vitesseY = 0
let dernierTempsAnimation = null

let nombreDeClics = 0
let derniereDirectionVerticale = null
let phaseSavon = "avantPQ"
let clicsAvantPQ = 0
let clicsApresPQ = 0
let clicsApresEau = 0
let clicsApresFin = 0

let echelle = 1
let rotation = 0

let ecrasX = 1
let ecrasY = 1

let ressortX = 0
let ressortY = 0

let dehors = false
let debutSortieEnCours = null
let directionSortieAutorisee = 0
let directionSortie = 0
let actionSortieAutorisee = null
let actionPendantPause = null
let fondNoir = false

// Pause hors de l'écran
let finPause = 0
let retourX = 0
let retourY = 0

// Contour du savon
let contour = []
let distanceTrace = 0

// L'eau et les dézooms
let eauDebut = null
let eauDepartX = 0
let debutDezoomPQ = null
let debutDezoomEau = null
let dezoomsClicSavon = []

// Le PQ
let formesPQ = []        // les tracés du PQ, déjà découpés en points
let debutPQ = null       // null = pas encore lancé
let pqProgramme = false
let finAnimationPQ = null

// TAILLE DU SAVON ///////////////////////////////

function largeurSavon() {
  return largeurEcran * tailleDuSavon * echelle
}

function hauteurSavon() {
  return largeurSavon() * 980 / 1230
}

// CONTOUR DU DESSIN //////////////////////////////

function trouveContour() {

  const test = document.createElement("canvas")
  test.width = 246
  test.height = 196

  const tctx = test.getContext("2d")
  tctx.drawImage(savonImage, 0, 0, test.width, test.height)

  const pixels = tctx.getImageData(0, 0, test.width, test.height).data

  for (let y = 0; y < test.height; y++) {

    let premier = null
    let dernier = null

    for (let x = 0; x < test.width; x++) {

      if (pixels[(y * test.width + x) * 4 + 3] > 20) {

        if (premier === null) premier = x
        dernier = x

      }
    }

    if (premier !== null) {

      for (const py of [y, y + 1]) {

        contour.push({
          x: premier / test.width - 0.5,
          y: py / test.height - 0.5
        })

        contour.push({
          x: (dernier + 1) / test.width - 0.5,
          y: py / test.height - 0.5
        })

      }
    }
  }
}

// DISTANCE ENTRE LE CENTRE ET LES BORDS /////////

function bordsSavon(l, h) {

  const cos = Math.cos(rotation)
  const sin = Math.sin(rotation)

  let minX = 0
  let maxX = 0
  let minY = 0
  let maxY = 0

  for (const p of contour) {

    const x = (p.x * l * cos - p.y * h * sin) * ecrasX
    const y = (p.x * l * sin + p.y * h * cos) * ecrasY

    minX = Math.min(minX, x)
    maxX = Math.max(maxX, x)
    minY = Math.min(minY, y)
    maxY = Math.max(maxY, y)

  }

  return {
    gauche: -minX,
    droite: maxX,
    haut: -minY,
    bas: maxY
  }
}

// LE PAPIER TOILETTE : LECTURE DU SVG ////////////

// Transforme le "d" d'un tracé SVG en listes de points
function lisTrace(d) {

  const morceaux = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g)

  const sousTraces = []
  let courant = null

  let x = 0
  let y = 0
  let debutX = 0
  let debutY = 0
  let dernierControleX = 0
  let dernierControleY = 0
  let derniereCommande = ""

  let i = 0
  let commande = ""

  const nombre = () => parseFloat(morceaux[i++])
  const estNombre = () => i < morceaux.length && !/^[a-zA-Z]$/.test(morceaux[i])

  const ajoute = (px, py) => {
    x = px
    y = py
    courant.points.push(x, y)
  }

  const nouveau = (px, py) => {
    courant = { points: [], ferme: false }
    sousTraces.push(courant)
    debutX = px
    debutY = py
    ajoute(px, py)
  }

  const courbe = (x1, y1, x2, y2, x3, y3) => {

    const x0 = x
    const y0 = y

    for (let k = 1; k <= 6; k++) {

      const t = k / 6
      const u = 1 - t

      ajoute(
        u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
        u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3
      )
    }

    dernierControleX = x2
    dernierControleY = y2
  }

  while (i < morceaux.length) {

    if (/^[a-zA-Z]$/.test(morceaux[i])) commande = morceaux[i++]

    const relatif = commande === commande.toLowerCase()
    let c = commande.toUpperCase()

    if (c === "Z") {

      if (courant) courant.ferme = true
      x = debutX
      y = debutY
      derniereCommande = c
      continue
    }

    do {

      if (c === "M") {

        const px = nombre() + (relatif ? x : 0)
        const py = nombre() + (relatif ? y : 0)
        nouveau(px, py)

        // les paires suivantes d'un M sont des L
        c = "L"
        commande = relatif ? "l" : "L"

      } else if (c === "L") {

        ajoute(nombre() + (relatif ? x : 0), nombre() + (relatif ? y : 0))

      } else if (c === "H") {

        ajoute(nombre() + (relatif ? x : 0), y)

      } else if (c === "V") {

        ajoute(x, nombre() + (relatif ? y : 0))

      } else if (c === "C") {

        const ox = relatif ? x : 0
        const oy = relatif ? y : 0

        courbe(
          nombre() + ox, nombre() + oy,
          nombre() + ox, nombre() + oy,
          nombre() + ox, nombre() + oy
        )

      } else if (c === "S") {

        const ox = relatif ? x : 0
        const oy = relatif ? y : 0

        const refleteX = (derniereCommande === "C" || derniereCommande === "S")
          ? 2 * x - dernierControleX : x
        const refleteY = (derniereCommande === "C" || derniereCommande === "S")
          ? 2 * y - dernierControleY : y

        courbe(
          refleteX, refleteY,
          nombre() + ox, nombre() + oy,
          nombre() + ox, nombre() + oy
        )

      } else {

        // commande inconnue : on saute ses nombres
        while (estNombre()) i++
      }

      derniereCommande = c

    } while (estNombre())
  }

  return sousTraces
}

async function chargePQ() {

  const texte = await (await fetch(urlPQ)).text()
  const svg = new DOMParser().parseFromString(texte, "image/svg+xml")

  for (const chemin of svg.querySelectorAll("path")) {

    const classe = chemin.getAttribute("class") || ""

    for (const t of lisTrace(chemin.getAttribute("d"))) {

      formesPQ.push({
        // cls-16 = surface blanche, cls-2 = trait noir (pointillés, contours)
        remplissage: classe === "cls-16",
        points: Float32Array.from(t.points),
        ferme: t.ferme
      })
    }
  }
}

// LE PAPIER TOILETTE : PRÉPARATION ////////////////

// Ajoute des points sur les longues lignes droites pour qu'elles puissent onduler
function densifie(pts, ferme) {

  const res = []
  const n = pts.length / 2
  const dernier = ferme ? n : n - 1

  for (let i = 0; i < dernier; i++) {

    const j = (i + 1) % n
    const x1 = pts[i * 2]
    const y1 = pts[i * 2 + 1]
    const x2 = pts[j * 2]
    const y2 = pts[j * 2 + 1]
    const etapes = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 5))

    for (let k = 0; k < etapes; k++) {
      res.push(x1 + (x2 - x1) * k / etapes, y1 + (y2 - y1) * k / etapes)
    }
  }

  const fin = ferme ? 0 : n - 1
  res.push(pts[fin * 2], pts[fin * 2 + 1])

  return Float32Array.from(res)
}

// Le rectangle qui entoure un tracé
function boite(pts) {

  const b = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity }

  for (let k = 0; k < pts.length; k += 2) {
    b.minX = Math.min(b.minX, pts[k])
    b.maxX = Math.max(b.maxX, pts[k])
    b.minY = Math.min(b.minY, pts[k + 1])
    b.maxY = Math.max(b.maxY, pts[k + 1])
  }

  return b
}

// Regroupe les tracés qui se touchent (le blanc reste avec son contour noir)
function fabriqueGroupes() {

  const boites = formesPQ.map(f => boite(f.points))
  const parent = formesPQ.map((_, i) => i)

  const racine = i => {
    while (parent[i] !== i) i = parent[i]
    return i
  }

  for (let i = 0; i < boites.length; i++) {
    for (let j = i + 1; j < boites.length; j++) {

      const a = boites[i]
      const b = boites[j]

      if (
        a.minX <= b.maxX + 2 && b.minX <= a.maxX + 2 &&
        a.minY <= b.maxY + 2 && b.minY <= a.maxY + 2
      ) parent[racine(i)] = racine(j)
    }
  }

  const groupes = new Map()

  formesPQ.forEach((forme, i) => {

    const r = racine(i)

    if (!groupes.has(r)) groupes.set(r, { boites: [] })

    groupes.get(r).boites.push(boites[i])
    forme.groupe = groupes.get(r)
    forme.points = densifie(forme.points, forme.ferme)
  })

  return [...groupes.values()]
}

// L'EAU : ARRIVÉE ET CADRAGE //////////////////////

function lanceEau(maintenant = performance.now()) {

  if (eauDebut !== null) return

  const e = echelleDecor(cadrageDepart)
  const vueDroite = cadrageDepart.x + largeurEcran / 2 / e

  eauDepartX = vueDroite - eauMinX + margeEau
  eauDebut = maintenant
  debutDezoomEau = maintenant + dureeArriveeEau + delaiAvantDezoom
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3)
}

function dessineEau(cam, maintenant) {

  if (eauDebut === null) return

  const p = limite((maintenant - eauDebut) / dureeArriveeEau)
  const decalage = eauDepartX * (1 - easeOutCubic(p))
  const e = echelleDecor(cam)

  ctx.drawImage(
    eauImage,
    largeurEcran / 2 - cam.x * e + decalage * e,
    hauteurEcran / 2 - cam.y * e,
    largeurDessin * e,
    hauteurDessin * e
  )
}

// LE PAPIER TOILETTE : ANIMATION //////////////////

function lancePQ(positionSortie = { x: savonX, y: savonY }) {

  if (debutPQ !== null || formesPQ.length === 0) return

  const camSavon = cadrageDepart
  const eSavon = echelleDecor(camSavon)

  // Position du savon dans le dessin
  const sx = camSavon.x + (positionSortie.x - largeurEcran / 2) / eSavon
  const sy = camSavon.y + (positionSortie.y - hauteurEcran / 2) / eSavon

  const cam = cadrageActuel(performance.now())
  const e = echelleDecor(cam)
  const vueGauche = cam.x - largeurEcran / 2 / e
  const vueDroite = cam.x + largeurEcran / 2 / e

  const groupes = fabriqueGroupes()

  for (const g of groupes) {

    g.minX = Math.min(...g.boites.map(b => b.minX))
    g.maxX = Math.max(...g.boites.map(b => b.maxX))

    g.distance = Math.min(...g.boites.map(b => Math.hypot(
      Math.max(b.minX - sx, 0, sx - b.maxX),
      Math.max(b.minY - sy, 0, sy - b.maxY)
    )))
  }

  groupes.sort((a, b) => a.distance - b.distance)

  let proches = groupes.filter(g => g.distance <= rayonPQ)
  if (proches.length === 0) proches = [groupes[0]]

  proches.forEach((g, rang) => {
    g.proche = true
    g.retard = rang * retardEntreMorceaux
  })

  // La moitié gauche arrive de la gauche, l'autre de la droite
  const deGaucheADroite = [...proches].sort(
    (a, b) => (a.minX + a.maxX) - (b.minX + b.maxX)
  )

  deGaucheADroite.forEach((g, i) => {
    g.cote = i < deGaucheADroite.length / 2 ? -1 : 1
    g.departX = g.cote < 0
      ? vueGauche - g.maxX - 30
      : vueDroite - g.minX + 30
  })

  debutPQ = performance.now()
  joueSon(sonPQ)
  const dernierRetardPQ = Math.max(0, ...proches.map(g => g.retard))
  finAnimationPQ = debutPQ + dernierRetardPQ + dureeArriveePQ
}

function programmePQ() {

  if (pqProgramme || debutPQ !== null) return

  pqProgramme = true
  const positionSortie = { x: savonX, y: savonY }

  setTimeout(() => lancePQ(positionSortie), delaiApresSortiePQ)
}

function easeInOut(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

function limite(v) {
  return Math.max(0, Math.min(1, v))
}

// Position de la caméra à cet instant
function cadrageActuel(maintenant) {

  const etapes = [
    { debut: debutDezoomPQ, cadrage: cadragePQ, duree: dureeDezoom },
    { debut: debutDezoomEau, cadrage: cadrageEau, duree: dureeDezoomEau },
    { debut: dezoomsClicSavon[0] ?? null, cadrage: cadragePremierClic, duree: dureeDezoom },
    { debut: dezoomsClicSavon[1] ?? null, cadrage: cadrageDeuxiemeClic, duree: dureeDezoom }
  ]

  let cadrage = cadrageDepart
  let finEtapePrecedente = null

  for (const etape of etapes) {

    if (etape.debut === null) continue

    const debutEtape = finEtapePrecedente === null
      ? etape.debut
      : Math.max(etape.debut, finEtapePrecedente)

    if (maintenant < debutEtape) return cadrage

    const p = easeInOut(limite((maintenant - debutEtape) / etape.duree))
    cadrage = interpoleCadrage(cadrage, etape.cadrage, p)

    if (p < 1) return cadrage

    finEtapePrecedente = debutEtape + etape.duree
  }

  return cadrage
}

function interpoleCadrage(depart, arrivee, p) {
  return {
    x: depart.x + (arrivee.x - depart.x) * p,
    y: depart.y + (arrivee.y - depart.y) * p,
    zoom: depart.zoom * Math.pow(arrivee.zoom / depart.zoom, p)
  }
}

function dessineCouche(image, cam) {

  const e = echelleDecor(cam)

  ctx.drawImage(
    image,
    largeurEcran / 2 - cam.x * e,
    hauteurEcran / 2 - cam.y * e,
    largeurDessin * e,
    hauteurDessin * e
  )
}

function dessineDecor(cam, maintenant) {
  dessineCouche(fondImage, cam)
  dessineEau(cam, maintenant)
  dessineCouche(salleDeBainImage, cam)
}

function echelleDecor(cam) {

  // Le dessin couvre toujours tout l'écran au zoom 1
  return Math.max(
    largeurEcran / largeurDessin,
    hauteurEcran / hauteurDessin
  ) * cam.zoom
}

function niveauCarrelageSavon() {
  return hauteurEcran / 2 +
    (ligneCarrelageY - cadrageDepart.y) * echelleDecor(cadrageDepart)
}

function transformationCamera(cam) {

  const echelleActuelle = echelleDecor(cam)
  const echelleDepart = echelleDecor(cadrageDepart)
  const zoom = echelleActuelle / echelleDepart

  return {
    zoom,
    x: largeurEcran / 2 +
      (cadrageDepart.x - cam.x) * echelleActuelle -
      largeurEcran / 2 * zoom,
    y: hauteurEcran / 2 +
      (cadrageDepart.y - cam.y) * echelleActuelle -
      hauteurEcran / 2 * zoom
  }
}

function limitesCamera(transformation) {

  return {
    gauche: -transformation.x / transformation.zoom,
    droite: (largeurEcran - transformation.x) / transformation.zoom,
    haut: -transformation.y / transformation.zoom,
    bas: (hauteurEcran - transformation.y) / transformation.zoom
  }
}

function dessinePQ(cam, maintenant) {

  if (debutPQ === null) return

  const age = maintenant - debutPQ
  const e = echelleDecor(cam)

  const centreX = largeurEcran / 2 - cam.x * e
  const centreY = hauteurEcran / 2 - cam.y * e

  ctx.lineCap = "round"
  ctx.lineJoin = "round"
  ctx.lineWidth = 1.8 * e
  ctx.fillStyle = "white"
  ctx.strokeStyle = "#111"

  for (const forme of formesPQ) {

    const g = forme.groupe
    let decalageX = 0
    let amp = 0
    let phase = 0
    let alpha = 1

    if (g.proche) {

      const p = limite((age - g.retard) / dureeArriveePQ)
      const reste = 1 - p

      decalageX = g.departX * reste * reste * reste   // il freine en arrivant
      amp = forceSerpent * reste                      // 0 à la fin : il s'arrête
      phase = p * nombreDeVagues * Math.PI * 2 * g.cote

    } else {

      if (!montrerLesAutres) continue
      alpha = limite((age - delaiDezoom) / dureeDezoom)
    }

    ctx.globalAlpha = alpha
    ctx.beginPath()

    const pts = forme.points

    for (let k = 0; k < pts.length; k += 2) {

      const x = pts[k] + decalageX
      const y = pts[k + 1] + amp * Math.sin(x / longueurSerpent * Math.PI * 2 + phase)

      if (k === 0) ctx.moveTo(centreX + x * e, centreY + y * e)
      else ctx.lineTo(centreX + x * e, centreY + y * e)
    }

    if (forme.ferme) ctx.closePath()

    if (forme.remplissage) ctx.fill()
    else ctx.stroke()
  }

  ctx.globalAlpha = 1
}

// LE CLIC ///////////////////////////////////////

function actualisePhaseSavon(maintenant) {

  if (
    phaseSavon === "attentePQ" &&
    finAnimationPQ !== null &&
    maintenant >= finAnimationPQ
  ) {
    phaseSavon = "apresPQ"
    debutDezoomPQ = finAnimationPQ + delaiAvantDezoom
  }

  if (
    phaseSavon === "attenteEau" &&
    eauDebut !== null &&
    maintenant >= eauDebut + dureeArriveeEau
  ) {
    phaseSavon = "apresEau"
  }

  if (phaseSavon === "attenteFin" && dezoomsClicSavon.length === 2) {
    const cadrage = cadrageActuel(maintenant)

    if (
      Math.abs(cadrage.x - cadrageFin.x) < 0.001 &&
      Math.abs(cadrage.y - cadrageFin.y) < 0.001 &&
      Math.abs(cadrage.zoom - cadrageFin.zoom) < 0.001
    ) {
      phaseSavon = "fini"
    }
  }
}

function clic(e) {

  const maintenant = performance.now()
  actualisePhaseSavon(maintenant)
  const phaseAvantClic = phaseSavon

  if (
    phaseSavon === "sortiePQ" ||
    phaseSavon === "attentePQ" ||
    phaseSavon === "sortieEau" ||
    phaseSavon === "attenteEau" ||
    phaseSavon === "attenteFin" ||
    phaseSavon === "sortieFinale"
  ) return

  const cam = cadrageActuel(maintenant)
  const transformation = transformationCamera(cam)
  const clicX = (e.clientX - transformation.x) / transformation.zoom
  const clicY = (e.clientY - transformation.y) / transformation.zoom
  const dx = savonX - clicX
  const dy = savonY - clicY

  if (
    Math.abs(dx) > Math.max(largeurSavon() / 2, 40) ||
    Math.abs(dy) > Math.max(hauteurSavon() / 2, 40)
  ) return

  nombreDeClics = Math.min(nombreDeClics + 1, 10)

  rotation = 0
  const directionsVerticales = [-1, 0, 1].filter(
    direction => direction !== derniereDirectionVerticale
  )
  const directionVerticale =
    directionsVerticales[Math.floor(Math.random() * directionsVerticales.length)]
  derniereDirectionVerticale = directionVerticale

  if (phaseSavon === "avantPQ") {

    clicsAvantPQ++

    if (clicsAvantPQ === 2) {
      phaseSavon = "sortiePQ"
      debutSortieEnCours = maintenant
      directionSortieAutorisee = -1
      actionSortieAutorisee = "pq"
      vitesseX = -forceDeGlisse * 0.7
      vitesseY = 0
      finPause = 0
      return
    }

  } else if (phaseSavon === "apresPQ") {

    clicsApresPQ++

    if (clicsApresPQ === 2) {
      contexteAudio.resume().catch(erreur => {
        console.error("Impossible d'activer le son de l'eau", erreur)
      })
      phaseSavon = "sortieEau"
      debutSortieEnCours = maintenant
      directionSortieAutorisee = 1
      actionSortieAutorisee = "eau"
      vitesseX = forceDeGlisse * 0.7
      vitesseY = 0
      finPause = 0
      return
    }

  } else if (phaseSavon === "apresEau") {

    clicsApresEau++

    if (clicsApresEau <= 2) {
      dezoomsClicSavon.push(maintenant + delaiDezoom)
    }

    if (clicsApresEau === 2) {
      phaseSavon = "attenteFin"
      directionSortieAutorisee = 0
      actionSortieAutorisee = null
    }

  } else if (phaseSavon === "fini") {

    clicsApresFin++

    if (clicsApresFin === 2) {
      phaseSavon = "sortieFinale"
      debutSortieEnCours = maintenant
      directionSortieAutorisee = 1
      actionSortieAutorisee = null
      vitesseX = vitesseDeSortie
      vitesseY = 0
      ecrasX = 1
      ecrasY = 1
      ressortX = 0
      ressortY = 0
      finPause = 0
      return
    }
  }

  const multiplicateurVitesse =
    phaseAvantClic === "fini" ? 1 : multiplicateurGlisseNormale
  const directionVerticaleVariable = directionVerticale === 0
    ? (Math.random() < 0.5 ? -1 : 1) * 0.45
    : directionVerticale * (0.85 + Math.random() * 0.3)

  vitesseX = forceDeGlisse * 0.7 * multiplicateurVitesse
  vitesseY =
    directionVerticaleVariable *
    forceDeGlisse *
    0.8 *
    multiplicateurVitesse

  finPause = 0
}

// TAILLE DE L'ÉCRAN //////////////////////////////

function ajusteLaTaille() {

  largeurEcran = window.innerWidth
  hauteurEcran = window.innerHeight

  canvas.width = largeurEcran * ratio
  canvas.height = hauteurEcran * ratio

  canvas.style.width = largeurEcran + "px"
  canvas.style.height = hauteurEcran + "px"
  canvas.style.backgroundColor = "white"

  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.imageSmoothingQuality = "high"

  if (calque.width === 0 || calque.height === 0) {
    origineTraceX = largeurEcran * 0.5
    origineTraceY = hauteurEcran * 0.75
    calque.width = largeurEcran * facteurCalqueTrace * ratio
    calque.height = hauteurEcran * facteurCalqueTrace * ratio
  }

  cctx.setTransform(
    ratio,
    0,
    0,
    ratio,
    origineTraceX * ratio,
    origineTraceY * ratio
  )
}

function assurePlaceTrace(x1, y1, x2, y2, marge) {

  const minX = Math.min(x1, x2) - marge
  const maxX = Math.max(x1, x2) + marge
  const minY = Math.min(y1, y2) - marge
  const maxY = Math.max(y1, y2) + marge
  const bordGauche = -origineTraceX
  const bordDroit = calque.width / ratio - origineTraceX
  const bordHaut = -origineTraceY
  const bordBas = calque.height / ratio - origineTraceY
  const reserve = Math.max(256, Math.min(largeurEcran, hauteurEcran))
  const ajouteGauche = minX < bordGauche + 1
    ? Math.ceil(bordGauche + 1 - minX + reserve)
    : 0
  const ajouteDroite = maxX > bordDroit - 1
    ? Math.ceil(maxX - bordDroit + 1 + reserve)
    : 0
  const ajouteHaut = minY < bordHaut + 1
    ? Math.ceil(bordHaut + 1 - minY + reserve)
    : 0
  const ajouteBas = maxY > bordBas - 1
    ? Math.ceil(maxY - bordBas + 1 + reserve)
    : 0

  if (!(ajouteGauche || ajouteDroite || ajouteHaut || ajouteBas)) return

  const copie = document.createElement("canvas")
  copie.width = calque.width
  copie.height = calque.height
  copie.getContext("2d").drawImage(calque, 0, 0)

  calque.width += (ajouteGauche + ajouteDroite) * ratio
  calque.height += (ajouteHaut + ajouteBas) * ratio

  cctx.setTransform(1, 0, 0, 1, 0, 0)
  cctx.drawImage(copie, ajouteGauche * ratio, ajouteHaut * ratio)

  origineTraceX += ajouteGauche
  origineTraceY += ajouteHaut

  cctx.setTransform(
    ratio,
    0,
    0,
    ratio,
    origineTraceX * ratio,
    origineTraceY * ratio
  )
}

// TRACE BLEUE À BORDS ONDULÉS ///////////////////

function dessineTrace(x1, y1, x2, y2, l, zoom) {

  const dx = x2 - x1
  const dy = y2 - y1
  const distance = Math.hypot(dx, dy)

  if (distance < 0.01) return

  assurePlaceTrace(x1, y1, x2, y2, l * 0.5 + 2)

  // Direction perpendiculaire au mouvement
  const nx = -dy / distance
  const ny = dx / distance

  const longueur = Math.max(3, Math.ceil(distance * zoom / 2))
  const demiLargeur = l * largeurTrace / 2
  const longueurOnde = Math.max(300, l * 1.5)
  const bordGauche = []
  const bordDroit = []
  let largeurDebut = demiLargeur
  let largeurFin = demiLargeur

  for (let i = 0; i <= longueur; i++) {

    const t = i / longueur
    const distanceCourante = distanceTrace + distance * t
    const phase = distanceCourante / longueurOnde * Math.PI * 2

    const baseX = x1 + dx * t
    const baseY = y1 + dy * t

    const ondulationLarge =
      Math.sin(phase) * l * forceWiggle +
      Math.sin(phase * 0.47 + 1.1) * l * forceWiggle * 0.25
    const ondulationFine =
      Math.sin(distanceCourante / 10 + 0.3) * l * 0.008 +
      Math.sin(distanceCourante / 4 - 0.7) * l * 0.003
    const largeurLocale = Math.max(
      demiLargeur * 0.2,
      demiLargeur + ondulationLarge + ondulationFine
    )

    if (i === 0) largeurDebut = largeurLocale
    if (i === longueur) largeurFin = largeurLocale

    bordGauche.push({
      x: baseX + nx * largeurLocale,
      y: baseY + ny * largeurLocale
    })
    bordDroit.push({
      x: baseX - nx * largeurLocale,
      y: baseY - ny * largeurLocale
    })
  }

  cctx.beginPath()
  cctx.moveTo(bordGauche[0].x, bordGauche[0].y)

  for (let i = 1; i < bordGauche.length; i++) {
    const point = bordGauche[i]
    cctx.lineTo(point.x, point.y)
  }

  for (let i = bordDroit.length - 1; i >= 0; i--) {
    cctx.lineTo(bordDroit[i].x, bordDroit[i].y)
  }

  cctx.closePath()
  cctx.fillStyle = couleurTrace
  cctx.fill()

  cctx.beginPath()
  cctx.arc(x1, y1, largeurDebut, 0, Math.PI * 2)
  cctx.arc(x2, y2, largeurFin, 0, Math.PI * 2)
  cctx.fill()

  distanceTrace += distance
}

// ANIMATION /////////////////////////////////////

function rebond(axe) {

  const vitesse = Math.hypot(vitesseX, vitesseY)

  if (vitesse < 2) return

  const force =
    Math.min(vitesse / forceDeGlisse, 1) *
    forceEcrasement

  if (axe === "x") {

    ecrasX = 1 - force
    ecrasY = 1 + force * 0.6

  } else {

    ecrasY = 1 - force
    ecrasX = 1 + force * 0.6

  }

  ressortX = 0
  ressortY = 0
}

function rebondContour(contour, ancienX, ancienY, l, h) {

  const e = echelleDecor(cadrageDepart)
  const ancien = {
    x: cadrageDepart.x + (ancienX - largeurEcran / 2) / e,
    y: cadrageDepart.y + (ancienY - hauteurEcran / 2) / e
  }
  const actuel = {
    x: cadrageDepart.x + (savonX - largeurEcran / 2) / e,
    y: cadrageDepart.y + (savonY - hauteurEcran / 2) / e
  }
  const rayon = Math.max(l, h) / (2 * e)
  let collision = null

  for (let i = 0; i < contour.length - 1; i++) {

    const a = contour[i]
    const b = contour[i + 1]
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const longueur = Math.hypot(dx, dy)
    if (longueur < 0.001) continue

    const nxBase = -dy / longueur
    const nyBase = dx / longueur
    const distanceAncienne =
      (ancien.x - a[0]) * nxBase +
      (ancien.y - a[1]) * nyBase
    const distanceActuelle =
      (actuel.x - a[0]) * nxBase +
      (actuel.y - a[1]) * nyBase
    const cote = Math.sign(distanceAncienne)

    if (
      cote === 0 ||
      distanceAncienne * cote <= rayon ||
      distanceActuelle * cote > rayon
    ) continue

    const t = (
      distanceAncienne - cote * rayon
    ) / (distanceAncienne - distanceActuelle)
    if (t < 0 || t > 1) continue

    const contactX = ancien.x + (actuel.x - ancien.x) * t
    const contactY = ancien.y + (actuel.y - ancien.y) * t
    const projection = (
      (contactX - a[0]) * dx +
      (contactY - a[1]) * dy
    ) / (longueur * longueur)

    if (projection < -rayon / longueur || projection > 1 + rayon / longueur) {
      continue
    }

    const nx = nxBase * cote
    const ny = nyBase * cote
    const vitesseNormale = vitesseX * nx + vitesseY * ny

    if (vitesseNormale >= 0) continue

    if (collision === null || t < collision.t) {
      collision = { a, dx, dy, nx, ny, vitesseNormale, projection, t }
    }
  }

  if (collision === null) return false

  joueSonRebond()

  const projection = Math.max(0, Math.min(1, collision.projection))
  const x = collision.a[0] + collision.dx * projection + collision.nx * (rayon + 0.1)
  const y = collision.a[1] + collision.dy * projection + collision.ny * (rayon + 0.1)

  savonX = largeurEcran / 2 + (x - cadrageDepart.x) * e
  savonY = hauteurEcran / 2 + (y - cadrageDepart.y) * e
  vitesseX -= 2 * collision.vitesseNormale * collision.nx
  vitesseY -= 2 * collision.vitesseNormale * collision.ny

  rebond(Math.abs(collision.nx) > Math.abs(collision.ny) ? "x" : "y")
  return true
}

function rebondDecor(ancienX, ancienY, l, h) {

  if (rebondContour(contourBaignoire, ancienX, ancienY, l, h)) return true

  for (const contour of contoursToilette) {
    if (rebondContour(contour, ancienX, ancienY, l, h)) return true
  }

  return false
}

function dessineFondNoir() {

  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = "source-over"
  ctx.fillStyle = "black"
  ctx.fillRect(0, 0, largeurEcran, hauteurEcran)
}

function dessineImageApresCrash(temps) {

  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = "source-over"
  ctx.fillStyle = "white"
  ctx.fillRect(0, 0, largeurEcran, hauteurEcran)

  // l'image remplit tout l'écran sans se déformer
  const echelle = Math.max(
    largeurEcran / imageApresCrash.naturalWidth,
    hauteurEcran / imageApresCrash.naturalHeight
  ) * zoomImageFin
  const largeur = imageApresCrash.naturalWidth * echelle
  const hauteur = imageApresCrash.naturalHeight * echelle
  ctx.drawImage(
    imageApresCrash,
    (largeurEcran - largeur) / 2 + decalageImageFinX * largeurEcran,
    (hauteurEcran - hauteur) / 2 + decalageImageFinY * hauteurEcran,
    largeur,
    hauteur
  )

  const progression = Math.min(
    Math.max((temps - debutFonduApresCrash) / dureeFonduApresCrash, 0),
    1
  )
  if (progression < 1) {
    ctx.fillStyle = "black"
    ctx.globalAlpha = 1 - progression
    ctx.fillRect(0, 0, largeurEcran, hauteurEcran)
    ctx.globalAlpha = 1
  }

  return progression
}

function dessineFonduSequence(facteur, vitesseParImage) {
  const vitesseDuFondu = 1 - Math.pow(1 - vitesseParImage, facteur)
  blancSequence += (cibleBlancSequence - blancSequence) * vitesseDuFondu
  const fonduTermine = cibleBlancSequence === 1 && blancSequence >= 0.99
  if (fonduTermine) blancSequence = 1

  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.globalAlpha = blancSequence
  ctx.fillStyle = "white"
  ctx.fillRect(0, 0, largeurEcran, hauteurEcran)
  ctx.globalAlpha = 1

  return fonduTermine
}

function animation(temps) {

  const deltaFrames = dernierTempsAnimation === null
    ? 1
    : Math.min(Math.max((temps - dernierTempsAnimation) / (1000 / 60), 0), 3)
  dernierTempsAnimation = temps

  const maintenant = temps
  actualisePhaseSavon(maintenant)
  const cam = cadrageActuel(maintenant)
  const transformation = transformationCamera(cam)
  const facteurMouvement = deltaFrames / transformation.zoom
  const limites = limitesCamera(transformation)
  const niveauCarrelage = niveauCarrelageSavon()

  // Il rétrécit doucement
  const echelleVisee = Math.pow(
    usureParClic,
    nombreDeClics
  )

  echelle += (echelleVisee - echelle) * (1 - Math.pow(0.88, deltaFrames))

  const l = largeurSavon()
  const h = hauteurSavon()

  const ancienX = savonX
  const ancienY = savonY

  // LE SAVON GLISSE //////////////////////////////

  savonX += vitesseX * facteurMouvement
  savonY += vitesseY * facteurMouvement

  const b = bordsSavon(l, h)
  const coteCarrelage = ancienY <= niveauCarrelage ? -1 : 1
  let toucheCarrelage = false

  if (
    coteCarrelage < 0 &&
    savonY + b.bas >= niveauCarrelage
  ) {
    savonY = niveauCarrelage - b.bas
    if (vitesseY > 0) {
      joueSonRebond()
      vitesseY = -Math.abs(vitesseY)
      rebond("y")
    }
    toucheCarrelage = true
  } else if (
    coteCarrelage > 0 &&
    savonY - b.haut <= niveauCarrelage
  ) {
    savonY = niveauCarrelage + b.haut
    if (vitesseY < 0) {
      joueSonRebond()
      vitesseY = Math.abs(vitesseY)
      rebond("y")
    }
    toucheCarrelage = true
  }

  const sortieEnCours =
    phaseSavon === "sortiePQ" ||
    phaseSavon === "sortieEau" ||
    phaseSavon === "sortieFinale"

  if (!toucheCarrelage && !sortieEnCours) {
    rebondDecor(ancienX, ancienY, l, h)
  }

  if (!dehors) {
    const frottementFrame = Math.pow(frottement, deltaFrames)
    vitesseX *= frottementFrame
    vitesseY *= frottementFrame
  }

  if (Math.hypot(vitesseX, vitesseY) * transformation.zoom < 0.2) {
    vitesseX = vitesseY = 0
  }

  if (
    !dehors &&
    debutSortieEnCours !== null &&
    temps - debutSortieEnCours >= delaiSortieBloquee &&
    sortieEnCours
  ) {
    const direction = phaseSavon === "sortiePQ" ? -1 : 1
    if (actionSortieAutorisee === "pq") joueSonVerreBrise()
    dehors = true
    directionSortie = direction
    vitesseX = direction * forceDeGlisse * 0.7
    vitesseY = 0
    debutSortieEnCours = null
  }

  // REBONDS ET SORTIES ///////////////////////////

  if (!dehors) {

    const toucheGauche = savonX < limites.gauche + b.gauche && vitesseX < 0
    const toucheDroite = savonX > limites.droite - b.droite && vitesseX > 0
    const toucheHaut = savonY < limites.haut + b.haut && vitesseY < 0
    const toucheBas = savonY > limites.bas - b.bas && vitesseY > 0
    let sensSortie = 0

    if (
      phaseSavon === "sortiePQ" &&
      toucheGauche &&
      directionSortieAutorisee === -1
    ) {
      sensSortie = -1
    } else if (
      phaseSavon === "sortieEau" &&
      toucheDroite &&
      directionSortieAutorisee === 1
    ) {
      sensSortie = 1
    } else if (
      phaseSavon === "sortieFinale" &&
      toucheDroite &&
      directionSortieAutorisee === 1
    ) {
      sensSortie = 1
    }

    if (sensSortie !== 0) {

      if (actionSortieAutorisee === "pq") {
        joueSonVerreBrise()
      }

      dehors = true
      directionSortie = sensSortie
      vitesseY = 0
      debutSortieEnCours = null

    } else if (toucheGauche || toucheDroite || toucheHaut || toucheBas) {

      joueSonRebond()
      const e = bordsSavon(l, h)

      if (toucheGauche || toucheDroite) rebond("x")
      if (toucheHaut || toucheBas) rebond("y")

      if (toucheGauche) {
        savonX = limites.gauche + e.gauche
        vitesseX = Math.abs(vitesseX)
      }

      if (toucheDroite) {
        savonX = limites.droite - e.droite
        vitesseX = -Math.abs(vitesseX)
      }

      if (toucheHaut) {
        savonY = limites.haut + e.haut
        vitesseY = Math.abs(vitesseY)
      }

      if (toucheBas) {
        savonY = limites.bas - e.bas
        vitesseY = -Math.abs(vitesseY)
      }
    }
  }

  // LE SAVON EST EN DEHORS //////////////////////

  if (dehors) {

    const sortiEntierement = directionSortie < 0
      ? savonX + b.droite < limites.gauche
      : savonX - b.gauche > limites.droite

    if (phaseSavon === "sortieFinale") {

      if (sortiEntierement && !fondNoir && !sceneApresCrash) {
        fondNoir = true
        sonEau.pause()
        sonEau.currentTime = 0
        joueSon(sonCrash)
        setTimeout(
          () => joueSon(sonCri, demarreSceneApresCrash),
          delaiApresLancementCrashAvantCri
        )
        vitesseX = 0
        vitesseY = 0
      }

    } else {

      // Complètement sorti : il attend
      if (finPause === 0 && sortiEntierement) {

        finPause = temps + tempsDehors

        retourX = -Math.sign(vitesseX) * forceDeGlisse * 0.45
        const margeHaut = savonY - limites.haut - b.haut
        const margeBas = limites.bas - b.bas - savonY
        let directionRetourY = Math.random() < 0.5 ? -1 : 1
        if (margeHaut < margeBas) directionRetourY = 1
        else if (margeBas < margeHaut) directionRetourY = -1
        retourY = directionRetourY * forceDeGlisse * 0.25

        vitesseX = 0
        vitesseY = 0

        actionPendantPause = actionSortieAutorisee
        directionSortieAutorisee = 0
        actionSortieAutorisee = null

        if (actionPendantPause === "pq") {
          phaseSavon = "attentePQ"
          programmePQ()
        } else if (actionPendantPause === "eau") {
          phaseSavon = "attenteEau"
        }
      }

      if (
        finPause > 0 &&
        temps >= finPause &&
        actionPendantPause === "eau" &&
        !sonBainDemarre
      ) {
        sonBainDemarre = true
        joueSon(sonBain, demarreSonEau)
      }

      if (
        finPause > 0 &&
        temps >= finPause &&
        (actionPendantPause !== "eau" || sonEauDemarre)
      ) {

        finPause = -1
        if (actionPendantPause === "eau") lanceEau(temps)
      }

      const pqTermine =
        actionPendantPause === "pq" &&
        finAnimationPQ !== null &&
        temps >= finAnimationPQ
      const eauTerminee =
        actionPendantPause === "eau" &&
        eauDebut !== null &&
        temps >= eauDebut + dureeArriveeEau

      if (finPause === -1 && (pqTermine || eauTerminee)) {
        actionPendantPause = null
        vitesseX = retourX
        vitesseY = retourY
        finPause = 0
      }

      // Il est revenu entièrement dans l'écran
      if (
        finPause === 0 &&
        savonX >= limites.gauche + b.gauche &&
        savonX <= limites.droite - b.droite &&
        savonY >= limites.haut + b.haut &&
        savonY <= limites.bas - b.bas
      ) {

        dehors = false
        directionSortie = 0
        debutSortieEnCours = null

      }
    }
  }

  if (fondNoir) {
    dessineFondNoir()
    dessineFonduSequence(deltaFrames, 0.065)
    requestAnimationFrame(animation)
    return
  }

  if (sceneApresCrash) {
    const progression = dessineImageApresCrash(temps)
    imageApresCrashTerminee = progression >= 1
    if (imageApresCrashTerminee && attenteApresKidTerminee) cibleBlancSequence = 1

    const fonduTermine = dessineFonduSequence(
      deltaFrames,
      cibleBlancSequence === 1 ? 0.095 : 0.065
    )
    if (fonduTermine && !finishEnvoye) {
      finishEnvoye = true
      finish()
      return
    }

    if (progression < 1 || (cibleBlancSequence === 1 && !finishEnvoye)) {
      requestAnimationFrame(animation)
    }
    return
  }

  // ÉCRASEMENT ///////////////////////////////////

  ressortX = (
    ressortX +
    (1 - ecrasX) * 0.25
  ) * 0.7

  ressortY = (
    ressortY +
    (1 - ecrasY) * 0.25
  ) * 0.7

  ecrasX += ressortX
  ecrasY += ressortY

  // TRACE BLEUE WIGGLE ///////////////////////////

  if (savonX !== ancienX || savonY !== ancienY) {

    dessineTrace(
      ancienX,
      ancienY,
      savonX,
      savonY,
      l,
      transformation.zoom
    )

  }

  // FOND BLANC ///////////////////////////////////

  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = "source-over"
  ctx.fillStyle = "white"

  ctx.fillRect(
    0,
    0,
    largeurEcran,
    hauteurEcran
  )

  // CADRAGE (zoom / dézoom) //////////////////////

  // IMAGE DE LA SALLE DE BAIN ////////////////////

  dessineDecor(cam, maintenant)

  // LE PAPIER TOILETTE QUI SERPENTE ///////////////

  dessinePQ(cam, maintenant)

  // ON DESSINE LA TRACE //////////////////////////

  ctx.save()
  ctx.translate(transformation.x, transformation.y)
  ctx.scale(transformation.zoom, transformation.zoom)
  ctx.globalAlpha = opaciteTrace
  const traceGauche = Math.max(0, (limites.gauche + origineTraceX) * ratio)
  const traceHaut = Math.max(0, (limites.haut + origineTraceY) * ratio)
  const traceDroite = Math.min(calque.width, (limites.droite + origineTraceX) * ratio)
  const traceBas = Math.min(calque.height, (limites.bas + origineTraceY) * ratio)

  if (traceDroite > traceGauche && traceBas > traceHaut) {
    ctx.drawImage(
      calque,
      traceGauche,
      traceHaut,
      traceDroite - traceGauche,
      traceBas - traceHaut,
      traceGauche / ratio - origineTraceX,
      traceHaut / ratio - origineTraceY,
      (traceDroite - traceGauche) / ratio,
      (traceBas - traceHaut) / ratio
    )
  }
  ctx.restore()
  ctx.globalAlpha = 1

  // ON DESSINE LE SAVON //////////////////////////

  ctx.globalAlpha = 1

  ctx.save()

  ctx.translate(
    savonX * transformation.zoom + transformation.x,
    savonY * transformation.zoom + transformation.y
  )

  ctx.scale(
    transformation.zoom * ecrasX,
    transformation.zoom * ecrasY
  )

  ctx.rotate(rotation)

  ctx.drawImage(
    savonImage,
    -l / 2,
    -h / 2,
    l,
    h
  )

  ctx.restore()

  ctx.globalAlpha = 1

  dessineFonduSequence(deltaFrames, 0.065)
  requestAnimationFrame(animation)
}

// C'EST PARTI ! /////////////////////////////////

window.addEventListener("resize", ajusteLaTaille)

canvas.addEventListener("click", clic)

await Promise.all([
  savonImage.decode(),
  fondImage.decode(),
  eauImage.decode(),
  salleDeBainImage.decode(),
  imageApresCrash.decode(),
  chargePQ()
])

trouveContour()

ajusteLaTaille()

requestAnimationFrame(animation)