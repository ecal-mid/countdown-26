export const taillePiste = 400
export const bordDuTrois = 155

// Bounds of the opaque track in the original 400 × 400 coordinates.
const limitesPng = {
  0: { centreX: 221, centreY: 187, hauteur: 303 },
  1: { centreX: 183, centreY: 200.5, hauteur: 355 },
  2: { centreX: 211.5, centreY: 224, hauteur: 268 },
  3: { centreX: 171, centreY: 230, hauteur: 246 },
}

export function configurerTextePiste(ctx) {
  ctx.font = '400px "Helvetica Neue", Helvetica, sans-serif'
  ctx.textBaseline = "middle"
  ctx.textAlign = "center"
}

export function limiterChiffre(ctx, chiffre) {
  ctx.save()
  configurerTextePiste(ctx)
  const mesure = ctx.measureText(chiffre)
  ctx.restore()
  return {
    centreX: taillePiste / 2 + (mesure.actualBoundingBoxRight - mesure.actualBoundingBoxLeft) / 2,
    centreY: taillePiste / 2 + (mesure.actualBoundingBoxDescent - mesure.actualBoundingBoxAscent) / 2,
    hauteur: mesure.actualBoundingBoxAscent + mesure.actualBoundingBoxDescent,
  }
}

export function cadrerPiste(largeur, hauteur, numéro, limites = limitesPng[numéro]) {
  const hauteurVisible = Math.min(hauteur * 0.68, largeur * 0.78)
  const echelle = hauteurVisible / limites.hauteur
  return {
    echelle,
    hauteurPiste: limites.hauteur,
    taille: taillePiste * echelle,
    gauche: largeur / 2 - limites.centreX * echelle,
    haut: hauteur / 2 - limites.centreY * echelle,
    origineX: limites.centreX,
    origineY: limites.centreY,
  }
}
