import { createEngine } from "countdown-engine"

const { renderer, input, math, run, finish, audio } = createEngine()
const { ctx, canvas } = renderer


// principe
//
// 1. au lancement, l'œil s'ouvre image par image (paupiere-4 → paupiere)
// 2. pendant le clic, le temps de clic avance : l'œil fait un bond, tout zoome, les ovales sortent
//    au relâchement, le temps recule : tout se rejoue à l'envers
// 3. à la moitié des ovales : point de non-retour, tout continue de grandir même sans clic
// 4. aux trois quarts : un ovale blanc grandit par-dessus tout jusqu'à remplir le canvas, puis finish()


// images

// paupière : peau autour de l'œil, transparente au centre
var imgpaupiere = new Image()
imgpaupiere.src = './paupiere.png'

// ouverture de l'œil, image par image : de fermé (4) à presque ouvert (1)
var imgpaupiere4 = new Image()
imgpaupiere4.src = './paupiere-4.png'

var imgpaupiere3 = new Image()
imgpaupiere3.src = './paupiere-3.png'

var imgpaupiere2 = new Image()
imgpaupiere2.src = './paupiere-2.png'

var imgpaupiere1 = new Image()
imgpaupiere1.src = './paupiere-1.png'

const ouverture = [imgpaupiere4, imgpaupiere3, imgpaupiere2, imgpaupiere1]

// globe oculaire avec la pupille
var imgoeil = new Image()
imgoeil.src = './oeil.png'

// ovales
var imgovaleBlanc = new Image()
imgovaleBlanc.src = './ovale_blanc.png'

var imgovaleNoir = new Image()
imgovaleNoir.src = './ovale_noir.png'

const images = [imgpaupiere, imgpaupiere4, imgpaupiere3, imgpaupiere2, imgpaupiere1, imgoeil, imgovaleBlanc, imgovaleNoir]

// si une image n'est pas trouvée (nom ou dossier différent), on l'écrit dans la console
for (const img of images) {
  img.onerror = () => {
    console.warn("image introuvable : " + img.src)
  }
}


// tailles : toutes les images sont carrées (1:1)

// responsive : comme le sketch p5 faisait 500 px, toutes les tailles sont données pour un écran de 500 px,
// puis multipliées par echelle (le petit côté de l'écran divisé par 500)
const echelle = Math.min(canvas.width, canvas.height) / 500

const tailleDepart = 700 * echelle    // paupière au repos : un peu plus grande que le petit côté de l'écran
const tailleDepart2 = 120 * echelle   // globe oculaire au repos : la moitié du petit côté de l'écran
let tailleImage = tailleDepart            // paupière, grandit pendant le clic
let tailleImage2 = tailleDepart2          // globe oculaire, grandit pendant le clic

// l'ovale n'occupe que la moitié de la largeur de son png :
// à partir de cette taille d'image, il couvre tout l'écran
const tailleCouvre = Math.max(canvas.width, canvas.height) * 3

// dessine une image carrée avec son centre en (x, y)
// une image pas encore chargée ou introuvable est sautée :
// sinon le navigateur déclenche une erreur qui arrête tout le reste du dessin
function drawCentre(img, x, y, taille) {
  if (!img.complete || img.naturalWidth === 0) {
    return
  }
  ctx.drawImage(img, x - taille / 2, y - taille / 2, taille, taille)
}


// croissance non linéaire : renvoie ce qui a été gagné après "temps" secondes
// "taille" : ce qui est gagné après 1 seconde
// "courbe" : 1 = vitesse constante, plus grand que 1 = part lentement puis accélère
function grandir(temps, taille, courbe) {
  return taille * Math.pow(temps, courbe)
}

// ease : pour t de 0 à 1, part vite puis ralentit
function easeOut(t) {
  return 1 - Math.pow(1 - t, 3)
}


// ouverture de l'œil au lancement

const imagesParSeconde = 3
let debutOuverture = null   // commence quand toutes les images sont chargées


// temps de clic : tout est calculé à partir de lui
// il avance pendant le clic, et recule au relâchement : l'animation se rejoue à l'envers

const vitesseRetour = 2.5   // au relâchement, le temps recule 4 fois plus vite qu'il n'avance

