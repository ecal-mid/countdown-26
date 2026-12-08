import { createEngine } from "countdown-engine"
import { Spring } from "countdown-utils"

const { renderer, input, math, run, finish, } = createEngine()


const canvas = document.getElementById("c")
const ctx = canvas.getContext("2d") 

const LARGEUR_DESSIN = 600
const HAUTEUR_DESSIN = 850



// les images ///////////////////////////////////


// focniton pour charger les images 
function creerImage(chemin) {
  const image = new Image()
  image.src = new URL(chemin, document.baseURI).href
  return image
}

const carreaux = creerImage("./assets/carreaux.svg") // le fond du décor
const support = creerImage("./assets/support.svg")   // la tige qui tient le rouleau
const barre = creerImage("./assets/barre.svg")       // la barre du haut qui cache le haut du rouleau
const carton = creerImage("./assets/carton.svg")     // le tube en carton quand le rouleau est fini
const rouleau = creerImage("./assets/rouleau.svg")   // le rouleau quand il est plein
const trou = creerImage("./assets/trou.svg")         // le trou du rouleau
const feuille = creerImage("./assets/feuille.svg")   // une feuille de papier toilette
const feuille3 = creerImage("./assets/feuille3.svg") // la feuille avec le "3" (la dernière du rouleau)



// les sons ///////////////////////////////////

const sonPapier = new Audio(new URL("./assets/toilettepaper.mp3", document.baseURI).href)
const sonRip = new Audio(new URL("./assets/rip.mp3", document.baseURI).href)
const contexteAudio = new AudioContext()
const gainSonRip = contexteAudio.createGain()
gainSonRip.gain.value = 1.2
contexteAudio.createMediaElementSource(sonRip).connect(gainSonRip)
gainSonRip.connect(contexteAudio.destination)

function activeContexteAudio() {
  if (contexteAudio.state === "suspended") {
    contexteAudio.resume().catch(erreur => {
      console.error("Impossible d'activer le son du papier déchiré", erreur)
    })
  }
}


//réglages du rouleau de pq ///////////////////////////////////

const LONGUEUR_PAPIER = 6000  // longueur de papier 
const HAUTEUR_FEUILLE = 280   // hauteur d'une feuille
const DISTANCE_CHUTE = 3000   // distance de chute du papier quand le rouleau est fini

const Y_CENTRE_ROULEAU = 445  // hauteur du centre du rouleau
const RAYON_PLEIN = 145       // rayon du rouleau neuf
const RAYON_TUBE = 75         // rayon du tube en carton (rouleau fini)


// les variables ///////////////////////////////////

// --- le jeu ---
const sketchDansSequence = window.self !== window.top
let enJeu = !sketchDansSequence // le sketch actif accepte les interactions dès son activation
let echelle = 1        
let dernierTemps = 0   // sert à aller à la même vitesse sur tous les écrans 

// --- la souris  ---
let dernierY = null    // où était la souris (null = on ne tire pas)
let minuteurMolette = null // minuteur qui débloque le papier après la molette

// --- le papier ---
let tire = 0           // combien de papier est sorti
let vitesse = 0        // vitesse de chute (quand le rouleau est fini)
let bloque = false     // true quand on est arrêté sur la feuille avec le "3"

// --- les sons (pour ne pas les rejouer 60 fois par seconde) ---
let sonPapierJoue = false // true = le son a déjà démarré pendant ce tirage
let sonRipJoue = false
let finishEnvoye = false

// --- le fondu blanc ---
let blanc = 1          // 1 = écran tout blanc, 0 = on voit la scène
let cibleBlanc = sketchDansSequence ? 1 : 0
let attenteFondu = false // true quand le fondu final est déjà programmé
let motifCarreaux = null

if (sketchDansSequence) {
  window.addEventListener("message", (event) => {
    if (event.source === window.parent && event.data === "started") {
      cibleBlanc = 0
      enJeu = true
    }
  })
}

// taille de l'écran///////////////////////////////////

function ajusteLaTaille() {
  const largeurVisible = 530 // la largeur du dessin qu'on veut toujours voir en entier

  // devicePixelRatio : les écrans modernes ont plus de pixels que ce que le navigateur annonce.
  // On multiplie pour que le dessin reste net.
  canvas.width = canvas.clientWidth * devicePixelRatio
  canvas.height = canvas.clientHeight * devicePixelRatio

  // Le dessin doit tenir dans l'écran (on prend la plus petite échelle)
  echelle = Math.min(canvas.width / largeurVisible, canvas.height / HAUTEUR_DESSIN)
}


// soursi  ///////////////////////////////////

const delai = 300

// Fait sortir "d" de papier en plus
function deroule(d) {
  if (d <= 0 || bloque === true) {
    return
  }

  // Le son démarre une seule fois par tirage
  if (tire < LONGUEUR_PAPIER && sonPapierJoue === false) {
    sonPapier.currentTime = 0
    sonPapier.play()
    sonPapierJoue = true
  }

  const avant = tire
  tire = tire + d
  if (tire > LONGUEUR_PAPIER + DISTANCE_CHUTE) {
    tire = LONGUEUR_PAPIER + DISTANCE_CHUTE
  }

  // On arrive au bout du rouleau : on s'arrête sur la feuille avec le "3"
  if (avant < LONGUEUR_PAPIER && tire >= LONGUEUR_PAPIER) {
    tire = LONGUEUR_PAPIER
    bloque = true
  }
}

