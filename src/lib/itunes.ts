// iTunes Search API — provides 30s AAC audio previews (and fallback album art) with CORS

import {
    deleteCachedItunesPreview,
    getCachedItunesPreview,
    normalizePreviewKey,
    setCachedItunesPreview,
    type CachedItunesPreview,
} from './trackCache'

const inFlightRequests = new Map<string, Promise<CachedItunesPreview>>()

export async function fetchItunesPreview(
    trackName: string,
    artistName: string,
    options?: { forceRefresh?: boolean }
): Promise<CachedItunesPreview> {
    const cleanTrack = trackName.trim()
    const cleanArtist = artistName.trim()
    if (!cleanTrack && !cleanArtist) {
        return { previewUrl: null, albumArt: null }
    }

    const key = normalizePreviewKey(cleanTrack, cleanArtist)

    if (options?.forceRefresh) {
        deleteCachedItunesPreview(key)
    } else {
        const cached = getCachedItunesPreview(key)
        if (cached !== undefined) return cached
    }

    const existing = inFlightRequests.get(key)
    if (existing) return existing

    const promise = (async (): Promise<CachedItunesPreview> => {
        const controller = new AbortController()
        const timeoutId = setTimeout(() => controller.abort(), 8000)

        try {
            const searchQuery = encodeURIComponent(`${cleanTrack} ${cleanArtist}`.trim())
            const response = await fetch(
                `https://itunes.apple.com/search?term=${searchQuery}&media=music&entity=song&limit=1`,
                { signal: controller.signal }
            )

            if (!response.ok) {
                return { previewUrl: null, albumArt: null }
            }

            const data = await response.json()
            if (data.results && data.results.length > 0) {
                const track = data.results[0]
                const result: CachedItunesPreview = {
                    albumArt: track.artworkUrl100
                        ? String(track.artworkUrl100).replace('100x100', '600x600')
                        : null,
                    previewUrl: track.previewUrl || null,
                }
                setCachedItunesPreview(key, result)
                return result
            }

            const empty: CachedItunesPreview = { previewUrl: null, albumArt: null }
            setCachedItunesPreview(key, empty)
            return empty
        } catch {
            // Do not cache transient network/abort errors so retry works later
            return { previewUrl: null, albumArt: null }
        } finally {
            clearTimeout(timeoutId)
            inFlightRequests.delete(key)
        }
    })()

    inFlightRequests.set(key, promise)
    return promise
}
