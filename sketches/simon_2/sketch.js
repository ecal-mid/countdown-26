import { createEngine } from "countdown-engine"
import { Spring } from "countdown-utils"

const { renderer, input, math, run, finish } = createEngine()
const { ctx, canvas } = renderer
var img = new Image()

// responsive : everything is designed for a 2000 px canvas, then scaled to the screen
const scale = Math.min(canvas.width, canvas.height) / 2000



run(update)


var img1 = new Image()
img1.src = './crabe1.png'

var img2 = new Image()
img2.src = './crabe2.png'

var img3 = new Image()
img3.src = './background2.png'


const objects = []

for (let i = 0; i < 25; i++) {

  // start outside the canvas, all around it, facing the center
  const angle = Math.random() * Math.PI * 2
  const distance = Math.sqrt(canvas.width * canvas.width + canvas.height * canvas.height) / 2 + 300 * scale

  const obj = createObject(
    canvas.width / 2 + Math.cos(angle) * distance,
    canvas.height / 2 + Math.sin(angle) * distance
  )
  obj.rotation = angle + Math.PI
}


function createObject(x, y, isFixed = false) {
  const obj = {
    x: x,
    y: y,
    vx: 0,
    vy: 0,
    radius: 210 * scale,
    isFixed: isFixed,
    randomForceX: 0,
    randomForceY: 0,
    timeSinceRandomForceChanged: Math.random() * 0.1,
    rotation: Math.random() * Math.PI * 2,
    arrived: false
  }
  objects.push(obj)
  return obj;
}

let centerx = canvas.width / 2
let centery = canvas.height / 2

// the 2 : positions from the center, in px of a 2000 px canvas
createObjectF(-464, -645)   // crochet à gauche
createObjectF(-180, -739)
createObjectF(116, -760)    // sommet
createObjectF(385, -647)
createObjectF(528, -390)    // flanc droit
createObjectF(387, -137)
createObjectF(135, 21)      // début de la diagonale
createObjectF(-115, 277)
createObjectF(-366, 534)
createObjectF(-616, 790)    // coin en bas à gauche
createObjectF(-269, 790)
createObjectF(78, 790)
createObjectF(425, 790)     // bout de la base

function createObjectF(x, y) {
  const obj = {
    x: centerx + x * scale,
    y: centery + y * scale,
    vx: 0,
    vy: 0,
    radius: 150 * scale,
    touched: false,
    isFixed: true,

    randomForceX: 0,
    randomForceY: 0,
    timeSinceRandomForceChanged: Math.random() * 0.1,
  }
  objects.push(obj)
  return obj;
}


// intro : fade from white, and the crabs walk in from outside the canvas

let timeSinceStart = 0

const fadeInDuration = 1   // seconds of fade from white, at the start
const arrivalRadius = Math.min(canvas.width, canvas.height) / 3   // a crab has arrived when it is this close to the center


// finish sequence : when every target has its crab, wait, then all the crabs leave

let allPlaced = false
let timeSinceAllPlaced = 0
let allOut = false
let timeSinceAllOut = 0
let finished = false

const waitFreeCrabs = 5     // seconds before the free crabs leave
const waitPlacedCrabs = 3   // seconds after that, before the placed crabs leave
const fadeDuration = 1      // seconds of fade to white, before finish


