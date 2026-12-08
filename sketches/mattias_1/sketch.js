import { createEngine } from "countdown-engine";

const { renderer, run, finish } = createEngine();
const { ctx, canvas } = renderer;

const cx = canvas.width / 2;
const cy = canvas.height / 2;
const S = canvas.height / 300;


const P = [
  [-45, -45],
  [0, -110],
  [0, -20],
  [0, 110],
].map(([x, y]) => [cx + x * S, cy + y * S]);

const N = 90;
const REACH = 30;
const DURATION = 2;


const img = new Image();
img.src = "./rope_piece.png";

const imgSpark = new Image();
imgSpark.src = "./spark.png";

const imgMatch = new Image();
imgMatch.src = "./match.png";


const sequence = [
  "./boom_0.png",
  "./boom_1.png",
  "./boom_2.png",
  "./boom_3.png",
].map((src) => {
  const image = new Image();
  image.src = src;
  return image;
});

// Durée d'affichage de chaque image (secondes)
const FRAME_DURATION = 0.08;

// Dimensions des images finales
const FRAME_SIZE = 1300;

const finale = {
  active: false,
  elapsed: 0,
  frame: 0,
  finished: false,
};


const bez = (t) => {
  const u = 1 - t;
  const k = [
    u * u * u,
    3 * u * u * t,
    3 * u * t * t,
    t * t * t,
  ];

  return [0, 1].map((i) =>
    k.reduce((s, c, j) => s + c * P[j][i], 0)
  );
};

const pts = Array.from(
  { length: 201 },
  (_, i) => bez(i / 200)
);

const len = pts.reduce(
  (a, p, i) => (
    a.push(
      i
        ? a[i - 1] +
          Math.hypot(
            p[0] - pts[i - 1][0],
            p[1] - pts[i - 1][1]
          )
        : 0
    ),
    a
  ),
  []
);


const idx = (f) =>
  Math.min(
    Math.max(
      len.findIndex((l) => l >= f * len[200]),
      1
    ),
    199
  );

const angle = (i) =>
  Math.atan2(
    pts[i + 1][1] - pts[i - 1][1],
    pts[i + 1][0] - pts[i - 1][0]
  );


const inst = Array.from({ length: N }, (_, k) => {
  const f = k / (N - 1);
  const L = f * len[200];

  const i = Math.max(
    1,
    len.findIndex((l) => l >= L)
  );

  const t =
    (L - len[i - 1]) /
    (len[i] - len[i - 1]);

  const [x0, y0] = pts[i - 1];
  const [x1, y1] = pts[i];

  return {
    x: x0 + (x1 - x0) * t,
    y: y0 + (y1 - y0) * t,
    f,
    a: Math.atan2(y1 - y0, x1 - x0),
  };
});

const mouse = {
  x: -999,
  y: -999,
};

const burn = {
  dir: 0,
  p: 0,
};


function init() {
  window.addEventListener("mousemove", (e) => {
    const r = canvas.getBoundingClientRect();

    mouse.x =
      ((e.clientX - r.left) * canvas.width) / r.width;

    mouse.y =
      ((e.clientY - r.top) * canvas.height) / r.height;
  });
}

function preloadFinale() {
  return Promise.all(
    sequence.map((image) => {
      if (image.complete && image.naturalWidth > 0) {
        return Promise.resolve();
      }

      return new Promise((resolve) => {
        image.onload = resolve;
        image.onerror = resolve;
      });
    })
  );
}

let finaleReady = false;

preloadFinale().then(() => {
  finaleReady = true;
});


function updateFinale(dt) {
  if (finale.finished) return;

  finale.elapsed += dt;

  const nextFrame = Math.floor(
    finale.elapsed / FRAME_DURATION
  );

  // Les 4 images ont été affichées
  if (nextFrame >= sequence.length) {
    finale.finished = true;
    finish();
    return;
  }

  finale.frame = nextFrame;

  const image = sequence[finale.frame];

  // Attendre le chargement complet des images
  if (!finaleReady || !image.complete || !image.naturalWidth) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    return;
  }

  // Centrage de l'image 1080 x 1080
  const x = (canvas.width - FRAME_SIZE) / 2;
  const y = (canvas.height - FRAME_SIZE) / 2;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.drawImage(
    image,
    x,
    y,
    FRAME_SIZE,
    FRAME_SIZE
  );
}

function update(dt) {

  // La séquence finale prend le relais
  if (finale.active) {
    updateFinale(dt);
    return;
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Détection du passage de la souris
  if (!burn.dir) {
    if (
      Math.hypot(
        mouse.x - P[0][0],
        mouse.y - P[0][1]
      ) < REACH
    ) {
      burn.dir = 1;
    } else if (
      Math.hypot(
        mouse.x - P[3][0],
        mouse.y - P[3][1]
      ) < REACH
    ) {
      burn.dir = -1;
    }
  }

  // Progression de la combustion
  if (burn.dir) {
    burn.p = Math.min(
      1,
      burn.p + dt / DURATION
    );
  }

  // Position du front
  const front =
    burn.dir === 1
      ? burn.p
      : 1 - burn.p;

  // Dessin de la mèche non brûlée
  const i0 =
    burn.dir === 1
      ? idx(front)
      : 0;

  const i1 =
    burn.dir === -1
      ? idx(front)
      : 200;

  ctx.strokeStyle = "#444";
  ctx.lineWidth = 4;
  ctx.beginPath();

  pts
    .slice(i0, i1 + 1)
    .forEach(([x, y], i) => {
      if (i) {
        ctx.lineTo(x, y);
      } else {
        ctx.moveTo(x, y);
      }
    });

  ctx.stroke();

  // Dessin des éléments de la mèche
  ctx.fillStyle = "#c93";

  for (const s of inst) {
    if (
      burn.dir === 1
        ? s.f < front
        : s.f > front
    ) {
      continue;
    }

    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.a);

    ctx.drawImage(
      img,
      -70 / 2,
      -60 / 2,
      70,
      60
    );

    ctx.restore();
  }

  // Étincelle qui suit le front
  if (burn.dir && burn.p < 1) {
    const i = idx(front);

    ctx.save();
    ctx.translate(
      pts[i][0],
      pts[i][1]
    );

    const randomAngle = Math.random() * Math.PI * 2;

    ctx.rotate(randomAngle);

    ctx.drawImage(
      imgSpark,
      -210 / 2,
      -180 / 2,
      210,
      180
    );

    ctx.restore();
  }


  if (imgMatch.complete && imgMatch.naturalWidth > 0) {
    ctx.save();
    // On centre l'image sur les coordonnées de la souris (ajustez la taille 60x60 selon vos besoins)
    const matchWidth = 195;
    const matchHeight = 122;
    ctx.drawImage(
      imgMatch,
      mouse.x - matchWidth / 10,
      mouse.y - matchHeight / 1.5,
      matchWidth,
      matchHeight
    );
    ctx.restore();
  }

  if (burn.dir && burn.p >= 1) {
    finale.active = true;
    finale.elapsed = 0;
    finale.frame = 0;
  }
}

init();
run(update);