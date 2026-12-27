import { useState, useEffect, useCallback, useRef, type ReactNode } from 'react'

interface SparkleItem {
    id: number
    x: number
    y: number
    size: number
    duration: number
    delay: number
    peakOpacity: number
}

const SPARKLE_COUNT = 12
const FADE_OUT_MS = 750

function randomBetween(min: number, max: number): number {
    return min + Math.random() * (max - min)
}

function createSparkle(id: number, initial: boolean): SparkleItem {
    return {
        id,
        x: randomBetween(4, 96),
        y: randomBetween(5, 95),
        size: randomBetween(10, 22),
        duration: randomBetween(3.4, 6.4),
        delay: initial ? randomBetween(0, 5.5) : randomBetween(0.2, 2.2),
        peakOpacity: randomBetween(0.2, 0.4),
    }
}

function createHeadingSparkle(id: number, initial: boolean, compact: boolean): SparkleItem {
    // Cluster sparkles around the perimeter edges of the text so they frame it cleanly
    const zone = Math.random()
    let x: number
    let y: number
    if (zone < 0.42) {
        x = randomBetween(2, 98)
        y = randomBetween(0, 26)
    } else if (zone < 0.84) {
        x = randomBetween(2, 98)
        y = randomBetween(74, 100)
    } else if (zone < 0.92) {
        x = randomBetween(0, 10)
        y = randomBetween(18, 82)
    } else {
        x = randomBetween(90, 100)
        y = randomBetween(18, 82)
    }

    return {
        id,
        x,
        y,
        size: compact ? randomBetween(8, 16) : randomBetween(11, 24),
        duration: randomBetween(1.4, 2.6),
        delay: initial ? randomBetween(0, 0.8) : randomBetween(0.05, 0.45),
        peakOpacity: compact ? randomBetween(0.42, 0.68) : randomBetween(0.45, 0.72),
    }
}

// phones and touch screens have no hover
function useNoHover(): boolean {
    const query = '(hover: none), (max-width: 639px)'
    const [noHover, setNoHover] = useState(() => window.matchMedia(query).matches)

    useEffect(() => {
        const mq = window.matchMedia(query)
        const update = () => setNoHover(mq.matches)
        mq.addEventListener('change', update)
        return () => mq.removeEventListener('change', update)
    }, [])

    return noHover
}

function usePrefersReducedMotion(): boolean {
    const [reducedMotion, setReducedMotion] = useState(false)

    useEffect(() => {
        if (typeof window === 'undefined' || !window.matchMedia) return
        const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
        const update = () => setReducedMotion(mq.matches)
        update()
        mq.addEventListener('change', update)
        return () => mq.removeEventListener('change', update)
    }, [])

    return reducedMotion
}

function SparkleGlyph() {
    return (
        <svg viewBox="0 0 24 24" fill="currentColor" className="w-full h-full block">
            <path d="M12 1L14.3 9.7L23 12L14.3 14.3L12 23L9.7 14.3L1 12L9.7 9.7Z" />
        </svg>
    )
}

export default function TwinklingSparkles() {
    const [sparkles, setSparkles] = useState<SparkleItem[]>(() =>
        Array.from({ length: SPARKLE_COUNT }, (_, i) => createSparkle(i, true))
    )
    const reducedMotion = usePrefersReducedMotion()

    // Move each sparkle to a fresh random spot after every fade-in/fade-out cycle
    const respawnSparkle = useCallback((id: number) => {
        setSparkles((prev) =>
            prev.map((item) => (item.id === id ? createSparkle(id, false) : item))
        )
    }, [])

    if (reducedMotion) return null

    return (
        <div
            aria-hidden="true"
            className="twinkling-sparkles fixed inset-0 pointer-events-none overflow-hidden z-0"
        >
            {sparkles.map((s) => (
                <span
                    key={`${s.id}-${s.x.toFixed(2)}-${s.y.toFixed(2)}`}
                    onAnimationEnd={() => respawnSparkle(s.id)}
                    className="twinkle-star absolute"
                    style={{
                        left: `${s.x}%`,
                        top: `${s.y}%`,
                        width: `${s.size}px`,
                        height: `${s.size}px`,
                        '--twinkle-opacity': s.peakOpacity,
                        animationDuration: `${s.duration}s`,
                        animationDelay: `${s.delay}s`,
                    } as React.CSSProperties}
                >
                    <SparkleGlyph />
                </span>
            ))}
        </div>
    )
}

export function HeadingSparkles({
    active,
    mounted,
    compact = false,
}: {
    active: boolean
    mounted: boolean
    compact?: boolean
}) {
    const count = compact ? 7 : 10
    const [sparkles, setSparkles] = useState<SparkleItem[]>(() =>
        Array.from({ length: count }, (_, i) => createHeadingSparkle(i, true, compact))
    )
    const reducedMotion = usePrefersReducedMotion()

    const respawnSparkle = useCallback(
        (id: number) => {
            setSparkles((prev) =>
                prev.map((item) => (item.id === id ? createHeadingSparkle(id, false, compact) : item))
            )
        },
        [compact]
    )

    if (reducedMotion || !mounted) return null

    return (
        <div
            aria-hidden="true"
            className={`absolute pointer-events-none transition-opacity duration-700 ease-out z-0 ${
                compact
                    ? '-inset-x-3 -inset-y-4 sm:-inset-x-6 sm:-inset-y-5'
                    : '-inset-x-3 -inset-y-6 sm:-inset-x-10 sm:-inset-y-8'
            } ${active ? 'opacity-100' : 'opacity-0'}`}
        >
            {sparkles.map((s) => (
                <span
                    key={`${s.id}-${s.x.toFixed(2)}-${s.y.toFixed(2)}`}
                    onAnimationEnd={() => respawnSparkle(s.id)}
                    className="twinkle-star absolute"
                    style={{
                        left: `${s.x}%`,
                        top: `${s.y}%`,
                        width: `${s.size}px`,
                        height: `${s.size}px`,
                        '--twinkle-opacity': s.peakOpacity,
                        animationDuration: `${s.duration}s`,
                        animationDelay: `${s.delay}s`,
                    } as React.CSSProperties}
                >
                    <SparkleGlyph />
                </span>
            ))}
        </div>
    )
}

interface SparkleHoverProps {
    children: ReactNode
    compact?: boolean
    className?: string
}

// Wraps any heading or subheading so subtle sparkles frame it on hover
// and fade out smoothly after the pointer leaves.
export function SparkleHover({ children, compact = false, className = '' }: SparkleHoverProps) {
    const [active, setActive] = useState(false)
    const [mounted, setMounted] = useState(false)
    const alwaysOn = useNoHover()
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

    useEffect(() => {
        return () => {
            if (timerRef.current) clearTimeout(timerRef.current)
        }
    }, [])

    const handleEnter = () => {
        if (timerRef.current) {
            clearTimeout(timerRef.current)
            timerRef.current = null
        }
        setMounted(true)
        setActive(true)
    }

    const handleLeave = () => {
        setActive(false)
        timerRef.current = setTimeout(() => {
            setMounted(false)
            timerRef.current = null
        }, FADE_OUT_MS)
    }

    return (
        <div
            className={`relative inline-block max-w-full ${className}`}
            onMouseEnter={handleEnter}
            onMouseLeave={handleLeave}
        >
            <HeadingSparkles active={alwaysOn || active} mounted={alwaysOn || mounted} compact={compact} />
            <div className="relative z-10">{children}</div>
        </div>
    )
}
