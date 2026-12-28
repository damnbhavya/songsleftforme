import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import { PlayIcon, PauseIcon, Loading03Icon, MusicNote03Icon } from '@hugeicons/core-free-icons'
import {
    extractSpotifyTrackId,
    getSpotifyOEmbed,
    getTrackById,
    type SpotifyTrack,
} from '../lib/spotify'
import { resolveTrackMeta, setCachedSpotifyMeta } from '../lib/trackCache'
import { useAudioPreview } from '../hooks/useAudioPreview'

interface SongPlayerProps {
    spotifyUrl: string
    songTitle?: string | null
    trackName?: string | null
    artistName?: string | null
    albumArt?: string | null
    previewUrl?: string | null
    prefetchedMeta?: SpotifyTrack | null
    marqueeTitle?: boolean
    onPreviewResolved?: (previewUrl: string | null, albumArt: string | null) => void
}

const MARQUEE_GAP_PX = 40
const MARQUEE_SPEED_PX_PER_SEC = 28
const MARQUEE_ACTIVE_FRACTION = 0.78

function SongTitleLink({
    text,
    href,
    marquee,
}: {
    text: string
    href: string
    marquee: boolean
}) {
    const viewportRef = useRef<HTMLDivElement>(null)
    const measureRef = useRef<HTMLSpanElement>(null)
    const [marqueeDuration, setMarqueeDuration] = useState<number | null>(null)

    useLayoutEffect(() => {
        if (!marquee) return
        const viewport = viewportRef.current
        const textEl = measureRef.current
        if (!viewport || !textEl) return

        const measure = () => {
            const available = viewport.clientWidth
            const content = textEl.getBoundingClientRect().width
            if (available > 0 && content > available + 1) {
                const cycleDistance = content + MARQUEE_GAP_PX
                const duration = Math.max(9, cycleDistance / MARQUEE_SPEED_PX_PER_SEC / MARQUEE_ACTIVE_FRACTION)
                setMarqueeDuration(Number(duration.toFixed(2)))
            } else {
                setMarqueeDuration(null)
            }
        }

        measure()
        const observer = new ResizeObserver(measure)
        observer.observe(viewport)
        let active = true
        document.fonts?.ready.then(() => {
            if (active) measure()
        })

        return () => {
            active = false
            observer.disconnect()
        }
    }, [marquee, text])

    const isMarqueeActive = marquee && marqueeDuration !== null

    return (
        <div ref={viewportRef} className="w-full min-w-0">
            <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                title={`Open "${text}" on Spotify`}
                className={`group/title text-base sm:text-[17px] font-bold leading-tight whitespace-nowrap cursor-pointer ${
                    isMarqueeActive
                        ? 'marquee-viewport block'
                        : 'block w-fit max-w-full truncate hover:underline underline-offset-2 decoration-1'
                }`}
            >
                {isMarqueeActive ? (
                    <span
                        className="marquee-track"
                        style={{ '--marquee-duration': `${marqueeDuration}s` } as React.CSSProperties}
                    >
                        <span style={{ paddingRight: `${MARQUEE_GAP_PX}px` }}>
                            <span
                                ref={measureRef}
                                className="group-hover/title:underline underline-offset-2 decoration-1"
                            >
                                {text}
                            </span>
                        </span>
                        <span
                            aria-hidden="true"
                            className="marquee-duplicate group-hover/title:underline underline-offset-2 decoration-1"
                            style={{ paddingRight: `${MARQUEE_GAP_PX}px` }}
                        >
                            {text}
                        </span>
                    </span>
                ) : (
                    <span ref={measureRef}>{text}</span>
                )}
            </a>
        </div>
    )
}

function formatTime(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
}

function getSafeSpotifyHref(url: string): string {
    const trackId = extractSpotifyTrackId(url)
    if (trackId) return `https://open.spotify.com/track/${trackId}`
    try {
        const parsed = new URL(url)
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString()
    } catch {
        // ignore
    }
    return 'https://open.spotify.com'
}

