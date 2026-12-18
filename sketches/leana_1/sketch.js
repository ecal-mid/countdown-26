import { createEngine } from "countdown-engine"
import { Spring } from "countdown-utils"

const { renderer, input, math, run, finish, } = createEngine()
const canvas = document.querySelector("canvas")
const ctx = canvas.getContext("2d") // ctx = le pinceau

// Un tout petit canvas caché de 1 pixel.
// Il sert seulement à savoir si la souris touche une bulle.
const canvasPixel = document.createElement("canvas")
canvasPixel.width = 1
canvasPixel.height = 1
const ctxPixel = canvasPixel.getContext("2d", { willReadFrequently: true })
const LARGEUR = 680
const HAUTEUR = 430

const canvasLimitesBulles = document.createElement("canvas")
canvasLimitesBulles.width = LARGEUR
canvasLimitesBulles.height = HAUTEUR
const ctxLimitesBulles = canvasLimitesBulles.getContext("2d", { willReadFrequently: true })
const limitesImagesBulles = new WeakMap()

// Trouve le rectangle qui entoure ce qui est dessiné dans une image
function obtenirLimitesBulle(image) {
  if (limitesImagesBulles.has(image)) {
    return limitesImagesBulles.get(image)
  }
  if (!image.complete || image.naturalWidth === 0) {
    return null
  }

  ctxLimitesBulles.clearRect(0, 0, LARGEUR, HAUTEUR)
  ctxLimitesBulles.drawImage(image, 0, 0, LARGEUR, HAUTEUR)
  const pixels = ctxLimitesBulles.getImageData(0, 0, LARGEUR, HAUTEUR).data
  let gauche = LARGEUR
  let droite = -1
  let haut = HAUTEUR
  let bas = -1

  for (let y = 0; y < HAUTEUR; y++) {
    for (let x = 0; x < LARGEUR; x++) {
      if (pixels[(y * LARGEUR + x) * 4 + 3] > 0) {
        gauche = Math.min(gauche, x)
        droite = Math.max(droite, x)
        haut = Math.min(haut, y)
        bas = Math.max(bas, y)
      }
    }
  }

  const limites = droite < gauche ? null : {
    gauche,
    largeur: droite - gauche + 1,
    haut,
    hauteur: bas - haut + 1,
  }
  limitesImagesBulles.set(image, limites)
  return limites
}

// La taille d'une goutte (dans l'image d'origine)
const LARGEUR_GOUTTE = 16
const HAUTEUR_GOUTTE = 22


// les imges ///////////////////////////////////

// Petite fonction pour charger une image sans répéter le même code
function creerImage(chemin) {
  const image = new Image()
  image.src = new URL(chemin, document.baseURI).href
  return image
}

const decor = creerImage("./decor.svg")
const bain = creerImage("./bain.svg")
const bouchon = creerImage("./bouchon.svg")
const rebordAvant = creerImage("./rebord_avant.svg")

const tubeNormal = creerImage("./produit_frame1.svg")
const tubePresse = creerImage("./produit_frame2.svg")

const goutte1 = creerImage("./goutte_1.svg")
const goutte2 = creerImage("./goutte_2.svg")

// Les 51 images de l'animation des bulles
const framesBulles = []
for (let i = 1; i <= 51; i++) {
  const numero = String(i).padStart(2, "0") // 1 devient "01"
  framesBulles.push(creerImage("./anim bulles/frame_" + numero + ".svg"))
}

// Les bulles finales : 64 éclatables, 10 ajoutées sur les côtés, puis 7 fixes.
const bullesFinales = []
for (let i = 1; i <= 64; i++) {
  const numero = String(i).padStart(2, "0")
  bullesFinales.push(creerImage("./bulles posi fin/bulle_" + numero + ".svg"))
}
for (let i = 1; i <= 5; i++) {
  const numero = String(i).padStart(2, "0")
  bullesFinales.push(creerImage("./bulles posi fin/bulle_cote_gauche_" + numero + ".svg"))
  bullesFinales.push(creerImage("./bulles posi fin/bulle_cote_droite_" + numero + ".svg"))
}
for (let i = 65; i <= 71; i++) {
  const numero = String(i).padStart(2, "0")
  bullesFinales.push(creerImage("./bulles posi fin/bulle_" + numero + ".svg"))
}

