import { createEngine } from "countdown-engine";

const SON_CRACK = "assets/CRACKPLANETE.mp3";
const VOLUME_CRACK = 1;
const SON_EXPLOSION = "assets/EXPLOSION.mp3";
const VOLUME_EXPLOSION = 1;
const IMPACT_EXPLOSION = 0.47;

const { renderer, input, math, run, finish, audio } = createEngine();
const { ctx, canvas } = renderer;
const crack = await audio.load(SON_CRACK);
const explosion = await audio.load(SON_EXPLOSION);
let boum = null;
let etape = "soleil";
let luneX = 0;
let luneY = 0;
let cibleX = 0;
let cibleY = 0;
let tenue = false;
let progression = 0;
let temps = 0;
let morceaux = [];
let fissures = [];
run(update);

function update(dt) {
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  const rayon = canvas.height * 0.25;
  const rayonLune = rayon * 0.92;
  const mx = input.getX();
  const my = input.getY();
  temps += dt;

  if (etape === "soleil") {
    if (input.isDown() && math.dist(mx, my, cx, cy) < rayon) {
      etape = "lune";
      luneX = -rayon;
      luneY = cy - rayon * 0.6;
      cibleX = rayon * 1.2;
      cibleY = luneY;
    }
  } else if (etape === "lune") {
    if (input.isDown() && math.dist(mx, my, luneX, luneY) < rayonLune) {
      tenue = true;
    }
    if (tenue) {
      cibleX = mx;
      cibleY = my;
    }
    const vitesse = Math.min(dt * (tenue ? 15 : 4), 1);
    luneX += (cibleX - luneX) * vitesse;
    luneY += (cibleY - luneY) * vitesse;
    if (input.isUp() && tenue) {
      tenue = false;
      if (math.dist(luneX, luneY, cx, cy) < rayon * 0.15) {
        luneX = cx;
        luneY = cy;
        morceaux = casser(rayonLune);
        etape = "fin";
        temps = 0;
        crack.play({ volume: VOLUME_CRACK });
      }
    }
    const distance = math.dist(luneX, luneY, cx, cy);
    progression = math.mapClamped(distance, rayon * 3, 0, 0, 1);
  } else {
    if (boum === null && temps > 2.5 - IMPACT_EXPLOSION) {
      boum = explosion.play({ volume: VOLUME_EXPLOSION });
    }
    if (temps > 4) finir();
  }

  const tailleMax = (math.len(cx, cy) / rayon) * 1.1;
  let taille = 1;
  if (etape === "fin") taille = math.mapClamped(temps, 0, 2.5, 1, tailleMax);
  const r = rayon * taille;

  const degrade = ctx.createLinearGradient(0, 0, 0, canvas.height);
  degrade.addColorStop(0, "#2B3A55");
  degrade.addColorStop(0.65, "#D98C5F");
  degrade.addColorStop(1, "#F6D7A7");
  ctx.fillStyle = degrade;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const halo = ctx.createRadialGradient(cx, cy, r, cx, cy, r * 2.5);
  halo.addColorStop(0, "rgba(255, 196, 107, 0.6)");
  halo.addColorStop(1, "rgba(255, 196, 107, 0)");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "black";
  ctx.globalAlpha = progression;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalAlpha = 1;

  ctx.save();
  if (etape === "fin") {
    const secousse = rayon * 0.15 * Math.max(0, 1 - Math.abs(temps - 2.5) * 3);
    ctx.translate(
      (Math.random() - 0.5) * secousse,
      (Math.random() - 0.5) * secousse,
    );
  }

  const degradeSoleil = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  degradeSoleil.addColorStop(0, "#FFF4D6");
  degradeSoleil.addColorStop(0.4, "#FFD98A");
  degradeSoleil.addColorStop(0.8, "#FFB15C");
  degradeSoleil.addColorStop(0.96, "#F0844A");
  degradeSoleil.addColorStop(1, "rgba(240, 132, 74, 0)");
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, 2 * Math.PI);
  ctx.fillStyle = degradeSoleil;
  ctx.fill();
  ctx.save();
  ctx.globalAlpha = progression;
  ctx.shadowColor = "#FFC46B";
  ctx.shadowBlur = 60;
  ctx.strokeStyle = "#FFE3A3";
  ctx.lineWidth = rayon * 0.06;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.97, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = "black";
  if (etape === "lune" || (etape === "fin" && temps < 2.5)) {
    const force = etape === "fin" ? (temps / 2.5) * rayon * 0.06 : 0;
    const x = luneX + (Math.random() - 0.5) * force;
    const y = luneY + (Math.random() - 0.5) * force;
    ctx.beginPath();
    ctx.arc(x, y, rayonLune, 0, 2 * Math.PI);
    ctx.fill();

    ctx.save();
    ctx.strokeStyle = "#FFD98A";
    ctx.shadowColor = "#FFC46B";
    ctx.shadowBlur = 20;
    ctx.lineCap = "round";
    for (const f of fissures) {
      const fin = math.mapClamped(temps, f.debut, f.debut + 0.8, 0, 16);
      for (let j = 0; j < Math.floor(fin); j++) {
        const a = f.points[j];
        const b = f.points[j + 1];
        ctx.lineWidth = rayon * 0.012 * f.largeur * (1 - j / 17) * (1 + temps);
        ctx.beginPath();
        ctx.moveTo(x + a.x, y + a.y);
        ctx.lineTo(x + b.x, y + b.y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  if (etape === "fin" && temps >= 2.5) {
    const onde = temps - 2.5;
    ctx.globalAlpha = Math.max(0, 1 - onde * 2);
    ctx.strokeStyle = "#FFF4D6";
    ctx.lineWidth = rayon * 0.08;
    ctx.beginPath();
    ctx.arc(cx, cy, rayonLune + onde * canvas.height * 1.5, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.shadowColor = "#FFC46B";
    ctx.shadowBlur = 25;
    for (const m of morceaux) {
      m.vx *= 1 - dt * 1.5;
      m.vy *= 1 - dt * 1.5;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.rot += m.vrot * dt;
      m.echelle *= 1 + m.vz * dt;
      ctx.save();
      ctx.translate(cx + m.x, cy + m.y);
      ctx.rotate(m.rot);
      ctx.scale(m.echelle, m.echelle);
      ctx.beginPath();
      for (const p of m.points) ctx.lineTo(p.x, p.y);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();

  if (etape === "fin") {
    ctx.fillStyle = "#FFF4D6";
    ctx.globalAlpha = math.mapClamped(temps, 3.2, 4, 0, 1);
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = 1;
  }
  blanc(dt);
}

function casser(r) {
  const n = 8;
  const angles = [];
  for (let i = 0; i < n; i++) {
    angles.push(((i + Math.random() * 0.6) / n) * 2 * Math.PI);
  }
  const origine = polaire(Math.random() * 2 * Math.PI, r * 0.15);
  const principales = angles.map((a) => {
    const bout = polaire(a, r);
    return zigzag(origine.x, origine.y, bout.x, bout.y);
  });
  fissures = principales.map((p, i) => ({
    points: p,
    debut: i * 0.2,
    largeur: 1,
  }));
  for (let i = 0; i < n; i++) {
    const p = principales[i][3 + Math.floor(Math.random() * 6)];
    const cote = Math.random() < 0.5 ? -1 : 1;
    const d = polaire(angles[i] + cote * (0.4 + Math.random() * 0.5), r * 0.3);
    fissures.push({
      points: zigzag(p.x, p.y, p.x + d.x, p.y + d.y),
      debut: i * 0.2 + 0.4,
      largeur: 0.5,
    });
  }
  const liste = angles.map((a1, i) => {
    const a2 = i < n - 1 ? angles[i + 1] : angles[0] + 2 * Math.PI;
    const points = [...principales[i]];
    for (let k = 1; k < 6; k++) {
      points.push(polaire(a1 + ((a2 - a1) * k) / 6, r));
    }
    points.push(...[...principales[(i + 1) % n]].reverse());
    const milieu = (a1 + a2) / 2;
    const c = polaire(milieu, r * 0.55);
    const relatifs = points.map((p) => ({ x: p.x - c.x, y: p.y - c.y }));
    const v = canvas.height * (1.2 + Math.random() * 0.8);
    return morceau(relatifs, c, milieu, v, (Math.random() - 0.5) * 6);
  });
  for (let i = 0; i < 80; i++) {
    const a = Math.random() * 2 * Math.PI;
    const c = polaire(a, Math.random() * r);
    const s = r * (0.02 + Math.random() * 0.06);
    const forme = [polaire(0, s), polaire(2, s), polaire(4, s * 0.6)];
    const v = canvas.height * (0.8 + Math.random() * 2);
    liste.push(morceau(forme, c, a, v, (Math.random() - 0.5) * 20));
  }
  return liste;
}

function morceau(points, c, angle, vitesse, vrot) {
  return {
    points: points,
    x: c.x,
    y: c.y,
    rot: 0,
    vx: Math.cos(angle) * vitesse,
    vy: Math.sin(angle) * vitesse,
    vrot: vrot,
    vz: Math.random() * 1.5 - 0.5,
    echelle: 1,
  };
}

function zigzag(x1, y1, x2, y2) {
  let points = [
    { x: x1, y: y1 },
    { x: x2, y: y2 },
  ];
  let ecart = math.dist(x1, y1, x2, y2) * 0.3;
  for (let n = 0; n < 4; n++) {
    const nouveaux = [points[0]];
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      nouveaux.push({
        x: (a.x + b.x) / 2 + (Math.random() - 0.5) * ecart,
        y: (a.y + b.y) / 2 + (Math.random() - 0.5) * ecart,
      });
      nouveaux.push(b);
    }
    points = nouveaux;
    ecart = ecart / 2;
  }
  return points;
}

function polaire(a, d) {
  return { x: Math.cos(a) * d, y: Math.sin(a) * d };
}

let blancDebut = 1;
let blancFin = -1;

function finir() {
  if (blancFin < 0) blancFin = 0;
}

function blanc(dt) {
  blancDebut = Math.max(0, blancDebut - dt);
  if (blancFin >= 0) blancFin += dt;
  const voile = Math.min(1, Math.max(blancDebut, blancFin));
  ctx.fillStyle = "white";
  ctx.globalAlpha = voile;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalAlpha = 1;
  if (boum !== null) boum.setVolume(VOLUME_EXPLOSION * (1 - voile));
  if (blancFin >= 1) finish();
}
