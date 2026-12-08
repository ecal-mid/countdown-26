import { jeepUrl, dimensionsJeep } from "../gabriel_0/jeep.js"
import { createEngine } from "countdown-engine"
import { creerMoteurCircuit } from "../gabriel_0/circuitTransitions.ts"
import { createCar, stepCar, stepTime } from "../gabriel_0/driving.mjs"
import { installerCommandes } from "../gabriel_0/commandes.js"
import { cadrerPiste } from "../gabriel_0/cadrage-piste.js"
import { creerRespawn } from "../gabriel_0/respawn.js"

const { renderer, run, finish } = creerMoteurCircuit(createEngine, 2, [new URL("./Piste_2_Transparent.png", import.meta.url).href, new URL("./Porte_2.png", import.meta.url).href])
const { ctx, canvas } = renderer

const voiture = new Image()
voiture.src = jeepUrl

const piste = new Image()
piste.src = new URL("./Piste_2_Transparent.png", import.meta.url)

const imageMasque = new Image()
imageMasque.src = new URL("./Masque_Piste.png", import.meta.url)

const porte = new Image()
porte.src = new URL("./Porte_2.png", import.meta.url)

const taillePiste = 400
const reglages = {
  speed: 6,
  brakeSpeed: 5,
  steering: 38,
  frontGrip: 4.8,
  rearGrip: 5.2,
  handbrakeGrip: 27,
  releaseTime: 0.1,
  yawDamping: 1.4,
  gravity: 16
}
const pixelsParMetre = 20
let physique
let tempsAccumule = 0

let masquePiste
const touches = installerCommandes()
const respawn = creerRespawn(recommencer)
let positionVoiture
let directionVoiture
let vitesse
let rotationSortie
let aPerduLeControle
let estArrivee

function recommencer() {
  touches.clear()
  respawn.effacer()
  positionVoiture = { x: 0, y: 0 }
  directionVoiture = -Math.PI / 2
  physique = createCar(reglages.speed, 0, 0, directionVoiture)
  tempsAccumule = 0
  vitesse = reglages.speed * pixelsParMetre
  rotationSortie = 0
  aPerduLeControle = false
  estArrivee = false
}

function estSurLaPiste(x, y) {
  if (x < 0 || x >= taillePiste || y < 0 || y >= taillePiste) return false
  const indexAlpha = (Math.floor(y) * taillePiste + Math.floor(x)) * 4 + 3
  return masquePiste[indexAlpha] >= 128
}

function dessinerRoute() {
  if (!masquePiste) {
    const masque = document.createElement("canvas")
    masque.width = masque.height = taillePiste
    const contexteMasque = masque.getContext("2d")
    contexteMasque.drawImage(imageMasque, 0, 0, taillePiste, taillePiste)
    masquePiste = contexteMasque.getImageData(0, 0, taillePiste, taillePiste).data
  }

  const { gauche, haut, echelle, taille: tailleAffichee } = cadrerPiste(canvas.width, canvas.height, 2)
  const depart = { x: gauche + 270 * echelle, y: haut + 310 * echelle }
  const arrivee = { x: gauche + 148 * echelle, y: haut + 165 * echelle }

  ctx.drawImage(piste, gauche, haut, tailleAffichee, tailleAffichee)
  return { depart, arrivee, gauche, haut, echelle, tailleAffichee }
}

function update(dt) {
  dt = Math.min(dt, 0.1)
  ctx.fillStyle = "white"
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  if (!canvas.width || !canvas.height || !piste.naturalWidth || !imageMasque.naturalWidth) return
  const { depart, arrivee, gauche, haut, echelle, tailleAffichee } = dessinerRoute()
  if (!voiture.naturalWidth) {
    if (porte.naturalWidth) ctx.drawImage(porte, gauche, haut, tailleAffichee, tailleAffichee)
    return
  }

  const freine = touches.has("ArrowDown")
  if (!estArrivee) {
    if (aPerduLeControle) {
      vitesse = Math.min(200, vitesse + 500 * dt)
      rotationSortie += 15 * dt
      positionVoiture.x += Math.sin(directionVoiture) * vitesse * dt
      positionVoiture.y -= Math.cos(directionVoiture) * vitesse * dt
    } else {
      const braquage = Number(touches.has("ArrowRight")) - Number(touches.has("ArrowLeft"))
      tempsAccumule += dt
      while (tempsAccumule >= stepTime) {
        stepCar(physique, braquage, freine, reglages)
        tempsAccumule -= stepTime
      }
      positionVoiture.x = physique.x * pixelsParMetre
      positionVoiture.y = physique.y * pixelsParMetre
      directionVoiture = physique.heading
      vitesse = Math.hypot(physique.vx, physique.vy) * pixelsParMetre
    }
  }

  let x = depart.x + positionVoiture.x * echelle
  let y = depart.y + positionVoiture.y * echelle
  if (!estArrivee && !aPerduLeControle) {
    const xPiste = (x - gauche) / echelle
    const yPiste = (y - haut) / echelle
    if (!estSurLaPiste(xPiste, yPiste)) aPerduLeControle = true
  }

  if (!aPerduLeControle && Math.hypot(x - arrivee.x, y - arrivee.y) < 14 * echelle) {
    estArrivee = true
    directionVoiture = Math.PI
  }
  if (estArrivee) {
    x = arrivee.x
    y = arrivee.y
  }

  let angleImage = directionVoiture
  if (aPerduLeControle) angleImage += rotationSortie

  const { largeur, hauteur } = dimensionsJeep(40 * 268 / 309 * echelle)
  respawn.dessiner(dt, ctx, voiture, largeur, hauteur, depart.x, depart.y, echelle)
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angleImage)
  ctx.drawImage(voiture, -largeur / 2, -hauteur / 2, largeur, hauteur)
  ctx.restore()

  if (porte.naturalWidth) ctx.drawImage(porte, gauche, haut, tailleAffichee, tailleAffichee)

  if (aPerduLeControle) respawn.actualiser(dt, positionVoiture, directionVoiture, angleImage, vitesse)
  if (estArrivee) finish()
}

recommencer()
run(update)
