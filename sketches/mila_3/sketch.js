import { createEngine } from "countdown-engine"
import { Spring } from "countdown-utils"

const { renderer, input, math, run, finish, } = createEngine()
const { ctx, canvas } = renderer
const background = new Image()
background.src = new URL("./svg/gobelinbackground.svg", import.meta.url).href
const overlay = new Image()
overlay.src = new URL("./svg/gobelinmanspred.svg", import.meta.url).href
run(update)
const secondOverlay = new Image()
secondOverlay.src = new URL("./svg/gobelinnumero3.svg", import.meta.url).href

const metroOverlay = new Image()
metroOverlay.src = new URL("./svg/metro.svg", import.meta.url).href
metroOverlay.onerror = () => {
  console.error("Failed to load metro.svg")
}
const portedroite = new Image()
portedroite.src = new URL("./svg/portedroite.svg", import.meta.url).href
const portegauche = new Image()
portegauche.src = new URL("./svg/portegauche.svg", import.meta.url).href
const metroOverlay4 = new Image()
const metroStopSound = new Audio(new URL(
  "./audio/Metro Stops Sound Effect  Free Sound Clips  City Sounds.mp4",
  import.meta.url
).href)
metroStopSound.preload = "auto"
const metroPartSound = new Audio(new URL("./audio/metropart.mp4", import.meta.url).href)
metroPartSound.preload = "auto"
const mmmhSound = new Audio(new URL("./audio/mmmh.mp4", import.meta.url).href)
mmmhSound.preload = "auto"
mmmhSound.volume = 0.5
const interactionSound = new Audio(new URL("./audio/interactionsound.mp4", import.meta.url).href)
interactionSound.preload = "auto"
const metroAmbianceSound = new Audio(new URL("./audio/metroambiance.mp4", import.meta.url).href)
metroAmbianceSound.preload = "auto"
metroAmbianceSound.loop = true
let metroPartStarted = false
let animationStarted = false
let metroStopSoundStarted = false
// The sketch starts by itself when the sequence activates it (no click needed).
// A click is only a fallback to start the sound if the browser blocked autoplay.
function playMetroStopSound() {
  if (metroStopSoundStarted) return
  metroStopSound.play().then(() => {
    metroStopSoundStarted = true
  }).catch((error) => {
    console.error("Failed to play metro arrival sound", error)
  })
}

function startAnimation() {
  if (animationStarted) return
  animationStarted = true
  playMetroStopSound()
  metroAmbianceSound.play().catch(() => { })
}
window.addEventListener("click", () => {
  startAnimation()
  playMetroStopSound()
  if (!showSecondOverlay && metroAmbianceSound.paused) metroAmbianceSound.play().catch(() => { })
})

const DESIGN_WIDTH = 1920
const DESIGN_HEIGHT = 1080
const SCENE_ZOOM = 0.95
const METRO_STOP_POSITION = 2.99
const ENDING_WAIT_DURATION = 1
let endingWaitTime = 0
let entranceComplete = false
let metroExitStarted = false
let metroExitComplete = false
let metroEntranceSpring
const doorSpring = new Spring({
  frequency: 1,
  halfLife: 0.15
})
const metroExitSpring = new Spring({
  frequency: 0.4,
  halfLife: 0.2
})

let showSecondOverlay = false
// The legs are "aligned" (straight, each hip right above its shoe) when the knee point reaches
// the foot x. The trigger fires on release within this distance (in design pixels).
const LEFT_FOOT_X = DESIGN_WIDTH * 0.46
const RIGHT_FOOT_X = DESIGN_WIDTH * 0.54
const ALIGN_TOLERANCE = DESIGN_WIDTH * 0.03


let currentTarget = DESIGN_WIDTH / 4.5;
let downMousePosX = 0;
let downPosX = 0;

let posX = new Spring({
  position: currentTarget,
  frequency: 2.5,
  halfLife: 0.1,
  target: currentTarget
})