// On clique ou on pose le doigt
function clic(e) {
  if (enJeu === false) {
    return
  }

  activeContexteAudio()
  // Sinon : on commence à tirer le papier
  dernierY = e.clientY
  bloque = false
  canvas.setPointerCapture(e.pointerId)
}

// La souris (ou le doigt) bouge
function bougeSouris(e) {
  // On ne tire pas : rien à faire
  if (dernierY === null) {
    return
  }

  // On transforme la distance parcourue en pixels de l'écran en distance dans le dessin
  const distance = (e.clientY - dernierY) * devicePixelRatio / echelle
  deroule(distance)
  dernierY = e.clientY
}

// On lâche
function lache() {
  dernierY = null
  sonPapierJoue = false
}

// On utilise la molette
function molette(e) {
  e.preventDefault() // la page ne défile pas
  if (enJeu === false) {
    return
  }

  activeContexteAudio()
  deroule(e.deltaY)

  // 300 ms sans molette : on débloque le papier
  clearTimeout(minuteurMolette)
  minuteurMolette = setTimeout(function () {
    bloque = false
    sonPapierJoue = false
  }, delai)
}


// ANIMATION ///////////////////////////////////

// Où est le haut du papier qui sort ?
// "bout" = la quantité de papier sorti APRÈS la fin du rouleau.
// Au début le papier se décolle du rouleau en suivant sa courbe (c'est le cosinus),
// ensuite il tombe tout droit.
function hautDuPapier(bout, rayon) {
  const arc = rayon * Math.PI / 2 // la longueur du quart de cercle de la courbe
  if (bout < arc) {
    return Y_CENTRE_ROULEAU - rayon * Math.cos(bout / rayon)
  }
  return Y_CENTRE_ROULEAU + bout - arc
}

// ÉTAPE 1 : quand le rouleau est fini, le papier tombe tout seul
function faireTomberLePapier(facteur) {
  const gravite = 1.2 // de combien la vitesse augmente à chaque image

  if (tire > LONGUEUR_PAPIER && tire < LONGUEUR_PAPIER + DISTANCE_CHUTE) {
    vitesse = vitesse + gravite * facteur
    deroule(vitesse * facteur)
  }
}

// ÉTAPE 2 : on dessine (ce qui est dessiné en dernier est AU-DESSUS)
function dessiner() {
  const decalageX = 10            // tout est décalé de 10 vers la droite (sauf les carreaux)
  const xFeuille = 145            // où commencent les feuilles (de gauche à droite)
  const largeurFeuille = 310      // la largeur d'une feuille

  // ----- les calculs -----

  // avancement : 0 = rouleau plein, 1 = plus de papier
  const avancement = Math.min(tire / LONGUEUR_PAPIER, 1)

  // le rayon du rouleau rétrécit quand on tire
  const rayon = RAYON_PLEIN - avancement * (RAYON_PLEIN - RAYON_TUBE)

  // papier encore sur le rouleau, et papier sorti après la fin du rouleau
  const papierRestant = Math.max(0, LONGUEUR_PAPIER - tire)
  const bout = Math.max(0, tire - LONGUEUR_PAPIER)

  // la taille de l'écran, comptée comme dans le dessin
  const largeurEcran = canvas.width / echelle
  const hauteurEcran = canvas.height / echelle

  // où est le haut du papier, et où est la première feuille (celle avec le "3")
  const yHaut = hautDuPapier(bout, rayon)
  const yPremiereFeuille = yHaut - papierRestant

  // ----- on efface tout et on place le pinceau -----
  ctx.setTransform(1, 0, 0, 1, 0, 0)       // on remet le pinceau à zéro
  ctx.clearRect(0, 0, canvas.width, canvas.height) // on efface tout
  ctx.translate((canvas.width - LARGEUR_DESSIN * echelle) / 2, 0) // on centre le dessin
  ctx.scale(echelle, echelle)              // on zoome

  // ----- le fond à carreaux, répété sur tout l'écran -----
  const xGauche = -(largeurEcran - LARGEUR_DESSIN) / 2
  ctx.fillStyle = "white"
  ctx.fillRect(xGauche, 0, largeurEcran, hauteurEcran)
  ctx.fillStyle = motifCarreaux
  ctx.fillRect(xGauche, 0, largeurEcran, hauteurEcran)

  // ----- on décale tout le reste -----
  ctx.translate(decalageX, 0)

  // ----- la tige -----
  collerImage(support)

  // ----- le rouleau -----
  if (bout > 0) {
    // le papier est fini : on voit le tube en carton
    collerImage(carton)
  } else {
    // on écrase le rouleau vers son centre pour le faire rétrécir
    const reduction = rayon / RAYON_PLEIN // 1 = taille normale, plus petit = plus écrasé
    const yHautRouleau = Y_CENTRE_ROULEAU * (1 - reduction)
    ctx.drawImage(rouleau, 0, yHautRouleau, LARGEUR_DESSIN, HAUTEUR_DESSIN * reduction)
    collerImage(trou)
  }

  // ----- la barre du haut -----
  collerImage(barre)

  // ----- le papier -----
  // clip : on ne montre que ce qui est SOUS le haut du papier
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, yHaut, LARGEUR_DESSIN, hauteurEcran)
  ctx.clip()

  // des feuilles les unes sous les autres, jusqu'en bas de l'écran
  // (la feuille numéro 0 est celle avec le "3")
  let numero = 0
  while (yPremiereFeuille + numero * HAUTEUR_FEUILLE < hauteurEcran) {
    let image = feuille
    if (numero === 0) {
      image = feuille3
    }
    ctx.drawImage(image, xFeuille, yPremiereFeuille + numero * HAUTEUR_FEUILLE, largeurFeuille, HAUTEUR_FEUILLE)
    numero = numero + 1
  }
  ctx.restore() // on enlève le clip
}