// Les grosses bulles dessinées par le code (créées plus bas)
const grossesBulles = []


// les sons ///////////////////////////////////

const sonTube = new Audio(new URL("./tube.mp3", import.meta.url).href)
sonTube.volume = 0.25
const sonBulle = new Audio(new URL("./pop.mp3", import.meta.url).href)


//les reglages ///////////////////////////////////

// --- les grosses bulles ---
const TAILLE_BULLES = 1       // 1.2 = plus grosses, 0.8 = plus petites
const EPAISSEUR_CONTOUR = 0.007
const RAYON_EXPLOSION = 0.2   // plus grand = plus de voisines éclatent

// --- le fondu blanc ---
let blanc = 1      // 1 = écran tout blanc, 0 = on voit la scène
const sketchDansSequence = window.self !== window.top
let cibleBlanc = sketchDansSequence ? 1 : 0
let enJeu = !sketchDansSequence
let fonduFinalLance = false
let finProgrammee = false
let finishEnvoye = false
let dernierTempsAnimation = 0

if (sketchDansSequence) {
  window.addEventListener("message", (event) => {
    if (event.source === window.parent && event.data === "started") {
      cibleBlanc = 0
      enJeu = true
    }
  })
}

// --- le tube ---
let imageTube = tubeNormal
let tubeEnMain = false // false = posé au bord du bain, true = on le tient
let tubeX = 0
let tubeY = 0
let decalageX = 0 // écart entre la souris et le centre du tube
let decalageY = 0

// --- les gouttes et les bulles ---
let goutteVisible = false // true quand une goutte est en train de tomber
let goutteX = 0
let goutteY = 0
let frameBulles = 0      // quelle image de l'animation on montre (0 = aucune)
let bullesFinies = false // true quand l'animation est finie

// Pour chaque bulle finale : true = visible, false = éclatée
const bullesVisibles = []
for (let i = 0; i < bullesFinales.length; i++) {
  bullesVisibles.push(true)
}

// --- taille et position (recalculées à chaque image) ---
let echelleScene = 1 // taille du bain et du tube
let xScene = 0
let yScene = 0
let echelleDecor = 1 // taille du décor (il remplit l'écran)
let echelleBulles = 1
let xBulles = 0
let yBulles = 0
let echelleBullesFinales = 1
let xBullesFinales = 0
let yBullesFinales = 0


// tiaille d el'ecran ///////////////////////////////////

function ajusteLaTaille() {
  canvas.width = window.innerWidth
  canvas.height = window.innerHeight
}


// les grosses bulles ///////////////////////////////////

// Remplit tout l'écran avec des bulles rangées en grille un peu décalée
function creerGrossesBulles() {
  const petitCote = Math.min(canvas.width, canvas.height)
  if (petitCote === 0 || grossesBulles.length > 0) return

  const colonnes = Math.ceil(canvas.width / (petitCote * 0.23)) + 1
  const lignes = Math.ceil(canvas.height / (petitCote * 0.23)) + 1

  for (let ligne = 0; ligne < lignes; ligne++) {
    for (let colonne = 0; colonne < colonnes; colonne++) {
      const x = colonne / (colonnes - 1) + (Math.random() - 0.5) * 0.07
      const y = ligne / (lignes - 1) + (Math.random() - 0.5) * 0.08
      const positionX = Math.min(Math.max(x, 0), 1)
      const positionY = Math.min(Math.max(y, 0), 1)

      // Sur les côtés : plus grosses et devant les bulles du milieu
      const surLeCote = Math.abs(positionX - 0.5) > 0.32

      grossesBulles.push({
        positionX,
        positionY,
        facteurTaille: surLeCote ? 0.30 + Math.random() * 0.09 : 0.24 + Math.random() * 0.10,
        devant: surLeCote,
        forme: Math.random() * 10,
        x: 0,
        y: 0,
        taille: 0,
        visible: true,
      })
    }
  }

  // On mélange pour que les bulles se chevauchent au hasard
  grossesBulles.sort(() => Math.random() - 0.5)
}

