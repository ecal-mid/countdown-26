import { createEngine } from "countdown-engine"
import { VerletPhysics, DragManager } from "countdown-utils"

const { renderer, input, math, run, finish, audio } = createEngine()
const { ctx, canvas } = renderer


// --- Resolution independence
// Everything (the 2, the rope, the door) is in "design pixels", made for a 3024×1720 canvas.
// Every frame it is scaled to fit the real canvas.
const DESIGN_WIDTH = 3024
const DESIGN_HEIGHT = 1720
let scale = 1        // design pixels -> canvas pixels
let screenHeight = DESIGN_HEIGHT // canvas height, in design pixels

function updateLayout() {
  scale = Math.min(canvas.width / DESIGN_WIDTH, canvas.height / DESIGN_HEIGHT)
  screenHeight = canvas.height / scale
}

// the rope hangs from the top center of the screen:
// design x = DESIGN_WIDTH / 2 is always the middle of the canvas, design y = 0 is the top
function ropeToCanvasSpace() {
  ctx.translate(canvas.width / 2, 0)
  ctx.scale(scale, scale)
  ctx.translate(-DESIGN_WIDTH / 2, 0)
}
// mouse in canvas pixels -> rope design pixels (the inverse of ropeToCanvasSpace)
function mouseX() {
  return (input.getX() - canvas.width / 2) / scale + DESIGN_WIDTH / 2
}
function mouseY() {
  return input.getY() / scale
}

const physics = new VerletPhysics()
physics.gravityY = 4000

const dragManager = new DragManager()

let doorPosY = 0;
let doorSpeed = 0;

// CHAIN INTRO
const chainRestY = -200;   // where the top of the chain ends up
const chainDrop = 1000;    // how far above that it starts
const chainSpeed = 1500;   // pixels per second
let chainTopY = chainRestY - chainDrop;

// FINISH
let hasOpened = false;    // door reached the top at least once
let hasClosed = false;    // ...and then came back down to the bottom
let hasFinished = false;  // so finish() is called only once
let chainLocked = false;  // door reached the top AND chain was released: no more grabbing
let topBonkPlayed = false;    // bonk at the top plays only once
let bottomBonkPlayed = false; // bonk when the door comes back down plays only once
let doorSoundPlayed = false;  // creak plays only once, when the door starts going up

// CHAIN
const chain = physics.createChain({

  startPositionX: DESIGN_WIDTH / 2,
  startPositionY: chainRestY - chainDrop,
  endPositionX: DESIGN_HEIGHT,
  endPositionY: DESIGN_HEIGHT / 20 - chainDrop,
  elementCount: 10,
  linkOptions: {
    
    stiffness: 1
  },
  bodyOptions: {
    drag: 1,
    radius: 100
  }
})

chain.bodies[0].isFixed = true

for (const o of chain.bodies) {

  dragManager.createDragObject({
    target: o,
    onStartDrag: o => {
      o.isFixed = true
    },
    onStopDrag: o => {
      o.isFixed = false
    }
  })

}

// sounds
const bonkSound = await audio.load("assets/bonk-01.mp3")
const doorSound = await audio.load("assets/door-creaking-03.mp3")

run(update)


