import {createEngine} from 'countdown-engine';
import {littleStar} from '../filipe_0/littleStar';
import {cubicPoint} from '../filipe_2/bezier';
import blop1Url from '../son_countdown_filipe/Blop1.mp3?url';
import blop2Url from '../son_countdown_filipe/Blop2.mp3?url';
import blop3Url from '../son_countdown_filipe/Blop3.mp3?url';
import zeldaSoundUrl from '../son_countdown_filipe/ZeldaSound.mp3?url';
import starSoundUrl from '../son_countdown_filipe/starSound.mp3?url';

const {renderer, run, finish, audio, pixelRatio} = createEngine ();
const {ctx, canvas} = renderer;
const curveAnimationDuration = 1.8;
const zeldaFadeInDuration = 0.35;
const zeldaFadeOutDuration = 0.5;
const soundEndDelay = 0.01;
const referenceSize = 900;

const [blop1, blop2, blop3, zeldaSound, starSound] = await Promise.all ([
  audio.load (blop1Url),
  audio.load (blop2Url),
  audio.load (blop3Url),
  audio.load ({src: zeldaSoundUrl, loop: true}),
  audio.load (starSoundUrl),
]);
const blopSounds = [blop1, blop2, blop3];

function createLayout (width, height) {
  const scale = Math.min (width, height) / referenceSize;
  const centerX = width / 2;
  const centerY = height / 2;
  const sharedPoint = {x: centerX, y: centerY};
  const bezierCurve1 = {
    p0: {x: centerX - 225 * scale, y: centerY - 200 * scale},
    c0: {x: centerX + 25 * scale, y: centerY - 375 * scale},
    c1: {x: centerX + 300 * scale, y: centerY - 175 * scale},
    p1: sharedPoint,
  };
  const bezierCurve2 = {
    p0: sharedPoint,
    c0: {x: centerX + 401 * scale, y: centerY + 301.5 * scale},
    c1: {x: centerX + 26.5 * scale, y: centerY + 402.5 * scale},
    p1: {x: centerX - 255 * scale, y: centerY + 230 * scale},
  };

  return {
    width,
    height,
    scale,
    circleRadius: 100 * scale,
    pointRadius: 100 * scale,
    lineWidth: 200 * scale,
    bezierCurve1,
    bezierCurve2,
    targets: [bezierCurve1.p0, sharedPoint, bezierCurve2.p1],
  };
}

let layoutWidth = canvas.width / pixelRatio;
let layoutHeight = canvas.height / pixelRatio;
let layout = createLayout (layoutWidth, layoutHeight);
let dropTargets = layout.targets;

const circles = Array.from ({length: 3}, (_, i) => ({
  x: layout.circleRadius +
    Math.random () * Math.max (layout.width - layout.circleRadius * 2, 0),
  y: layout.circleRadius +
    Math.random () * Math.max (layout.height - layout.circleRadius * 2, 0),
  targetIndex: null,
}));

let draggableCircleColor = 'hsl(200, 100%, 50%)';
const placedCircleColors = [
  'hsl(0, 100%, 50%)', // haut
  'hsl(181, 100%, 50%)', // milieu
  'hsl(264, 100%, 50%)', // bas
];
let draggingCircle = null;
let dragOffsetX = 0;
let dragOffsetY = 0;
let curveAnimationProgress = 0;
let starsStarted = false;
let starsFinished = false;
let starsElapsed = 0;
let zeldaSoundInstance = null;
let zeldaVolume = 0;
let circlesErasing = false;
let circlesEraseElapsed = 0;
let curvesErasing = false;
let soundEndElapsed = 0;
let sequenceFinished = false;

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