// Colle une image sur tout le dessin (comme un calque)
function collerImage(image) {
  ctx.drawImage(image, 0, 0, LARGEUR_DESSIN, HAUTEUR_DESSIN)
}

// ÉTAPE 3 : le rouleau est fini ? son "rip", puis fondu quand tout le papier est tombé
function gererLaFin() {
  const margeHorsEcran = 20    // le papier doit être 20 plus bas que l'écran
  const delaiAvantFondu = 1500 // attente (en ms) avant le fondu final (1000 ms = 1 seconde)

  const bout = tire - LONGUEUR_PAPIER
  if (bout <= 0) {
    return // le rouleau n'est pas fini
  }

  // le son "rip", une seule fois
  if (sonRipJoue === false) {
    sonRip.currentTime = 0
    sonRip.play()
    sonRipJoue = true
  }

  // est-ce que le papier est tombé hors de l'écran ?
  const hauteurEcran = canvas.height / echelle
  const horsEcran = hautDuPapier(bout, RAYON_TUBE) > hauteurEcran + margeHorsEcran
  const toutEstTombe = tire >= LONGUEUR_PAPIER + DISTANCE_CHUTE

  // si oui : fondu vers le blanc après quelques secondes (on ne le programme qu'une fois)
  if (attenteFondu === false && (horsEcran || toutEstTombe)) {
    attenteFondu = true
    setTimeout(function () { cibleBlanc = 1
      
     }, delaiAvantFondu)
  }
}

// ÉTAPE 4 : le fondu blanc, par-dessus tout
function dessinerLeFondu(facteur) {
  const vitesseParImage = cibleBlanc === 0 ? 0.065 : 0.095
  const vitesseDuFondu = 1 - Math.pow(1 - vitesseParImage, facteur)

  // Le blanc se rapproche progressivement de sa cible.
  blanc = blanc + (cibleBlanc - blanc) * vitesseDuFondu
  const fonduTermine = attenteFondu && cibleBlanc === 1 && blanc >= 0.99
  if (fonduTermine) blanc = 1

  // on dessine le voile blanc par-dessus tout (globalAlpha = sa transparence)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalAlpha = blanc
  ctx.fillStyle = "white"
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.globalAlpha = 1

  if (fonduTermine && !finishEnvoye) {
    finishEnvoye = true
    finish()
  }
}

// Les 4 étapes, répétées à chaque image
function animation(temps) {
  if (finishEnvoye) return
  requestAnimationFrame(animation) // on programme déjà l'image suivante

  // "facteur" = combien d'images de 1/60 seconde se sont écoulées depuis la dernière image.
  // Sur un écran à 60 images par seconde il vaut 1, sur un écran à 120 il vaut 0.5.
  // Comme ça le papier tombe à la même vitesse sur tous les écrans.
  let facteur = dernierTemps === 0 ? 1 : (temps - dernierTemps) / 1000 * 60
  if (facteur > 6) {
    facteur = 6 // pas de grand saut si l'onglet était en pause
  }
  dernierTemps = temps

  faireTomberLePapier(facteur)
  dessiner()
  gererLaFin()
  dessinerLeFondu(facteur)
}


// lancer tout ça ////////////////////////////

window.addEventListener("resize", ajusteLaTaille)
canvas.addEventListener("pointerdown", clic)
window.addEventListener("pointermove", bougeSouris)
window.addEventListener("pointerup", lache)
window.addEventListener("pointercancel", lache)
canvas.addEventListener("wheel", molette, { passive: false }) // passive: false = on a le droit de bloquer le défilement

// On attend que le SVG soit chargé avant de créer le motif.
const tailleDesCarreaux = 1
await carreaux.decode()
motifCarreaux = ctx.createPattern(carreaux, "repeat")
motifCarreaux.setTransform(new DOMMatrix().scale(tailleDesCarreaux))

ajusteLaTaille()
requestAnimationFrame(animation)