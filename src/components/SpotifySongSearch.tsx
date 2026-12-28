import { useState, useEffect, useRef } from 'react'
import {
    searchTracks,
    isSpotifySearchConfigured,
    isValidSpotifyUrl,
    extractSpotifyTrackId,
    getTrackById,
    getSpotifyOEmbed,
    type SpotifyTrack,
} from '../lib/spotify'
import { HugeiconsIcon } from '@hugeicons/react'
import { Search01Icon, MusicNote03Icon, Cancel01Icon, Loading03Icon } from '@hugeicons/core-free-icons'

interface SpotifySongSearchProps {
    onTrackSelect: (track: SpotifyTrack) => void
    selectedTrack: SpotifyTrack | null
    onRemove: () => void
}

function Cover({ src }: { src: string }) {
    return (
        <span className="shrink-0 w-9 h-9 rounded-lg overflow-hidden bg-fg-dark/10 flex items-center justify-center">
            {src ? (
                <img src={src} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />
            ) : (
                <HugeiconsIcon icon={MusicNote03Icon} className="w-4 h-4" aria-hidden="true" />
            )}
        </span>
    )
}

export default function SpotifySongSearch({ onTrackSelect, selectedTrack, onRemove }: SpotifySongSearchProps) {
    const [query, setQuery] = useState('')
    const [results, setResults] = useState<SpotifyTrack[]>([])
    const [isSearching, setIsSearching] = useState(false)
    const [showDropdown, setShowDropdown] = useState(false)
    const containerRef = useRef<HTMLDivElement>(null)

    // close results on outside tap
    useEffect(() => {
        function handleOutside(e: PointerEvent) {
            if (!containerRef.current?.contains(e.target as Node)) setShowDropdown(false)
        }
        document.addEventListener('pointerdown', handleOutside)
        return () => document.removeEventListener('pointerdown', handleOutside)
    }, [])

    // handles both text search (debounced) and direct link pasting
    useEffect(() => {
        const trimmed = query.trim()
        const isLink = isValidSpotifyUrl(trimmed)
        if (!trimmed || (!isLink && !isSpotifySearchConfigured())) return

        let cancelled = false

        const timer = setTimeout(async () => {
            if (!isLink) {
                const tracks = await searchTracks(trimmed, 6)
                if (cancelled) return
                setResults(tracks)
                setShowDropdown(tracks.length > 0)
                setIsSearching(false)
                return
            }

            const trackId = extractSpotifyTrackId(trimmed)!
            let track = await getTrackById(trackId)
            if (!track) {
                const oembed = await getSpotifyOEmbed(trimmed)
                track = {
                    id: trackId,
                    name: oembed?.title || 'Spotify track',
                    artists: '',
                    albumName: '',
                    albumImage: oembed?.thumbnailUrl || '',
                    url: `https://open.spotify.com/track/${trackId}`,
                    previewUrl: null,
                }
            }
            if (cancelled) return
            setIsSearching(false)
            setQuery('')
            onTrackSelect(track)
        }, isLink ? 0 : 350)

        return () => {
            cancelled = true
            clearTimeout(timer)
        }
    }, [query, onTrackSelect])

    const handleQueryChange = (value: string) => {
        setQuery(value)
        const trimmed = value.trim()
        const isLink = isValidSpotifyUrl(trimmed)
        if (!trimmed || (!isLink && !isSpotifySearchConfigured())) {
            setResults([])
            setShowDropdown(false)
            setIsSearching(false)
            return
        }
        setIsSearching(true)
        if (!isLink) setShowDropdown(true)
    }

    const handleSelect = (track: SpotifyTrack) => {
        onTrackSelect(track)
        setQuery('')
    }

    if (selectedTrack) {
        return (
            <div className="h-12 flex items-center gap-3 pl-2 pr-2 rounded-2xl bg-fg-dark/[0.06] text-fg-dark">
                <Cover src={selectedTrack.albumImage} />
                <p className="flex-1 min-w-0 truncate font-bold">
                    {selectedTrack.name}
                    {selectedTrack.artists && <span className="font-medium text-fg-dark/60"> · {selectedTrack.artists}</span>}
                </p>
                <button id="song" type="button" onClick={onRemove} aria-label="Change song"
                    className="shrink-0 w-9 h-9 rounded-full flex items-center justify-center hover:bg-fg-dark/10 cursor-pointer focus-visible:outline-fg-dark">
                    <HugeiconsIcon icon={Cancel01Icon} className="w-5 h-5" aria-hidden="true" />
                </button>
            </div>
        )
    }

    return (
        <div ref={containerRef} className="relative">
            <HugeiconsIcon
                icon={isSearching ? Loading03Icon : Search01Icon}
                className={`absolute left-5 top-[14px] w-5 h-5 text-fg-dark/40 pointer-events-none ${isSearching ? 'animate-spin' : ''}`}
                aria-hidden="true"
            />
            <input
                id="song"
                type="text"
                placeholder="search or paste a spotify link"
                autoComplete="off"
                value={query}
                onChange={(e) => handleQueryChange(e.target.value)}
                onFocus={() => results.length > 0 && setShowDropdown(true)}
                onKeyDown={(e) => {
                    if (e.key === 'Enter') e.preventDefault()
                    if (e.key === 'Escape') setShowDropdown(false)
                }}
                className="w-full h-12 pl-13 pr-5 rounded-2xl bg-fg-dark/[0.06] text-fg-dark text-lg font-medium placeholder:text-fg-dark/40 outline-none border-2 border-transparent focus:border-accent transition-colors"
            />

            {showDropdown && (results.length > 0 || isSearching) && (
                <ul className="absolute top-full inset-x-0 mt-2 z-30 max-h-72 overflow-y-auto rounded-2xl bg-card-bg text-fg-dark shadow-2xl ring-1 ring-fg-dark/15 p-1.5 animate-[slideDown_0.2s_ease-out]">
                    {results.length === 0 && [0, 1, 2].map((i) => (
                        <li key={i} aria-hidden="true" className="flex items-center gap-3 p-2">
                            <span className="skeleton shrink-0 w-9 h-9 rounded-lg" />
                            <span className="flex-1 space-y-2">
                                <span className="skeleton block h-3.5 w-2/3 rounded" />
                                <span className="skeleton block h-3 w-1/3 rounded" />
                            </span>
                        </li>
                    ))}
                    {results.map((track) => (
                        <li key={track.id}>
                            <button type="button" onClick={() => handleSelect(track)}
                                className="w-full flex items-center gap-3 p-2 rounded-xl text-left hover:bg-fg-dark/10 cursor-pointer focus-visible:outline-fg-dark">
                                <Cover src={track.albumImage} />
                                <span className="min-w-0">
                                    <span className="block truncate font-bold">{track.name}</span>
                                    <span className="block truncate text-sm text-fg-dark/60">{track.artists}</span>
                                </span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    )
}