function update(dt) {
  // background : a square that always covers the whole canvas
  const backgroundSize = Math.max(canvas.width, canvas.height)
  ctx.drawImage(img3, 0, 0, backgroundSize, backgroundSize)

  timeSinceStart += dt;

  const mouseX = input.getX()
  const mouseY = input.getY()


  // fixed objects become repilsive when touched by the mouse

  for (const obj of objects) {
    if (!obj.isFixed) {
      const dx = mouseX - obj.x;
      const dy = mouseY - obj.y;
      const distance = Math.sqrt(dx * dx + dy * dy);

      if (distance < obj.radius) {
        obj.touched = true;
      }
    }
  }



  //find target

  for (const obj of objects) {

    if (!obj.isFixed || obj.target)
      continue;

    for (const other of objects) {
      if (obj !== other && other.touched && !other.hasTarget) {

        const dx = obj.x - other.x;
        const dy = obj.y - other.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const minDistance = obj.radius + other.radius;

        if (distance < minDistance) {

          obj.target = other;
          other.hasTarget = true;
          break;
        }

      }
    }
  }


  // all placed : every target has its crab

  if (!allPlaced) {
    allPlaced = true;
    for (const obj of objects) {
      if (obj.isFixed && !obj.target) {
        allPlaced = false;
      }
    }
  }

  if (allPlaced) {
    timeSinceAllPlaced += dt;
  }

  const freeCrabsLeave = allPlaced && timeSinceAllPlaced > waitFreeCrabs;
  const placedCrabsLeave = allPlaced && timeSinceAllPlaced > waitFreeCrabs + waitPlacedCrabs;


  for (const obj of objects) {
    obj.accelerationX = 0;
    obj.accelerationY = 0;
  }
  for (const obj of objects) {

    // placed crabs are not attracted anymore when they leave
    if (obj.target && !placedCrabsLeave) {

      const dx = obj.x - obj.target.x;
      const dy = obj.y - obj.target.y;
      const distance = Math.sqrt(dx * dx + dy * dy);

      const forceFactor = 2000 * scale;
      obj.target.accelerationX += (dx / distance) * forceFactor;
      obj.target.accelerationY += (dy / distance) * forceFactor;
    }

  }
  for (const obj of objects) {

    if (!obj.isFixed) {



      // shape repulstion
      for (const other of objects) {
        if (obj !== other && (!other.isFixed || other.touched)) {
          const dx = obj.x - other.x;
          const dy = obj.y - other.y;
          const distance = Math.sqrt(dx * dx + dy * dy);
          const minDistance = obj.radius + other.radius / 2;

          if (distance < minDistance) {
            const forceFactor = 1000 * scale;
            obj.accelerationX += (dx / distance) * forceFactor;
            obj.accelerationY += (dy / distance) * forceFactor;



          }
        }
      }
      // arriving : walk toward the center, until close enough

      if (!obj.arrived) {
        const dx = canvas.width / 2 - obj.x;
        const dy = canvas.height / 2 - obj.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < arrivalRadius) {
          obj.arrived = true;
        } else {
          const forceFactor = 1500 * scale;
          obj.accelerationX += (dx / distance) * forceFactor;
          obj.accelerationY += (dy / distance) * forceFactor;
        }
      }

      // leaving : repulsed by every target, abusively

      const leaving = obj.hasTarget ? placedCrabsLeave : freeCrabsLeave;
      if (leaving) {
        for (const other of objects) {
          if (other.isFixed) {
            const dx = obj.x - other.x;
            const dy = obj.y - other.y;
            const distance = Math.sqrt(dx * dx + dy * dy);

            if (distance > 0) {
              const forceFactor = 600 * scale;
              obj.accelerationX += (dx / distance) * forceFactor;
              obj.accelerationY += (dy / distance) * forceFactor;
            }
          }
        }
      }

      // border repulsion (only once the crab has arrived, and not anymore once the crabs leave)

      if (obj.arrived && !freeCrabsLeave) {
        const borderForceFactor = 15000 * scale;
        const margin = 30 * scale;
        if (obj.x > canvas.width + margin - obj.radius) {
          obj.accelerationX += -borderForceFactor;
        }
        if (obj.x < obj.radius - margin) {
          obj.accelerationX += borderForceFactor;
        }
        if (obj.y > canvas.height + margin - obj.radius) {
          obj.accelerationY += -borderForceFactor;
        }
        if (obj.y < obj.radius - margin) {
          obj.accelerationY += borderForceFactor;
        }
      }

      // mouse push
      const dx = mouseX - obj.x;
      const dy = mouseY - obj.y;
      const distance = Math.sqrt(dx * dx + dy * dy);

      const forceFactor = 20;
      if (distance < 300 * scale
      ) {
        obj.accelerationX += -dx * forceFactor;
        obj.accelerationY += -dy * forceFactor;
      }

      // random movement
      obj.timeSinceRandomForceChanged += dt;
      if (obj.timeSinceRandomForceChanged > 0.5) {
        const randomForce = 1000 * scale;
        obj.timeSinceRandomForceChanged = 0;
        obj.randomForceX = (Math.random() - 0.5) * randomForce;
        obj.randomForceY = (Math.random() - 0.5) * randomForce;
      }

      obj.accelerationX += obj.randomForceX;
      obj.accelerationY += obj.randomForceY;


      obj.vx += obj.accelerationX * dt;
      obj.vy += obj.accelerationY * dt;
      obj.vx *= 0.95;
      obj.vy *= 0.95;
      obj.x += obj.vx * dt;
      obj.y += obj.vy * dt;


    }

    if (math.len(obj.vx, obj.vy) > 50 * scale) {
      const targetRotation = Math.atan2(obj.vy, obj.vx);
      obj.rotation = math.lerpAngleRad(obj.rotation, targetRotation, 0.01);
    }
  }


  // all out : every crab is out of the canvas

  if (placedCrabsLeave && !allOut) {
    allOut = true;
    for (const obj of objects) {
      if (!obj.isFixed) {
        const out = obj.x < -obj.radius || obj.x > canvas.width + obj.radius || obj.y < -obj.radius || obj.y > canvas.height + obj.radius;
        if (!out) {
          allOut = false;
        }
      }
    }
  }

  if (allOut) {
    timeSinceAllOut += dt;
  }

  // finish : after the fade to white

  if (allOut && timeSinceAllOut > fadeDuration && !finished) {
    finished = true;
    finish();
  }

  const debug = false
  for (const obj of objects) {


    const staticAlpha = debug ? 0.5 : 0;
    ctx.globalAlpha = obj.isFixed ? staticAlpha : 1


    ctx.save()
    ctx.beginPath()
    ctx.translate(obj.x, obj.y);
    ctx.rotate(obj.rotation)
    ctx.arc(0, 0, obj.radius, obj.radius, 0, Math.PI * 2);

    if (debug) {

      ctx.fillStyle = obj.touched ? "red" : "green"
      if (obj.target || obj.hasTarget) {
        ctx.strokeStyle = "blue"
        ctx.lineWidth = 15;
        ctx.stroke();
      }

      ctx.fill();
    }
    ctx.save()
    const legRotation = Math.sin((obj.x + obj.y) / 8) * 0.1;
    ctx.rotate(legRotation);

    ctx.drawImage(img2, - obj.radius, - obj.radius, obj.radius * 2, obj.radius * 2)

    ctx.restore()

    ctx.drawImage(img1, - obj.radius, - obj.radius, obj.radius * 2, obj.radius * 2)

    ctx.restore()

  }

  // fade from white, at the start

  if (timeSinceStart < fadeInDuration) {
    ctx.save()
    ctx.globalAlpha = 1 - timeSinceStart / fadeInDuration
    ctx.fillStyle = "white"
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.restore()
  }

  // fade to white

  if (allOut) {
    ctx.save()
    ctx.globalAlpha = Math.min(1, timeSinceAllOut / fadeDuration)
    ctx.fillStyle = "white"
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.restore()
  }

}