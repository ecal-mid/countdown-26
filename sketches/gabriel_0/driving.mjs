export const defaults = Object.freeze({
  speed: 7.3,
  brakeSpeed: 5.7,
  steering: 38,
  frontGrip: 4.8,
  rearGrip: 6.3,
  handbrakeGrip: 29,
  releaseTime: 0.1,
  yawDamping: 1.4,
  gravity: 16,
});

export const stepTime = 1 / 120;
const demiEmpattement = 0.7;
const inertieParMasse = 0.35;
const degresVersRadians = Math.PI / 180;

export function createCar(vitesse, x = 0, y = 0, orientation = 0) {
  return { x, y, heading: orientation, vx: Math.sin(orientation) * vitesse, vy: -Math.cos(orientation) * vitesse, yaw: 0, brake: 0, rearSlip: 0 };
}

export function slipAngle(voiture) {
  const vitesseAvant = Math.sin(voiture.heading) * voiture.vx - Math.cos(voiture.heading) * voiture.vy;
  const vitesseLaterale = Math.cos(voiture.heading) * voiture.vx + Math.sin(voiture.heading) * voiture.vy;
  return Math.atan2(vitesseLaterale, vitesseAvant) / degresVersRadians;
}

export function stepCar(voiture, commandeDirection, freinAMain, config) {
  const dt = stepTime;
  const vitessePrecedente = Math.hypot(voiture.vx, voiture.vy);
  // 1. Appliquer le frein à main et relâcher progressivement son effet.
  if (freinAMain) {
    voiture.brake = 1;
  } else {
    voiture.brake *= Math.exp(-dt / config.releaseTime);
  }

  const braquage = commandeDirection * config.steering * degresVersRadians;
  const angleRouesAvant = voiture.heading + braquage;
  const axeAvantX = Math.cos(angleRouesAvant);
  const axeAvantY = Math.sin(angleRouesAvant);
  const axeArriereX = Math.cos(voiture.heading);
  const axeArriereY = Math.sin(voiture.heading);

  // 2. Calculer le glissement latéral des roues avant et arrière.
  const glisseAvant = voiture.vx * axeAvantX + voiture.vy * axeAvantY +
    demiEmpattement * voiture.yaw * Math.cos(braquage);
  const glisseArriere = voiture.vx * axeArriereX + voiture.vy * axeArriereY - demiEmpattement * voiture.yaw;
  voiture.rearSlip = glisseArriere;
  const adherenceArriere = config.rearGrip * (1 - voiture.brake * (1 - config.handbrakeGrip / 100));

  // 3. Calculer les forces des pneus et la rotation de la voiture.
  const forceMaximale = config.gravity * 0.8;
  const forceAvant = -forceMaximale * Math.tanh(glisseAvant * config.frontGrip / forceMaximale);
  const forceArriere = -forceMaximale * Math.tanh(glisseArriere * adherenceArriere / forceMaximale);
  const accelerationRotation =
    demiEmpattement * (forceAvant * Math.cos(braquage) - forceArriere) / inertieParMasse;
  voiture.yaw += (accelerationRotation - voiture.yaw * config.yawDamping) * dt;
  voiture.heading += voiture.yaw * dt;
  voiture.vx += (forceAvant * axeAvantX + forceArriere * axeArriereX) * dt;
  voiture.vy += (forceAvant * axeAvantY + forceArriere * axeArriereY) * dt;

  // 4. Ralentir au frein à main puis retrouver la vitesse normale.
  let vitesseCible = config.speed;
  if (freinAMain) {
    vitesseCible = Math.min(config.speed, config.brakeSpeed);
  }
  let vitesse = vitesseCible;
  if (Math.abs(vitesseCible - vitessePrecedente) >= 0.02) {
    vitesse = vitesseCible + (vitessePrecedente - vitesseCible) * Math.exp(-dt / 0.12);
  }
  const facteurVitesse = vitesse / Math.hypot(voiture.vx, voiture.vy);
  voiture.vx *= facteurVitesse;
  voiture.vy *= facteurVitesse;
  // 5. Déplacer la voiture selon sa vitesse.
  voiture.x += voiture.vx * dt;
  voiture.y += voiture.vy * dt;
}
