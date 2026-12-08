export const jeepUrl = new URL("./Jeep.png", import.meta.url).href

export function dimensionsJeep(taille) {
  // Match the visible bounds of the previous sprite, excluding transparency.
  return { largeur: taille * 184 / 208, hauteur: taille * 308 / 348 }
}
