import { jeepUrl, dimensionsJeep } from "../gabriel_0/jeep.js"
import { createEngine } from "countdown-engine"
import { creerMoteurCircuit } from "../gabriel_0/circuitTransitions.ts"
import { createCar, stepCar, stepTime } from "../gabriel_0/driving.mjs"
import { installerCommandes } from "../gabriel_0/commandes.js"
import { cadrerPiste } from "../gabriel_0/cadrage-piste.js"

const { renderer, run, finish } = creerMoteurCircuit(createEngine, 1, [new URL("./Piste_1.png", import.meta.url).href, new URL("./Porte_1.png", import.meta.url).href])
const { ctx, canvas } = renderer

const decor = new Image()
decor.src = new URL("./Piste_1.png", import.meta.url)

const porte = new Image()
porte.src = new URL("./Porte_1.png", import.meta.url)

//image Voiture !!
const voiture = new Image()
voiture.src = jeepUrl

let positionVoiture = null
const arrivee = { x: 100, y: 100 }
let estArrivee = false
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
let vitesse = reglages.speed * pixelsParMetre
let directionVoiture = 0
const touches = installerCommandes()

function recommencer() {
	touches.clear()
	positionVoiture = null
	estArrivee = false
	directionVoiture = 0
	vitesse = reglages.speed * pixelsParMetre
	estEntreeSurLaRoute = false
	aPerduLeControle = false
	rotationSortie = 0
	tempsDepuisSortie = 0
	ancienneVoiture = null
}

let estEntreeSurLaRoute = false
let aPerduLeControle = false
let rotationSortie = 0
let tempsDepuisSortie = 0
let ancienneVoiture = null



function update(dt) {
  dt = Math.min(dt, 0.1)
	const freine = touches.has("ArrowDown")
	const decorCharge = decor.naturalWidth > 0 && porte.naturalWidth > 0
	ctx.fillStyle = "white"
	ctx.fillRect(0, 0, canvas.width, canvas.height)

	ctx.fillStyle = "black"
	ctx.textBaseline = "middle"
	ctx.font = `bold ${canvas.height}px "Helvetica Neue", Helvetica, sans-serif`
	ctx.textAlign = "center"
	//ctx.fillText("1", 0, 0)

//tracé du 1

ctx.strokeStyle = "black"
const { echelle, gauche, haut } = cadrerPiste(canvas.width, canvas.height, 1)
ctx.translate(gauche, haut)
ctx.scale(echelle, echelle)

// taille route
ctx.lineWidth = 55
ctx.lineJoin = "round"
ctx.lineCap = "round"

ctx.beginPath()
ctx.moveTo(200, 350) // Bas du 1
ctx.lineTo(200, 50)  // Elle monte
ctx.lineTo(arrivee.x, arrivee.y) // Elle suit la diagonale
if (decorCharge) {
	ctx.drawImage(decor, 0, 0, 400, 400)
} else {
	ctx.stroke()
}


// Dessiner et déplacer la voiture.
if (voiture.naturalWidth > 0) {
	const { largeur, hauteur } = dimensionsJeep(40 * 355 / 309)

if (positionVoiture === null) {
	positionVoiture = { x: 200, y: 350 }
  physique = createCar(reglages.speed, 0, 0, directionVoiture)
  tempsAccumule = 0
}

	// Convertir la position de la voiture en coordonnées du canvas.
const centreX = gauche + positionVoiture.x * echelle
const centreY = haut + positionVoiture.y * echelle

const surLaRoute = ctx.isPointInStroke(centreX, centreY)

	if (surLaRoute) {
	estEntreeSurLaRoute = true
} else if (estEntreeSurLaRoute) {
	aPerduLeControle = true
}

if (surLaRoute && !aPerduLeControle && !estArrivee &&
    Math.hypot(positionVoiture.x - arrivee.x, positionVoiture.y - arrivee.y) < 14) {
	positionVoiture = { ...arrivee }
	estArrivee = true
}

if (!aPerduLeControle && !estArrivee) {
  const braquage = Number(touches.has("ArrowRight")) - Number(touches.has("ArrowLeft"))
    const xAvant = physique.x
    const yAvant = physique.y
    tempsAccumule += dt
    while (tempsAccumule >= stepTime) {
      stepCar(physique, braquage, freine, reglages)
      tempsAccumule -= stepTime
    }
    positionVoiture.x += (physique.x - xAvant) * pixelsParMetre
    positionVoiture.y += (physique.y - yAvant) * pixelsParMetre
    directionVoiture = physique.heading
    vitesse = Math.hypot(physique.vx, physique.vy) * pixelsParMetre
}
let angleImage = directionVoiture

if (aPerduLeControle) {
	tempsDepuisSortie += dt
	vitesse = Math.min(200, vitesse + 500 * dt)
	rotationSortie = rotationSortie + 15 * dt
	angleImage = angleImage + rotationSortie
}
if (ancienneVoiture) {
	const crash = ancienneVoiture
	crash.vitesse = Math.min(200, crash.vitesse + 500 * dt)
	crash.x += Math.sin(crash.direction) * crash.vitesse * dt
	crash.y -= Math.cos(crash.direction) * crash.vitesse * dt
	crash.angle += 15 * dt

	ctx.save()
	ctx.translate(crash.x, crash.y)
	ctx.rotate(crash.angle)
	ctx.drawImage(voiture, -largeur / 2, -hauteur / 2, largeur, hauteur)
	ctx.restore()
}
	ctx.save()
	ctx.translate(positionVoiture.x, positionVoiture.y)
	ctx.rotate(angleImage)
	ctx.drawImage(voiture, -largeur / 2, -hauteur / 2, largeur, hauteur)
	ctx.restore()

	if (decorCharge) ctx.drawImage(porte, 0, 0, 400, 400)

	if (estArrivee) {
		finish()
		return
	}

	// À un angle de 0, le nez de la voiture pointe vers le haut.
	if (aPerduLeControle) {
	const avance = vitesse * dt
	positionVoiture.x += Math.sin(directionVoiture) * avance
	positionVoiture.y -= Math.cos(directionVoiture) * avance
	}
	if (aPerduLeControle && tempsDepuisSortie >= 1) {
		const crash = {
			...positionVoiture,
			direction: directionVoiture,
			angle: angleImage,
			vitesse
		}

		recommencer()
		ancienneVoiture = crash
	}
}

}

run(update)
