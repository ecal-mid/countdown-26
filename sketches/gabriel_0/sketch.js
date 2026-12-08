import { jeepUrl, dimensionsJeep } from "./jeep.js"
import { createEngine } from "countdown-engine"
import { creerMoteurCircuit } from "./circuitTransitions.ts"
import { createCar, stepCar, stepTime } from "./driving.mjs"
import { installerCommandes } from "./commandes.js"
import { cadrerPiste, configurerTextePiste, limiterChiffre, taillePiste as tailleRoute } from "./cadrage-piste.js"
import { creerRespawn } from "./respawn.js"

const { renderer, run, finish } = creerMoteurCircuit(createEngine, 0, [new URL("./Piste_0.png", import.meta.url).href, new URL("./Porte_0.png", import.meta.url).href])
const { ctx, canvas } = renderer

function dessinerChiffre(ctx, canvas) {
  const x = canvas.width / 2
  const y = canvas.height / 2

  ctx.fillStyle = "white"
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  ctx.fillStyle = "black"
  configurerTextePiste(ctx)
  ctx.fillText("0", x, y)
}

const route = document.createElement("canvas")
route.width = route.height = tailleRoute
const ctxRoute = route.getContext("2d")
const limitesChiffre = limiterChiffre(ctxRoute, "0")

// Les deux bords de la boucle dans les coordonnées du rendu Blender (400 × 400).
const boucle = new Path2D(
  "M 221 37 C 293 37 319 94 319 187 C 319 282 289 340 221 340 " +
  "C 153 340 122 285 122 187 C 122 94 149 37 221 37 Z " +
  "M 221 72 C 261 72 278 109 278 187 C 278 267 261 307 221 307 " +
  "C 181 307 165 267 165 187 C 165 110 180 72 221 72 Z"
)
const centre = { x: 221, y: 187 }
const depart = { x: centre.x, y: 323 }

function surLaRoute(x, y) {
  return ctxRoute.isPointInPath(boucle, x, y, "evenodd")
}

const decor = new Image()
decor.src = new URL("./Piste_0.png", import.meta.url)

const porte = new Image()
porte.src = new URL("./Porte_0.png", import.meta.url)

const voiture = new Image()
voiture.src = jeepUrl

const touches = installerCommandes()
const respawn = creerRespawn(recommencer)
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
let position
let direction
let vitesse
let rotationSortie
let aPerduLeControle
let estArrivee
let anglePrecedent
let progressionTour

function recommencer() {
  touches.clear()
  respawn.effacer()
  position = { x: depart.x, y: depart.y }
  direction = Math.PI / 2
  physique = createCar(reglages.speed, 0, 0, direction)
  tempsAccumule = 0
  vitesse = reglages.speed * pixelsParMetre
  rotationSortie = 0
  aPerduLeControle = false
  estArrivee = false
  anglePrecedent = Math.atan2(depart.y - centre.y, depart.x - centre.x)
  progressionTour = 0
}

function update(dt) {
  dt = Math.min(dt, 0.1)
  const decorCharge = decor.naturalWidth > 0
  ctx.fillStyle = "white"
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  const { echelle, gauche, haut } = cadrerPiste(canvas.width, canvas.height, 0,
    decorCharge ? undefined : limitesChiffre)
  ctx.translate(gauche, haut)
  ctx.scale(echelle, echelle)
  if (decorCharge) ctx.drawImage(decor, 0, 0, tailleRoute, tailleRoute)
  else dessinerChiffre(ctx, route)

  if (!decorCharge || !voiture.naturalWidth) return

  const freine = touches.has("ArrowDown")
  if (!estArrivee) {
    if (!surLaRoute(position.x, position.y)) aPerduLeControle = true

    if (!aPerduLeControle) {
      const angle = Math.atan2(position.y - centre.y, position.x - centre.x)
      const variation = angle - anglePrecedent
      progressionTour += Math.atan2(Math.sin(variation), Math.cos(variation))
      anglePrecedent = angle

      if (Math.abs(progressionTour) >= 2 * Math.PI) {
        position = { ...depart }
        estArrivee = true
      }
    }
  }

  if (aPerduLeControle) {
    vitesse = Math.min(200, vitesse + 500 * dt)
    rotationSortie += 15 * dt
  } else if (!estArrivee) {
    const braquage = Number(touches.has("ArrowRight")) - Number(touches.has("ArrowLeft"))
    const xAvant = physique.x
    const yAvant = physique.y
    tempsAccumule += dt
    while (tempsAccumule >= stepTime) {
      stepCar(physique, braquage, freine, reglages)
      tempsAccumule -= stepTime
    }
    position.x += (physique.x - xAvant) * pixelsParMetre
    position.y += (physique.y - yAvant) * pixelsParMetre
    direction = physique.heading
    vitesse = Math.hypot(physique.vx, physique.vy) * pixelsParMetre
  }

  let angleImage = direction + rotationSortie

  const { largeur, hauteur } = dimensionsJeep(40)
  respawn.dessiner(dt, ctx, voiture, largeur, hauteur)
  ctx.save()
  ctx.translate(position.x, position.y)
  ctx.rotate(angleImage)
  ctx.drawImage(voiture, -largeur / 2, -hauteur / 2, largeur, hauteur)
  ctx.restore()

  if (porte.naturalWidth) ctx.drawImage(porte, 0, 0, tailleRoute, tailleRoute)

  if (estArrivee) finish()

  if (aPerduLeControle && !estArrivee) {
    const avance = vitesse * dt
    position.x += Math.sin(direction) * avance
    position.y -= Math.cos(direction) * avance
  }

  if (aPerduLeControle) respawn.actualiser(dt, position, direction, angleImage, vitesse)
}

recommencer()
run(update)
