import { useState, useRef, useEffect, useCallback } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import { PlayIcon, PauseIcon, Loading03Icon, MusicNote03Icon } from '@hugeicons/core-free-icons'
import {
    extractSpotifyTrackId,
    getSpotifyOEmbed,
    getTrackById,
    type SpotifyTrack,
} from '../lib/spotify'
import { fetchItunesPreview } from '../lib/itunes'
import {
    getCachedItunesPreview,
    getCachedSpotifyMeta,
    normalizePreviewKey,
    parseSongTitle,
    setCachedSpotifyMeta,
} from '../lib/trackCache'

interface SongPlayerProps {
    spotifyUrl: string
    songTitle?: string | null
    trackName?: string | null
    artistName?: string | null
    albumArt?: string | null
    previewUrl?: string | null
    prefetchedMeta?: SpotifyTrack | null
    onPreviewResolved?: (previewUrl: string | null, albumArt: string | null) => void
}

// Global single-playback manager — only one song plays at a time across the page
let currentlyPlaying: { pause: () => void } | null = null

function notifyPlaybackStarted(controller: { pause: () => void }) {
    if (currentlyPlaying && currentlyPlaying !== controller) {
        try {
            currentlyPlaying.pause()
        } catch {
            // ignore
        }
    }
    currentlyPlaying = controller
}