let tempsClic = 0
let avant = performance.now() / 1000


// regard : l'œil suit la souris à 30 %

const suivi = 0.3


// œil : petit bond rapide au clic, puis le zoom prend le relais

const bond = 50 * echelle   // l'œil grossit d'un coup (50 px sur un écran de 500 px)
const dureeBond = 0.25   // en 0.25 s


// zoom de la paupière et du globe pendant le clic

const zoomTaille = 20 * echelle   // ils ont grandi de 20 px (x échelle) après 1 seconde
const zoomCourbe = 3              // plus grand que 1 : le zoom accélère


// ovales : un nombre défini, qui sortent de plus en plus souvent

const ovales = []

const nombreOvales = 70
const nonRetour = Math.round(nombreOvales / 2)         // à partir de ce nombre d'ovales, plus de retour en arrière
const numeroFinal = Math.round(nombreOvales * 3 / 4)   // cet ovale-là, blanc, grandit jusqu'à remplir le canvas

// courbe 2.2 : l'ovale part lentement puis accélère,
// donc les bandes sont serrées au centre et s'élargissent vers le bord
const ovalesTaille = 30 * echelle   // un ovale mesure 30 px (x échelle) après 1 seconde
const ovalesCourbe = 4           // plus grand que 1 : l'ovale accélère

// l'ovale final grandit beaucoup plus vite : il remplit l'écran en 2 secondes environ
const finalTaille = 150 * echelle
const finalCourbe = 3

// intervalle entre deux ovales : il se réduit pendant le clic
const intervalleDepart = 0.9   // secondes entre deux ovales au début du clic
const intervalleBaisse = 0.2   // l'intervalle perd 0.2 s chaque seconde de clic
const intervalleMin = 0.09    // plancher : en dessous de ~0.17 s, l'écran clignote plus
// de 3 fois par seconde (risque pour l'épilepsie photosensible)

const dureeFondu = 0.3   // secondes de fondu au blanc pur, pour effacer les traits du dessin de l'ovale final
const pauseFin = 1       // secondes d'écran blanc avant finish()

let sansRetour = false
let blancDepuis = null   // moment où l'ovale final a rempli le canvas
let prochainBlanc = true

function createOvale(naissance) {
  const final = ovales.length + 1 === numeroFinal
  const o = {
    naissance: naissance,              // en temps de clic
    taille: 0,
    blanc: prochainBlanc || final,     // l'ovale final est toujours blanc
    final: final,
  }
  prochainBlanc = !prochainBlanc
  ovales.push(o)
  return o
}

const impactSound = await audio.load("./hypnose.mp3")

// le son en cours : null quand il ne joue pas
// (play() lance une nouvelle copie du son à chaque appel, il ne faut donc l'appeler qu'une fois par appui)
let son = null


run(update)


