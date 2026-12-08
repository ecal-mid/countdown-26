import { createEngine } from "countdown-engine"
import { VerletPhysics, DragManager } from "countdown-utils"

const { renderer, input, math, run, finish, audio } = createEngine()
const { ctx, canvas } = renderer


// responsive : tout est placé sur l'image de 2000 px, puis mis à l'échelle de l'écran
const echelle = Math.min(canvas.width, canvas.height) / 2000

// bord gauche / droit du canvas, en px de l'image
const bord = canvas.width / 2 / echelle


const physics = new VerletPhysics()
physics.gravityY = 2000 * echelle

const dragManager = new DragManager()

let backgroundw = 2000
let backgroundwh = 2000
let xbckgrnd = -backgroundw / 2
let ybckgrnd = -backgroundwh / 2

let targetw = backgroundw / 6
let targeth = backgroundw / 6
let xtrgt = -targetw / 2
let ytrgt = -targeth / 2

var imglampadaire = new Image()
imglampadaire.src = './lampadaire.png'

var imgparabole = new Image()
imgparabole.src = './parabole.png'

var imgantenne = new Image()
imgantenne.src = './antenne.png'

var imgpanneau = new Image()
imgpanneau.src = './panneau.png'

var imgeclair = new Image()
imgeclair.src = './eclair.png'

// éclair : centré sur le canvas, à la hauteur de la souris
let eclairw = 1600
let eclairh = 1600

let eclair = false


// négatif + éclair pendant 200 ms

function electrocution() {

	canvas.style.filter = "invert(1)"

	eclair = true

	impactSound.play({
		rate: 1 + Math.random() * 0.3,
		volume: 0.5 + Math.random() * 0.1
	})


	setTimeout(() => {
		canvas.style.filter = "none"
		eclair = false

	}, 200)
}


const objects = []

createObject(-285, -250, 400, imgparabole)
createObject(400, 200, 450, imgpanneau)
createObject(600, -700, 450, imgantenne)


function createObject(x, y, radius, img) {
	const obj = {
		img: img,
		x: x,
		y: y,
		radius: radius,
		vx: 0,
		vy: -1000,
		fixed: true,
	}

	objects.push(obj)
	return obj
}


const gravity = 4000
const bounce = 0.01
const stretch = 0.000001
const rotation = 0.00003   // très légère rotation liée à la vitesse

const cables = []

const rayonCable = 50 * echelle   // rayon des points du câble : pour l'attraper, et pour le curseur

// positions en px de l'image : le début est accroché au poteau, la fin au bord du canvas ou au-delà
function createCable(xstart, ystart, xend, yend) {
	const chain = physics.createChain({
		startPositionX: canvas.width / 2 + xstart * echelle,
		startPositionY: canvas.height / 2 + ystart * echelle,
		endPositionX: canvas.width / 2 + xend * echelle,
		endPositionY: canvas.height / 2 + yend * echelle,
		elementCount: 23,
		linkOptions: {
			stiffness: 1
		},
		bodyOptions: {
			drag: 0.1,
			radius: rayonCable
		}
	})

	chain.bodies[0].isFixed = true
	chain.bodies[chain.bodies.length - 1].isFixed = true

	for (const o of chain.bodies) {
		if (o.isFixed) continue
		dragManager.createDragObject({
			target: o,
			onStartDrag: o => {
				o.isFixed = true

				// câble touché : négatif + éclair, et il se détache du poteau
				if (chain.bodies[0].isFixed) {
					chain.bodies[0].isFixed = false
					impactSound.play({
						rate: 1 + Math.random() * 0.3,
						volume: 0.5 + Math.random() * 0.1
					})
					electrocution()
				}
			},
			onStopDrag: o => {
				o.isFixed = false
			}
		})
	}

	cables.push(chain)
	return chain
}

createCable(100, -500, -bord - 1000, -1000)
createCable(100, -500, -bord - 100 - 1000, -300)

createCable(200, -500, bord + 100, -200)
createCable(100, 750, bord + 100, 150)

createCable(-130, 560, -bord - 100, 560)


// les câbles se posent avant le lancement : rien ne bouge au départ
for (let i = 0; i < 300; i++) {
	physics.update(1 / 60)
}


// fin : tout est détaché, on attend 5 secondes, le mât est électrifié, puis finish

let toutDetache = false
let tempsDepuisDetache = 0
let fini = false

const attenteMat = 5   // secondes entre le dernier élément détaché et le mât électrifié


let imagesMesure = 0
let tempsMesure = 0
let debutMesure = performance.now()

const impactSound = await audio.load("./eclair.mp3")

run(update)



