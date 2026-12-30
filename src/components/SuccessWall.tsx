import { useEffect } from 'react'
import { PAGE_X, TITLE } from '../lib/ui'
import { SparkleHover } from './TwinklingSparkles'
import TypeText from './TypeText'

const LINES = ['your song is', 'on the wall.']
const STEP = 0.045
const START_LINE_1 = 0.2
const START_LINE_2 = START_LINE_1 + LINES[0].length * STEP
// typing finishes at ~1.28s; pause ~1.5s before pushing up into home
const HOLD_MS = 2800

interface SuccessWallProps {
    exiting: boolean
    onStartExit: () => void
    onExited: () => void
}

export default function SuccessWall({ exiting, onStartExit, onExited }: SuccessWallProps) {
    useEffect(() => {
        const timer = window.setTimeout(onStartExit, HOLD_MS)
        return () => window.clearTimeout(timer)
    }, [onStartExit])

    return (
        <div
            role="status"
            aria-live="polite"
            onAnimationEnd={(e) => {
                if (exiting && e.target === e.currentTarget) onExited()
            }}
            className={`fixed inset-0 z-[9000] bg-bg grid-bg overflow-hidden ${exiting ? 'wall-exit-up' : ''}`}
        >
            <header className={`${PAGE_X} pt-14 sm:pt-10 pb-10`}>
                <div className="self-start w-fit max-w-full">
                    <SparkleHover>
                        <h1
                            aria-label={LINES.join(' ')}
                            className={`${TITLE} !leading-[1.02]`}
                        >
                            <span aria-hidden="true" className="block whitespace-nowrap">
                                <TypeText text={LINES[0]} start={START_LINE_1} step={STEP} />
                            </span>
                            <span aria-hidden="true" className="block whitespace-nowrap">
                                <TypeText text={LINES[1]} start={START_LINE_2} step={STEP} />
                            </span>
                        </h1>
                    </SparkleHover>
                </div>
            </header>
        </div>
    )
}
