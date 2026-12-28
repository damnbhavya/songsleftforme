// iTunes Search API — provides 30s AAC audio previews (and fallback album art) with CORS

import {
    deleteCachedItunesPreview,
    getCachedItunesPreview,
    normalizePreviewKey,
    setCachedItunesPreview,
    type CachedItunesPreview,
} from './trackCache'

interface ItunesTrackResult {
    trackName?: string
    artistName?: string
    previewUrl?: string
    artworkUrl100?: string
}

const STOREFRONTS = ['US', 'IN', 'GB'] as const
const SEARCH_LIMIT = 5
const TIMEOUT_MS = 10000
const UNWANTED_TAGS = /\b(karaoke|tribute|cover|lullaby|8-?bit|ringtone|instrumental|originally performed by|made famous by)\b/i

const inFlightRequests = new Map<string, Promise<CachedItunesPreview>>()

function normalizeForMatch(value: string): string {
    return value
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim()
}

function cleanTrackTitle(title: string): string {
    return title
        .replace(/\s*[([][^)\]]*\b(feat\.?|ft\.?|with|from|remaster(?:ed)?|deluxe|version|edit|mono|stereo|soundtrack|motion picture|bonus track|explicit|clean|single|album|live|acoustic|reissue|anniversary)\b[^)\]]*[)\]]/gi, '')
        .replace(/\s+-\s+(remaster(?:ed)?|live|acoustic|radio edit|single version|album version|original mix|from\s.+|deluxe.+|mono|stereo|bonus track|feat\.?\s.+|ft\.?\s.+).*$/i, '')
        .replace(/\s+/g, ' ')
        .trim()
}

function containsPhrase(haystack: string, needle: string): boolean {
    if (!haystack || !needle) return false
    return ` ${haystack} `.includes(` ${needle} `)
}

function getArtistList(artist: string): string[] {
    return artist
        .split(/,|&|\bfeat\.?\b|\bft\.?\b|\bx\b/i)
        .map((part) => normalizeForMatch(part))
        .filter((part) => part.length > 0)
}

function toHighResArt(url?: string): string | null {
    return url ? String(url).replace('100x100', '600x600') : null
}

function scoreCandidate(
    candidate: ItunesTrackResult,
    wantedRawTitle: string,
    wantedCleanTitle: string,
    wantedArtists: string[]
): number {
    const rawCandidateTitle = candidate.trackName || ''
    const candRawNorm = normalizeForMatch(rawCandidateTitle)
    const candCleanNorm = normalizeForMatch(cleanTrackTitle(rawCandidateTitle))
    const candArtistNorm = normalizeForMatch(candidate.artistName || '')

    if (!candRawNorm) return -1

    // Reject obvious covers/karaoke/tributes unless the requested song itself mentions them
    const unwantedInCandidate = UNWANTED_TAGS.exec(rawCandidateTitle)
    if (unwantedInCandidate && !UNWANTED_TAGS.test(wantedRawTitle)) {
        return -1
    }

    // Require strong title match
    let titleScore: number
    if (candRawNorm === wantedRawTitle) {
        titleScore = 100
    } else if (candCleanNorm && candCleanNorm === wantedCleanTitle) {
        titleScore = 85
    } else if (wantedCleanTitle.length >= 4 && containsPhrase(candCleanNorm, wantedCleanTitle)) {
        titleScore = 60
    } else if (candCleanNorm.length >= 4 && containsPhrase(wantedCleanTitle, candCleanNorm)) {
        titleScore = 50
    } else {
        return -1
    }

    // Require artist match whenever we know the artist
    let artistScore = 0
    if (wantedArtists.length > 0) {
        const primary = wantedArtists[0]
        if (primary && candArtistNorm.includes(primary)) {
            artistScore = 40
        } else if (wantedArtists.some((a) => a.length >= 2 && candArtistNorm.includes(a))) {
            artistScore = 25
        } else if (candArtistNorm && primary.includes(candArtistNorm)) {
            artistScore = 20
        } else {
            return -1
        }
    }

    return titleScore + artistScore + (candidate.previewUrl ? 15 : 0)
}

type StorefrontResult =
    | { status: 'hit'; match: CachedItunesPreview }
    | { status: 'miss' }
    | { status: 'error'; rateLimited: boolean }

async function queryStorefront(
    term: string,
    country: string,
    wantedRawTitle: string,
    wantedCleanTitle: string,
    wantedArtists: string[],
    signal: AbortSignal
): Promise<StorefrontResult> {
    const encoded = encodeURIComponent(term.trim())
    const response = await fetch(
        `https://itunes.apple.com/search?term=${encoded}&media=music&entity=song&country=${country}&limit=${SEARCH_LIMIT}`,
        { signal }
    )

    if (!response.ok) {
        return { status: 'error', rateLimited: response.status === 429 || response.status === 403 }
    }

    const data = await response.json()
    const results: ItunesTrackResult[] = Array.isArray(data?.results) ? data.results : []

    let best: ItunesTrackResult | null = null
    let bestScore = -1

    for (const item of results) {
        const score = scoreCandidate(item, wantedRawTitle, wantedCleanTitle, wantedArtists)
        if (score > bestScore) {
            bestScore = score
            best = item
        }
    }

    if (!best) return { status: 'miss' }

    return {
        status: 'hit',
        match: {
            previewUrl: best.previewUrl || null,
            albumArt: toHighResArt(best.artworkUrl100),
        },
    }
}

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
        const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS)

        try {
            const strippedTitle = cleanTrackTitle(cleanTrack) || cleanTrack
            const primaryArtist = cleanArtist.split(',')[0]?.trim() || ''
            const rawTerm = `${cleanTrack} ${cleanArtist}`.trim()
            const cleanedTerm = `${strippedTitle} ${primaryArtist}`.trim()

            const wantedRawTitle = normalizeForMatch(cleanTrack)
            const wantedCleanTitle = normalizeForMatch(strippedTitle)
            const wantedArtists = getArtistList(cleanArtist)

            // Try cleaned query first if it's simpler, then raw query only if different
            const terms = cleanedTerm && cleanedTerm.toLowerCase() !== rawTerm.toLowerCase()
                ? [cleanedTerm, rawTerm]
                : [rawTerm]

            let fallbackArt: string | null = null
            let hadError = false
            let rateLimited = false

            for (const term of terms) {
                if (rateLimited) break
                for (const country of STOREFRONTS) {
                    const result = await queryStorefront(
                        term,
                        country,
                        wantedRawTitle,
                        wantedCleanTitle,
                        wantedArtists,
                        controller.signal
                    )
                    if (result.status === 'error') {
                        hadError = true
                        if (result.rateLimited) {
                            rateLimited = true
                            break
                        }
                        continue
                    }
                    if (result.status === 'miss') continue
                    if (result.match.albumArt && !fallbackArt) fallbackArt = result.match.albumArt
                    if (result.match.previewUrl) {
                        const found: CachedItunesPreview = {
                            previewUrl: result.match.previewUrl,
                            albumArt: result.match.albumArt || fallbackArt,
                        }
                        setCachedItunesPreview(key, found)
                        return found
                    }
                }
            }

            const empty: CachedItunesPreview = { previewUrl: null, albumArt: fallbackArt }
            // Never cache a miss if any storefront request errored or was rate-limited
            if (!hadError) {
                setCachedItunesPreview(key, empty)
            }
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
