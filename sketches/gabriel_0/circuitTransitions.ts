import "./circuitTransitions.css"
import { bordDuTrois, cadrerPiste, taillePiste } from "./cadrage-piste.js"
import type { Engine, UpdateFunction } from "countdown-engine"
const réglages = {
  fishSortie: 0.80,
  fishEntrée: 0.70,
  flou: 0.52,
}

const duréeArrivée = 850
const finRecul = 1600
const débutCoulissement = 1750
const finCoulissement = 3900
const débutPose = 4020
const finZoom = 5550

const imagesChargées = new Map<string, Promise<HTMLImageElement>>()

function chargerImage(src: string) {
  let charge = imagesChargées.get(src)
  if (!charge) {
    const image = new Image()
    image.src = src
    charge = image.decode().then(() => image)
    imagesChargées.set(src, charge)
    void charge.catch(() => imagesChargées.delete(src))
  }
  return charge
}

function préchargerCircuit(sources: string[]) {
  for (const src of sources) void chargerImage(src).catch(() => {})
}

async function créerScène(numéro: number, entrée: boolean, sources: string[]) {
  const scène = document.createElement("div")
  scène.className = "circuit-transition-scene"
  if (numéro === 0) scène.classList.add("circuit-transition-zero")

  const sortieDuHuit = numéro === 3 && !entrée
  const images = await Promise.all((sortieDuHuit ? sources.slice(0, 1) : sources).map(chargerImage))
  images.forEach((image, index) => {
    const copie = image.cloneNode() as HTMLImageElement
    copie.alt = ""
    if (index === 0) copie.className = "circuit-transition-piste"
    if (sortieDuHuit) copie.style.clipPath = `inset(0 0 0 ${bordDuTrois / taillePiste * 100}%)`
    scène.append(copie)
  })
  return scène
}

let carteLentille: string | undefined

function créerCarteLentille() {
  if (carteLentille) return carteLentille
  const taille = 128
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = taille
  const ctx = canvas.getContext("2d")!
  const carte = ctx.createImageData(taille, taille)
  for (let y = 0; y < taille; y++) {
    for (let x = 0; x < taille; x++) {
      const dx = (x / (taille - 1) - 0.5) * 1.4
      const dy = (y / (taille - 1) - 0.5) * 1.4
      const courbure = Math.min((dx * dx + dy * dy) * 1.65, 0.72)
      const i = (y * taille + x) * 4
      carte.data[i] = 255 * (0.5 + dx * courbure)
      carte.data[i + 1] = 255 * (0.5 + dy * courbure)
      carte.data[i + 3] = 255
    }
  }
  ctx.putImageData(carte, 0, 0)
  carteLentille = canvas.toDataURL()
  return carteLentille
}

function créerFiltres(calque: HTMLElement) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg")
  svg.setAttribute("width", "0")
  svg.setAttribute("height", "0")
  svg.classList.add("circuit-transition-filtres")
  svg.innerHTML = `
    <filter id="circuit-alpha">
      <feComponentTransfer><feFuncA type="linear" slope="1.17647" intercept="-0.17647"/></feComponentTransfer>
    </filter>
    ${["sortie", "entree"].map(phase => `
      <filter id="circuit-fish-${phase}" x="-.2" y="-.2" width="1.4" height="1.4"
        primitiveUnits="objectBoundingBox" color-interpolation-filters="sRGB">
        <feImage x="-.2" y="-.2" width="1.4" height="1.4" preserveAspectRatio="none" result="carte"/>
        <feDisplacementMap in="SourceGraphic" in2="carte" xChannelSelector="R" yChannelSelector="G" scale="0"/>
      </filter>`).join("")}
    <filter id="circuit-flou" x="-30%" width="160%" y="-5%" height="110%">
      <feGaussianBlur stdDeviation="0 0"/>
    </filter>
  `
  for (const texture of svg.querySelectorAll("feImage")) texture.setAttribute("href", créerCarteLentille())
  calque.append(svg)
  return {
    sortie: svg.querySelector("#circuit-fish-sortie feDisplacementMap")!,
    entree: svg.querySelector("#circuit-fish-entree feDisplacementMap")!,
    flou: svg.querySelector("feGaussianBlur")!,
  }
}

function progression(début: number, fin: number, instant: number) {
  return Math.max(0, Math.min(1, (instant - début) / (fin - début)))
}

function doux(t: number) {
  return t * t * t * (t * (6 * t - 15) + 10)
}

