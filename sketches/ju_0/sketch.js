import { createEngine } from "countdown-engine"
import { createSpringSettings, Spring } from "countdown-utils"

const { renderer, input, math, run, finish, pixelRatio, audio } = createEngine()
const { ctx, canvas } = renderer

//sounds
const plopSound = await audio.load("assets/plop-01.mp3")
const choirSound = await audio.load("assets/choir-03.mp3")

run(update)

// --- Grid settings (in screen pixels, multiplied by pixelRatio for sharp retina screens)
const SPACING = 30 * pixelRatio // distance between two circle centers
const MARGIN = 50 * pixelRatio  // empty border around the grid
const RADIUS = 10 * pixelRatio  // size of one LED

// --- The 0 (oval ring in the middle of the screen)
const ZERO_WIDTH = 700 * pixelRatio
const ZERO_HEIGHT = 1000 * pixelRatio
const ZERO_THICKNESS = 3 * SPACING // 3 circles thick
const ZERO_SHAPE = "sharp"       // "sharp" = angled corners, "round" = oval
const ZERO_CORNER = 200 * pixelRatio // size of the cut corners (0 = plain rectangle)

// placeholder colors, swap them for your own
const PALETTE = ["yellow", "cyan", "rgb(155, 54, 255)"]

const circles = []

// remember the canvas size the grid was built for
let gridWidth = 0
let gridHeight = 0

// position of the first circle (top left), needed to find which circle the mouse is on
let offsetX = 0
let offsetY = 0

// is this point inside a rectangle with its 4 corners cut at 45°?
// halfW / halfH = half width / half height, cut = how much each corner is cut
function isInSharpShape(dx, dy, halfW, halfH, cut) {
  const ax = Math.abs(dx) // Math.abs folds the 4 corners into one,
  const ay = Math.abs(dy) // so we only need to test the bottom right one
  return ax <= halfW && ay <= halfH && ax + ay <= halfW + halfH - cut
}

// is this point on the ring of the 0?
function isInZero(x, y) {
  // shrink the 0 if the screen is too small for it (keeps the same proportions)
  const scale = Math.min(
    1,
    (canvas.width - MARGIN * 2) / ZERO_WIDTH,
    (canvas.height - MARGIN * 2) / ZERO_HEIGHT
  )

  // half width / half height of the outer and inner ovals
  const outerA = (ZERO_WIDTH * scale) / 2
  const outerB = (ZERO_HEIGHT * scale) / 2
  const innerA = outerA - ZERO_THICKNESS
  const innerB = outerB - ZERO_THICKNESS

  // position relative to the center of the screen
  const dx = x - canvas.width / 2
  const dy = y - canvas.height / 2

  if (ZERO_SHAPE === "sharp") {
    const cut = ZERO_CORNER * scale
    // the inner shape gets a slightly smaller cut, so the slanted edges
    // are as thick as the straight ones (geometry: diagonal = side × √2)
    const innerCut = Math.max(0, cut - ZERO_THICKNESS * (2 - Math.SQRT2))

    const outer = isInSharpShape(dx, dy, outerA, outerB, cut)
    const inner = isInSharpShape(dx, dy, innerA, innerB, innerCut)

    // on the ring = inside the big shape AND outside the small one
    return outer && !inner
  }

  // oval formula: result <= 1 means inside the oval, > 1 means outside
  const outer = (dx * dx) / (outerA * outerA) + (dy * dy) / (outerB * outerB)
  const inner = (dx * dx) / (innerA * innerA) + (dy * dy) / (innerB * innerB)

  // on the ring = inside the big oval AND outside the small one
  return outer <= 1 && inner > 1
}

function randomColor() {
  return PALETTE[Math.floor(Math.random() * PALETTE.length)]
}

function buildGrid() {
  circles.length = 0 // empty the array

  // how many columns / rows fit inside the margins
  const cols = Math.floor((canvas.width - MARGIN * 2) / SPACING) + 1
  const rows = Math.floor((canvas.height - MARGIN * 2) / SPACING) + 1

  // leftover space is split on both sides, so the grid is centered
  offsetX = (canvas.width - (cols - 1) * SPACING) / 2
  offsetY = (canvas.height - (rows - 1) * SPACING) / 2

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = offsetX + col * SPACING
      const y = offsetY + row * SPACING

      circles.push({
        x: x,
        y: y,
        col: col,   // grid coordinates, to know its neighbours
        row: row,
        on: false,  // becomes true the first time the mouse touches it
        inZero: isInZero(x, y), // is this LED part of the 0?
        color: randomColor(),   // its color if it's in the 0 (picked once, kept)
      })
    }
  }

  gridWidth = canvas.width
  gridHeight = canvas.height
}

function background(color) {
  ctx.fillStyle = color
  ctx.fillRect(0, 0, canvas.width, canvas.height)
}

// --- Intro fade timing (in seconds)
const FADE_DELAY = 1     // how long everything stays white
const FADE_DURATION = 1  // how long the fade takes
const LED_GREY = 50      // final grey of the LEDs (0 = black, 255 = white)

// --- Hover
const LED_HOVER_GREY = 80 // grey of the LEDs under the mouse
const HOVER_SIZE = 2       // 1 = the mouse circle + 1 around it = 3×3 square

// --- Ending (in seconds)
const OUTRO_DELAY = 0.5       // wait after the last LED of the 0 is switched on
const OUTRO_DURATION = 0.5   // how long the background fade to white takes
const COLOR_HOLD = 1         // the colored LEDs of the 0 stay colored this long on the white background
const COLOR_FADE = 0.5       // then how long they take to turn white
const OUTRO_GLOW = 80        // glow size at the very end (normal glow is 30)

