import {createEngine} from 'countdown-engine';
import {littleStar} from '../filipe_0/littleStar';
import {cubicPoint} from './bezier';
import {
  computeDistances,
  pointAtDistance,
  closestPointOnLine,
} from './polyline';
import blop1Url from '../son_countdown_filipe/Blop1.mp3?url';
import blop2Url from '../son_countdown_filipe/Blop2.mp3?url';
import blop3Url from '../son_countdown_filipe/Blop3.mp3?url';
import zeldaSoundUrl from '../son_countdown_filipe/ZeldaSound.mp3?url';
import starSoundUrl from '../son_countdown_filipe/starSound.mp3?url';

const {renderer, input, math, run, finish, audio, pixelRatio} = createEngine ();
const {ctx, canvas} = renderer;
const grayPathFadeDuration = 0.5;
const circleReturnDuration = 1;
const referenceSize = 900;

const [blop1, blop2, blop3, zeldaSound, starSound] = await Promise.all ([
  audio.load (blop1Url),
  audio.load (blop2Url),
  audio.load (blop3Url),
  audio.load (zeldaSoundUrl),
  audio.load (starSoundUrl),
]);
const blopSounds = [blop1, blop2, blop3];

let points = [];
let distances = [];
let currentPos = 0;
let isDragging = false;
let starsStarted = false;
let starsFinished = false;
let starsElapsed = 0;
let cleanupPhase = 'idle';
let grayPathFadeElapsed = 0;
let grayPathOpacity = 1;
let circleReturnElapsed = 0;
let circleReturnStartPosition = 0;
let layoutWidth = canvas.width / pixelRatio;
let layoutHeight = canvas.height / pixelRatio;
let layoutScale = Math.min (layoutWidth, layoutHeight) / referenceSize;

function getFullColor (value) {
  var fromH = 200;
  var toH = 200;
  var fromS = 10;
  var toS = 50;
  var fromL = 20;
  var toL = 50;

  var percent = value / 255;

  var hue = fromH + percent * (toH - fromH);
  var saturation = fromS + percent * (toS - fromS);
  var lightness = fromL + percent * (toL - fromL);

  return 'hsl(H, S%, L%)'
    .replace (/H/, hue)
    .replace (/S/, saturation)
    .replace (/L/, lightness);
}

