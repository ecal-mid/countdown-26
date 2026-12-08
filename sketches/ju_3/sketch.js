import { createEngine } from "countdown-engine"
import { Spring } from "countdown-utils"

const { renderer, input, math, run, finish, audio } = createEngine()
const { ctx, canvas } = renderer

// sounds
const clickSound = await audio.load("assets/click-01.mp3")
const alarmSound = await audio.load("assets/alarm-01.mp3")

// background fade: white -> black at start, black -> white at the end
const fadeDelay = 1500 // ms before the fade starts
const fadeLength = 500 // ms the fade takes
let fadeStart = null
let isEnding = false  // true once segment 7 is switched off
let hasFinished = false

run(drawLights)

// --- Resolution independence
// All positions below are in "design pixels", made for a 3024×1720 canvas.
// Every frame the drawing is scaled to fit the real canvas and centered.
const DESIGN_WIDTH = 3024
const DESIGN_HEIGHT = 1720
let scale = 1   // design pixels -> canvas pixels
let originX = 0 // where the design's top left corner lands on the canvas
let originY = 0

function updateLayout() {
  scale = Math.min(canvas.width / DESIGN_WIDTH, canvas.height / DESIGN_HEIGHT)
  originX = (canvas.width - DESIGN_WIDTH * scale) / 2
  originY = (canvas.height - DESIGN_HEIGHT * scale) / 2
}

const segments = []

// shift every segment to the right so the digit looks centered (tweak to taste)
const offsetX = 100

function createSegment(positionX, positionY, width, height, color, links) {

  const segment = {
    x: positionX + offsetX,
    y: positionY,
    width: width,
    height: height,
    color: color,
    links: links,
    isOn: false
  }

  segments.push(segment)
  return segment

}


createSegment(1200, 400,  400, 100, "yellow", [5])     // 0
createSegment(1200, 825,  400, 100, "yellow", [3])     // 1
createSegment(1200, 1250, 400, 100, "yellow", [6])     // 2
createSegment(1600, 500,  100, 325, "yellow", [0, 1])     // 3
createSegment(1600, 925,  100, 325, "yellow", [1, 2])     // 4

createSegment(1100, 500,  100, 325, "grey", [0,1])          // 5
createSegment(1100, 925,  100, 325, "grey", [1,2])          // 6



// mouse click event listener
canvas.addEventListener("click", () => {
  if (isEnding) return // ignore clicks once the outro has started

  // mouse in canvas pixels -> design pixels (undo the scale + centering)
  const mouseX = (input.getX() - originX) / scale
  const mouseY = (input.getY() - originY) / scale

  for (const segment of segments) {
    const isHovered =
      mouseX > segment.x && mouseX < segment.x + segment.width &&
      mouseY > segment.y && mouseY < segment.y + segment.height

    if (isHovered) {
      clickSound.play({
        rate: 1 + Math.random() * 1,
        volume: 0.5 + Math.random() * 0.5
      })

      segment.isOn = !segment.isOn

      for (const i of segment.links) {
        segments[i].isOn = !segments[i].isOn
      }
  

     if (segment === segments[7]) {
        for (const other of segments) {
          other.isOn = segment.isOn
        }

        // segment 7 switched off -> fade background back to white, then finish
        
      }
      // all yellow segments on (by normal clicks) -> start the finish sequence
      else if (!isEnding) {
        const allYellowOn = segments
          .filter((s) => s.color === "yellow")
          .every((s) => s.isOn)

        if (allYellowOn) {
          isEnding = true
          fadeStart = performance.now()
          alarmSound.play({
            
          })
    
        }
      }
    }
  
  }
  
})

function background(color) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, canvas.width, canvas.height)
}

//Draw function
function drawLights() {
  updateLayout()

  // hand cursor when the mouse is over a segment (normal arrow otherwise)
  const mouseX = (input.getX() - originX) / scale
  const mouseY = (input.getY() - originY) / scale

  let isOverSegment = false
  for (const segment of segments) {
    if (mouseX > segment.x && mouseX < segment.x + segment.width &&
        mouseY > segment.y && mouseY < segment.y + segment.height) {
      isOverSegment = true
    }
  }
  canvas.style.cursor = isOverSegment && !isEnding ? "pointer" : "default"

  if (fadeStart === null) fadeStart = performance.now()
  const progress = Math.min(Math.max((performance.now() - fadeStart - fadeDelay) / fadeLength, 0), 1)

  // intro goes 255 -> 0 (white to black), outro goes 0 -> 255 (black to white)
  // darkness: 0 = white, 1 = fully dark
  const darkness = isEnding ? 1 - progress : progress
  const brightness = Math.round(255 * (1 - darkness))
  background(`rgb(${brightness}, ${brightness}, ${brightness})`)

  // off segments follow the same fade: white -> rgb(27, 27, 27) and back
  const segmentBrightness = Math.round(255 - (255 - 27) * darkness)

  if (isEnding && progress === 1 && !hasFinished) {
    hasFinished = true
    finish()
  }

  // at the end, all segments fade out together with the background
  ctx.globalAlpha = isEnding ? 1 - progress : 1

  // draw the digit in design pixels
  ctx.save()
  ctx.translate(originX, originY)
  ctx.scale(scale, scale)

  for (const segment of segments) {

    ctx.beginPath();
    ctx.roundRect(segment.x, segment.y, segment.width, segment.height, [80]);
  
    
    if (segment.isOn) {
      ctx.shadowBlur = 50 * scale; // shadowBlur ignores ctx.scale, so scale it by hand
      ctx.shadowColor = segment.color;
      ctx.fillStyle = segment.color;
      ctx.fill();
    }
    else{
    ctx.shadowBlur = 0;
    ctx.fillStyle = `rgb(${segmentBrightness}, ${segmentBrightness}, ${segmentBrightness})`;
    ctx.fill();
    }

   }

  ctx.restore()
  ctx.globalAlpha = 1 // reset so the background is always drawn fully opaque
}


