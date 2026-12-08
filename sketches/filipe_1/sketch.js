import {createEngine} from 'countdown-engine';
import {littleStar} from '../filipe_0/littleStar';
import blop1Url from '../son_countdown_filipe/Blop1.mp3?url';
import blop2Url from '../son_countdown_filipe/Blop2.mp3?url';
import blop3Url from '../son_countdown_filipe/Blop3.mp3?url';
import zeldaSoundUrl from '../son_countdown_filipe/ZeldaSound.mp3?url';
import starSoundUrl from '../son_countdown_filipe/starSound.mp3?url';

const {renderer, input, math, run, finish, audio} = createEngine ();
const {ctx, canvas} = renderer;
const files = [
  {src: 'Frame8.svg', movable: true},
  {src: 'Frame8.svg', movable: true},
  {src: 'Frame8.svg', movable: false},
  {src: 'Frame8.svg', movable: true},
  {src: 'Frame8.svg', movable: true},
  {src: 'Frame8.svg', movable: true},
  {src: 'Frame8.svg', movable: false},
  {src: 'Frame8.svg', movable: true},
  {src: 'Center.svg', movable: false},
];

const GRAVITY = 0.2;
const petals = [];

const [blop1, blop2, blop3, zeldaSound, starSound] = await Promise.all ([
  audio.load (blop1Url),
  audio.load (blop2Url),
  audio.load (blop3Url),
  audio.load (zeldaSoundUrl),
  audio.load (starSoundUrl),
]);
const blopSounds = [blop1, blop2, blop3];

let starsStarted = false;
let starsElapsed = 0;
let starsFinished = false;
let remainingPetalsStarted = false;

function distanceToLineSegment (point, start, end) {
  const segmentX = end.x - start.x;
  const segmentY = end.y - start.y;
  const lengthSquared = segmentX * segmentX + segmentY * segmentY;
  const projection = lengthSquared === 0
    ? 0
    : Math.max (
        0,
        Math.min (
          1,
          ((point.x - start.x) * segmentX + (point.y - start.y) * segmentY) /
            lengthSquared
        )
      );
  const closestX = start.x + projection * segmentX;
  const closestY = start.y + projection * segmentY;

  return Math.hypot (point.x - closestX, point.y - closestY);
}

const petalLength = 486;
const petalWidth = 234;
const petalRadius = petalWidth / 2;
const petalInsideLength = petalLength - petalWidth;
const petalSvgX = 640;
const petalSvgY = 357;

files.forEach ((file, i) => {
  const img = document.createElement ('img');
  img.src = './petals/' + file.src;
  const rotation = i * 45;
  const rotationRad = math.toRadian (rotation);
  const petalDirX = Math.cos (rotationRad) * petalInsideLength;
  const petalDirY = -Math.sin (rotationRad) * petalInsideLength;
  const petal = {
    element: img,
    x: petalDirX / 2,
    y: petalDirY / 2,
    vy: 0,
    rotation: rotation,
    rotationSpeed: i % 2 === 0 ? 0.4 : -0.4,
    movable: file.movable !== false,
  };

  petals.push (petal);
});

const debug = false;
// fait tomber le petal
function loop (dt) {
  ctx.clearRect (0, 0, canvas.width, canvas.height);

  const scale = Math.min (canvas.height, canvas.width) / petalLength * 0.5;
  const centerX = canvas.width / 2;
  const centerY = canvas.height / 2;
  const inputPoint = {
    x: (input.getX () - centerX) / scale,
    y: (input.getY () - centerY) / scale,
  };
  for (const petal of petals) {
    const rotationRad = math.toRadian (petal.rotation);
    const petalDirX = Math.cos (rotationRad) * petalInsideLength;
    const petalDirY = -Math.sin (rotationRad) * petalInsideLength;
    const firstPoint = {
      x: petal.x + petalDirX * -0.5,
      y: petal.y + petalDirY * -0.5,
    };
    const otherPoint = {
      x: petal.x + petalDirX * 0.5,
      y: petal.y + petalDirY * 0.5,
    };

    const dist = distanceToLineSegment (inputPoint, firstPoint, otherPoint);
    const isMouseOver = dist < petalRadius;

    if (input.isDown ()) {
      if (
        !petals.some (o => petal.isDragged) &&
        isMouseOver &&
        !petal.isDragged &&
        petal.movable
      ) {
        petal.falling = false;
        petal.offsetX = inputPoint.x - petal.x;
        petal.offsetY = inputPoint.y - petal.y;
        petal.isDragged = true;
        blopSounds[Math.floor (Math.random () * blopSounds.length)].play ();
        petal.vx = 0;
        petal.vy = 0;
        petal.rotationSpeed = 0;
      }
    } else {
      if (!input.isPressed () && petal.isDragged) {
        petal.falling = true;
        petal.isDragged = false;
      }
    }

    if (petal.isDragged) {
      petal.x = inputPoint.x - petal.offsetX;
      petal.y = inputPoint.y - petal.offsetY;
      break;
    }

    if (debug) {
      ctx.save ();
      ctx.translate (canvas.width / 2, canvas.height / 2);
      ctx.scale (scale, scale);
      ctx.beginPath ();
      ctx.lineWidth = 10;
      if (isMouseOver) {
        ctx.strokeStyle = 'magenta';
      } else {
        ctx.strokeStyle = 'blue';
      }
      ctx.moveTo (firstPoint.x, firstPoint.y);
      ctx.lineTo (otherPoint.x, otherPoint.y);
      ctx.stroke ();
      ctx.restore ();
    }
  }

  for (const petal of petals) {
    if (petal.falling) {
      petal.vy += GRAVITY;
      petal.y += petal.vy;
      petal.rotationSpeed += 0.03;
      petal.rotation += petal.rotationSpeed;
    }
  }

  ctx.save ();
  ctx.translate (canvas.width / 2, canvas.height / 2);
  ctx.scale (scale, scale);
  if (debug) {
    ctx.globalAlpha = 0.2;
  }
  for (const petal of petals) {
    ctx.save ();
    ctx.translate (petal.x, petal.y);
    ctx.rotate (-math.toRadian (petal.rotation));
    ctx.drawImage (petal.element, -petalLength / 2, -petalRadius);
    ctx.restore ();
  }
  ctx.restore ();

  if (
    !starsFinished &&
    petals.every (
      petal => !petal.movable || petal.y > canvas.height + petalLength
    )
  ) {
    if (!starsStarted) {
      starsStarted = true;
      zeldaSound.play ();
      starSound.play ();
    }
    starsElapsed += dt;
    starsFinished = !littleStar (ctx, starsElapsed);
  }

  if (
    starsStarted &&
    !remainingPetalsStarted &&
    !zeldaSound.isPlaying () &&
    !starSound.isPlaying ()
  ) {
    remainingPetalsStarted = true;
    for (const petal of petals) {
      if (petal.y <= canvas.height + petalLength) {
        petal.falling = true;
      }
    }
  }

  if (
    starsFinished &&
    remainingPetalsStarted &&
    petals.every (petal => petal.y > canvas.height + petalLength)
  ) {
    finish ();
    if (window.self === window.top) {
      window.location.assign ('../filipe_0/');
    }
  }
}

run (loop);