function update(dt) {

	imagesMesure++
	tempsMesure += dt
	if (performance.now() - debutMesure > 1000) {
		console.log("update par seconde :", imagesMesure, "| temps du jeu par seconde :", tempsMesure.toFixed(2))
		imagesMesure = 0
		tempsMesure = 0
		debutMesure = performance.now()
	}
	// physique cable (pas de sol : les câbles détachés pendent librement)
	dragManager.update(input.getX(), input.getY(), input.isPressed())
	physics.update(dt)


	const mouseX = (input.getX() - canvas.width / 2) / echelle
	const mouseY = (input.getY() - canvas.height / 2) / echelle
	const pressed = input.isPressed()

	// survol
	for (const obj of objects) {

		if (!obj.fixed) continue

		const dx = mouseX - obj.x
		const dy = mouseY - obj.y

		// négatif + changement d'état

		if (pressed && Math.abs(dx) < obj.radius && Math.abs(dy) < obj.radius) {

			obj.fixed = false

			electrocution()
		}

	}

	// curseur : la main avec le doigt au-dessus de tout ce qu'on peut cliquer

	let cliquable = false

	// les objets encore accrochés
	for (const obj of objects) {
		if (obj.fixed && Math.abs(mouseX - obj.x) < obj.radius && Math.abs(mouseY - obj.y) < obj.radius) {
			cliquable = true
		}
	}

	// les points des câbles qu'on peut attraper (tous sauf les deux bouts)
	for (const chain of cables) {
		for (let i = 1; i < chain.bodies.length - 1; i++) {
			const dx = input.getX() - chain.bodies[i].positionX
			const dy = input.getY() - chain.bodies[i].positionY
			if (Math.sqrt(dx * dx + dy * dy) < rayonCable) {
				cliquable = true
			}
		}
	}

	canvas.style.cursor = cliquable ? "pointer" : "default"

	// physique
	for (const obj of objects) {

		if (obj.fixed) continue

		obj.vy += gravity * dt
		if (obj.x > 0) {
			obj.vx += gravity / 4 * dt
		} else {
			obj.vx += -gravity / 4 * dt
		}
		obj.x += obj.vx * dt
		obj.y += obj.vy * dt
	}


	// tout est détaché : les objets sont tombés et les câbles ne tiennent plus au poteau

	if (!toutDetache) {
		toutDetache = true
		for (const obj of objects) {
			if (obj.fixed) toutDetache = false
		}
		for (const chain of cables) {
			if (chain.bodies[0].isFixed) toutDetache = false
		}
	}

	if (toutDetache) {
		tempsDepuisDetache += dt
	}

	// mât électrifié, puis fin

	if (toutDetache && tempsDepuisDetache > attenteMat && !fini) {

		fini = true

		electrocution()

		setTimeout(() => {
			finish()
		}, 200)
	}



	ctx.reset()
	ctx.translate(canvas.width / 2, canvas.height / 2)

	// lampadaire
	ctx.beginPath()
	ctx.rect(-canvas.width / 2, -canvas.height / 2, canvas.width, canvas.height)
	ctx.fillStyle = "white"
	ctx.fill()

	// à partir d'ici, on dessine en px de l'image, à l'échelle de l'écran
	ctx.scale(echelle, echelle)

	ctx.beginPath()
	ctx.drawImage(imglampadaire, xbckgrnd, ybckgrnd, backgroundw, backgroundwh)
	ctx.fillStyle = "white"
	ctx.fill()

	// dessin carré
	for (const obj of objects) {

		const speed = Math.abs(obj.vy)
		const s = Math.min(speed * stretch, 0.5)
		const scaleX = 1 - s
		const scaleY = 1 + s

		// rotation : plus l'objet tombe vite, plus il penche, du côté où il part
		const vitesse = Math.sqrt(obj.vx * obj.vx + obj.vy * obj.vy)
		const angle = Math.sign(obj.vx) * vitesse * rotation

		ctx.save()
		ctx.translate(obj.x, obj.y)
		ctx.rotate(angle)
		ctx.scale(scaleX, scaleY)
		ctx.beginPath()
		ctx.drawImage(obj.img, - obj.radius, -obj.radius, obj.radius * 2, obj.radius * 2)
		ctx.fillStyle = "black"
		ctx.fill()
		ctx.restore()
	}

	// éclair : il part du haut du canvas, centré sur la souris en x

	if (eclair) {
		ctx.drawImage(imgeclair, mouseX - eclairw / 2, - canvas.height / 2 / echelle, eclairw, eclairh)
	}


	// câbles

	ctx.resetTransform()

	ctx.lineWidth = 10 * echelle
	ctx.strokeStyle = "black"
	ctx.lineJoin = "round"

	for (const chain of cables) {
		ctx.beginPath()
		ctx.moveTo(chain.bodies[0].positionX, chain.bodies[0].positionY)
		for (const body of chain.bodies) {
			ctx.lineTo(body.positionX, body.positionY)
		}
		ctx.stroke()
	}

}