function drawBezierCurve (curve, startHue, progress) {
  if (progress <= 0) return;
  const samplesPerCurve = 100;
  const samplesToDraw = progress * samplesPerCurve;
  let previous = cubicPoint (curve, 0);

  for (let i = 1; i <= Math.ceil (samplesToDraw); i++) {
    const t = Math.min (i, samplesToDraw) / samplesPerCurve;
    const current = cubicPoint (curve, t);
    ctx.beginPath ();
    ctx.moveTo (previous.x, previous.y);
    ctx.lineTo (current.x, current.y);
    ctx.strokeStyle = 'hsl(' + (startHue + t * 80) + ', 100%, 50%)';
    ctx.stroke ();
    previous = current;
  }
}

function drawPoint (point, radius) {
  ctx.beginPath ();
  ctx.arc (point.x, point.y, radius, 0, 2 * Math.PI);
  ctx.fillStyle = 'rgb(234, 242, 246)';
  ctx.fill ();
}

function updateLayout () {
  const width = canvas.width / pixelRatio;
  const height = canvas.height / pixelRatio;
  if (width === layoutWidth && height === layoutHeight) return;

  const nextLayout = createLayout (width, height);
  const scaleX = width / layoutWidth;
  const scaleY = height / layoutHeight;

  for (const circle of circles) {
    if (circle.targetIndex === null) {
      circle.x = Math.min (
        width - nextLayout.circleRadius,
        Math.max (nextLayout.circleRadius, circle.x * scaleX)
      );
      circle.y = Math.min (
        height - nextLayout.circleRadius,
        Math.max (nextLayout.circleRadius, circle.y * scaleY)
      );
    } else {
      const target = nextLayout.targets[circle.targetIndex];
      circle.x = target.x;
      circle.y = target.y;
    }
  }

  dragOffsetX *= scaleX;
  dragOffsetY *= scaleY;
  layoutWidth = width;
  layoutHeight = height;
  layout = nextLayout;
  dropTargets = layout.targets;
}

function draw (deltaTime) {
  updateLayout ();
  ctx.setTransform (pixelRatio, 0, 0, pixelRatio, 0, 0);
  ctx.clearRect (0, 0, layout.width, layout.height);

  const {bezierCurve1, bezierCurve2} = layout;
  dropTargets = layout.targets;
  const allTargetsFilled = dropTargets.every ((_, i) =>
    circles.some (circle => circle.targetIndex === i)
  );

  if (circlesErasing && !curvesErasing) {
    circlesEraseElapsed = Math.min (
      curveAnimationDuration,
      circlesEraseElapsed + deltaTime
    );
    if (circlesEraseElapsed >= curveAnimationDuration) curvesErasing = true;
  }

  if (curvesErasing) {
    curveAnimationProgress = Math.max (
      0,
      curveAnimationProgress - deltaTime / curveAnimationDuration
    );
  } else if (!circlesErasing && allTargetsFilled) {
    curveAnimationProgress = Math.min (
      1,
      curveAnimationProgress + deltaTime / curveAnimationDuration
    );
  } else if (!circlesErasing) {
    curveAnimationProgress = 0;
  }

  ctx.save ();
  ctx.globalAlpha = circlesErasing
    ? 1 - circlesEraseElapsed / curveAnimationDuration
    : 1;
  for (const target of dropTargets) {
    drawPoint (target, layout.pointRadius);
  }

  for (const circle of circles) {
    ctx.beginPath ();
    ctx.arc (circle.x, circle.y, layout.circleRadius, 0, 2 * Math.PI);
    ctx.fillStyle = circle.targetIndex === null
      ? draggableCircleColor
      : placedCircleColors[circle.targetIndex];
    ctx.fill ();
  }
  ctx.restore ();

  if (curveAnimationProgress > 0) {
    ctx.lineWidth = layout.lineWidth;
    ctx.lineCap = 'round';
    const firstCurveProgress = Math.min (curveAnimationProgress * 2, 1);
    const secondCurveProgress = Math.max (curveAnimationProgress * 2 - 1, 0);
    drawBezierCurve (bezierCurve1, 0, firstCurveProgress);
    drawBezierCurve (bezierCurve2, 180, secondCurveProgress);
  }

  if (curveAnimationProgress >= 1 && !starsStarted) {
    starsStarted = true;
    starSound.play ();
  }

  const shouldPlayZeldaSound =
    allTargetsFilled && !curvesErasing && curveAnimationProgress < 1;
  if (shouldPlayZeldaSound && !zeldaSoundInstance) {
    zeldaSoundInstance = zeldaSound.play ({volume: zeldaVolume});
  }
  if (shouldPlayZeldaSound) {
    zeldaVolume = Math.min (1, zeldaVolume + deltaTime / zeldaFadeInDuration);
  } else {
    zeldaVolume = Math.max (0, zeldaVolume - deltaTime / zeldaFadeOutDuration);
  }
  if (zeldaSoundInstance) {
    zeldaSoundInstance.setVolume (zeldaVolume);
    if (!shouldPlayZeldaSound && zeldaVolume === 0) {
      zeldaSoundInstance.stop ();
      zeldaSoundInstance = null;
    }
  }

  if (starsStarted && !starsFinished) {
    starsElapsed += deltaTime;
    starsFinished = !littleStar (ctx, starsElapsed, {
      x: layout.width / 2,
      y: layout.height / 2,
      radiusX: layout.width * 0.18,
      radiusY: layout.height * 0.22,
      size: 65 * layout.scale,
    });
  }

  if (starsStarted && !circlesErasing && !curvesErasing) {
    const anySoundPlaying =
      zeldaSound.isPlaying() ||
      starSound.isPlaying() ||
      blopSounds.some (sound => sound.isPlaying());
    if (anySoundPlaying) {
      soundEndElapsed = 0;
    } else {
      soundEndElapsed += deltaTime;
      if (soundEndElapsed >= soundEndDelay) circlesErasing = true;
    }
  }
//sensé passer a la page suivant apres la fin de l'animation 
  if (curvesErasing && curveAnimationProgress <= 0 && !sequenceFinished) {
    sequenceFinished = true;
    finish ();
    if (window.self === window.top) {
      window.location.assign ('../filipe_2/');
    }
  }
}

