
import { createEngine } from "countdown-engine"
import { createSpringSettings, Spring } from "countdown-utils"

const { renderer, input, math, run, finish } = createEngine()
const { ctx, canvas } = renderer

// --------------------------------------------------
// 1. IMAGES
// --------------------------------------------------

const imgIsland = new Image()
imgIsland.src = "./island.png"

const imgIslandMask = new Image()
imgIslandMask.src = "./mask.png"

const imgParasol = new Image()
imgParasol.src = "./parasol.png"

const imgCarpet = new Image()
imgCarpet.src = "./carpet.png"

const imgLoungeChair = new Image()
imgLoungeChair.src = "./lounge_chair.png"

const imgPalm = new Image()
imgPalm.src = "./palm.png"

let fallingImages = []

const degToRad = (degrees) => (degrees * Math.PI) / 180

// --------------------------------------------------
// 2. SPRING SETTINGS
// --------------------------------------------------

const spring = new Spring({
  position: 0
})

const springSettings = createSpringSettings({
  frequency: 3.5,
  halfLife: 0.05
})

// --------------------------------------------------
// 3. ANIMATION STATES
// --------------------------------------------------

let fallingImagesTriggered = false

// idle -> despawn -> hideMask -> shrinkIsland -> finished
let finalPhase = "idle"

let maskVisible = true
let islandScale = 1

// --------------------------------------------------
// 4. ANIMATION CONFIGURATION
// --------------------------------------------------

// Chute finale des objets
const despawnGravity = 1800
const despawnFadeDistance = 200

// Durée de disparition de l'île
const islandShrinkDuration = 0.8

let shrinkTimer = 0

// --------------------------------------------------
// 5. LOAD IMAGES
// --------------------------------------------------

function loadImages(images, callback) {
  let loadedCount = 0

  images.forEach(img => {

    if (img.complete && img.naturalWidth > 0) {
      loadedCount++

      if (loadedCount === images.length) {
        callback()
      }

    } else {

      img.onload = () => {
        loadedCount++

        if (loadedCount === images.length) {
          callback()
        }
      }

      img.onerror = () => {
        console.error("Erreur de chargement :", img.src)
      }
    }
  })
}

loadImages([
  imgIsland,
  imgIslandMask,
  imgParasol,
  imgCarpet,
  imgLoungeChair,
  imgPalm
], () => {
  run(update)
})

// --------------------------------------------------
// 6. MAIN UPDATE FUNCTION
// --------------------------------------------------

