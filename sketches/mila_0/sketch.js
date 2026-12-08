import { createEngine } from "countdown-engine"
import { Spring } from "countdown-utils"

const { renderer, input, math, run, finish, } = createEngine()
const { ctx, canvas } = renderer

const perso1 = new Image()
perso1.src = new URL("./svg/finalgobelin1.svg", import.meta.url).href

const perso2 = new Image()
perso2.src = new URL("./svg/finalgobelin2.svg", import.meta.url).href

const perso3 = new Image()
perso3.src = new URL("./svg/finalgobelin3.svg", import.meta.url).href

const overlay = new Image()
overlay.src = new URL("./svg/cage.svg", import.meta.url).href
const prisonSound = new Audio(new URL("./audio/prison.mp4", import.meta.url).href)
prisonSound.preload = "auto"

const arrivals = [
  { image: perso3, direction: "bottom" },
  { image: perso2, direction: "right" },
  { image: perso1, direction: "top" },
]
const arrivalDuration = 1
let arrivalIndex = 0
let arrivalTime = 0
const cagePeekHeight = 80
const cageStartY = -canvas.height
const cagePeekY = cageStartY + cagePeekHeight
const cageRestY = 0
const cageRevealDuration = 1
let cageRevealTime = 0
let cageRevealed = false
const endingWaitDuration = 2
const goblinExitDuration = 1.5
const goblinExitStagger = 0.35
let endingStarted = false
let endingTime = 0
const cageY = new Spring({
  position: cageStartY,
  frequency: 2,
  halfLife: 0.065,
  target: cagePeekY
})
let cageTargetY = cagePeekY
let downMousePosY = 0
let downCageY = 0
let cageDragging = false
let cagePulledDown = false

window.addEventListener("mousedown", () => {
  if (!cageRevealed || endingStarted) return
  prisonSound.pause()
  prisonSound.currentTime = 0
  prisonSound.play().catch((error) => {
    console.error("Failed to play prison sound", error)
  })
})

run(update)

function update(dt) {
  ctx.clearRect(0, 0, canvas.width, canvas.height)

  for (let i = 0; i < arrivalIndex; i++) {
    const image = arrivals[i].image
    if (image.complete && image.naturalWidth > 0) {
      let exitOffset = 0
      if (endingStarted) {
        const exitDelay = (arrivals.length - 1 - i) * goblinExitStagger
        const progress = Math.max(0, Math.min(
          (endingTime - endingWaitDuration - exitDelay) / goblinExitDuration,
          1
        ))
        exitOffset = canvas.width * (1 - Math.pow(1 - progress, 3))
      }
      ctx.drawImage(image, exitOffset, 0, canvas.width, canvas.height)
    }
  }

  if (arrivalIndex >= arrivals.length) {
    if (overlay.complete && overlay.naturalWidth > 0) {
      if (!cageRevealed) {
        cageRevealTime = Math.min(cageRevealTime + dt, cageRevealDuration)
        const progress = cageRevealTime / cageRevealDuration
        const easedProgress = 1 - Math.pow(1 - progress, 3)
        cageY.position = cageStartY + (cagePeekY - cageStartY) * easedProgress

        if (cageRevealTime >= cageRevealDuration) {
          cageY.position = cagePeekY
          cageY.velocity = 0
          cageRevealed = true
        }
      } else {
        if (endingStarted) {
          endingTime += dt
          const goblinsHaveLeft =
            endingTime >= endingWaitDuration +
            (arrivals.length - 1) * goblinExitStagger +
            goblinExitDuration

          cageTargetY = goblinsHaveLeft ? cageStartY : cageRestY
        } else {
          if (input.isDown()) {
            downMousePosY = input.getY()
            downCageY = cageY.position
            cagePulledDown = false
            cageDragging = true
          }

          if (cageDragging && input.isPressed()) {
            const dragOffset = input.getY() - downMousePosY
            cageTargetY = dragOffset + downCageY
            if (dragOffset > 40) cagePulledDown = true
          }

          if (input.isUp()) {
            if (cageDragging && cagePulledDown) {
              endingStarted = true
              endingTime = 0
            }
            cageDragging = false
            cageTargetY = cageRestY
          }
        }

        cageY.target = cageTargetY
        cageY.step(dt)

        const goblinsHaveLeft =
          endingTime >= endingWaitDuration +
          (arrivals.length - 1) * goblinExitStagger +
          goblinExitDuration
        const cageHasLeft =
          Math.abs(cageY.position - cageStartY) < 1 &&
          Math.abs(cageY.velocity) < 1
        if (endingStarted && goblinsHaveLeft && cageHasLeft) {
          finish()
        }
      }

      ctx.drawImage(overlay, 0, cageY.position, canvas.width, canvas.height)
    }
    return
  }

  const arrival = arrivals[arrivalIndex]
  if (!arrival.image.complete || arrival.image.naturalWidth === 0) return

  arrivalTime = Math.min(arrivalTime + dt, arrivalDuration)
  const progress = arrivalTime / arrivalDuration
  const easedProgress = 1 - Math.pow(1 - progress, 3)
  const offset = (1 - easedProgress) * (
    arrival.direction === "right" ? canvas.width : canvas.height
  )
  const x = arrival.direction === "right" ? offset : 0
  const y = arrival.direction === "bottom" ? offset : arrival.direction === "top" ? -offset : 0

  ctx.drawImage(arrival.image, x, y, canvas.width, canvas.height)

  if (arrivalTime >= arrivalDuration) {
    arrivalIndex++
    arrivalTime = 0

  }
}