function update(dt) {
  startAnimation()

  const sceneScale = Math.max(canvas.width / DESIGN_WIDTH, canvas.height / DESIGN_HEIGHT) * SCENE_ZOOM
  const sceneOffsetX = (canvas.width - DESIGN_WIDTH * sceneScale) / 2
  const sceneOffsetY = (canvas.height - DESIGN_HEIGHT * sceneScale) / 2
  const pointerX = (input.getX() - sceneOffsetX) / sceneScale

  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.fillStyle = "white"
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.setTransform(sceneScale, 0, 0, sceneScale, sceneOffsetX, sceneOffsetY)

  const metroHeight = DESIGN_HEIGHT
  const getMetroWidth = () =>
    metroOverlay.naturalWidth * (metroHeight / metroOverlay.naturalHeight)

  if (!entranceComplete) {
    ctx.fillStyle = "white"
    ctx.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT)

    if (!animationStarted) return

    if (metroOverlay.complete && metroOverlay.naturalWidth > 0) {
      const metroWidth = getMetroWidth()
      const startX = -metroWidth - DESIGN_WIDTH
      const stopX = DESIGN_WIDTH * METRO_STOP_POSITION - metroWidth
      if (!metroEntranceSpring) {
        metroEntranceSpring = new Spring({
          position: startX,
          target: stopX,
          frequency: 0.5,
          halfLife: 0.15
        })
      }
      metroEntranceSpring.target = stopX
      metroEntranceSpring.step(dt)
      const settleTolerance = DESIGN_WIDTH * 0.005
      if (
        Math.abs(stopX - metroEntranceSpring.position) < settleTolerance &&
        Math.abs(metroEntranceSpring.velocity) < settleTolerance
      ) {
        metroEntranceSpring.position = stopX
        metroEntranceSpring.velocity = 0
        entranceComplete = true
      }
      const metroX = metroEntranceSpring.position

      const doorsX = metroX - stopX
      if (portegauche.complete && portegauche.naturalWidth > 0) {
        ctx.drawImage(portegauche, doorsX, 0, DESIGN_WIDTH, DESIGN_HEIGHT)
      }
      if (portedroite.complete && portedroite.naturalWidth > 0) {
        ctx.drawImage(portedroite, doorsX, 0, DESIGN_WIDTH, DESIGN_HEIGHT)
      }
      ctx.drawImage(metroOverlay, metroX, 0, metroWidth, metroHeight)
    }

    if (!entranceComplete) return
  }

  if (showSecondOverlay && !metroExitComplete) {
    endingWaitTime = Math.min(endingWaitTime + dt, ENDING_WAIT_DURATION)
  }

  if (entranceComplete) {
    doorSpring.target = showSecondOverlay && endingWaitTime >= ENDING_WAIT_DURATION
      ? 0
      : DESIGN_WIDTH * 0.5
    doorSpring.step(dt)
  }

  const settleTolerance = DESIGN_WIDTH * 0.005
  const doorsAreClosed =
    Math.abs(doorSpring.position) < settleTolerance &&
    Math.abs(doorSpring.velocity) < settleTolerance

  if (
    showSecondOverlay &&
    endingWaitTime >= ENDING_WAIT_DURATION &&
    doorsAreClosed &&
    !metroExitStarted
  ) {
    metroExitStarted = true
    const metroWidth = getMetroWidth()
    metroExitSpring.position = DESIGN_WIDTH * METRO_STOP_POSITION - metroWidth
    metroExitSpring.velocity = 0
    metroExitSpring.target = DESIGN_WIDTH + metroWidth
  }

  if (metroExitStarted && !metroExitComplete) {
    metroExitSpring.step(dt)
    if (
      Math.abs(metroExitSpring.target - metroExitSpring.position) < settleTolerance &&
      Math.abs(metroExitSpring.velocity) < settleTolerance
    ) {
      metroExitSpring.position = metroExitSpring.target
      metroExitSpring.velocity = 0
      metroExitComplete = true
      finish()
    }
  }

  if (metroExitStarted || metroExitComplete) {
    ctx.fillStyle = "white"
    ctx.fillRect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT)

    if (!metroExitComplete && metroOverlay.complete && metroOverlay.naturalWidth > 0) {
      const metroWidth = getMetroWidth()
      const stopX = DESIGN_WIDTH * METRO_STOP_POSITION - metroWidth
      const doorsX = metroExitSpring.position - stopX
      if (portegauche.complete && portegauche.naturalWidth > 0) {
        ctx.drawImage(portegauche, doorsX, 0, DESIGN_WIDTH, DESIGN_HEIGHT)
      }
      if (portedroite.complete && portedroite.naturalWidth > 0) {
        ctx.drawImage(portedroite, doorsX, 0, DESIGN_WIDTH, DESIGN_HEIGHT)
      }
      ctx.drawImage(metroOverlay, metroExitSpring.position, 0, metroWidth, metroHeight)
    }

    return
  }

  {
    if (!showSecondOverlay && input.isDown()) {
      downMousePosX = pointerX
      downPosX = posX.position
      interactionSound.pause()
      interactionSound.currentTime = 0
      interactionSound.playbackRate = 0.95 + Math.random() * 0.1
      interactionSound.play().catch((error) => {
        console.error("Failed to play interaction sound", error)
      })
    }

    if (!showSecondOverlay && input.isPressed()) {
      currentTarget = pointerX - downMousePosX + downPosX
    }

    currentTarget = math.clamp(currentTarget, 0, DESIGN_WIDTH)
    posX.target = currentTarget
    posX.step(dt)
  }

  const leftX = LEFT_FOOT_X
  const rightX = RIGHT_FOOT_X
  const topY = DESIGN_HEIGHT / 2.6
  const bottomY = topY + 325


  if (background.complete && background.naturalWidth > 0) {
    ctx.drawImage(background, 0, 0, DESIGN_WIDTH, DESIGN_HEIGHT)
  }

  ctx.beginPath();
  ctx.moveTo(rightX, topY)
  ctx.lineTo(DESIGN_WIDTH - posX.position, topY)
  ctx.lineTo(rightX, bottomY)
  ctx.strokeStyle = "black"
  ctx.lineWidth = 31
  ctx.stroke()

  ctx.beginPath();
  ctx.moveTo(rightX, topY)
  ctx.lineTo(DESIGN_WIDTH - posX.position, topY)
  ctx.lineTo(rightX, bottomY)
  ctx.strokeStyle = "white"
  ctx.lineWidth = 16
  ctx.stroke()

  ctx.beginPath();
  ctx.moveTo(leftX, topY)
  ctx.lineTo(posX.position, topY)
  ctx.lineTo(leftX, bottomY)
  ctx.strokeStyle = "black"
  ctx.lineWidth = 31
  ctx.stroke()

  ctx.beginPath();
  ctx.moveTo(leftX, topY)
  ctx.lineTo(posX.position, topY)
  ctx.lineTo(leftX, bottomY)
  ctx.strokeStyle = "white"
  ctx.lineWidth = 16
  ctx.stroke()
  ctx.closePath()

  // if (input.isUp() && Math.abs(currentTarget - targetX) < targetTolerance) {
  //   showSecondOverlay = true
  //   console.log("showSecondOverlay", showSecondOverlay)
  // }

  if (!showSecondOverlay && input.isUp() && Math.abs(currentTarget - LEFT_FOOT_X) < ALIGN_TOLERANCE) {
    showSecondOverlay = true
    currentTarget = LEFT_FOOT_X  // the legs settle straight onto the shoes
    metroPartStarted = true
    metroAmbianceSound.pause()
    metroAmbianceSound.currentTime = 0
    mmmhSound.play().catch((error) => {
      console.error("Failed to play mmmh sound", error)
    })
    metroPartSound.play().catch((error) => {
      console.error("Failed to play metro part sound", error)
    })
    console.log("showSecondOverlay", showSecondOverlay)
  }

  // console.log("targetX", Math.abs(currentTarget - targetX))
  // console.log("currentTarget", currentTarget)
  // console.log("showSecondOverlay", showSecondOverlay)
  const activeOverlay = showSecondOverlay ? secondOverlay : overlay

  if (activeOverlay.complete && activeOverlay.naturalWidth > 0) {
    ctx.drawImage(activeOverlay, 0, 0, DESIGN_WIDTH, DESIGN_HEIGHT)
  }

  const doorOffset = doorSpring.position

  if (portegauche.complete && portegauche.naturalWidth > 0) {
    ctx.drawImage(portegauche, -doorOffset, 0, DESIGN_WIDTH, DESIGN_HEIGHT)
  }
  if (portedroite.complete && portedroite.naturalWidth > 0) {
    ctx.drawImage(portedroite, doorOffset, 0, DESIGN_WIDTH, DESIGN_HEIGHT)
  }

  if (metroOverlay.complete && metroOverlay.naturalWidth > 0) {
    const metroWidth = getMetroWidth()
    const stopX = DESIGN_WIDTH * METRO_STOP_POSITION - metroWidth
    ctx.drawImage(metroOverlay, stopX, 0, metroWidth, metroHeight)
  }

}