function SongPlayer({
    spotifyUrl,
    songTitle,
    trackName: propTrackName,
    artistName: propArtistName,
    albumArt: propAlbumArt,
    previewUrl: propPreviewUrl,
    prefetchedMeta,
    marqueeTitle = false,
    onPreviewResolved,
}: SongPlayerProps) {
    const trackId = extractSpotifyTrackId(spotifyUrl)

    const [fetchedMeta, setFetchedMeta] = useState<SpotifyTrack | null>(null)
    const [failedArtUrl, setFailedArtUrl] = useState<string | null>(null)
    const [loadedArt, setLoadedArt] = useState<string | null>(null)
    const [isVisible, setIsVisible] = useState(false)
    const containerRef = useRef<HTMLDivElement>(null)

    const resolved = resolveTrackMeta({
        trackId,
        songTitle,
        trackName: propTrackName,
        artistName: propArtistName,
        albumArt: propAlbumArt,
        bestMeta: prefetchedMeta || fetchedMeta,
    })

    const displayTitle = resolved.trackName
    const displayArtist = resolved.artistName
    const displayArt = resolved.albumArt && failedArtUrl !== resolved.albumArt ? resolved.albumArt : ''
    const spotifyHref = getSafeSpotifyHref(resolved.meta?.url || spotifyUrl)

    const {
        isPlaying,
        isLoadingPreview,
        noPreview,
        needsTapToPlay,
        progress,
        currentTime,
        duration,
        handleTogglePlay,
        handleSeek,
    } = useAudioPreview({
        displayTitle,
        displayArtist,
        displayArt,
        propPreviewUrl,
        spotifyPreviewUrl: resolved.meta?.previewUrl,
        onPreviewResolved,
    })

    // Lazy-observe card visibility so uncached legacy cards only fetch metadata near viewport
    useEffect(() => {
        if (!containerRef.current) return
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setIsVisible(true)
                    observer.disconnect()
                }
            },
            { rootMargin: '250px' }
        )
        observer.observe(containerRef.current)
        return () => observer.disconnect()
    }, [])

    const cachedTitle = resolved.cached?.name
    const cachedArt = resolved.cached?.albumImage
    const parsedTrackName = resolved.parsed.trackName
    const parsedArtistName = resolved.parsed.artistName

    // Fallback metadata lookup only if DB, Home batch, and localStorage cache all missed
    useEffect(() => {
        if (!isVisible || !trackId) return
        const hasTitle = Boolean(propTrackName || prefetchedMeta?.name || cachedTitle)
        const hasArt = Boolean(propAlbumArt || prefetchedMeta?.albumImage || cachedArt)
        if (hasTitle && hasArt) return

        let cancelled = false

        async function resolveFallback() {
            const single = await getTrackById(trackId!)
            if (cancelled) return
            if (single) {
                setFetchedMeta(single)
                return
            }

            // Final zero-auth fallback: Spotify public oEmbed gives exact title & 300x300 cover art
            const oembed = await getSpotifyOEmbed(spotifyUrl)
            if (cancelled || !oembed) return

            const fallbackMeta: SpotifyTrack = {
                id: trackId!,
                name: oembed.title || parsedTrackName || 'Untitled track',
                artists: parsedArtistName || '',
                albumName: '',
                albumImage: oembed.thumbnailUrl || '',
                url: `https://open.spotify.com/track/${trackId}`,
                previewUrl: null,
            }
            setCachedSpotifyMeta(trackId!, fallbackMeta)
            setFetchedMeta(fallbackMeta)
        }

        resolveFallback()
        return () => {
            cancelled = true
        }
    }, [
        isVisible,
        trackId,
        propTrackName,
        propAlbumArt,
        prefetchedMeta?.name,
        prefetchedMeta?.albumImage,
        cachedTitle,
        cachedArt,
        parsedTrackName,
        parsedArtistName,
        spotifyUrl,
    ])

    const isUnresolved = !propTrackName && !resolved.meta && !resolved.parsed.trackName

    return (
        <div
            ref={containerRef}
            data-no-modal="true"
            className="song-player rounded-2xl bg-accent text-fg p-4 flex items-center gap-4 transition-all duration-200 min-h-[108px] cursor-default"
        >
            {/* Album art */}
            <div
                className="song-player-art relative flex-shrink-0 w-[72px] h-[72px] sm:w-[76px] sm:h-[76px] rounded-xl overflow-hidden"
                style={{ backgroundColor: 'color-mix(in srgb, currentColor 12%, transparent)' }}
            >
                {displayArt && loadedArt !== displayArt && (
                    <div className="skeleton absolute inset-0" />
                )}
                {displayArt ? (
                    <img
                        src={displayArt}
                        alt={displayTitle}
                        className="w-full h-full object-cover"
                        loading="lazy"
                        decoding="async"
                        onLoad={() => setLoadedArt(displayArt)}
                        onError={() => setFailedArtUrl(displayArt)}
                    />
                ) : (
                    <div className="w-full h-full flex items-center justify-center opacity-50">
                        <HugeiconsIcon icon={MusicNote03Icon} className="w-6 h-6" />
                    </div>
                )}
            </div>

            {/* Song info + progress bar */}
            <div className="flex-1 min-w-0 flex flex-col justify-center gap-1">
                {isUnresolved ? (
                    <div className="space-y-2">
                        <div className="skeleton h-4 w-3/4 rounded" />
                        <div className="skeleton h-3 w-1/2 rounded" />
                    </div>
                ) : (
                    <>
                        <SongTitleLink
                            text={displayTitle}
                            href={spotifyHref}
                            marquee={marqueeTitle}
                        />
                        <p className="text-xs sm:text-sm leading-tight opacity-70 truncate font-medium">
                            {displayArtist}
                        </p>

                        {/* Slim progress bar + status */}
                        <div className="flex items-center gap-2 mt-2">
                            <div
                                onClick={handleSeek}
                                className={`flex-1 h-1.5 rounded-full overflow-hidden ${
                                    isPlaying || currentTime > 0 ? 'cursor-pointer' : ''
                                }`}
                                style={{ backgroundColor: 'color-mix(in srgb, currentColor 20%, transparent)' }}
                            >
                                <div
                                    className="h-full rounded-full transition-[width] duration-150"
                                    style={{
                                        width: `${progress}%`,
                                        backgroundColor: 'currentColor',
                                    }}
                                />
                            </div>
                            <span className="text-[11px] font-semibold opacity-65 tabular-nums whitespace-nowrap flex-shrink-0">
                                {noPreview
                                    ? 'no preview'
                                    : isLoadingPreview
                                        ? 'loading…'
                                        : needsTapToPlay
                                            ? 'tap to play'
                                            : isPlaying || currentTime > 0
                                                ? `${formatTime(currentTime)} / ${formatTime(duration)}`
                                                : '30s preview'}
                            </span>
                        </div>
                    </>
                )}
            </div>

            {/* Dedicated Play / Pause button */}
            <button
                type="button"
                onClick={handleTogglePlay}
                disabled={isLoadingPreview || noPreview}
                aria-label={
                    noPreview
                        ? 'Preview unavailable'
                        : isPlaying
                            ? `Pause ${displayTitle}`
                            : `Play preview of ${displayTitle}`
                }
                title={noPreview ? 'Preview unavailable — click song name for Spotify' : isPlaying ? 'Pause' : 'Play 30s preview'}
                className="song-player-play flex-shrink-0 w-11 h-11 rounded-full bg-card-bg text-fg-dark flex items-center justify-center transition-all duration-150 hover:scale-105 active:scale-95 disabled:opacity-40 disabled:hover:scale-100 cursor-pointer disabled:cursor-not-allowed shadow-sm"
            >
                {isLoadingPreview ? (
                    <HugeiconsIcon icon={Loading03Icon} className="w-4 h-4 animate-spin" />
                ) : isPlaying ? (
                    <HugeiconsIcon icon={PauseIcon} className="w-4 h-4 fill-current" />
                ) : (
                    <HugeiconsIcon icon={PlayIcon} className="w-4 h-4 fill-current translate-x-[1px]" />
                )}
            </button>
        </div>
    )
}

export default memo(SongPlayer)