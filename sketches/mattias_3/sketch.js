import { createEngine } from "countdown-engine";
import { Spring } from "countdown-utils";
import { svgToPoints } from "./svgtopoint";

const { renderer, input, math, run, finish } = createEngine();
const { ctx, canvas } = renderer;

const imgSheep = new Image();
imgSheep.src = "./sheep.png";

const imgDog = new Image();
imgDog.src = "./dog.png";

const imgBarkingDog = new Image();
imgBarkingDog.src = "./barking_dog.png";

// --- VARIABLES GLOBALES ---
let mousex = 0;
let mousey = 0;
let lastMouseX = 0;
let dogDirection = 1;

let isBarking = false;
let barkingInterval = 0;
let barkDuration = 0;

let sheeps = [];

// Variables pour le fondu au blanc
let isFading = false;
let fadeAlpha = 0;

async function loadPoints() {
  const response = await fetch("./three.svg");
  const text = await response.text();
  const points = svgToPoints(text);
  return points;
}

const numberPoints = await loadPoints();

class sheep {
  constructor(posStartX, posStartY, posEndX, posEndY) {
    this.posStartX = posStartX;
    this.posStartY = posStartY;
    this.posEndX = posEndX;
    this.posEndY = posEndY;
    this.size = 50;
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.ax = 5;
    this.ay = 5;
    this.vx = 0;
    this.vy = 0;
  }

  updateZIndex() {
    this.z = this.y;
  }
}

function init() {
  createsheep();
  run(update);
}

function createsheep() {
  let scale = 2;
  let offsetx = canvas.width / 2 - 479;
  let offsety = canvas.height / 2 - 803;
  for (let i = 0; i < numberPoints[0].length; i++) {
    const sheepInstance = new sheep(
      Math.random() * (canvas.width - 400) + 200,
      Math.random() * (canvas.height - 400 - 200) + 200,
      numberPoints[0][i].x * scale +
        offsetx +
        Math.random() * (100 - 200) +
        200,
      numberPoints[0][i].y * scale + offsety,
    );
    sheepInstance.x = sheepInstance.posStartX;
    sheepInstance.y = sheepInstance.posStartY;
    sheeps.push(sheepInstance);
  }
}

function drawSheeps() {
  const sortedSheeps = [...sheeps].sort((a, b) => a.z - b.z);

  sortedSheeps.forEach((sheep) => {
    ctx.save();
    ctx.translate(sheep.x, sheep.y);
    if (sheep.vx > 0) {
      ctx.scale(-1, 1);
    }
    ctx.drawImage(imgSheep, -100, -100, 200, 200);
    ctx.restore();
  });
}

function update(dt) {
  // 1. Gestion de l'aboiement
  barkingInterval += dt;
  if (barkingInterval > 0.6) {
    barkingInterval = 0;
    isBarking = Math.random() < 0.6;
    barkDuration = 0.3;
  }

  if (isBarking) {
    barkDuration -= dt;
    if (barkDuration <= 0) {
      isBarking = false;
    }
  }

  // 2. Mise à jour des moutons
  const detectionRadius = 150;
  const maxSpeed = 2000000;
  const acceleration = 8000;
  const damping = 0.95;

  for (let i = 0; i < sheeps.length; i++) {
    const s = sheeps[i];

    // Distance entre le chien et le mouton
    const dxDog = mousex - s.x;
    const dyDog = mousey - s.y;

    const distanceToDog = Math.sqrt(dxDog * dxDog + dyDog * dyDog);

    // Le chien approche : le mouton rejoint sa destination
    if (distanceToDog < detectionRadius) {
      const dx = s.posEndX - s.x;
      const dy = s.posEndY - s.y;

      const distanceToTarget = Math.sqrt(dx * dx + dy * dy);

      if (distanceToTarget > 2) {
        // Direction vers la destination
        const dirX = dx / distanceToTarget;
        const dirY = dy / distanceToTarget;

        // Ralentissement progressif à l'approche de la cible
        const targetSpeed = Math.min(maxSpeed, distanceToTarget * 2);

        // Accélération vers posEnd
        s.vx += dirX * acceleration * dt;
        s.vy += dirY * acceleration * dt;

        // Limitation de la vitesse
        const speed = Math.sqrt(s.vx * s.vx + s.vy * s.vy);

        if (speed > targetSpeed) {
          s.vx = (s.vx / speed) * targetSpeed;
          s.vy = (s.vy / speed) * targetSpeed;
        }
      } else {
        s.x = s.posEndX;
        s.y = s.posEndY;
        s.vx = 0;
        s.vy = 0;
      }
    } else {
      // Le chien est loin : le mouton ralentit progressivement
      s.vx *= Math.pow(damping, dt * 60);
      s.vy *= Math.pow(damping, dt * 60);
    }

    // Déplacement
    s.x += s.vx * dt;
    s.y += s.vy * dt;

    // Évite de dépasser la destination
    const remainingX = s.posEndX - s.x;
    const remainingY = s.posEndY - s.y;

    if (
      Math.abs(remainingX) < 2 &&
      Math.abs(remainingY) < 2 &&
      distanceToDog < detectionRadius
    ) {
      s.x = s.posEndX;
      s.y = s.posEndY;
      s.vx = 0;
      s.vy = 0;
    }

    s.updateZIndex();
  }

  // 3. Vérification si TOUS les moutons sont proches de leur cible (< 200px)
  if (!isFading && sheeps.length > 0) {
    const allReached = sheeps.every((sheep) => {
      let dx = sheep.posEndX - sheep.x;
      let dy = sheep.posEndY - sheep.y;
      return Math.sqrt(dx * dx + dy * dy) < 500;
    });

    if (allReached) {
      isFading = true;
    }
  }

  drawSheeps();

  ctx.save();
  ctx.translate(mousex, mousey);
  ctx.scale(dogDirection, 1);
  const currentDogImage = isBarking ? imgBarkingDog : imgDog;
  ctx.drawImage(currentDogImage, -75, -100, 150, 150);
  ctx.restore();

  if (isFading) {
    fadeAlpha += dt * 1.5;
    if (fadeAlpha >= 1) {
      fadeAlpha = 1;
      finish();
      console.log("3 finished")
    }

    ctx.save();
    ctx.fillStyle = `rgba(255, 255, 255, ${fadeAlpha})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }
}

document.addEventListener("mousemove", function (event) {
  const newMouseX = event.clientX * 2;

  if (newMouseX > lastMouseX) {
    dogDirection = -1;
  } else if (newMouseX < lastMouseX) {
    dogDirection = 1;
  }

  lastMouseX = newMouseX;
  mousex = newMouseX;
  mousey = event.clientY * 2;
});

init();