function update(dt) {

  // ------------------------------------------------
  // INPUT MANAGEMENT
  // ------------------------------------------------

  if (input.isPressed()) {

    // Premier clic : rotation de l'île
    if (
      finalPhase === "idle" &&
      !fallingImagesTriggered
    ) {
      spring.target = 90
      spring.settings = springSettings
    }

    // Deuxième clic : séquence finale
    else if (
      fallingImagesTriggered &&
      fallingImages.every(item => item.landed) &&
      finalPhase === "idle"
    ) {
      finalPhase = "despawn"

      // Initialisation de la chute finale
      fallingImages.forEach(item => {
        item.despawnVy = 0
        item.despawned = false
        item.alpha = 1
      })
    }
  }

  // ------------------------------------------------
  // SPRING UPDATE
  // ------------------------------------------------

  spring.step(dt)

  const x = canvas.width / 2
  const y = canvas.height / 2

  const rotation = spring.position

  const progress = rotation / 90
  const verticalOffset = progress * 60

  const mainImageY = y + verticalOffset

  // ------------------------------------------------
  // CLEAR CANVAS
  // ------------------------------------------------

  ctx.fillStyle = "white"
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // ------------------------------------------------
  // 7. FINAL PHASE : OBJECTS FALL AND DESPAWN
  // ------------------------------------------------

  if (finalPhase === "despawn") {

    fallingImages.forEach(item => {

      if (!item.despawned) {

        // Gravity acceleration on Y axis
        item.despawnVy += despawnGravity * dt

        // Vertical movement only
        item.y += item.despawnVy * dt

        // Start fading near the bottom of canvas
        const fadeStart = canvas.height - item.height / 2

        const fadeProgress = Math.max(
          0,
          Math.min(
            1,
            (item.y - fadeStart) / despawnFadeDistance
          )
        )

        item.alpha = 1 - fadeProgress

        // Despawn once completely outside canvas
        if (
          item.y - item.height / 2 > canvas.height
        ) {
          item.despawned = true
        }
      }
    })

    // Check if every object has disappeared
    const allDespawned = fallingImages.every(
      item => item.despawned
    )

    if (allDespawned) {
      fallingImages = []
      finalPhase = "hideMask"
    }
  }

  // ------------------------------------------------
  // 8. HIDE ISLAND MASK
  // ------------------------------------------------

  if (finalPhase === "hideMask") {

    maskVisible = false

    finalPhase = "shrinkIsland"
    shrinkTimer = 0
  }

  // ------------------------------------------------
  // 9. ISLAND SCALE ANIMATION
  // ------------------------------------------------

  if (finalPhase === "shrinkIsland") {

    shrinkTimer += dt

    const t = Math.min(
      shrinkTimer / islandShrinkDuration,
      1
    )

    // Smooth cubic easing
    const eased = 1 - Math.pow(1 - t, 3)

    islandScale = 1 - eased

    if (t >= 1) {

      islandScale = 0

      finalPhase = "finished"

      finish()
    }
  }

  // ------------------------------------------------
  // 10. DRAW ISLAND
  // ------------------------------------------------

  ctx.save()

  ctx.translate(x, mainImageY)
  ctx.rotate(degToRad(rotation))
  ctx.scale(islandScale, islandScale)

  ctx.drawImage(
    imgIsland,
    -355,
    -565,
    711,
    1130
  )

  ctx.restore()

  // ------------------------------------------------
  // 11. UPDATE AND DRAW FALLING OBJECTS
  // ------------------------------------------------

  if (
    fallingImagesTriggered &&
    fallingImages.length > 0
  ) {

    fallingImages.forEach(item => {

      // Initial fall towards landing position
      if (
        !item.landed &&
        finalPhase === "idle"
      ) {

        item.vy += item.gravity * dt
        item.y += item.vy * dt

        if (item.y >= item.targetY) {

          item.y = item.targetY
          item.vy *= item.bounce

          if (Math.abs(item.vy) < 25) {
            item.landed = true
          }
        }
      }

      // Draw object, including during final descent
      if (!item.despawned) {

        ctx.save()

        ctx.globalAlpha = item.alpha ?? 1

        ctx.translate(item.x, item.y)

        ctx.drawImage(
          item.img,
          -item.width / 2,
          -item.height / 2,
          item.width,
          item.height
        )

        ctx.restore()
      }
    })
  }

  // ------------------------------------------------
  // 12. DETECT WHEN ISLAND ROTATION IS COMPLETE
  // ------------------------------------------------

  const isSettled =
    spring.target === 90 &&
    Math.abs(spring.position - 90) < 0.1 &&
    Math.abs(spring.velocity) < 0.1

  if (
    isSettled &&
    !fallingImagesTriggered
  ) {

    fallingImagesTriggered = true

    const extraImages = [
      imgParasol,
      imgCarpet,
      imgLoungeChair,
      imgPalm
    ]

    // Object positions and dimensions
    const itemConfigs = [

      // Parasol
      {
        offsetX: -250,
        offsetY: -160,
        w: 257,
        h: 275
      },

      // Carpet
      {
        offsetX: 30,
        offsetY: 0,
        w: 555,
        h: 141
      },

      // Lounge Chair
      {
        offsetX: 0,
        offsetY: -60,
        w: 351,
        h: 191
      },

      // Palm
      {
        offsetX: 320,
        offsetY: -330,
        w: 232,
        h: 549
      }
    ]

    fallingImages = itemConfigs.map((config, index) => ({

      img: extraImages[index],

      width: config.w,
      height: config.h,

      x: x + config.offsetX,

      // Initial position above canvas
      y: -200 - (index * 100),

      // Landing position relative to island
      targetY: mainImageY + config.offsetY,

      // Initial fall physics
      vy: 0,
      gravity: 900,
      bounce: -0.25,
      landed: false,

      // Final despawn physics
      despawnVy: 0,
      despawned: false,
      alpha: 1
    }))
  }

  // ------------------------------------------------
  // 13. DRAW ISLAND MASK LAST
  // ALWAYS ABOVE ALL OTHER OBJECTS
  // ------------------------------------------------

  if (
    maskVisible &&
    islandScale > 0
  ) {

    ctx.save()

    // Same transformations as the island
    ctx.translate(x, mainImageY)
    ctx.rotate(degToRad(rotation))
    ctx.scale(islandScale, islandScale)

    ctx.drawImage(
      imgIslandMask,
      -41,
      -565,
      1047,
      1130
    )

    ctx.restore()
  }
}