function notifyPlaybackStopped(controller: { pause: () => void }) {
    if (currentlyPlaying === controller) {
        currentlyPlaying = null
    }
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

export default function SongPlayer({
    spotifyUrl,
    songTitle,
    trackName: propTrackName,
    artistName: propArtistName,
    albumArt: propAlbumArt,
    previewUrl: propPreviewUrl,
    prefetchedMeta,
    onPreviewResolved,
}: SongPlayerProps) {
    const trackId = extractSpotifyTrackId(spotifyUrl)
    const parsedFallback = parseSongTitle(songTitle)

    const [fetchedMeta, setFetchedMeta] = useState<SpotifyTrack | null>(null)
    const [imageError, setImageError] = useState(false)
    const [loadedArt, setLoadedArt] = useState<string | null>(null)
    const [isVisible, setIsVisible] = useState(false)

    // Audio playback state
    const [isPlaying, setIsPlaying] = useState(false)
    const [isLoadingPreview, setIsLoadingPreview] = useState(false)
    const [noPreview, setNoPreview] = useState(false)
    const [activePreviewUrl, setActivePreviewUrl] = useState<string | null>(propPreviewUrl || null)
    const [progress, setProgress] = useState(0)
    const [currentTime, setCurrentTime] = useState(0)
    const [duration, setDuration] = useState(30)

    const containerRef = useRef<HTMLDivElement>(null)
    const audioRef = useRef<HTMLAudioElement | null>(null)
    const controllerRef = useRef<{ pause: () => void } | null>(null)
    const retriedRefreshRef = useRef(false)

    // Keep synced when propPreviewUrl arrives (e.g., on Create page background lookup)
    useEffect(() => {
        if (propPreviewUrl) {
            setActivePreviewUrl(propPreviewUrl)
            setNoPreview(false)
        }
    }, [propPreviewUrl])

    // Resolve best available metadata synchronously from DB -> Home batch -> cache -> fetched -> fallback
    const cachedMeta = trackId ? getCachedSpotifyMeta(trackId) : null
    const bestMeta = prefetchedMeta || fetchedMeta || cachedMeta

    const displayTitle =
        propTrackName || bestMeta?.name || parsedFallback.trackName || 'Untitled track'
    const displayArtist =
        propArtistName || bestMeta?.artists || parsedFallback.artistName || 'Spotify track'
    const displayArt = imageError
        ? ''
        : propAlbumArt || bestMeta?.albumImage || ''
    const spotifyHref = getSafeSpotifyHref(bestMeta?.url || spotifyUrl)

    // Reset imageError if the artwork URL changes
    useEffect(() => {
        setImageError(false)
    }, [propAlbumArt, bestMeta?.albumImage])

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

    // Fallback metadata lookup only if DB, Home batch, and localStorage cache all missed
    useEffect(() => {
        if (!isVisible || !trackId) return
        const hasTitle = Boolean(propTrackName || prefetchedMeta?.name || cachedMeta?.name)
        const hasArt = Boolean(propAlbumArt || prefetchedMeta?.albumImage || cachedMeta?.albumImage)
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

            const resolved: SpotifyTrack = {
                id: trackId!,
                name: oembed.title || parsedFallback.trackName || 'Untitled track',
                artists: parsedFallback.artistName || '',
                albumName: '',
                albumImage: oembed.thumbnailUrl || '',
                url: `https://open.spotify.com/track/${trackId}`,
                previewUrl: null,
            }
            setCachedSpotifyMeta(trackId!, resolved)
            setFetchedMeta(resolved)
        }

        resolveFallback()
        return () => {
            cancelled = true
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isVisible, trackId, propTrackName, propAlbumArt, prefetchedMeta, spotifyUrl])

    // Check if preview URL is already known in cache without making a network request
    useEffect(() => {
        if (activePreviewUrl || !displayTitle) return
        const spPreview = propPreviewUrl || bestMeta?.previewUrl
        if (spPreview) {
            setActivePreviewUrl(spPreview)
            return
        }
        const key = normalizePreviewKey(displayTitle, displayArtist === 'Spotify track' ? '' : displayArtist)
        const cachedItunes = getCachedItunesPreview(key)
        if (cachedItunes !== undefined) {
            if (cachedItunes.previewUrl) {
                setActivePreviewUrl(cachedItunes.previewUrl)
                setNoPreview(false)
            } else {
                setNoPreview(true)
            }
        }
    }, [activePreviewUrl, propPreviewUrl, bestMeta?.previewUrl, displayTitle, displayArtist])

    const pauseAudio = useCallback(() => {
        if (audioRef.current) {
            audioRef.current.pause()
        }
        setIsPlaying(false)
        if (controllerRef.current) {
            notifyPlaybackStopped(controllerRef.current)
        }
    }, [])

    // Create stable controller object for global single-playback
    useEffect(() => {
        const controller = { pause: pauseAudio }
        controllerRef.current = controller
        return () => {
            notifyPlaybackStopped(controller)
            if (audioRef.current) {
                audioRef.current.pause()
                audioRef.current.src = ''
                audioRef.current = null
            }
        }
    }, [pauseAudio])

    // Update OS/browser media session when playing
    const updateMediaSession = useCallback(() => {
        if (!('mediaSession' in navigator)) return
        try {
            navigator.mediaSession.metadata = new MediaMetadata({
                title: displayTitle,
                artist: displayArtist,
                artwork: displayArt ? [{ src: displayArt, sizes: '300x300', type: 'image/jpeg' }] : [],
            })
            navigator.mediaSession.setActionHandler('play', () => {
                if (audioRef.current && controllerRef.current) {
                    notifyPlaybackStarted(controllerRef.current)
                    audioRef.current.play().then(() => setIsPlaying(true)).catch(() => { })
                }
            })
            navigator.mediaSession.setActionHandler('pause', pauseAudio)
            navigator.mediaSession.setActionHandler('stop', () => {
                pauseAudio()
                if (audioRef.current) {
                    audioRef.current.currentTime = 0
                }
                setCurrentTime(0)
                setProgress(0)
            })
        } catch {
            // ignore unsupported MediaSession errors
        }
    }, [displayTitle, displayArtist, displayArt, pauseAudio])

    const startPlayback = useCallback(
        async (urlToPlay: string, allowRefresh: boolean) => {
            if (!controllerRef.current) return

            // Clean up any previous audio instance if URL changed
            if (audioRef.current && audioRef.current.src !== urlToPlay) {
                audioRef.current.pause()
                audioRef.current.src = ''
                audioRef.current = null
            }

            if (!audioRef.current) {
                const audio = new Audio(urlToPlay)
                audio.preload = 'auto'
                audio.volume = 0.6

                audio.addEventListener('loadedmetadata', () => {
                    if (Number.isFinite(audio.duration) && audio.duration > 0) {
                        setDuration(audio.duration)
                    }
                })

                audio.addEventListener('timeupdate', () => {
                    const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 30
                    setCurrentTime(audio.currentTime)
                    setDuration(dur)
                    setProgress(Math.min(100, (audio.currentTime / dur) * 100))
                })

                audio.addEventListener('ended', () => {
                    setIsPlaying(false)
                    setCurrentTime(0)
                    setProgress(0)
                    if (controllerRef.current) {
                        notifyPlaybackStopped(controllerRef.current)
                    }
                })

                audioRef.current = audio
            }

            try {
                notifyPlaybackStarted(controllerRef.current)
                await audioRef.current.play()
                setIsPlaying(true)
                setNoPreview(false)
                updateMediaSession()
            } catch {
                // Retry once with a fresh iTunes lookup in case a cached URL expired
                if (allowRefresh && !retriedRefreshRef.current) {
                    retriedRefreshRef.current = true
                    setIsLoadingPreview(true)
                    const fresh = await fetchItunesPreview(
                        displayTitle,
                        displayArtist === 'Spotify track' ? '' : displayArtist,
                        { forceRefresh: true }
                    )
                    setIsLoadingPreview(false)
                    if (fresh.previewUrl && fresh.previewUrl !== urlToPlay) {
                        setActivePreviewUrl(fresh.previewUrl)
                        onPreviewResolved?.(fresh.previewUrl, fresh.albumArt)
                        await startPlayback(fresh.previewUrl, false)
                        return
                    }
                }
                setIsPlaying(false)
                setNoPreview(true)
                notifyPlaybackStopped(controllerRef.current)
            }
        },
        [displayTitle, displayArtist, onPreviewResolved, updateMediaSession]
    )

    const handleTogglePlay = async (e: React.MouseEvent) => {
        e.preventDefault()
        e.stopPropagation()

        if (isLoadingPreview) return

        if (isPlaying) {
            pauseAudio()
            return
        }

        // Reuse already-loaded audio if paused mid-preview
        if (audioRef.current && activePreviewUrl && audioRef.current.src === activePreviewUrl) {
            await startPlayback(activePreviewUrl, true)
            return
        }

        if (activePreviewUrl) {
            await startPlayback(activePreviewUrl, true)
            return
        }

        if (noPreview) return

        // On-demand iTunes lookup (cached in memory + localStorage)
        setIsLoadingPreview(true)
        retriedRefreshRef.current = false
        const itunes = await fetchItunesPreview(
            displayTitle,
            displayArtist === 'Spotify track' ? '' : displayArtist
        )
        setIsLoadingPreview(false)

        if (!itunes.previewUrl) {
            setNoPreview(true)
            onPreviewResolved?.(null, itunes.albumArt)
            return
        }

        setActivePreviewUrl(itunes.previewUrl)
        onPreviewResolved?.(itunes.previewUrl, itunes.albumArt)
        await startPlayback(itunes.previewUrl, false)
    }

    const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
        e.stopPropagation()
        const audio = audioRef.current
        if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return

        const rect = e.currentTarget.getBoundingClientRect()
        const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width))
        audio.currentTime = ratio * audio.duration
        setCurrentTime(audio.currentTime)
        setProgress(ratio * 100)
    }

    const isUnresolved = !propTrackName && !bestMeta && !parsedFallback.trackName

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
                        onError={() => setImageError(true)}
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
                        <a
                            href={spotifyHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            title={`Open "${displayTitle}" on Spotify`}
                            className="text-base sm:text-[17px] font-bold leading-tight truncate hover:underline underline-offset-2 decoration-1 w-fit max-w-full cursor-pointer"
                        >
                            {displayTitle}
                        </a>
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