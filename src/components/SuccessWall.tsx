import { useEffect } from 'react'
import { PAGE_X } from '../lib/ui'
import { SparkleHover } from './TwinklingSparkles'
import TypeText from './TypeText'

// mobile: "your song" / "is on" / "the wall." (3 bold lines centered)
// sm+:    "your song is" / "on the wall." (2 lines at top)
const STEP = 0.045
const START_1 = 0.15
const START_2 = START_1 + 'your song'.length * STEP
const START_3 = START_2 + ' is'.length * STEP
const START_4 = START_3 + 'on '.length * STEP

interface SuccessWallProps {
    onExited: () => void
}

export default function SuccessWall({ onExited }: SuccessWallProps) {
    // Reduced-motion users skip the sliding animation, so dismiss after reading
    useEffect(() => {
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
        const timer = window.setTimeout(onExited, 2500)
        return () => window.clearTimeout(timer)
    }, [onExited])

    return (
        <div
            role="status"
            aria-live="polite"
            onAnimationEnd={(e) => {
                if (e.target === e.currentTarget) onExited()
            }}
            className="wall-exit-up fixed inset-0 z-[9000] bg-bg grid-bg overflow-hidden flex flex-col justify-center sm:justify-start"
        >
            <header className={`${PAGE_X} pb-24 sm:pt-10 sm:pb-10`}>
                <div className="self-start w-fit max-w-full">
                    <SparkleHover>
                        <h1
                            aria-label="your song is on the wall."
                            className="font-normal font-brand italic text-fg leading-[1.02] tracking-tight text-[clamp(3.75rem,20vw,5.5rem)] sm:text-[clamp(2.75rem,11vw,6rem)] lg:text-[length:min(calc((100vw_-_22rem)/7.8),11rem)]"
                        >
                            <span aria-hidden="true" className="block whitespace-nowrap">
                                <TypeText text="your song" start={START_1} step={STEP} />
                                <span className="hidden sm:inline">
                                    <TypeText text=" is" start={START_2} step={STEP} />
                                </span>
                            </span>
                            <span aria-hidden="true" className="block whitespace-nowrap sm:hidden">
                                <TypeText text="is on" start={START_2} step={STEP} />
                            </span>
                            <span aria-hidden="true" className="block whitespace-nowrap">
                                <span className="hidden sm:inline">
                                    <TypeText text="on " start={START_3} step={STEP} />
                                </span>
                                <TypeText text="the wall." start={START_4} step={STEP} />
                            </span>
                        </h1>
                    </SparkleHover>
                </div>
            </header>
        </div>
    )
}
