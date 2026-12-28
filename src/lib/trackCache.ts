// Two-layer (memory + localStorage) cache with TTLs for track metadata & iTunes previews

export interface CachedSpotifyMeta {
    id: string
    name: string
    artists: string
    albumName: string
    albumImage: string
    url: string
    previewUrl: string | null
}

export interface CachedItunesPreview {
    previewUrl: string | null
    albumArt: string | null
}

interface CacheEntry<T> {
    value: T
    expiresAt: number
}

const SPOTIFY_PREFIX = 'slfm:sp:'
const ITUNES_PREFIX = 'slfm:it2:'

const SPOTIFY_TTL_MS = 30 * 24 * 60 * 60 * 1000 // 30 days
const ITUNES_FOUND_TTL_MS = 7 * 24 * 60 * 60 * 1000 // 7 days
const ITUNES_MISS_TTL_MS = 24 * 60 * 60 * 1000 // 1 day

const spotifyMemory = new Map<string, CacheEntry<CachedSpotifyMeta>>()
const itunesMemory = new Map<string, CacheEntry<CachedItunesPreview>>()

function readStorage<T>(key: string): CacheEntry<T> | null {
    try {
        const raw = localStorage.getItem(key)
        if (!raw) return null
        const parsed = JSON.parse(raw) as CacheEntry<T>
        if (!parsed || typeof parsed.expiresAt !== 'number') {
            localStorage.removeItem(key)
            return null
        }
        if (Date.now() > parsed.expiresAt) {
            localStorage.removeItem(key)
            return null
        }
        return parsed
    } catch {
        return null
    }
}

function writeStorage<T>(key: string, entry: CacheEntry<T>): void {
    try {
        localStorage.setItem(key, JSON.stringify(entry))
    } catch {
        // Storage full or disabled — prune expired entries and retry once
        try {
            const now = Date.now()
            for (let i = localStorage.length - 1; i >= 0; i--) {
                const k = localStorage.key(i)
                if (!k || (!k.startsWith(SPOTIFY_PREFIX) && !k.startsWith(ITUNES_PREFIX))) continue
                const raw = localStorage.getItem(k)
                if (!raw) continue
                const parsed = JSON.parse(raw) as CacheEntry<unknown>
                if (!parsed || now > parsed.expiresAt) {
                    localStorage.removeItem(k)
                }
            }
            localStorage.setItem(key, JSON.stringify(entry))
        } catch {
            // Silently ignore — memory cache still works
        }
    }
}

export function getCachedSpotifyMeta(trackId: string): CachedSpotifyMeta | null {
    const mem = spotifyMemory.get(trackId)
    if (mem) {
        if (Date.now() <= mem.expiresAt) return mem.value
        spotifyMemory.delete(trackId)
    }

    const stored = readStorage<CachedSpotifyMeta>(SPOTIFY_PREFIX + trackId)
    if (stored) {
        spotifyMemory.set(trackId, stored)
        return stored.value
    }
    return null
}

export function setCachedSpotifyMeta(trackId: string, meta: CachedSpotifyMeta): void {
    const entry: CacheEntry<CachedSpotifyMeta> = {
        value: meta,
        expiresAt: Date.now() + SPOTIFY_TTL_MS,
    }
    spotifyMemory.set(trackId, entry)
    writeStorage(SPOTIFY_PREFIX + trackId, entry)
}

export function normalizePreviewKey(trackName: string, artistName: string): string {
    return `${trackName}::${artistName}`.trim().toLowerCase().replace(/\s+/g, ' ')
}

export function getCachedItunesPreview(key: string): CachedItunesPreview | undefined {
    const mem = itunesMemory.get(key)
    if (mem) {
        if (Date.now() <= mem.expiresAt) return mem.value
        itunesMemory.delete(key)
    }

    const stored = readStorage<CachedItunesPreview>(ITUNES_PREFIX + key)
    if (stored) {
        itunesMemory.set(key, stored)
        return stored.value
    }
    return undefined
}

export function setCachedItunesPreview(key: string, data: CachedItunesPreview): void {
    const ttl = data.previewUrl ? ITUNES_FOUND_TTL_MS : ITUNES_MISS_TTL_MS
    const entry: CacheEntry<CachedItunesPreview> = {
        value: data,
        expiresAt: Date.now() + ttl,
    }
    itunesMemory.set(key, entry)
    writeStorage(ITUNES_PREFIX + key, entry)
}

export function deleteCachedItunesPreview(key: string): void {
    itunesMemory.delete(key)
    try {
        localStorage.removeItem(ITUNES_PREFIX + key)
    } catch {
        // ignore
    }
}

function parseSongTitle(songTitle: string | null | undefined): {
    trackName: string
    artistName: string
} {
    if (!songTitle || !songTitle.trim()) {
        return { trackName: '', artistName: '' }
    }
    const parts = songTitle.split(' — ')
    if (parts.length >= 2) {
        return {
            trackName: parts[0].trim(),
            artistName: parts.slice(1).join(' — ').trim(),
        }
    }
    return { trackName: songTitle.trim(), artistName: '' }
}

export function resolveTrackMeta(params: {
    trackId: string | null
    songTitle?: string | null
    trackName?: string | null
    artistName?: string | null
    albumArt?: string | null
    bestMeta?: CachedSpotifyMeta | null
}) {
    const cached = params.trackId ? getCachedSpotifyMeta(params.trackId) : null
    const meta = params.bestMeta || cached
    const parsed = parseSongTitle(params.songTitle)

    return {
        cached,
        meta,
        parsed,
        trackName: params.trackName || meta?.name || parsed.trackName || 'Untitled track',
        artistName: params.artistName || meta?.artists || parsed.artistName || 'Spotify track',
        albumArt: params.albumArt || meta?.albumImage || '',
    }
}