function getCanvasPosition (event) {
  const rect = canvas.getBoundingClientRect ();
  return {
    x: (event.clientX - rect.left) * layout.width / rect.width,
    y: (event.clientY - rect.top) * layout.height / rect.height,
  };
}

document.addEventListener ('mousedown', event => {
  if (starsStarted || curvesErasing || sequenceFinished) return;
  const mouse = getCanvasPosition (event);
  draggingCircle =
    [...circles]
      .reverse ()
      .find (
        circle =>
          Math.hypot (mouse.x - circle.x, mouse.y - circle.y) <=
          layout.circleRadius
      ) || null;
  if (!draggingCircle) return;
  if (draggingCircle.targetIndex !== null) draggingCircle.targetIndex = null;
  dragOffsetX = mouse.x - draggingCircle.x;
  dragOffsetY = mouse.y - draggingCircle.y;
});

document.addEventListener ('mousemove', event => {
  if (!draggingCircle) return;
  const mouse = getCanvasPosition (event);
  draggingCircle.x = mouse.x - dragOffsetX;
  draggingCircle.y = mouse.y - dragOffsetY;
});

document.addEventListener ('mouseup', () => {
  if (!draggingCircle) return;
  const targetIndex = dropTargets.findIndex (
    (point, i) =>
      !circles.some (
        circle => circle !== draggingCircle && circle.targetIndex === i
      ) &&
      Math.hypot (draggingCircle.x - point.x, draggingCircle.y - point.y) <=
        layout.pointRadius
  );
  if (targetIndex !== -1) {
    draggingCircle.x = dropTargets[targetIndex].x;
    draggingCircle.y = dropTargets[targetIndex].y;
    draggingCircle.targetIndex = targetIndex;
    blopSounds[Math.floor (Math.random () * blopSounds.length)].play ();
  }
  draggingCircle = null;
});



run (draw);