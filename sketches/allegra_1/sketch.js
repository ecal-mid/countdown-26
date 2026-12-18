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

const sonsChien = await Promise.all([
	audio.load(new URL("./Son/sonChien_1.mp3", import.meta.url).href),
	audio.load(new URL("./Son/sonChien_2.mp3", import.meta.url).href),
	audio.load(new URL("./Son/sonChien_3.mp3", import.meta.url).href)
])
let dernierSonChien
let pauseSon = 0
let svgSurvole = false

const spring = new Spring({
	position: -largeurScene / 2 - 500, // start position
	target: 0,
	frequency: 1.2, // oscillations per second (approximate)
	halfLife: 0.25 // time until amplitude is halved
})

///importe svg
const tete = new Image()
tete.src = new URL("./SVG_hotdog/tete.svg", import.meta.url).href

const queue = new Image()
queue.src = new URL("./SVG_hotdog/queue.svg", import.meta.url).href

const oignonClair = new Image()
oignonClair.src = new URL("./SVG_hotdog/oigon clair.svg", import.meta.url).href

// const oignonFonce = new Image()
// oignonFonce.src = new URL("./SVG_hotdog/oignon foncé.svg", import.meta.url).href
// "oignon foncé.svg" is missing: use the light onion
const oignonFonce = oignonClair

const oignonClair2 = new Image()
oignonClair2.src = new URL("./SVG_hotdog/oigon clair_2.svg", import.meta.url).href

// const oignonFonce2 = new Image()
// oignonFonce2.src = new URL("./SVG_hotdog/oignon foncé_2.svg", import.meta.url).href
// "oignon foncé_2.svg" is missing: use the light onion
const oignonFonce2 = oignonClair2

const variantesOignons = [
	{ clair: oignonClair, fonce: oignonFonce },
	{ clair: oignonClair2, fonce: oignonFonce2 }
]

const leg = new Image()
leg.src = new URL("./SVG_hotdog/legs.svg", import.meta.url).href

const ketchup = new Image()
ketchup.src = new URL("./SVG_hotdog/Ketchup.svg", import.meta.url).href

const pain = new Image()
pain.src = new URL("./SVG_hotdog/Pain.svg", import.meta.url).href

const saucisse = new Image()
saucisse.src = new URL("./SVG_hotdog/saucisse.svg", import.meta.url).href

const casesDuUn = [
	[1, 5],
	[2, 4],
	[2, 5],
	[3, 3],
	[3, 5],
	[4, 5],
	[5, 5],
	[6, 5],
	//[6, 4],
	//[6, 6],

]

// setup grille
const oignons = []
const lignes = 10
const colonnes = 10
const tailleCase = 50
const decalageMax = 10
const echelleOignon = 1
const densiteOignons = 0.25

for (let ligne = 0; ligne < lignes; ligne++) {
	for (let colonne = 0; colonne < colonnes; colonne++) {
		const decalageX = (Math.random() * 2 - 1) * decalageMax
		const decalageY = (Math.random() * 2 - 1) * decalageMax

		oignons.push({
			ligne,
			colonne,
			/////
			peutChanger: casesDuUn.some(
				([ligneDuUn, colonneDuUn]) =>
					ligneDuUn === ligne && colonneDuUn === colonne
			),
			activee: false,
			visibleAuHasard: Math.random() < densiteOignons,
			variante: variantesOignons[Math.floor(Math.random() * variantesOignons.length)],
			x: (colonne + 0.5) * tailleCase + decalageX,
			y: (ligne + 0.5) * tailleCase + decalageY
		})
	}
}

run(dansCadre(update))

let timer = 0;

//dessin pain et saucisse
function update(deltaTime) {

	//timmer pour transition
	const tousActives = oignons.every(oignon => !oignon.peutChanger || oignon.activee)

	if (tousActives) {
		timer += deltaTime
	}

	if (timer >= 1) {
		finish()
		return
	}

	spring.step(deltaTime);
	ctx.translate(spring.position, 0);
	svgSurvole = false

	const x = largeurScene / 2 - 100
	const y = hauteurScene / 2 - 40
	placerSVG(leg, x - 270, y - 120, 1)
	//pain
	placerSVG(pain, x - 200, y - 300, 1)
	// ctx.fillStyle = "#eec354"
	// ctx.beginPath()
	// ctx.roundRect(x - 200, y - 300, 700, 800, 200)
	// ctx.fill()

	placerSVG(queue, x + 50, y + 580, 1)

	///saucisse
	placerSVG(saucisse, x, y - 400, 1)
	// ctx.fillStyle = "#A83535"
	// ctx.beginPath()
	// ctx.roundRect(x, y - 400, 300, 1000, 300)
	// ctx.fill()

	//placerSVG(ketchup, x - 50, y - 200, 1)
	/// ??
	const grilleX = x - 100
	const grilleY = y - 100
	////
	for (const oignon of oignons) {
		if (!oignon.peutChanger && !oignon.visibleAuHasard) continue
		const centreX = grilleX + oignon.x
		const centreY = grilleY + oignon.y
		const { clair, fonce } = oignon.variante
		const demiLargeur = clair.naturalWidth * echelleOignon / 2
		const demiHauteur = clair.naturalHeight * echelleOignon / 2

		const sourisDessus = input.hasStarted()
			&& Math.abs(sourisSceneX - spring.position - centreX) < demiLargeur
			&& Math.abs(sourisSceneY - centreY) < demiHauteur

		if (sourisDessus && oignon.peutChanger) {
			oignon.activee = true
		}

		const image = oignon.activee ? fonce : clair

		placerSVG(
			image,
			centreX - demiLargeur,
			centreY - demiHauteur,
			echelleOignon
		)
		///////
	}

	placerSVG(tete, x - 120, y - 650, 1)

	if (!svgSurvole) {
		pauseSon = 0
	} else if (!dernierSonChien?.isPlaying()) {
		pauseSon -= deltaTime
		if (pauseSon <= 0) {
			const index = Math.floor(Math.random() * sonsChien.length)
			dernierSonChien = sonsChien[index]
			dernierSonChien.play()
			pauseSon = 0.1 + Math.random() * 1.4
		}
	}

}
// foncion pur placer les svg avec paramêttres
function placerSVG(image, x, y, scale) {
	const largeur = image.naturalWidth * scale
	const hauteur = image.naturalHeight * scale
	ctx.drawImage(image, x, y, largeur, hauteur)

	const sourisX = sourisSceneX - spring.position
	const sourisY = sourisSceneY
	if (input.hasStarted() && sourisX >= x && sourisX < x + largeur
		&& sourisY >= y && sourisY < y + hauteur) {
		svgSurvole = true
	}
}
