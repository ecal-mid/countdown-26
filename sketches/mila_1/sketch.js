import { createEngine } from "countdown-engine"

const { renderer, input, math, run, finish, pixelRatio } = createEngine()
const { ctx, canvas } = renderer

const background = new Image()
background.src = new URL("./svg/gobelingrossebouche.svg", import.meta.url).href
const secondBackground = new Image()
secondBackground.src = new URL("./svg/wiggles.svg", import.meta.url).href
const thirdBackground = new Image()
thirdBackground.src = new URL("./svg/wiggle.svg", import.meta.url).href
const overlay = new Image()
overlay.src = new URL("./svg/blabla.svg", import.meta.url).href
const secondOverlay = new Image()
secondOverlay.src = new URL("./svg/bulle1.svg", import.meta.url).href
const thirdOverlay = new Image()
thirdOverlay.src = new URL("./svg/blabla2.svg", import.meta.url).href
const fourthOverlay = new Image()
fourthOverlay.src = new URL("./svg/blabla3.svg", import.meta.url).href
const finalBackground = new Image()
finalBackground.src = new URL("./svg/gobelinchut.svg", import.meta.url).href

const backgrounds = [secondBackground, thirdBackground]
let backgroundShakeTime = 0
let backgroundCycleTime = 0
const blankIntroDuration = 1
const wiggleIntroDuration = 3
const sceneSlideDuration = 1
const wiggleIntroStart = blankIntroDuration
const sceneSlideStart = wiggleIntroStart + wiggleIntroDuration
const introDuration = sceneSlideStart + sceneSlideDuration
const backgroundStartOffset = 1.5
const wiggleStartOffset = 0.7
const monsieurCacaSound = new Audio(new URL("./audio/monsieurcaca.mp4", import.meta.url).href)
monsieurCacaSound.preload = "auto"
monsieurCacaSound.preservesPitch = false
const popSound = new Audio(new URL("./audio/pop.mp4", import.meta.url).href)
popSound.preload = "auto"
let animationStarted = false
let introTime = 0
let monsieurCacaStopped = false

// The sketch starts by itself when the sequence activates it (no click needed).
// A click is only a fallback to start the sound if the browser blocked autoplay.
function startMonsieurCacaSound() {
	monsieurCacaSound.playbackRate = 0.6
	monsieurCacaSound.volume = 0.2
	monsieurCacaSound.play().catch(() => {})
}

function startAnimation() {
	if (animationStarted) return
	animationStarted = true
	startMonsieurCacaSound()
}

window.addEventListener("click", () => {
	startAnimation()
	if (monsieurCacaSound.paused && !monsieurCacaStopped) startMonsieurCacaSound()
})

function playPopSound() {
	popSound.pause()
	popSound.currentTime = 0
	popSound.play().catch((error) => {
		console.error("Failed to play pop sound", error)
	})
}

// Click zones are the speech bubbles' bounding boxes as proportions of the canvas
// [left, top, right, bottom], so they follow the artwork whatever the window size.
const BUBBLE_1 = [0.034, 0.132, 0.303, 0.499]
const BUBBLE_2 = [0.659, 0.426, 0.929, 0.74]
const BUBBLE_3 = [0.046, 0.37, 0.472, 0.923]

function isPointInBox([left, top, right, bottom], pointX, pointY) {
	const x = pointX / canvas.width
	const y = pointY / canvas.height
	return x >= left && x <= right && y >= top && y <= bottom
}

function isInsideBox(box) {
	return isPointInBox(box, input.getX(), input.getY())
}

run(update)

let showOverlay = true
let showThirdOverlay = true
let showFourthOverlay = true

const overlayAnimationDuration = 2
let overlayAnimationTime = 0

const secondOverlayAnimationDuration = 2
let secondOverlayAnimationTime = 0
const endingWaitDuration = 2
let endingWaitTime = 0
const sceneExitDuration = 1.2
let sceneExitTime = 0

const thirdOverlayAnimationDuration = 1.5
let thirdOverlayAnimationTime = 0
let thirdOverlayDelayTime = 0

const fourthOverlayAnimationDuration = 1.2
let fourthOverlayAnimationTime = 0
let fourthOverlayDelayTime = 0

