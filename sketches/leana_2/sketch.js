import { createEngine } from "countdown-engine"
import { Spring } from "countdown-utils"

const { renderer, input, math, run, finish, } = createEngine()

// le canvas ///////////////////////////////////

const canvas = document.querySelector("canvas")
const ctx = canvas.getContext("2d") // ctx = le pinceau

// le fondu ///////////////////////////////////

let blanc = 1 // 1 = tout blanc, 0 = on voit le décor
const sketchDansSequence = window.self !== window.top
let versBlanc = sketchDansSequence ? 1 : 0
let introTerminee = false
let fonduFinalLance = false
let finishEnvoye = false
let dernierTempsAnimation = 0

if (sketchDansSequence) {
  window.addEventListener("message", (event) => {
    if (event.source === window.parent && event.data === "started") {
      versBlanc = 0
    }
  })
}

// les images ///////////////////////////////////

// Les 3 images du décor
const fond = new Image()
fond.src = new URL("./fond_blanc.svg", import.meta.url).href

const carreaux = new Image()
carreaux.src = new URL("./carreaux2.svg", import.meta.url).href

const bouchon = new Image()
bouchon.src = new URL("./bouchon.svg", import.meta.url).href

// Les 6 images du tube de dentifrice qui se vide
const tube0 = new Image()
tube0.src = new URL("./tube_0.svg", import.meta.url).href

const tube1 = new Image()
tube1.src = new URL("./tube_1.svg", import.meta.url).href

const tube2 = new Image()
tube2.src = new URL("./tube_2.svg", import.meta.url).href

const tube3 = new Image()
tube3.src = new URL("./tube_3.svg", import.meta.url).href

const tube4 = new Image()
tube4.src = new URL("./tube_4.svg", import.meta.url).href

const tube5 = new Image()
tube5.src = new URL("./tube_5.svg", import.meta.url).href

// le son du dentifrice
const son = new Audio(new URL("./freesound_community-slime-2-30099.mp3", import.meta.url).href)
son.loop = true
const contexteAudio = new AudioContext()
const gainSon = contexteAudio.createGain()
gainSon.gain.value = 1.2
contexteAudio.createMediaElementSource(son).connect(gainSon)
gainSon.connect(contexteAudio.destination)

// le petit son au début
const sonDebut = new Audio(new URL("./freesound_community-cartoon-splat-6086.mp3", import.meta.url).href)
sonDebut.volume = 0.65


// la souris et les clics ///////////////////////////////////

// la place de la souris
let sourisX = 0 // de gauche à droite
let sourisY = 0 // de haut en bas

function bougeSouris(e) {
  sourisX = e.clientX
  sourisY = e.clientY
}

function clic(e) {
  if (!introTerminee) return
  if (contexteAudio.state === "suspended") {
    contexteAudio.resume().catch(erreur => {
      console.error("Impossible d'activer les sons du dentifrice", erreur)
    })
  }
  bougeSouris(e)

  if (tubeAttrape === false) {
    // 1er clic : si on clique sur le tube, on l'attrape
    if (sourisX > canvas.width * 0.27 
      && sourisX < canvas.width * 0.65 
      && sourisY > canvas.height * 0.62 
      && sourisY < canvas.height * 0.94) 
      
      {
      tubeAttrape = true
    }

  } else if (dentifriceSort === false && imageDuTube === 0) {
    // 2e clic : le dentifrice sort (seulement si le tube est encore plein)
    dentifriceSort = true
    boutX = sourisX - canvas.width * 0.03
    boutY = sourisY + canvas.height * 0.02
    son.currentTime = 0
    son.play()
    sonDebut.currentTime = 0
    sonDebut.play()
    minuteur = setInterval(imageSuivante, tempsParImage)
  }
}

// le dentifrice et le 2 ///////////////////////////////////

// réglages du dentifrice
const grosseurDentifrice = 80
const couleurDentifrice = "#4ecdc4"
const vitesseDuBout = 0.18  /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// ///////////////////////////////////
/////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// ////////////////////////////////////////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// ////////////////////////////////////////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// ////////////////////////////////////////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// ////////////////////////////////////////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// ///////////////////////////////////
/////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// ///////////////////////////////////
/////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// /////////////////////////////////// ///////////////////////////////////
// réglages du 2
const deuxX = 0.6    
const deuxY = 0.36       
const deuxTaille = 0.8
const deuxEpaisseur = 50

