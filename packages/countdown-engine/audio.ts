export interface LoadOptionsFull {
    src: string
    loop?: boolean
}
export type LoadOptions = string | LoadOptionsFull

export interface PlayOptions {
    volume?: number
    rate?: number
}

export interface SoundInstance {
    setRate(rate: number): void
    setVolume(volume: number): void
    stop(): void
}

export interface Sound {
    buffer: AudioBuffer
    play(opts?: PlayOptions): SoundInstance
    isPlaying(): boolean
}

export type Audio = ReturnType<typeof createAudio>

export function createAudio() {

    const ctx = new AudioContext()

    async function resumeContext() {

        if (ctx.state === "suspended") {
            await ctx.resume()
        }
    }

    window.addEventListener("click", resumeContext)
    window.addEventListener("touchstart", resumeContext, { capture: true })

    async function load(options: LoadOptions): Promise<Sound> {

        const opts = typeof options === "string" ? { src: options } : options

        const response = await fetch(opts.src)
        const bufferData = await response.arrayBuffer()
        const buffer = await ctx.decodeAudioData(bufferData)

        const isLooping = opts.loop ?? false

        const instances: AudioBufferSourceNode[] = []

        function play(opts: PlayOptions = {}): SoundInstance {

            const gainNode = ctx.createGain()

            const bufferSource = ctx.createBufferSource()
            bufferSource.buffer = buffer
            bufferSource.loop = isLooping
            bufferSource.loopStart = 0
            bufferSource.loopEnd = buffer.duration
            let active = true
            bufferSource.addEventListener("ended", () => {
                active = false
                const index = instances.indexOf(bufferSource)
                if (index !== -1)
                    instances.splice(index, 1)
            })
            bufferSource.start()

            bufferSource.connect(gainNode).connect(ctx.destination)

            instances.push(bufferSource)

            function setRate(rate: number) {
                bufferSource.playbackRate.value = rate
            }
            function setVolume(volume: number) {
                gainNode.gain.value = volume
            }
            function stop() {
                if (!active)
                    return
                active = false
                bufferSource.stop()
            }

            setRate(opts.rate ?? 1)
            setVolume(opts.volume ?? 1)

            return {
                setRate,
                setVolume,
                stop
            }
        }

        return {
            buffer,
            play,
            isPlaying: () => instances.length > 0
        }
    }

    return {
        load
    }
}
