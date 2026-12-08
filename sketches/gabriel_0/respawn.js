export function creerRespawn(recommencer) {
  let tempsDepuisSortie = 0
  let ancienneVoiture = null

  function effacer() {
    tempsDepuisSortie = 0
    ancienneVoiture = null
  }

  function actualiser(dt, position, direction, angle, vitesse) {
    tempsDepuisSortie += dt
    if (tempsDepuisSortie < 1) return

    const crash = { ...position, direction, angle, vitesse }
    recommencer()
    ancienneVoiture = crash
  }

  function dessiner(dt, ctx, voiture, largeur, hauteur, origineX = 0, origineY = 0, echelle = 1) {
    if (!ancienneVoiture) return

    const crash = ancienneVoiture
    crash.vitesse = Math.min(200, crash.vitesse + 500 * dt)
    crash.x += Math.sin(crash.direction) * crash.vitesse * dt
    crash.y -= Math.cos(crash.direction) * crash.vitesse * dt
    crash.angle += 15 * dt

    ctx.save()
    ctx.translate(origineX + crash.x * echelle, origineY + crash.y * echelle)
    ctx.rotate(crash.angle)
    ctx.drawImage(voiture, -largeur / 2, -hauteur / 2, largeur, hauteur)
    ctx.restore()
  }

  return { effacer, actualiser, dessiner }
}
