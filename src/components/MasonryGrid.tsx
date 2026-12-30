import { useState, useLayoutEffect, useEffect, useRef, useCallback } from 'react'
import type { Submission } from '../lib/supabase'
import { extractSpotifyTrackId, type SpotifyTrack } from '../lib/spotify'
import DedicationCard from './DedicationCard'

// js-driven masonry layout — places cards row-by-row into columns
// (css columns don't preserve row order, so this does it manually)
const GAP = 32

interface MasonryGridProps {
    items: Submission[]
    trackMetaMap: Map<string, SpotifyTrack>
    highlightNewest?: boolean
    onHighlightDone?: () => void
}

export default function MasonryGrid({ items, trackMetaMap, highlightNewest = false, onHighlightDone }: MasonryGridProps) {
    const [cols, setCols] = useState(3)
    const [visibleIds, setVisibleIds] = useState<Set<string>>(() => new Set())
    const containerRef = useRef<HTMLDivElement>(null)

    // responsive column count
    useLayoutEffect(() => {
        function update() {
            const w = containerRef.current?.offsetWidth ?? window.innerWidth
            setCols(w >= 1080 ? 3 : w >= 680 ? 2 : 1)
        }
        update()
        window.addEventListener('resize', update)
        return () => window.removeEventListener('resize', update)
    }, [])

    // measure card heights and absolutely position them in columns
    const doLayout = useCallback(() => {
        const container = containerRef.current
        if (!container || items.length === 0) return

        const colWidth = (container.offsetWidth - GAP * (cols - 1)) / cols
        const colHeights = new Array(cols).fill(0)
        const cards = Array.from(container.children) as HTMLElement[]

        // all writes, then all reads, then writes again: one reflow instead of one per card
        cards.forEach((el) => {
            el.style.position = 'absolute'
            el.style.width = `${colWidth}px`
        })
        const heights = cards.map((el) => el.offsetHeight)

        // item i goes into column (i % cols) so the row order is preserved
        cards.forEach((el, i) => {
            const col = i % cols
            el.style.left = `${col * (colWidth + GAP)}px`
            el.style.top = `${colHeights[col]}px`
            colHeights[col] += heights[i] + GAP
        })

        container.style.height = `${Math.max(...colHeights) - GAP}px`
    }, [items, cols])

    useLayoutEffect(() => {
        doLayout()
    }, [doLayout])

    // re-layout only when a card or the grid actually changes size
    useEffect(() => {
        const container = containerRef.current
        if (!container) return

        let frame = 0
        const observer = new ResizeObserver(() => {
            cancelAnimationFrame(frame)
            frame = requestAnimationFrame(doLayout)
        })
        observer.observe(container)
        Array.from(container.children).forEach((card) => observer.observe(card, { box: 'border-box' }))

        return () => {
            cancelAnimationFrame(frame)
            observer.disconnect()
        }
    }, [doLayout, items])

    // scroll-reveal — cards fade in just before they enter the viewport
    useEffect(() => {
        const container = containerRef.current
        if (!container) return

        const observer = new IntersectionObserver(
            (entries) => {
                const newlyVisible: string[] = []
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        const id = (entry.target as HTMLElement).dataset.cardId
                        if (id) newlyVisible.push(id)
                        observer.unobserve(entry.target)
                    }
                })
                if (newlyVisible.length > 0) {
                    setVisibleIds((prev) => {
                        const next = new Set(prev)
                        newlyVisible.forEach((id) => next.add(id))
                        return next
                    })
                }
            },
            { rootMargin: '0px 0px 80px 0px' }
        )
        Array.from(container.children)
            .filter((card) => {
                const id = (card as HTMLElement).dataset.cardId
                return !id || !visibleIds.has(id)
            })
            .forEach((card) => observer.observe(card))

        return () => observer.disconnect()
    }, [items, visibleIds])

    const getPrefetchedMeta = (spotifyUrl: string) => {
        const id = extractSpotifyTrackId(spotifyUrl)
        return id ? trackMetaMap.get(id) ?? null : null
    }

    return (
        <div ref={containerRef} style={{ position: 'relative' }}>
            {items.map((submission, i) => {
                const isHighlighted = highlightNewest && i === 0
                const isVisible = visibleIds.has(submission.id)
                return (
                    <div
                        key={submission.id}
                        data-card-id={submission.id}
                        className={`card-reveal${isVisible ? ' visible' : ''}${isHighlighted ? ' card-new-pop' : ''}`}
                        style={{ transitionDelay: `${(i % cols) * 60}ms` }}
                        onAnimationEnd={isHighlighted ? (e) => {
                            if (e.animationName === 'newCardPop') onHighlightDone?.()
                        } : undefined}
                    >
                        <DedicationCard
                            submission={submission}
                            prefetchedMeta={getPrefetchedMeta(submission.spotify_url)}
                        />
                    </div>
                )
            })}
        </div>
    )
}
