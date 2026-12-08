const directions = new Set(["ArrowLeft", "ArrowDown", "ArrowRight"])

export function installerCommandes() {
  const touches = new Set()

  window.addEventListener("keydown", function (event) {
    if (!directions.has(event.key)) return
    event.preventDefault()
    touches.add(event.key)
  })

  window.addEventListener("keyup", function (event) {
    touches.delete(event.key)
  })

  function clear() {
    touches.clear()
  }

  window.addEventListener("blur", clear)
  return { has: touche => touches.has(touche), clear }
}
