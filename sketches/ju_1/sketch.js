import { createEngine } from "countdown-engine"
import { Spring } from "countdown-utils"

const { renderer, input, math, run, finish, audio} = createEngine()
const { ctx, canvas } = renderer

// hand cursor everywhere: the whole canvas is clickable
canvas.style.cursor = "pointer"

// sounds
const lightSwitchSound = await audio.load("assets/lightswitch.mp3")
const applauseSound = await audio.load("assets/applause-01.mp3")


run(update)

let lightX = -1000;
let lineColor

let isFinished = false;
let timeSinceFinish = 0;

let isPaused = false;
let isEnding = false;
let hasFinished = false;
let hasPlayedApplause = false;

// intro: lines draw themselves before the bubbles start moving
let introProgress = 0;      // goes from 0 to 1
const introSpeed = 0.008;   // bigger = faster intro
let isIntro = true;


// --- Resolution independence
// Line positions and bubble sizes are in "design pixels", made for a 3024×1720 canvas.
// Every frame the drawing is scaled to fit the real canvas and centered.
const DESIGN_WIDTH = 3024
const DESIGN_HEIGHT = 1720
let scale = 1 // design pixels -> canvas pixels

function updateLayout() {
  scale = Math.min(canvas.width / DESIGN_WIDTH, canvas.height / DESIGN_HEIGHT)
}

// after this, drawing at (DESIGN_WIDTH/2, DESIGN_HEIGHT/2) lands in the canvas center
function designToCanvasSpace() {
  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.scale(scale, scale)
  ctx.translate(-DESIGN_WIDTH / 2, -DESIGN_HEIGHT / 2)
}

function background(color) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, canvas.width, canvas.height)
}


// lineProgress: 0 = no line, 1 = full line
function drawLine(x, y, rotation, color, lineProgress = 1) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(math.toRadian(rotation))

  // long enough to always cross the whole screen (in design pixels)
  const lineLength = Math.max(canvas.width, canvas.height) / scale;
  const lineStart = -lineLength;
  const lineEnd = lineLength;
  ctx.beginPath();

  ctx.moveTo(lineStart, 0)
  ctx.lineTo(lineStart + (lineEnd - lineStart) * lineProgress, 0)

  ctx.lineWidth = 50;

  ctx.strokeStyle = color;
  ctx.stroke();

  ctx.restore()
}

// bubble sliding along the line: purple when paused, lighter purple when moving or ending
function drawBubble(x, y, length, rotation, lightX) {
  const bubbleColor = isPaused && !isEnding ?"rgb(155, 54, 255)" : "rgb(235, 215, 255)";

  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(math.toRadian(rotation))

  ctx.beginPath();
  ctx.roundRect(lightX, -25, length, 50, [80]);
  ctx.shadowBlur = 50 * scale; // shadowBlur ignores ctx.scale, so scale it by hand
  ctx.shadowColor = bubbleColor;
  ctx.fillStyle = bubbleColor;
  ctx.fill();

  ctx.restore()
}


canvas.addEventListener("click", () => {
	lightSwitchSound.play({
        rate: 1 + Math.random() * 1,
        volume: 0.5 + Math.random() * 0.5
      })

  if (isIntro) return; // ignore clicks while the lines are appearing

  if (!isFinished) {
	isPaused = !isPaused;
  } else {
	// last click: everything turns white and the light resumes
	isEnding = true;
  }
});



// eases a 0..1 value so the line starts fast and slows down at the end
function easeOut(t) {
	return 1 - Math.pow(1 - t, 3);
}

// each line starts a bit after the previous one (delay between 0 and 1)
function lineProgressFor(delay) {
	const t = (introProgress - delay) / (1	 - delay);
	return easeOut(Math.min(Math.max(t, 0), 1));
}

function update(dt) {
	updateLayout();

	// speeds below were tuned at 60 frames per second:
	// frames = 1 at 60 Hz, 0.5 at 120 Hz, so the speed is the same on every screen
	dt = Math.min(dt, 0.1); // the very first dt can be huge, cap it
	const frames = dt * 120;
	// INTRO: white canvas, lines draw in one after another, no bubbles yet
	if (isIntro) {
		background("white");
		introProgress += introSpeed * frames;

		ctx.save();
		designToCanvasSpace();
		drawLine(DESIGN_WIDTH/2-900,DESIGN_HEIGHT/2,-30,"rgb(248, 242, 255)", lineProgressFor(0.4));
		drawLine(DESIGN_WIDTH/2,DESIGN_HEIGHT/2-1000,90,"rgb(248, 242, 255)", lineProgressFor(0));
		drawLine(DESIGN_WIDTH-500,DESIGN_HEIGHT/2+500,180,"rgb(248, 242, 255)", lineProgressFor(0.2));
		ctx.restore();


		if (introProgress >= 1) {
			isIntro = false; // bubbles start moving next frame
		}
		return;
	}

	// loop if out of canvas (not during the ending)
	if (!isEnding && lightX > 2000) {
		lightX = -2000;
	}	

	if (isEnding) {
		lightX += 20 * frames;
		lineColor = "white";
		background("white");

		// no looping: once the light has left the canvas, finish
		if (lightX > 2000 && !hasFinished) {
			hasFinished = true;
			finish();
		}
	}
	else if (!isPaused) {
 		 lightX += 20 * frames;
		 lineColor = "rgb(248, 242, 255)";
		 background("white");
		 
	}
	else {
		lineColor = "black";
		background("black");
		
	}

	if (!isEnding && isPaused && lightX >= 400 && lightX <= 600) {
		lightX = math.moveTowards(lightX, 500, 2 * frames);

		// play the applause only once, the first time the light snaps into place
		if (!hasPlayedApplause) {
			hasPlayedApplause = true;
			applauseSound.play();
		}

		isFinished = true;

	}


	// lines first, then bubbles on top
	ctx.save();
	designToCanvasSpace();
	drawLine(DESIGN_WIDTH/2,DESIGN_HEIGHT/2-1000,90,lineColor);
	drawLine(DESIGN_WIDTH-500,DESIGN_HEIGHT/2+500,180,lineColor);
	drawLine(DESIGN_WIDTH/2-900,DESIGN_HEIGHT/2,-30,lineColor);

	drawBubble(DESIGN_WIDTH/2,DESIGN_HEIGHT/2-1000,1050,90, lightX*0.95);
	drawBubble(DESIGN_WIDTH-500,DESIGN_HEIGHT/2+500,750,180, lightX*1.3);
	drawBubble(DESIGN_WIDTH/2-900,DESIGN_HEIGHT/2,520,-30, lightX*1.05);
	ctx.restore();
	console.log("lightX: ", lightX);
	
}

