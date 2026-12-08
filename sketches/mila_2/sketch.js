import { createEngine } from "countdown-engine"
import { Spring } from "countdown-utils"

const { renderer, input, math, run, finish } = createEngine()
const { ctx, canvas } = renderer
// run(update)
const background = new Image()
background.src = new URL("./svg/ecrancinema.svg", import.meta.url).href
const overlay = new Image()
overlay.src = new URL("./svg/siegecinema.svg", import.meta.url).href

const personnage = new Image()
personnage.src = new URL("./svg/gobelincinema.svg", import.meta.url).href
run(update)

const divertissement = new Image()
divertissement.src = new URL("./svg/cinemagoofy.svg", import.meta.url).href
const divertissement2 = new Image()
divertissement2.src = new URL("./svg/macronexplosion.svg", import.meta.url).href
const cinemaGoofySound = new Audio(new URL("./audio/sonscinemagoofy.mp4", import.meta.url).href)
cinemaGoofySound.preload = "auto"
const interactionSound = new Audio(new URL("./audio/interactionsound.mp4", import.meta.url).href)
interactionSound.preload = "auto"
const interactionAudioContext = new AudioContext()
const interactionGain = interactionAudioContext.createGain()
interactionGain.gain.value = 1.2
interactionAudioContext
  .createMediaElementSource(interactionSound)
  .connect(interactionGain)
  .connect(interactionAudioContext.destination)
window.addEventListener("click", () => {
  if (interactionAudioContext.state === "suspended") {
    interactionAudioContext.resume().catch((error) => {
      console.error("Failed to resume interaction audio", error)
    })
  }
})
let introStarted = false
// The sketch starts by itself when the sequence activates it (no click needed).
// A click is only a fallback to start the sound if the browser blocked autoplay.
function startIntro() {
  if (introStarted) return
  introStarted = true
  cinemaGoofySound.play().catch(() => {})
}
window.addEventListener("click", () => {
  startIntro()
  if (cinemaGoofySound.paused && !fadeToWhite) cinemaGoofySound.play().catch(() => {})
})

// The goblin is a very tall drawing (1920 x 4854), head at the top, body hanging below the head.
// Everything is proportional to the canvas, so it behaves the same on any screen size.
// pull = 0: he starts high, only his lower body hangs into the top of the screen
// pull = 1: he has been brought all the way down, his head is back behind the seats
const drawingScale = () => canvas.width / 1920;
const characterImageHeight = () => 4854.39 * drawingScale();
const headTopInImage = () => 270 * drawingScale();            // blank space above the head in the drawing
const startCharacterY = () => canvas.height * 0.8 - characterImageHeight();   // bottom of the drawing well behind the seats, so his legs reach the ground
const endCharacterY = () => canvas.height * 0.65 - headTopInImage();          // head hidden behind the seats
const characterYFromPull = (pull) => startCharacterY() + (endCharacterY() - startCharacterY()) * pull;
const dragGain = 3;             // he moves 3x the mouse distance
const exitDelay = 0.6;          // seconds to wait once he is out of the screen
const whiteFadeDelay = exitDelay;
const whiteFadeDuration = 1;
let currentTarget = 0;          // pull value the mouse asks for
let downMousePosY = 0;
let downPosY = 0;
const initialZoomScale = 10;
const zoomOutDuration = 2;
const divertissementFadeDuration = 0.45;
const characterEntryDelay = 1.55;
const characterEntryDuration = 3;
const characterEntryStart = zoomOutDuration + characterEntryDelay;
const divertissementFadeOutStart = characterEntryStart + characterEntryDuration;
const divertissementFadeOutDuration = 0.45;
const explosionStart = divertissementFadeOutStart + divertissementFadeOutDuration;
const introDuration = explosionStart;
let introTime = 0;
let explosionShakeTime = 0;
let fadeToWhite = false;
let whiteFadeTime = 0;

let posY = new Spring({  // spring on the pull value
  position: currentTarget,
  frequency: 2.5,
  damping: 0.5,
  target: currentTarget
})