let time = 0 // seconds since the sketch started
let zeroDoneTime = null // the moment the 0 was completed (null = not yet)
let hasPlayedChoir = false // the choir plays only once, at the start of the hold

function grey(value) {
  return `rgb(${value}, ${value}, ${value})`
}

function updateHover(canHover) {
  // which grid cell is the mouse on? (nearest circle)
  const mouseCol = Math.round((input.getX() - offsetX) / SPACING)
  const mouseRow = Math.round((input.getY() - offsetY) / SPACING)


  let somethingTurnedOn = false

  for (const pos of circles) {
    // is this circle inside the square around the mouse?
    const isHovered =
      canHover &&
      Math.abs(pos.col - mouseCol) <= HOVER_SIZE &&
      Math.abs(pos.row - mouseRow) <= HOVER_SIZE

    // once touched, a LED is "on" for good
    // (only counts the moment it switches, not every frame it stays hovered)
    if (isHovered && !pos.on) {
      pos.on = true
      somethingTurnedOn = true
    }
  }

  // one plop per frame, even if several LEDs switched on at the same time
  if (somethingTurnedOn) {
    plopSound.play()
  }
}

// true when every LED of the 0 has been switched on
function isZeroComplete() {
  const zeroLeds = circles.filter((pos) => pos.inZero)
  return zeroLeds.length > 0 && zeroLeds.every((pos) => pos.on)
}

// is this LED one of the colored ones (yellow / cyan / purple)?
function isColored(pos) {
  return pos.on && pos.inZero
}

// how white a LED is at the end: grey LEDs follow greysWhite, colored ones colorsWhite
function whiteAmount(pos, greysWhite, colorsWhite) {
  return isColored(pos) ? colorsWhite : greysWhite
}

// draws a white LED on top of each LED, more and more visible with a bigger glow
function drawWhiteLeds(greysWhite, colorsWhite) {
  ctx.fillStyle = "white"
  ctx.shadowColor = "white"

  for (const pos of circles) {
    const amount = whiteAmount(pos, greysWhite, colorsWhite)
    if (amount === 0) continue // nothing to draw yet

    ctx.globalAlpha = amount
    ctx.shadowBlur = math.lerp(30, OUTRO_GLOW, amount)
    ctx.beginPath()
    ctx.arc(pos.x, pos.y, RADIUS, 0, 2 * Math.PI)
    ctx.fill()
  }

  ctx.globalAlpha = 1 // reset, so it doesn't affect anything drawn after
}

// at the end, each LED fades out while its white version fades in (see drawWhiteLeds)
function drawCircles(baseGrey, greysWhite, colorsWhite) {
  ctx.shadowBlur = 30

  for (const pos of circles) {
    ctx.globalAlpha = 1 - whiteAmount(pos, greysWhite, colorsWhite)

    // not switched on yet: grey (follows the intro fade)
    // switched on: its palette color if it's in the 0, light grey otherwise
    let color = grey(baseGrey)
    if (pos.on) {
      color = pos.inZero ? pos.color : grey(LED_HOVER_GREY)
    }

    ctx.fillStyle = color
    ctx.shadowColor = color
    ctx.beginPath()
    ctx.arc(pos.x, pos.y, RADIUS, 0, 2 * Math.PI)
    ctx.fill()
  }

  ctx.globalAlpha = 1 // reset
}

function update(dt) {
  // the very first dt can be huge (time since page load), so cap it
  dt = Math.min(dt, 0.1)
  time += dt

  // only rebuild when the window size changes (not every frame),
  if (canvas.width !== gridWidth || canvas.height !== gridHeight) {
    buildGrid()
  }

  // fade = 0 before the delay, goes 0 → 1 during the fade, stays 1 after
  const fade = math.mapClamped(time, FADE_DELAY, FADE_DELAY + FADE_DURATION, 0, 1)

  const bg = math.lerp(255, 0, fade)        // white → black
  const led = math.lerp(255, LED_GREY, fade) // white → grey

  // hover only works once the fade is finished and the mouse has moved
  updateHover(fade === 1 && input.hasStarted())

  // remember the moment the 0 is complete (only once)
  if (zeroDoneTime === null && isZeroComplete()) {
    zeroDoneTime = time
  }

  // the ending, in 3 steps (each value goes 0 → 1 during its step):
  // 1. outro:       background black → white, grey LEDs turn white in the first half
  // 2. (hold)       the colored LEDs stay colored on the white background for COLOR_HOLD seconds
  // 3. colorsWhite: the colored LEDs turn white too, then finish()
  let outro = 0
  let colorsWhite = 0
  if (zeroDoneTime !== null) {
    const outroStart = zeroDoneTime + OUTRO_DELAY
    const outroEnd = outroStart + OUTRO_DURATION // the background is fully white here
    const colorsStart = outroEnd + COLOR_HOLD
    outro = math.mapClamped(time, outroStart, outroEnd, 0, 1)
    colorsWhite = math.mapClamped(time, colorsStart, colorsStart + COLOR_FADE, 0, 1)

    // the background just turned fully white: the 2 sec hold starts, play the choir
    if (time >= outroEnd && !hasPlayedChoir) {
      hasPlayedChoir = true
      choirSound.play()
    }
  }

  const greysWhite = math.mapClamped(outro, 0, 0.5, 0, 1)
  const outroBg = math.lerp(bg, 255, outro) // black → white

  background(grey(outroBg))
  // LEDs (and their glow) fade out while their white version fades in
  drawCircles(led, greysWhite, colorsWhite)
  drawWhiteLeds(greysWhite, colorsWhite)

  // everything is white: the sequence is over
  if (colorsWhite === 1) {
    finish()
  }
}