// ce qui change
let dentifriceSort = false // true = le dentifrice est en train de sortir
let boutX = 0             
let boutY = 0

// 2 ème canvas : le calque du dentifrice 
// Le dentifrice reste dessiné dessus.
const calque = document.createElement("canvas")
const cctx = calque.getContext("2d") // le pinceau du calque


// le tube ///////////////////////////////////

// réglages
const tubeX = 0.1          
const tubeY = 0.14
const tubeLargeur = 0.75
const tubeHauteur = 0.82
const angleDuTube = 146    
const tempsParImage = 5000 

// ce qui change
let imageDuTube = 0     // quelle image on montre de 0 à 5
let tubeAttrape = false // true = le tube suit la souris
let minuteur = 0        // change l'image du tube

// passe à l'image suivante du tube
function imageSuivante() {
  imageDuTube = imageDuTube + 1

  // à la dernière image, le tube est vide : on arrête tout
  if (imageDuTube === 5) {
    dentifriceSort = false
    clearInterval(minuteur)
    son.pause()
    son.currentTime = 0
    // 1,5 seconde après, fondu vers le blanc
    setTimeout(function () {
      fonduFinalLance = true
      versBlanc = 1
    }, 1500)
  }
}


// la taille de l'écran ///////////////////////////////////

function ajusteLaTaille() {
  // changer la taille efface le calque : on copie le dentifrice, puis on le recolle
  const copie = cctx.getImageData(0, 0, calque.width, calque.height)

  canvas.width = window.innerWidth
  canvas.height = window.innerHeight
  calque.width = window.innerWidth
  calque.height = window.innerHeight

  cctx.putImageData(copie, 0, 0)
}


// l'animation ///////////////////////////////////