// Dessine une grosse bulle
function dessinerGrosseBulle(bulle) {
  const rayon = bulle.taille / 2
  const nombrePoints = 10
  const points = []
  for (let i = 0; i < nombrePoints; i++) {
    const angle = (i / nombrePoints) * Math.PI * 2
    const r = rayon * (1 + 0.03 * Math.sin(i * 2.7 + bulle.forme))
    points.push({ x: bulle.x + Math.cos(angle) * r, y: bulle.y + Math.sin(angle) * r })
  }

  ctx.save()
  ctx.fillStyle = "#d3e2f7"
  ctx.strokeStyle = "#111111"
  ctx.lineWidth = Math.min(canvas.width, canvas.height) * EPAISSEUR_CONTOUR
  ctx.lineCap = "round"

  // La forme de la bulle
  ctx.beginPath()
  const dernier = points[nombrePoints - 1]
  ctx.moveTo((dernier.x + points[0].x) / 2, (dernier.y + points[0].y) / 2)
  for (let i = 0; i < nombrePoints; i++) {
    const p = points[i]
    const suivant = points[(i + 1) % nombrePoints]
    ctx.quadraticCurveTo(p.x, p.y, (p.x + suivant.x) / 2, (p.y + suivant.y) / 2)
  }
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Le reflet en haut à gauche
  ctx.beginPath()
  ctx.arc(bulle.x, bulle.y, rayon * 0.7, Math.PI * 1.08, Math.PI * 1.36)
  ctx.stroke()
  ctx.restore()
}


// la soursi ////////////////////////////////////

function clic(e) {
  if (!enJeu || fonduFinalLance) return

  // Zone où on peut cliquer sur le tube : 40 à gauche/droite et 58 en haut/bas de son centre
  const demiLargeurDuTube = 40
  const demiHauteurDuTube = 58

  // Les bulles sont prêtes : on éclate des bulles, et c'est tout
  if (bullesFinies === true) {
    eclaterBulles(e)
    return
  }

  // Est-ce qu'on a cliqué sur le tube ?
  const ecartX = Math.abs(e.clientX - tubeX)
  const ecartY = Math.abs(e.clientY - tubeY)
  if (ecartX > demiLargeurDuTube * echelleScene || ecartY > demiHauteurDuTube * echelleScene) {
    return // à côté du tube : rien ne se passe
  }

  if (tubeEnMain === false) {
    // Premier clic sur le tube : on le prend en main
    tubeEnMain = true
    decalageX = tubeX - e.clientX
    decalageY = tubeY - e.clientY
  } else {
    // Le tube est déjà en main : on appuie dessus
    presserLeTube()
  }
}

function bougeSouris(e) {
  // Si le tube est en main, il suit la souris
  if (tubeEnMain === true) {
    tubeX = e.clientX + decalageX
    tubeY = e.clientY + decalageY
  }
}


// les gouttes ///////////////////////////////////

function presserLeTube() {
  const dureeTubePresse = 200 // temps (en ms) pendant lequel le tube reste écrasé
  const decalageGoutteX = 40
  const decalageGoutteY = 37

  //  on attend qu'une goutte  ait fini
  if (goutteVisible === true) {
    return
  }

  imageTube = tubePresse
  sonTube.currentTime = 0
  sonTube.play()

  // Anim tube et redressemnt et goutte
  setTimeout(function () {
    imageTube = tubeNormal

    goutteX = tubeX - decalageGoutteX * echelleScene
    goutteY = tubeY + decalageGoutteY * echelleScene
    goutteVisible = true
  }, dureeTubePresse)
}


// les bulles éclater  ///////////////////////////////////

// Est-ce que le pixel (x, y) de la bulle numéro "i" est visible ?
function toucheLaBulle(i, x, y) {
  return toucheImage(bullesFinales[i], x, y)
}

function toucheImage(image, x, y) {
  ctxPixel.clearRect(0, 0, 1, 1)
  // on copie UN seul pixel de la bulle dans le mini canvas
  ctxPixel.drawImage(image, x, y, 1, 1, 0, 0, 1, 1)
  // le 4ème nombre d'un pixel = sa transparence (0 = transparent)
  const transparence = ctxPixel.getImageData(0, 0, 1, 1).data[3]
  return transparence > 0
}

