import { useLayoutEffect, useRef } from 'react'
import { TITLE } from '../lib/ui'
import { SparkleHover } from './TwinklingSparkles'

const PHONE = '(max-width: 639px)'
const MAX_PHONE_SIZE = 80

// one-line page heading that grows to fill the width on phones
export default function FitTitle({ text }: { text: string }) {
    const boxRef = useRef<HTMLDivElement>(null)
    const textRef = useRef<HTMLSpanElement>(null)

    useLayoutEffect(() => {
        const box = boxRef.current
        const label = textRef.current
        const heading = label?.parentElement
        if (!box || !label || !heading) return

        const fit = () => {
            heading.style.fontSize = ''
            if (!window.matchMedia(PHONE).matches) return
            const size = parseFloat(getComputedStyle(heading).fontSize)
            // 0.96 leaves room for the italic overhang
            const next = (size * box.clientWidth * 0.96) / label.offsetWidth
            heading.style.fontSize = `${Math.min(next, MAX_PHONE_SIZE)}px`
        }

        fit()
        document.fonts.ready.then(fit)
        document.fonts.addEventListener('loadingdone', fit)
        window.addEventListener('resize', fit)
        return () => {
            document.fonts.removeEventListener('loadingdone', fit)
            window.removeEventListener('resize', fit)
        }
    }, [text])

    return (
        <div ref={boxRef}>
            <SparkleHover>
                <h1 className={`${TITLE} whitespace-nowrap`}>
                    <span ref={textRef} className="inline-block">{text}</span>
                </h1>
            </SparkleHover>
        </div>
    )
}
