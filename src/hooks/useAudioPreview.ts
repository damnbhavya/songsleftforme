import { useState, useRef, useEffect, useCallback } from 'react'
import { fetchItunesPreview } from '../lib/itunes'
import { getCachedItunesPreview, normalizePreviewKey } from '../lib/trackCache'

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

interface UseAudioPreviewOptions {
    displayTitle: string
    displayArtist: string
    displayArt: string
    isVisible: boolean
    isUnresolved: boolean
    propPreviewUrl?: string | null
    spotifyPreviewUrl?: string | null
    onPreviewResolved?: (previewUrl: string | null, albumArt: string | null) => void
}

function isAutoplayBlockedError(err: unknown): boolean {
    return err instanceof DOMException && err.name === 'NotAllowedError'
}

export function useAudioPreview({
    displayTitle,
    displayArtist,
    displayArt,
    isVisible,
    isUnresolved,
    propPreviewUrl,
    spotifyPreviewUrl,
    onPreviewResolved,
}: UseAudioPreviewOptions) {
    const [isPlaying, setIsPlaying] = useState(false)
    const [isLoadingPreview, setIsLoadingPreview] = useState(false)
    const [resolvedPreviewUrl, setResolvedPreviewUrl] = useState<string | null>(null)
    const [failedPreview, setFailedPreview] = useState(false)
    const [needsTapToPlay, setNeedsTapToPlay] = useState(false)
    const [progress, setProgress] = useState(0)
    const [currentTime, setCurrentTime] = useState(0)
    const [duration, setDuration] = useState(30)

    const audioRef = useRef<HTMLAudioElement | null>(null)
    const controllerRef = useRef<{ pause: () => void } | null>(null)
    const retriedRefreshRef = useRef(false)

    // Derive active preview URL without syncing effects
    const artistQuery = displayArtist === 'Spotify track' ? '' : displayArtist
    const cachedItunes = displayTitle
        ? getCachedItunesPreview(normalizePreviewKey(displayTitle, artistQuery))
        : undefined
    const activePreviewUrl =
        resolvedPreviewUrl || propPreviewUrl || spotifyPreviewUrl || cachedItunes?.previewUrl || null
    const noPreview =
        !activePreviewUrl && (failedPreview || (cachedItunes !== undefined && !cachedItunes.previewUrl))

    // Prefetch preview URL once a card nears the viewport so tapping Play on mobile
    // can call audio.play() synchronously inside the user gesture (avoiding NotAllowedError).
    useEffect(() => {
        if (!isVisible || isUnresolved || activePreviewUrl || noPreview || !displayTitle) return

        let cancelled = false
        fetchItunesPreview(displayTitle, artistQuery).then((itunes) => {
            if (cancelled) return
            if (itunes.previewUrl) {
                setResolvedPreviewUrl(itunes.previewUrl)
                onPreviewResolved?.(itunes.previewUrl, itunes.albumArt)
            } else {
                setFailedPreview(true)
                onPreviewResolved?.(null, itunes.albumArt)
            }
        })

        return () => {
            cancelled = true
        }
    }, [isVisible, isUnresolved, activePreviewUrl, noPreview, displayTitle, artistQuery, onPreviewResolved])

    const pauseAudio = useCallback(() => {
        if (audioRef.current) {
            audioRef.current.pause()
        }
        setIsPlaying(false)
        if (controllerRef.current) {
            notifyPlaybackStopped(controllerRef.current)
        }
    }, [setIsPlaying])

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

    const updateMediaSession = () => {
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
    }

    const startPlayback = async (urlToPlay: string, allowRefresh: boolean): Promise<void> => {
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
            setFailedPreview(false)
            setNeedsTapToPlay(false)
            updateMediaSession()
        } catch (err) {
            // Mobile browsers reject audio.play() with NotAllowedError if the user gesture expired
            // while awaiting a network lookup. Keep the preview URL ready so the next tap plays immediately.
            if (isAutoplayBlockedError(err)) {
                setIsPlaying(false)
                setNeedsTapToPlay(true)
                notifyPlaybackStopped(controllerRef.current)
                return
            }

            // Retry once with a fresh iTunes lookup in case a cached URL expired
            if (allowRefresh && !retriedRefreshRef.current) {
                retriedRefreshRef.current = true
                setIsLoadingPreview(true)
                const fresh = await fetchItunesPreview(
                    displayTitle,
                    artistQuery,
                    { forceRefresh: true }
                )
                setIsLoadingPreview(false)
                if (fresh.previewUrl && fresh.previewUrl !== urlToPlay) {
                    setResolvedPreviewUrl(fresh.previewUrl)
                    onPreviewResolved?.(fresh.previewUrl, fresh.albumArt)
                    await startPlayback(fresh.previewUrl, false)
                    return
                }
            }
            setIsPlaying(false)
            setFailedPreview(true)
            setNeedsTapToPlay(false)
            notifyPlaybackStopped(controllerRef.current)
        }
    }

    const handleTogglePlay = async (e: React.MouseEvent) => {
        e.preventDefault()
        e.stopPropagation()

        if (isLoadingPreview) return

        if (isPlaying) {
            pauseAudio()
            return
        }

        if (activePreviewUrl) {
            setNeedsTapToPlay(false)
            await startPlayback(activePreviewUrl, true)
            return
        }

        if (noPreview) return

        // On-demand iTunes lookup (fallback if tapped before prefetch finished)
        setIsLoadingPreview(true)
        retriedRefreshRef.current = false
        const itunes = await fetchItunesPreview(displayTitle, artistQuery)
        setIsLoadingPreview(false)

        if (!itunes.previewUrl) {
            setFailedPreview(true)
            onPreviewResolved?.(null, itunes.albumArt)
            return
        }

        setResolvedPreviewUrl(itunes.previewUrl)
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

    return {
        isPlaying,
        isLoadingPreview,
        noPreview,
        needsTapToPlay,
        progress,
        currentTime,
        duration,
        handleTogglePlay,
        handleSeek,
    }
}