function eclaterBulles(e) {
  const nombreBullesQuiEclatent = 74
  const delaiAvantFondu = 3000       // attente (en ms) après la dernière bulle éclatée
  const rayon = Math.min(canvas.width, canvas.height) * RAYON_EXPLOSION

  // Où est la souris dans l'image d'origine (680 x 430) ?
  const xImage = Math.floor((e.clientX - xBullesFinales) / echelleBullesFinales)
  const yImage = Math.floor((e.clientY - yBullesFinales) / echelleBullesFinales)
  const dansImage = xImage >= 0 && xImage < LARGEUR && yImage >= 0 && yImage < HAUTEUR

  // 1) Est-ce qu'on a cliqué sur une bulle ?
  const touchees = [] // les bulles du milieu qui sont sous la souris
  if (dansImage) {
    for (let i = 0; i < bullesFinales.length; i++) {
      if (bullesVisibles[i] === true && toucheLaBulle(i, xImage, yImage)) {
        touchees.push(i)
      }
    }
  }
  const surGrosseBulle = grossesBulles.some(
    (bulle) => bulle.visible && Math.hypot(e.clientX - bulle.x, e.clientY - bulle.y) <= bulle.taille / 2
  )
  if (touchees.length === 0 && !surGrosseBulle) return

  sonBulle.currentTime = 0
  sonBulle.play()

  // 2) On éclate les grosses bulles sous la souris et leurs voisines
  for (const bulle of grossesBulles) {
    const distance = Math.hypot(e.clientX - bulle.x, e.clientY - bulle.y)
    if (distance <= Math.max(rayon, bulle.taille / 2)) {
      bulle.visible = false
    }
  }

  // 3) Pareil pour les bulles du milieu (les 7 dernières restent fixes)
  for (let i = 0; i < nombreBullesQuiEclatent; i++) {
    if (bullesVisibles[i] === false) continue
    const limites = obtenirLimitesBulle(bullesFinales[i])
    let voisine = false
    if (limites !== null) {
      const x = xBullesFinales + (limites.gauche + limites.largeur / 2) * echelleBullesFinales
      const y = yBullesFinales + (limites.haut + limites.hauteur / 2) * echelleBullesFinales
      voisine = Math.hypot(e.clientX - x, e.clientY - y) <= rayon
    }
    if (voisine || touchees.includes(i)) {
      bullesVisibles[i] = false
    }
  }

  // 4) Plus aucune bulle : fondu vers le blanc après quelques secondes
  const resteMilieu = bullesVisibles.slice(0, nombreBullesQuiEclatent).includes(true)
  const resteGrosses = grossesBulles.some((bulle) => bulle.visible)

  if (!resteMilieu && !resteGrosses && !finProgrammee) {
    finProgrammee = true
    setTimeout(function () {
      fonduFinalLance = true
      cibleBlanc = 1
    }, delaiAvantFondu)
  }
}


// Animation ///////////////////////////////////

// ÉTAPE 1 : la goutte tombe
function faireTomberLaGoutte() {
  const vitesseDeChute = 6    // de combien de pixels la goutte descend à chaque image
  const bordGaucheDuBain = 115 // si la goutte est entre ces deux bords...
  const bordDroitDuBain = 565
  const hauteurDeLEau = 239    // ...et plus bas que cette hauteur elel est dans le bain
  const bullesParGoutte = 5    // de combien d'images l'animation avance à chaque goutte
  const derniereFrame = 50     // la dernière image de l'animation (il y en a 51 : de 0 à 50)

  if (goutteVisible === true) {
    // La goutte descend
    goutteY = goutteY + vitesseDeChute * echelleScene

    // Est-ce qu'elle vient de tomber dans l'eau ?
    const dansLeBain =
      goutteX > xScene + bordGaucheDuBain * echelleScene &&
      goutteX < xScene + bordDroitDuBain * echelleScene &&
      goutteY > yScene + hauteurDeLEau * echelleScene

    // Est-ce qu'elle est sortie de l'écran par le bas ?
    const sortieDeEcran = goutteY > canvas.height + HAUTEUR_GOUTTE * echelleScene

    if (dansLeBain === true) {
      // Elle disparaît et les bulles avancent de quelques images (sans dépasser la dernière)
      goutteVisible = false
      frameBulles = frameBulles + bullesParGoutte
      if (frameBulles > derniereFrame) {
        frameBulles = derniereFrame
      }
    } else if (sortieDeEcran === true) {
      // Elle a raté le bain elle disparaît
      goutteVisible = false
    }
  }

  // L'animation est finie : le tube retourne à sa place, on peut éclater les bulles
  if (frameBulles === derniereFrame && bullesFinies === false) {
    bullesFinies = true
    imageTube = tubeNormal
    tubeEnMain = false
    creerGrossesBulles()
  }
}