function animation(temps) {
  const facteur = dernierTempsAnimation === 0 ? 1 : Math.min((temps - dernierTempsAnimation) / 1000 * 60, 6)
  dernierTempsAnimation = temps

  // ----- le décor -----
  ctx.drawImage(fond, 0, 0, canvas.width, canvas.height)
  ctx.drawImage(carreaux, 0, 0, canvas.width, canvas.height)
  ctx.drawImage(bouchon, canvas.width * tubeX, canvas.height * tubeY, canvas.width * tubeLargeur, canvas.height * tubeHauteur)

  // ----- le dentifrice -----
  if (dentifriceSort === true) {
    // on retient l'ancienne place du bout
    const ancienX = boutX
    const ancienY = boutY

    // le bout fait une partie du chemin vers la souris
    boutX = boutX + (sourisX - canvas.width * 0.03 - boutX) * vitesseDuBout
    boutY = boutY + (sourisY + canvas.height * 0.02 - boutY) * vitesseDuBout

    // on trace un petit trait de l'ancienne place à la nouvelle
    cctx.beginPath()
    cctx.moveTo(ancienX, ancienY)
    cctx.lineTo(boutX, boutY)
    cctx.lineWidth = grosseurDentifrice
    cctx.lineCap = "round"         
    cctx.strokeStyle = couleurDentifrice
    cctx.stroke()

    // ----- on gomme le "2" -----

    const taille = Math.min(canvas.width / 430, canvas.height / 324) * deuxTaille

    cctx.save()                                            
    cctx.translate(canvas.width * deuxX, canvas.height * deuxY) 
    cctx.scale(taille, taille)                             
    cctx.translate(-221, -162)                              
    cctx.globalCompositeOperation = "destination-out"       // le pinceau devient une gomme

    // La forme du 2 : une suite de courbes.
    // Les 2 derniers chiffres de chaque ligne = où la courbe arrive.
    // Les 4 premiers = comment elle se plie.
    cctx.beginPath()
    cctx.moveTo(163, 56)
    cctx.bezierCurveTo(161, 59, 156, 68, 150, 74)
    cctx.bezierCurveTo(144, 80, 138, 87, 130, 92)
    cctx.bezierCurveTo(122, 97, 113, 102, 105, 104)
    cctx.bezierCurveTo(97, 106, 87, 106, 82, 104)
    cctx.bezierCurveTo(77, 102, 73, 98, 73, 94)
    cctx.bezierCurveTo(73, 90, 77, 85, 82, 81)
    cctx.bezierCurveTo(87, 77, 96, 72, 105, 70)
    cctx.bezierCurveTo(114, 68, 125, 67, 135, 67)
    cctx.bezierCurveTo(145, 67, 157, 69, 165, 72)
    cctx.bezierCurveTo(173, 75, 180, 80, 184, 85)
    cctx.bezierCurveTo(188, 90, 191, 97, 191, 105)
    cctx.bezierCurveTo(191, 113, 189, 124, 185, 132)
    cctx.bezierCurveTo(181, 140, 176, 148, 168, 155)
    cctx.bezierCurveTo(160, 162, 151, 169, 140, 176)
    cctx.bezierCurveTo(129, 183, 114, 190, 102, 196)
    cctx.bezierCurveTo(90, 202, 78, 209, 70, 215)
    cctx.bezierCurveTo(62, 221, 58, 226, 57, 231)
    cctx.bezierCurveTo(56, 236, 59, 241, 64, 245)
    cctx.bezierCurveTo(69, 249, 76, 252, 85, 254)
    cctx.bezierCurveTo(94, 256, 107, 258, 118, 258)
    cctx.bezierCurveTo(129, 258, 140, 258, 152, 256)
    cctx.bezierCurveTo(164, 254, 178, 251, 188, 248)
    cctx.bezierCurveTo(198, 245, 207, 240, 213, 236)
    cctx.bezierCurveTo(219, 232, 223, 226, 224, 221)
    cctx.bezierCurveTo(225, 216, 221, 212, 217, 209)
    cctx.bezierCurveTo(213, 206, 206, 205, 200, 206)
    cctx.bezierCurveTo(194, 207, 185, 210, 178, 213)
    cctx.bezierCurveTo(171, 216, 162, 222, 157, 227)
    cctx.bezierCurveTo(152, 232, 148, 237, 147, 242)
    cctx.bezierCurveTo(146, 247, 148, 252, 152, 256)
    cctx.bezierCurveTo(156, 260, 162, 263, 170, 265)
    cctx.bezierCurveTo(178, 267, 188, 268, 200, 268)
    cctx.bezierCurveTo(212, 268, 228, 266, 245, 265)
    cctx.bezierCurveTo(262, 264, 277, 262, 300, 260)
    cctx.bezierCurveTo(323, 258, 371, 253, 385, 252)
    cctx.lineWidth = deuxEpaisseur / taille
    cctx.lineJoin = "round"
    cctx.stroke()
    cctx.restore()               
  }

  ctx.drawImage(calque, 0, 0) // on pose le calque sur la scène

  // ----- le tube -----
  let image = tube0
  if (imageDuTube === 1) image = tube1
  if (imageDuTube === 2) image = tube2
  if (imageDuTube === 3) image = tube3
  if (imageDuTube === 4) image = tube4
  if (imageDuTube === 5) image = tube5

  const largeur = canvas.width * tubeLargeur
  const hauteur = canvas.height * tubeHauteur

  if (tubeAttrape === true) {
    // le tube suit la souris, penché
    ctx.save()
    ctx.translate(sourisX, sourisY)
    ctx.rotate(angleDuTube * Math.PI / 180)
    ctx.drawImage(image, -largeur * 0.7, -hauteur * 0.65, largeur, hauteur)
    ctx.restore()
  } else {
    // le tube est posé à sa place
    ctx.drawImage(image, canvas.width * tubeX, canvas.height * tubeY, largeur, hauteur)
  }

  // ----- le fondu blanc -----
  // le blanc se rapproche un peu de sa cible à chaque image
  const vitesseParImage = introTerminee ? 0.095 : 0.065
  const vitesseDuFondu = 1 - Math.pow(1 - vitesseParImage, facteur)
  blanc = blanc + (versBlanc - blanc) * vitesseDuFondu
  if (!introTerminee && blanc <= 0.01) introTerminee = true
  if (!finishEnvoye && fonduFinalLance && blanc >= 0.99) {
    blanc = 1
    finishEnvoye = true
    finish()
  }
  ctx.globalAlpha = blanc
  ctx.fillStyle = "white"
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.globalAlpha = 1

  if (!finishEnvoye) requestAnimationFrame(animation) // recommence à la prochaine image
}



// c'est parti ! ///////////////////////////////////

window.addEventListener("pointermove", bougeSouris)
window.addEventListener("resize", ajusteLaTaille)
canvas.addEventListener("click", clic)

ajusteLaTaille()
requestAnimationFrame(animation)