async function jouerTransitionCircuit(
  numéro: number,
  entrée: boolean,
  signal: AbortSignal,
  sources: string[],
) {
  const scène = await créerScène(numéro, entrée, sources)
  if (signal.aborted) return undefined
  const calque = document.createElement("div")
  calque.className = "circuit-transition"
  calque.setAttribute("aria-hidden", "true")
  const filtres = créerFiltres(calque)
  calque.append(scène)
  document.body.append(calque)
  signal.addEventListener("abort", () => calque.remove(), { once: true })

  function dessiner(total: number) {
    const cadrage = cadrerPiste(calque.clientWidth, calque.clientHeight, numéro)
    const style = scène.style
    style.width = `${cadrage.taille}px`
    style.left = `${cadrage.gauche}px`
    style.top = `${cadrage.haut}px`
    style.transformOrigin = `${cadrage.origineX / taillePiste * 100}% ${cadrage.origineY / taillePiste * 100}%`

    const t = entrée ? total : Math.max(0, total - duréeArrivée)
    const glissement = progression(entrée ? 0 : débutCoulissement,
      entrée ? finCoulissement - débutCoulissement : finCoulissement, t)
    const pose = progression(débutPose - débutCoulissement, finZoom - débutCoulissement, t)
    const recul = entrée ? 1 - doux(pose) : doux(progression(0, finRecul, t))
    const déplacement = calque.clientWidth * (entrée ? 1 - doux(glissement) : -doux(glissement))
    const phase = entrée ? "entree" : "sortie"
    const fish = entrée ? réglages.fishEntrée * Math.sin(Math.PI * pose) ** 2
      : réglages.fishSortie * Math.sin(Math.PI * progression(0, finRecul, t)) ** 2
    const flou = 16 * glissement ** 2 * (1 - glissement) ** 2 * réglages.flou * 12
    style.transform = `translate(${déplacement}px, ${-6 * recul}%) rotateX(${13 * recul}deg) scale(${1 - 0.52 * recul})`
    style.filter = fish > 0.001 ? `url("#circuit-fish-${phase}")`
      : flou > 0.05 ? 'url("#circuit-flou")' : ""
    filtres[phase].setAttribute("scale", String(fish * 1.3))
    filtres.flou.setAttribute("stdDeviation", `${flou} 0`)
    scène.hidden = !entrée && glissement === 1
  }

  const durée = entrée ? finZoom - débutCoulissement : duréeArrivée + finCoulissement
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    dessiner(durée)
    return calque
  }
  const départHorloge = performance.now()
  dessiner(0)
  await new Promise<void>(resolve => {
    let id = 0
    const arrêter = () => {
      cancelAnimationFrame(id)
      signal.removeEventListener("abort", arrêter)
      resolve()
    }
    const image = (maintenant: number) => {
      const t = Math.min(maintenant - départHorloge, durée)
      dessiner(t)
      if (t < durée) id = requestAnimationFrame(image)
      else arrêter()
    }
    signal.addEventListener("abort", arrêter, { once: true })
    id = requestAnimationFrame(image)
  })
  return signal.aborted ? undefined : calque
}

// Every instance lives inside its sketch iframe. Only the normal engine finish
// signal crosses the boundary; no parent DOM or neighbouring sketch is needed.
export function creerMoteurCircuit(createEngine: () => Engine, numéro: number, sources: string[] = []) {
  let état: "attente" | "entrée" | "jeu" | "sortie" | "fini" = "attente"
  const contrôleur = new AbortController()
  // Register before createEngine's capture listener so N cannot skip the exit.
  window.addEventListener("keydown", event => {
    if (event.key.toLowerCase() !== "n") return
    event.stopImmediatePropagation()
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
    event.preventDefault()
    if (état === "jeu") void finish()
  }, { capture: true, signal: contrôleur.signal })
  window.addEventListener("pagehide", () => contrôleur.abort(), { once: true })
  const moteur = createEngine()
  préchargerCircuit(sources)

  async function entrer() {
    try {
      const calque = await jouerTransitionCircuit(numéro, true, contrôleur.signal, sources)
      calque?.remove()
    } catch (erreur) {
      console.warn("Impossible d’afficher l’entrée du circuit", erreur)
    }
    if (!contrôleur.signal.aborted) état = "jeu"
  }

  async function finish() {
    if (état !== "jeu") return
    état = "sortie"
    try {
      await jouerTransitionCircuit(numéro, false, contrôleur.signal, sources)
    } catch (erreur) {
      console.warn("Impossible d’afficher la sortie du circuit", erreur)
    }
    état = "fini"
    // Keep the final white screen in the zero sketch, as before.
    if (!contrôleur.signal.aborted && numéro !== 0) moteur.finish()
  }

  function run(update: UpdateFunction) {
    moteur.run(dt => {
      if (état === "attente") {
        état = "entrée"
        void entrer()
      }
      // Draw while entering so asynchronously loaded images appear, but don't
      // advance physics until the sketch's own entrance has completed.
      if (état === "entrée") update(0)
      else if (état === "jeu") update(dt)
    })
  }
  return { ...moteur, run, finish }
}