// ÉTAPE 2 : on calcule où est chaque chose
function calculerLesPositions() {
  const tubePoseX = 595              // où le tube est posé (dans l'image d'origine)
  const tubePoseY = 359
  const frameGrosse = 30
  const premiereFrameCentree = 35
  const sortieBullesBain = 218
  const sortieBullesImage = 228
  const remonteeDuBain = 10
  const agrandissementBulles = 1.1

  // Le décor et les bulles REMPLISSENT l'écran (on prend la plus grande échelle).
  // Le bain et le tube TIENNENT dans l'écran (on prend la plus petite).
  echelleDecor = Math.max(canvas.width / LARGEUR, canvas.height / HAUTEUR)
  echelleScene = Math.min(canvas.width / LARGEUR, canvas.height / HAUTEUR)

  // Le bain est centré (un peu remonté)
  xScene = (canvas.width - LARGEUR * echelleScene) / 2
  yScene = (canvas.height - HAUTEUR * echelleScene) / 2 - remonteeDuBain * echelleScene
  if (yScene < 0) {
    yScene = 0
  }

  // Le tube posé au bord du bain
  if (tubeEnMain === false) {
    tubeX = xScene + tubePoseX * echelleScene
    tubeY = yScene + tubePoseY * echelleScene
  }

  // Les quatre premiers clics gardent le cadrage d'origine; les suivants remplissent l'écran.
  const frameColleeAuxBords = frameBulles >= 25 && frameBulles < 50
  const limitesFrame = frameColleeAuxBords ? obtenirLimitesBulle(framesBulles[frameBulles]) : null
  if (limitesFrame !== null) {
    echelleBulles = canvas.width / limitesFrame.largeur
    xBulles = canvas.width / 2 - (limitesFrame.gauche + limitesFrame.largeur / 2) * echelleBulles
  } else {
    echelleBulles = echelleScene
    if (frameBulles === frameGrosse) {
      echelleBulles = echelleScene * agrandissementBulles
    }
    xBulles = (canvas.width - LARGEUR * echelleBulles) / 2
  }
  const margeBullesFinales = Math.min(canvas.width, canvas.height) * 0.02
  echelleBullesFinales = Math.min(
    echelleScene,
    (canvas.width - margeBullesFinales * 2) / LARGEUR,
    (canvas.height - margeBullesFinales * 2) / HAUTEUR
  )
  xBullesFinales = (canvas.width - LARGEUR * echelleBullesFinales) / 2
  yBullesFinales = (canvas.height - HAUTEUR * echelleBullesFinales) / 2

  for (const bulle of grossesBulles) {
    bulle.x = canvas.width * bulle.positionX
    bulle.y = canvas.height * bulle.positionY
    bulle.taille = Math.min(canvas.width, canvas.height) * bulle.facteurTaille * TAILLE_BULLES
  }

  if (frameBulles >= premiereFrameCentree) {
    // à la fin de l'animation, les bulles sont au milieu de l'écran
    yBulles = (canvas.height - HAUTEUR * echelleBulles) / 2
  } else {
    // au début, elles sortent du bord du bain
    yBulles = yScene + sortieBullesBain * echelleScene - sortieBullesImage * echelleBulles
  }
}

// Dessine une image de la scène (même taille que le bain)
function dessinerImageScene(image) {
  ctx.drawImage(image, xScene, yScene, LARGEUR * echelleScene, HAUTEUR * echelleScene)
}