function draw (dt) {
  updateLayout ();
  ctx.setTransform (pixelRatio, 0, 0, pixelRatio, 0, 0);
  ctx.clearRect (0, 0, layoutWidth, layoutHeight);
  if (cleanupPhase === 'done') {
    finish ();
    if (window.self === window.top) {
      window.location.assign ('../filipe_1/');
    }
    return;
  }

  const scale = layoutScale;
  const centerX = layoutWidth / 2;
  const centerY = layoutHeight / 2;
  const curveStart = {
    x: centerX - 150 * scale,
    y: centerY + 225 * scale,
  };
  const curveEnd = {
    x: centerX - 175 * scale,
    y: centerY - 125 * scale,
  };
  const bezierCurve = {
    p0: curveStart,
    c0: {x: centerX + 350 * scale, y: centerY + 25 * scale},
    c1: {x: centerX + 75 * scale, y: centerY - 425 * scale},
    p1: curveEnd,
  };
  const lineEnd = {
    x: centerX + 200 * scale,
    y: centerY + 225 * scale,
  };

  ctx.save ();
  ctx.globalAlpha = grayPathOpacity;
  ctx.beginPath ();
  ctx.lineCap = 'round';
  ctx.lineWidth = 200 * scale;
  ctx.strokeStyle = 'rgb(246, 246, 249)';
  ctx.moveTo (curveEnd.x, curveEnd.y);
  ctx.bezierCurveTo (
    bezierCurve.c1.x,
    bezierCurve.c1.y,
    bezierCurve.c0.x,
    bezierCurve.c0.y,
    curveStart.x,
    curveStart.y
  );
  ctx.moveTo (curveStart.x, curveStart.y);
  ctx.lineTo (lineEnd.x, lineEnd.y);
  ctx.stroke ();
  ctx.restore ();

  points = [
    lineEnd,
    curveStart,
  ];

  const numBezierPoints = 100;
  for (let i = 0; i <= numBezierPoints; i++) {
    const t = i / numBezierPoints;
    //t est calculé entre 0 et 1 pour le debut et la fin
    const point = cubicPoint (bezierCurve, t);
    points.push (point);
  }

  distances = computeDistances (points);
  const endDistance = distances[distances.length - 1];

  if (cleanupPhase !== 'done') {
    const pointSpacing = 5 * scale;
    const pointRadius = 100 * scale;
    const numPoints = Math.floor (currentPos / pointSpacing);
    for (let i = 0; i <= numPoints; i++) {
      const pointOnLine = i * pointSpacing;
      const pos = pointAtDistance (points, distances, pointOnLine);
      ctx.beginPath ();
      ctx.arc (pos.x, pos.y, pointRadius, 0, 2 * Math.PI);
      // incrementation de 4 par 4 pour changer la hue
      ctx.fillStyle = 'hsl(' + 16 + i * 0.75 + ', 100%, 50%)';
      ctx.fill ();
    }

    const circlePoint = pointAtDistance (points, distances, currentPos);
    ctx.beginPath ();
    ctx.arc (circlePoint.x, circlePoint.y, pointRadius, 0, 2 * Math.PI);
    ctx.fillStyle = 'rgb(255,0,0)';
    ctx.fill ();
  }

  if (!starsStarted && currentPos >= endDistance - 10) {
    starsStarted = true;
    zeldaSound.play ();
    starSound.play ();
  }

  if (starsStarted && !starsFinished) {
    starsElapsed += dt;
    starsFinished = !littleStar (ctx, starsElapsed, {
      x: centerX,
      y: centerY,
      radiusX: layoutWidth * 0.18,
      radiusY: layoutHeight * 0.22,
      size: 65 * scale,
    });
  }

  if (starsFinished && cleanupPhase === 'idle') {
    cleanupPhase = 'fade-gray-path';
    circleReturnStartPosition = currentPos;
  }
  if (cleanupPhase === 'fade-gray-path') {
    grayPathFadeElapsed += dt;
    grayPathOpacity = Math.max (
      0,
      1 - grayPathFadeElapsed / grayPathFadeDuration
    );
    if (grayPathFadeElapsed >= grayPathFadeDuration) {
      cleanupPhase = 'return-circle';
    }
  } else if (cleanupPhase === 'return-circle') {
    circleReturnElapsed += dt;
    const progress = Math.min (1, circleReturnElapsed / circleReturnDuration);
    currentPos = circleReturnStartPosition * (1 - progress);
    if (progress >= 1) {
      currentPos = 0;
      cleanupPhase = 'done';
    }
  }
}

function updateLayout () {
  const width = canvas.width / pixelRatio;
  const height = canvas.height / pixelRatio;
  if (width === layoutWidth && height === layoutHeight) return;

  const nextScale = Math.min (width, height) / referenceSize;
  const scaleRatio = nextScale / layoutScale;
  currentPos *= scaleRatio;
  circleReturnStartPosition *= scaleRatio;
  layoutWidth = width;
  layoutHeight = height;
  layoutScale = nextScale;
}

function updateCurrentPos (x, y) {
  const closest = closestPointOnLine (points, x, y);
  const segmentLength = distances[closest.index + 1] - distances[closest.index];
  currentPos = distances[closest.index] + closest.t * segmentLength;
}

function getCanvasPosition (event) {
  const rect = canvas.getBoundingClientRect ();
  return {
    x: (event.clientX - rect.left) * layoutWidth / rect.width,
    y: (event.clientY - rect.top) * layoutHeight / rect.height,
  };
}

document.addEventListener ('mousedown', event => {
  if (cleanupPhase !== 'idle') return;
  if (!distances.length) return;
  const mouse = getCanvasPosition (event);
  const circlePoint = pointAtDistance (points, distances, currentPos);
  isDragging =
    Math.hypot (mouse.x - circlePoint.x, mouse.y - circlePoint.y) <=
    100 * layoutScale;
  if (isDragging) {
    blopSounds[Math.floor (Math.random () * blopSounds.length)].play ();
  }
});

document.addEventListener ('mousemove', event => {
  if (!isDragging) return;
  const mouse = getCanvasPosition (event);
  updateCurrentPos (mouse.x, mouse.y);
});

document.addEventListener ('mouseup', () => {
  isDragging = false;
});

run (draw);