function update() {

  // horloge en secondes
  const maintenant = performance.now() / 1000
  const pas = Math.min(maintenant - avant, 0.05)   // temps depuis l'image précédente
  avant = maintenant


  // ouverture de l'œil : elle démarre quand toutes les images sont chargées

  if (debutOuverture === null && images.every(img => img.complete)) {
    debutOuverture = maintenant
  }

  let imageOuverture = 0
  if (debutOuverture !== null) {
    imageOuverture = Math.floor((maintenant - debutOuverture) * imagesParSeconde)
  }
  const ouvert = imageOuverture >= ouverture.length


  // souris : on ne peut cliquer qu'une fois l'œil ouvert

  const mouseX = input.getX() - canvas.width / 2
  const mouseY = input.getY() - canvas.height / 2
  const pressed = ouvert && input.isPressed()


  // temps de clic : il avance pendant le clic (ou toujours, après le point de non-retour),
  // sinon il recule, jamais sous 0

  const avance = pressed || sansRetour

  if (avance) {
    tempsClic = tempsClic + pas
  } else {
    tempsClic = Math.max(0, tempsClic - pas * vitesseRetour)
  }


  // son : il démarre quand on presse, et se coupe dès qu'on relâche
  // à partir de la moitié des ovales (sansRetour), il continue même sans presser

  if (avance && son === null) {
    son = impactSound.play({
      rate: 1,
      volume: 0.5
    })
  }

  if (!avance && son !== null) {
    son.setVolume(0)   // le moteur n'a pas de stop() : on coupe le volume
    son = null
  }


  // regard

  const x = mouseX * suivi
  const y = mouseY * suivi


  // zoom : la paupière grandit de plus en plus vite, le globe fait d'abord un petit bond

  tailleImage = tailleDepart + grandir(tempsClic, zoomTaille, zoomCourbe)
  tailleImage2 = tailleDepart2 + bond * easeOut(Math.min(1, tempsClic / dureeBond)) + grandir(tempsClic, zoomTaille * 0.9, zoomCourbe)


  // l'intervalle se réduit avec le temps de clic, sans passer sous le plancher

  const intervalle = Math.max(intervalleMin, intervalleDepart - intervalleBaisse * tempsClic)


  // nouvel ovale : seulement quand le temps avance, jusqu'au nombre défini

  const dernier = ovales[ovales.length - 1]
  if (avance && ovales.length < nombreOvales && (dernier === undefined || tempsClic - dernier.naissance > intervalle)) {
    createOvale(tempsClic)
  }


  // point de non-retour : à partir de la moitié des ovales, plus de retour en arrière

  if (ovales.length >= nonRetour) {
    sansRetour = true
  }


  // retour en arrière : les ovales nés après ce moment disparaissent, du plus jeune au plus vieux

  while (ovales.length > 0 && ovales[ovales.length - 1].naissance > tempsClic) {
    const o = ovales.pop()
    prochainBlanc = o.blanc   // le prochain ovale reprendra sa couleur
  }


  // chaque ovale grandit depuis sa naissance, de plus en plus vite

  for (const o of ovales) {
    const age = tempsClic - o.naissance
    if (o.final) {
      o.taille = grandir(age, finalTaille, finalCourbe)
    } else {
      o.taille = grandir(age, ovalesTaille, ovalesCourbe)
    }
  }


  // fin : quand l'ovale final remplit tout le canvas, l'écran est blanc → finish() après une pause

  const ovaleFinal = ovales.find(o => o.final)

  if (ovaleFinal && ovaleFinal.taille > tailleCouvre && blancDepuis === null) {
    blancDepuis = maintenant
    setTimeout(() => {
      finish()
    }, pauseFin * 1000)
  }


  // dessin

  ctx.reset()
  ctx.translate(canvas.width / 2, canvas.height / 2)

  // globe oculaire (déjà là sous la paupière pendant l'ouverture)
  drawCentre(imgoeil, x, y, tailleImage2)

  // ovales : on commence au plus jeune qui couvre tout l'écran, ceux d'avant sont cachés derrière
  // (on les garde quand même, pour qu'ils réapparaissent pendant le retour en arrière)
  let premier = 0
  for (let i = 0; i < ovales.length; i++) {
    if (!ovales[i].final && ovales[i].taille > tailleCouvre) {
      premier = i
    }
  }

  for (let i = premier; i < ovales.length; i++) {
    const o = ovales[i]
    if (o.final) {
      continue   // l'ovale final est dessiné à la fin, par-dessus tout
    }
    drawCentre(o.blanc ? imgovaleBlanc : imgovaleNoir, x, y, o.taille)
  }

  // paupière : image par image pendant l'ouverture, puis la paupière ouverte
  if (ouvert) {
    drawCentre(imgpaupiere, 0, 0, tailleImage)
  } else {
    drawCentre(ouverture[imageOuverture], 0, 0, tailleImage)
  }

  // ovale final, par-dessus la paupière : il remplit le canvas de blanc
  if (ovaleFinal) {
    drawCentre(imgovaleBlanc, x, y, ovaleFinal.taille)
  }

  // fondu au blanc pur : efface les derniers traits du dessin de l'ovale final
  if (blancDepuis !== null) {
    ctx.globalAlpha = Math.min(1, (maintenant - blancDepuis) / dureeFondu)
    ctx.fillStyle = "white"
    ctx.fillRect(-canvas.width / 2, -canvas.height / 2, canvas.width, canvas.height)
    ctx.globalAlpha = 1
  }

}