window.addEventListener("mousedown", (event) => {
	const x = event.clientX * pixelRatio
	const y = event.clientY * pixelRatio
	const overlayCanPop =
		animationStarted &&
		introTime >= introDuration &&
		(
			(showOverlay &&
				overlayAnimationTime >= overlayAnimationDuration &&
				isPointInBox(BUBBLE_1, x, y)) ||
			(showThirdOverlay &&
				thirdOverlayAnimationTime >= thirdOverlayAnimationDuration &&
				isPointInBox(BUBBLE_2, x, y)) ||
			(showFourthOverlay &&
				fourthOverlayAnimationTime >= fourthOverlayAnimationDuration &&
				isPointInBox(BUBBLE_3, x, y))
		)

	if (overlayCanPop) playPopSound()
})

function update(dt) {
	ctx.clearRect(0, 0, canvas.width, canvas.height)

	startAnimation()

	if (animationStarted) {
		introTime = Math.min(introTime + dt, introDuration)
		backgroundShakeTime += dt
		backgroundCycleTime += dt
	}

	const shakeAmount = 2
	const shakeX = Math.sin(backgroundShakeTime * 28) * shakeAmount
	const shakeY = Math.sin(backgroundShakeTime * 23) * shakeAmount
	const activeBackground = backgrounds[Math.floor(backgroundCycleTime) % backgrounds.length]
	const introComplete = introTime >= introDuration

	if (introTime < sceneSlideStart) {
		ctx.fillStyle = "white"
		ctx.fillRect(0, 0, canvas.width, canvas.height)

		if (
			introTime >= wiggleIntroStart &&
			activeBackground.complete &&
			activeBackground.naturalWidth > 0
		) {
			if (background.complete && background.naturalWidth > 0) {
				ctx.drawImage(
					background,
					canvas.width * backgroundStartOffset + shakeX - shakeAmount,
					shakeY - shakeAmount,
					canvas.width + shakeAmount * 2,
					canvas.height + shakeAmount * 2
				)
			}
			ctx.drawImage(
				activeBackground,
				canvas.width * wiggleStartOffset + shakeX - shakeAmount,
				shakeY - shakeAmount,
				canvas.width + shakeAmount * 2,
				canvas.height + shakeAmount * 2
			)
		}
		return
	}

	const slideProgress = Math.max(0, Math.min(
		(introTime - sceneSlideStart) / sceneSlideDuration,
		1
	))
	const slideOffset = Math.pow(1 - slideProgress, 3)
	const backgroundOffsetX = canvas.width * backgroundStartOffset * slideOffset
	const wiggleOffsetX = backgroundOffsetX
	const finalSceneActive = !showOverlay && !showThirdOverlay && !showFourthOverlay
	if (
		finalSceneActive &&
		finalBackground.complete &&
		finalBackground.naturalWidth > 0 &&
		!monsieurCacaStopped
	) {
		monsieurCacaSound.pause()
		monsieurCacaSound.currentTime = 0
		monsieurCacaStopped = true
	}
	monsieurCacaSound.playbackRate = 0.6 + slideProgress * 0.4
	monsieurCacaSound.volume = 0.2 + slideProgress * 0.8

	if (finalSceneActive) {
		if (secondOverlayAnimationTime < secondOverlayAnimationDuration) {
			secondOverlayAnimationTime = Math.min(
				secondOverlayAnimationTime + dt,
				secondOverlayAnimationDuration
			)
		} else if (endingWaitTime < endingWaitDuration) {
			endingWaitTime = Math.min(endingWaitTime + dt, endingWaitDuration)
		} else {
			sceneExitTime = Math.min(sceneExitTime + dt, sceneExitDuration)
		}
	}

	const sceneExitProgress = sceneExitTime / sceneExitDuration
	const sceneOffsetX = -canvas.width * sceneExitProgress * sceneExitProgress
	ctx.save()
	ctx.translate(sceneOffsetX, 0)

	if (finalSceneActive) {
		if (finalBackground.complete && finalBackground.naturalWidth > 0) {
			ctx.drawImage(finalBackground, backgroundOffsetX, 0, canvas.width, canvas.height)
		}
	} else if (background.complete && background.naturalWidth > 0) {
		ctx.drawImage(
			background,
			backgroundOffsetX + shakeX - shakeAmount,
			shakeY - shakeAmount,
			canvas.width + shakeAmount * 2,
			canvas.height + shakeAmount * 2
		)
	}

	if (!finalSceneActive) {
		if (activeBackground.complete && activeBackground.naturalWidth > 0) {
			ctx.drawImage(
				activeBackground,
				wiggleOffsetX + shakeX - shakeAmount,
				shakeY - shakeAmount,
				canvas.width + shakeAmount * 2,
				canvas.height + shakeAmount * 2
			)
		}
	}

	if (introComplete && animationStarted) {
		overlayAnimationTime = Math.min(overlayAnimationTime + dt, overlayAnimationDuration)
		const progress = overlayAnimationTime / overlayAnimationDuration
		const c1 = 1.2
		const c3 = c1 + 1
		const easedProgress =
			1 + c3 * Math.pow(progress - 1, 3) + c1 * Math.pow(progress - 1, 2)
		const scale = 0.05 + easedProgress * 0.95
		const width = canvas.width * scale
		const height = canvas.height * scale
		const x = (canvas.width - width) / 2
		const y = (canvas.height - height) / 2

		const insideClickArea =
			isInsideBox(BUBBLE_1)

		if (
			showOverlay &&
			overlayAnimationTime >= overlayAnimationDuration &&
			input.isDown() &&
			insideClickArea
		) {
			showOverlay = false
		}

		if (showOverlay) {
			ctx.drawImage(overlay, x, y, width, height)
		}

	}

	if (introComplete && overlayAnimationTime >= overlayAnimationDuration) {
		thirdOverlayAnimationTime = Math.min(thirdOverlayAnimationTime + dt, thirdOverlayAnimationDuration)
		const progress = thirdOverlayAnimationTime / thirdOverlayAnimationDuration
		const c1 = 1.1
		const c3 = c1 + 1
		const easedProgress =
			1 + c3 * Math.pow(progress - 1, 3) + c1 * Math.pow(progress - 1, 2)
		const scale = 0.05 + easedProgress * 0.95
		const width = canvas.width * scale
		const height = canvas.height * scale
		const x = (canvas.width - width) / 2
		const y = (canvas.height - height) / 2

		const insideClickArea =
			isInsideBox(BUBBLE_2)

		if (
			showThirdOverlay &&
			thirdOverlayAnimationTime >= thirdOverlayAnimationDuration &&
			input.isDown() &&
			insideClickArea
		) {
			showThirdOverlay = false
		}
		if (showThirdOverlay) {
			ctx.drawImage(thirdOverlay, x, y, width, height)
		}
	}

	if (introComplete && thirdOverlayAnimationTime >= thirdOverlayAnimationDuration) {
		fourthOverlayAnimationTime = Math.min(fourthOverlayAnimationTime + dt, fourthOverlayAnimationDuration)
		const progress = fourthOverlayAnimationTime / fourthOverlayAnimationDuration
		const c1 = 1.3
		const c3 = c1 + 1
		const easedProgress =
			1 + c3 * Math.pow(progress - 1, 3) + c1 * Math.pow(progress - 1, 2)
		const scale = 0.05 + easedProgress * 0.95
		const width = canvas.width * scale
		const height = canvas.height * scale
		const x = (canvas.width - width) / 2
		const y = (canvas.height - height) / 2

		const insideClickArea =
			isInsideBox(BUBBLE_3)

		if (
			showFourthOverlay &&
			fourthOverlayAnimationTime >= fourthOverlayAnimationDuration &&
			input.isDown() &&
			insideClickArea
		) {
			showFourthOverlay = false
		}

		if (showFourthOverlay) {
			ctx.drawImage(fourthOverlay, x, y, width, height)
		}
	}

	if (finalSceneActive) {
		const progress = secondOverlayAnimationTime / secondOverlayAnimationDuration
		const c1 = 1.2
		const c3 = c1 + 1
		const easedProgress =
			1 + c3 * Math.pow(progress - 1, 3) + c1 * Math.pow(progress - 1, 2)
		const scale = 0.05 + easedProgress * 0.95
		const width = canvas.width * scale
		const height = canvas.height * scale
		const x = (canvas.width - width) / 2
		const y = (canvas.height - height) / 2

		if (secondOverlay.complete && secondOverlay.naturalWidth > 0) {
			ctx.drawImage(secondOverlay, x, y, width, height)
		}
	}

	ctx.restore()
	if (sceneExitTime >= sceneExitDuration) {
		finish()
	}

	//ctx.strokeStyle = "red"
	//ctx.lineWidth = 30
	//ctx.strokeRect(200, 650, 900, 700)


}