// ÉTAPE 3 : on dessine (ce qui est dessiné en dernier est AU-DESSUS)
function dessiner(facteur) {
  const angleDuTube = -146    // l'angle du tube quand on le tient (en degrés)
  const decalagePetiteGoutteX = 2  // la petite goutte est 2 pixels à droite de la grosse...
  const decalagePetiteGoutteY = 35 // ...et 35 pixels plus haut

  // Fond blanc
  ctx.fillStyle = "white"
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // Le décor (remplit tout l'écran)
  const xDecor = (canvas.width - LARGEUR * echelleDecor) / 2
  const yDecor = (canvas.height - HAUTEUR * echelleDecor) / 2
  ctx.drawImage(decor, xDecor, yDecor, LARGEUR * echelleDecor, HAUTEUR * echelleDecor)

  // Le bain et le bouchon
  dessinerImageScene(bain)
  dessinerImageScene(bouchon)

  // Le tube posé
  if (tubeEnMain === false) {
    dessinerImageScene(imageTube)
  }

  // La goutte
  if (goutteVisible === true) {
    const largeurGoutte = LARGEUR_GOUTTE * echelleScene
    const hauteurGoutte = HAUTEUR_GOUTTE * echelleScene

    // La grosse goutte
    ctx.drawImage(
      goutte1,
      goutteX - largeurGoutte / 2, goutteY - hauteurGoutte / 2,
      largeurGoutte, hauteurGoutte
    )

    // La petite goutte, juste au-dessus
    ctx.drawImage(
      goutte2,
      goutteX + decalagePetiteGoutteX * echelleScene - largeurGoutte / 2,
      goutteY - decalagePetiteGoutteY * echelleScene - hauteurGoutte / 2,
      largeurGoutte, hauteurGoutte
    )
  }

  // Le rebord avant du bain
  dessinerImageScene(rebordAvant)

  // Le tube en main
  if (tubeEnMain === true) {
    ctx.save()                              // on sauvegarde le pinceau
    ctx.translate(tubeX, tubeY)             // on se place sur le tube
    ctx.rotate(angleDuTube * Math.PI / 180) // on le penche
    ctx.drawImage(
      imageTube,
      560, 304, 70, 110,
      -35 * echelleScene, -55 * echelleScene, 70 * echelleScene, 110 * echelleScene
    )
    ctx.restore()
  }

  // Les bulles, tout au-dessus
  if (bullesFinies === true) {
    // D'abord les grosses bulles du fond
    for (const bulle of grossesBulles) {
      if (bulle.visible && !bulle.devant) dessinerGrosseBulle(bulle)
    }
    // Puis les bulles du milieu
    for (let i = 0; i < bullesFinales.length; i++) {
      if (bullesVisibles[i] === true) {
        ctx.drawImage(
          bullesFinales[i],
          xBullesFinales,
          yBullesFinales,
          LARGEUR * echelleBullesFinales,
          HAUTEUR * echelleBullesFinales
        )
      }
    }
    // Puis les grosses bulles des côtés, devant
    for (const bulle of grossesBulles) {
      if (bulle.visible && bulle.devant) dessinerGrosseBulle(bulle)
    }
  } else if (frameBulles > 0) {
    // Sinon : l'image actuelle de l'animation
    ctx.drawImage(framesBulles[frameBulles], xBulles, yBulles, LARGEUR * echelleBulles, HAUTEUR * echelleBulles)
  }

  // Le fondu blanc
  const vitesseParImage = cibleBlanc === 0 ? 0.065 : 0.095
  const vitesseDuFondu = 1 - Math.pow(1 - vitesseParImage, facteur)
  blanc += (cibleBlanc - blanc) * vitesseDuFondu
  const fonduTermine = fonduFinalLance && blanc >= 0.99
  if (fonduTermine) blanc = 1

  // On dessine le voile blanc par-dessus tout (globalAlpha = sa transparence)
  ctx.globalAlpha = blanc
  ctx.fillStyle = "white"
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.globalAlpha = 1

  if (fonduTermine && !finishEnvoye) {
    finishEnvoye = true
    finish()
  }
}

// Les 3 étapes, répétées à chaque image
function animation(temps) {
  if (finishEnvoye) return
  requestAnimationFrame(animation) // on programme déjà l'image suivante

  const facteur = dernierTempsAnimation === 0
    ? 1
    : Math.min(Math.max((temps - dernierTempsAnimation) / 1000 * 60, 0), 6)
  dernierTempsAnimation = temps

  faireTomberLaGoutte()
  calculerLesPositions()
  dessiner(facteur)
}

// wooooo ///////////////////////////////////////////

window.addEventListener("resize", ajusteLaTaille)
canvas.addEventListener("pointerdown", clic)
window.addEventListener("pointermove", bougeSouris)

ajusteLaTaille()
requestAnimationFrame(animation)