function update(dt) {
  startIntro()
  if (introStarted) {
    introTime = Math.min(introTime + dt, introDuration);
  }
  if (introTime >= explosionStart) {
    explosionShakeTime += dt;
  }
  const zoomProgress = Math.min(introTime / zoomOutDuration, 1);
  const backgroundScale = 1 + (initialZoomScale - 1) * Math.pow(1 - zoomProgress, 3);
  const divertissementFadeInProgress = Math.max(0, Math.min(
    (introTime - zoomOutDuration) / divertissementFadeDuration,
    1
  ));
  const divertissementFadeOutProgress = Math.max(0, Math.min(
    (introTime - divertissementFadeOutStart) / divertissementFadeOutDuration,
    1
  ));
  const divertissementOpacity = Math.min(
    divertissementFadeInProgress,
    1 - divertissementFadeOutProgress
  );

  if (introTime >= introDuration) {
    if (!fadeToWhite) {
      if (input.isDown()) {
        downMousePosY = input.getY()
        downPosY = posY.position
        interactionSound.pause()
        interactionSound.currentTime = 0
        interactionSound.playbackRate = 0.95 + Math.random() * 0.1
        interactionSound.play().catch((error) => {
          console.error("Failed to play interaction sound", error)
        })
      }

      if (input.isPressed()) {
        // dragging down brings him down
        currentTarget = (input.getY() - downMousePosY) * dragGain / (endCharacterY() - startCharacterY()) + downPosY
      }
      currentTarget = Math.max(0, Math.min(currentTarget, 1.1))

      // once he is all the way down (out of sight behind the seats), wait a moment and go to the next sketch
      if (posY.position >= 1) {
        fadeToWhite = true
      }
    }

    posY.target = currentTarget
    posY.step(dt)

    if (fadeToWhite) {
      whiteFadeTime = Math.min(whiteFadeTime + dt, whiteFadeDelay + whiteFadeDuration)
    }
  }

  if (background.complete && background.naturalWidth > 0) {
    drawZoomed(background, backgroundScale)
  }

  if (divertissement.complete && divertissement.naturalWidth > 0 && divertissementOpacity > 0) {
    ctx.save()
    ctx.globalAlpha = divertissementOpacity
    ctx.drawImage(divertissement, 0, 0, canvas.width, canvas.height)
    ctx.restore()
  }

  if (introTime >= explosionStart && divertissement2.complete && divertissement2.naturalWidth > 0) {
    const shakeX = Math.sin(explosionShakeTime * 31) * 2;
    const shakeY = Math.cos(explosionShakeTime * 37) * 1.5;
    ctx.drawImage(divertissement2, shakeX, shakeY, canvas.width, canvas.height)
  }

  if (personnage.complete && personnage.naturalWidth > 0) {
    const entryProgress = Math.max(0, Math.min(
      (introTime - characterEntryStart) / characterEntryDuration,
      1
    ));
    const characterY = introTime < introDuration
      ? canvas.height + (startCharacterY() - canvas.height) * (1 - Math.pow(1 - entryProgress, 3))
      : characterYFromPull(posY.position);
    ctx.drawImage(personnage, 0, characterY, canvas.width, personnage.naturalHeight * (canvas.width / personnage.naturalWidth))
  }

  if (overlay.complete && overlay.naturalWidth > 0) {
    drawZoomed(overlay, backgroundScale)
  }

  if (fadeToWhite) {
    const fadeProgress = Math.max(0, Math.min(
      (whiteFadeTime - whiteFadeDelay) / whiteFadeDuration,
      1
    ))
    cinemaGoofySound.volume = 1 - fadeProgress
    ctx.save()
    ctx.globalAlpha = fadeProgress
    ctx.fillStyle = "white"
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.restore()
    // only hand over to the next sketch once the white fade is complete
    if (fadeProgress >= 1) finish()
  }

}

function drawZoomed(image, scale) {
  const width = canvas.width * scale;
  const height = canvas.height * scale;
  ctx.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);

}