function update(deltaTime) {

  updateLayout()

  physics.bounds = {
    bottom: screenHeight
  }

  // Animation  
  let totalDistOfChain = 0;
  for(let i = 1; i < chain.bodies.length; i++) {
   
    const distOfSegment = math.dist(
      chain.bodies[i].positionX, 
      chain.bodies[i].positionY, 
      chain.bodies[i-1].positionX,
      chain.bodies[i-1].positionY);

      totalDistOfChain += distOfSegment
  }

  let targetDistanceOfChain = 0;
  for(let i = 0; i < chain.links.length; i++) {

    const link = chain.links[i];
    targetDistanceOfChain += link.distance;
  }
  const pullDistance = totalDistOfChain - targetDistanceOfChain;

  // once the door has closed, pulling does nothing anymore
  const pullAmount = hasClosed ? 0 : math.invLerpClamped(30,100,pullDistance);
  const pullForce = 15;
  const fallForce = 10;
  doorSpeed += pullAmount * -pullForce;
  if(pullAmount < 0.01) {
    doorSpeed += fallForce;
  }

  doorSpeed *= 1; // friction
  doorPosY += doorSpeed*deltaTime;

  // doorPosY is in design pixels: 0 = closed, -screenHeight = fully open
  doorPosY = math.clamp(doorPosY, -screenHeight,0);

  // door sound: plays once, when the door leaves the bottom on its way up to the top
  if (!doorSoundPlayed && !hasOpened && doorPosY < 0 && pullAmount > 0.01) {
    doorSoundPlayed = true;
    doorSound.play();
  }
  // door bounce bottom
  if(doorPosY >= 0){
    const bounce = 0.2;
    doorSpeed = doorSpeed * -bounce;

  

    // back at the bottom after having been opened
    if (hasOpened) {
      hasClosed = true;

      // play only once, when the door comes back down after opening
      if (!bottomBonkPlayed) {
        bottomBonkPlayed = true;
        bonkSound.play({
          rate: 0.7
        });
      }
    }
  }
  // door bounce top
  if(doorPosY <= -screenHeight){
    const bounce = 0.2;
    doorSpeed = doorSpeed * -bounce;

    hasOpened = true;

    // play only once, the first time the door reaches the top
    if (!topBonkPlayed) {
      topBonkPlayed = true;
      bonkSound.play({
        rate: 1.1
      });
    }
  }

  console.log(doorSpeed)

  // chain: comes down at the start, goes back up once the door has opened and closed
  if (!hasClosed) {
    chainTopY = math.moveTowards(chainTopY, chainRestY, chainSpeed * deltaTime);
  } else {
    chainTopY = math.moveTowards(chainTopY, chainRestY - chainDrop, chainSpeed * deltaTime);

    // chain is back up: finish
    if (chainTopY <= chainRestY - chainDrop && !hasFinished) {
      hasFinished = true;
      finish();
    }
  }
  chain.bodies[0].positionY = chainTopY;

  // once the door is fully open and the chain has been let go, lock it
  if (hasOpened && !input.isPressed()) {
    chainLocked = true;
  }
  // when locked, the drag manager always thinks the mouse is up
  dragManager.update(mouseX(), mouseY(), input.isPressed() && !chainLocked)
  physics.update(deltaTime)

  // cursor: open hand wherever the rope can be grabbed, closed hand while pulling it
  // (isOver = the mouse is within a rope point's grab radius, set by dragManager.update)
  const isOverRope = dragManager.dragObjects.some(o => o.isOver)
  if (dragManager.currentDragObject) {
    canvas.style.cursor = "grabbing"
  } else if (isOverRope && !chainLocked) {
    canvas.style.cursor = "grab"
  } else {
    canvas.style.cursor = "default"
  }

// background
  ctx.fillStyle = "black";
  ctx.fillRect(0, 0, canvas.width, canvas.height)


// 2  
  ctx.save()
  // the 2's center (1400, 860) goes to the canvas center, scaled to fit
  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.scale(scale, scale)
  ctx.translate(-1400, -860)
  ctx.beginPath()
  ctx.lineWidth = 50;
  ctx.lineJoin = "round"

  ctx.moveTo(1205, 675)                               
  ctx.bezierCurveTo(1205, 460, 1585, 460, 1585, 675)    
  ctx.bezierCurveTo(1585, 773, 1498, 790, 1400, 815)    
  ctx.bezierCurveTo(1295, 843, 1205, 900, 1205, 1075)   

  ctx.arcTo(1705, 1075, 1705, 1153, 18)   
  ctx.arcTo(1705, 1153, 1095, 1153, 18)   
  ctx.arcTo(1095, 1153, 1095, 448, 18)    
  ctx.arcTo(1095, 448, 1705, 448, 18)     
  ctx.arcTo(1705, 448, 1705, 1018, 18)    
  ctx.lineTo(1705, 1018)                  
  
  ctx.shadowBlur = 50 * scale; // shadowBlur ignores ctx.scale, so scale it by hand
  ctx.shadowColor = "cyan";
  ctx.strokeStyle = "cyan"
  ctx.stroke();
  ctx.restore()


// door
  ctx.beginPath();
  ctx.rect(0, doorPosY * scale, canvas.width, canvas.height);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "white"
  ctx.fill();


// rope
  ctx.save()
  ropeToCanvasSpace()
  ctx.lineWidth = 10
  ctx.strokeStyle = "grey"
  ctx.lineJoin = "round"
    
  ctx.beginPath()
  const firstBody = chain.bodies[0]
  ctx.moveTo(firstBody.positionX, firstBody.positionY)
  for (const body of chain.bodies) {
    ctx.lineTo(body.positionX, body.positionY)
  }
  const lastBody = chain.bodies[chain.bodies.length - 1]
  ctx.lineTo(lastBody.positionX, lastBody.positionY)
  ctx.shadowBlur = 0;
  ctx.stroke()
  
  // handle
  ctx.beginPath();
  ctx.arc(lastBody.positionX, lastBody.positionY+30, 30, 0, 2 * Math.PI);

  ctx.strokeStyle = "grey"
  ctx.stroke();
  ctx.fillStyle = "grey"
  ctx.fill();
  ctx.restore()

 
}