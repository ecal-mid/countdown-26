import star1Url from "./stars/star1.svg?url"
import star2Url from "./stars/star2.svg?url"

export interface LittleStarOptions {
    x?: number
    y?: number
    count?: number
    radiusX?: number
    radiusY?: number
    size?: number
    duration?: number
}

const starImages = [star1Url, star2Url].map((src) => {
    const image = new Image()
    image.addEventListener("error", () => {
        console.error(`Unable to load star SVG: ${src}`)
    }, { once: true })
    image.src = src
    return image
})

/** Draw a one-shot oval star animation; elapsedTime is in seconds. Returns false when finished. */
export function littleStar(
    ctx: CanvasRenderingContext2D,
    elapsedTime: number,
    options: LittleStarOptions = {}
) {
    const {
        x = ctx.canvas.width / 2,
        y = ctx.canvas.height / 2,
        count = 12,
        radiusX = ctx.canvas.width * 0.18,
        radiusY = ctx.canvas.height * 0.22,
        size = 130,
        duration = 0.75,
    } = options

    if (!(duration > 0))
        throw new RangeError("Star animation duration must be greater than 0")
    if (elapsedTime >= duration)
        return false

    const progress = elapsedTime / duration
    const pulse = (1 - Math.cos(progress * Math.PI * 2)) / 2
    const scale = 0.15 + pulse * 0.85
    const outwardScale = 1 + progress * 0.5
    const ovalRotation = Math.PI / 2

    for (let i = 0; i < count; i++) {
        const image = starImages[i % starImages.length]
        if (!image.complete || image.naturalWidth === 0)
            continue

        const angle = (i / count) * Math.PI * 2 - Math.PI / 2
        const width = size * scale
        const height = width * image.naturalHeight / image.naturalWidth
        const ovalX = Math.cos(angle) * radiusX
        const ovalY = Math.sin(angle) * radiusY
        const rotatedX = ovalX * Math.cos(ovalRotation) - ovalY * Math.sin(ovalRotation)
        const rotatedY = ovalX * Math.sin(ovalRotation) + ovalY * Math.cos(ovalRotation)
        const starX = x + rotatedX * outwardScale
        const starY = y + rotatedY * outwardScale

        ctx.drawImage(image, starX - width / 2, starY - height / 2, width, height)
    }

    return true
}
