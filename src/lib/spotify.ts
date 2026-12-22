// spotify web api — uses client credentials flow (no user login needed)

import {
    getCachedSpotifyMeta,
    setCachedSpotifyMeta,
    type CachedSpotifyMeta,
} from './trackCache'

const CLIENT_ID = import.meta.env.VITE_SPOTIFY_CLIENT_ID || ''
const CLIENT_SECRET = import.meta.env.VITE_SPOTIFY_CLIENT_SECRET || ''

// token cache so we're not hitting /api/token on every search
let accessToken: string | null = null
let tokenExpiry = 0

export type SpotifyTrack = CachedSpotifyMeta

export function extractSpotifyTrackId(url: string): string | null {
    const urlMatch = url.match(/open\.spotify\.com\/track\/([a-zA-Z0-9]+)/)
    if (urlMatch) return urlMatch[1]
    const uriMatch = url.match(/spotify:track:([a-zA-Z0-9]+)/)
    if (uriMatch) return uriMatch[1]
    return null
}

export function isValidSpotifyUrl(url: string): boolean {
    return extractSpotifyTrackId(url) !== null
}

async function getAccessToken(): Promise<string> {
    // reuse token if it's still good (with a 60s buffer)
    if (accessToken && Date.now() < tokenExpiry - 60000) {
        return accessToken
    }

    const response = await fetch('https://accounts.spotify.com/api/token', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Authorization: `Basic ${btoa(`${CLIENT_ID}:${CLIENT_SECRET}`)}`,
        },
        body: 'grant_type=client_credentials',
    })

    if (!response.ok) {
        throw new Error('Failed to authenticate with Spotify')
    }

    const data = await response.json()
    accessToken = data.access_token
    tokenExpiry = Date.now() + data.expires_in * 1000

    return accessToken!
}

async function fetchWithSpotifyAuth(url: string): Promise<Response> {
    const token = await getAccessToken()
    const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
    })

    // 401 means the token expired — clear it and try once more
    if (response.status === 401) {
        accessToken = null
        tokenExpiry = 0
        const retryToken = await getAccessToken()
        return fetch(url, {
            headers: { Authorization: `Bearer ${retryToken}` },
        })
    }

    return response
}

export async function searchTracks(query: string, limit = 5): Promise<SpotifyTrack[]> {
    if (!query.trim() || !CLIENT_ID || !CLIENT_SECRET) return []

    try {
        const response = await fetchWithSpotifyAuth(
            `https://api.spotify.com/v1/search?q=${encodeURIComponent(query)}&type=track&limit=${limit}`
        )

        if (!response.ok) return []

        const data = await response.json()
        const tracks = mapTracks(data)
        tracks.forEach((t) => setCachedSpotifyMeta(t.id, t))
        return tracks
    } catch (err) {
        console.error('Spotify search error:', err)
        return []
    }
}

interface RawSpotifyArtist {
    name?: string
}

interface RawSpotifyImage {
    url?: string
}

interface RawSpotifyTrack {
    id?: string
    name?: string
    artists?: RawSpotifyArtist[]
    album?: {
        name?: string
        images?: RawSpotifyImage[]
    }
    external_urls?: {
        spotify?: string
    }
    preview_url?: string | null
}

interface RawSpotifySearchResponse {
    tracks?: {
        items?: (RawSpotifyTrack | null)[]
    }
}

function mapTracks(data: RawSpotifySearchResponse): SpotifyTrack[] {
    if (!data?.tracks?.items) return []

    return data.tracks.items
        .filter((track): track is RawSpotifyTrack & { id: string } => Boolean(track?.id))
        .map((track) => mapSingleTrack(track))
}

export function isSpotifySearchConfigured(): boolean {
    return CLIENT_ID !== '' && CLIENT_SECRET !== ''
}

export async function getTrackById(trackId: string): Promise<SpotifyTrack | null> {
    const cached = getCachedSpotifyMeta(trackId)
    if (cached) return cached

    if (!CLIENT_ID || !CLIENT_SECRET) return null

    try {
        const response = await fetchWithSpotifyAuth(
            `https://api.spotify.com/v1/tracks/${trackId}`
        )

        if (!response.ok) return null

        const track = await response.json()
        const mapped = mapSingleTrack(track)
        setCachedSpotifyMeta(mapped.id, mapped)
        return mapped
    } catch (err) {
        console.error('Spotify getTrack error:', err)
        return null
    }
}

// Fetch up to 50 tracks per request, pulling from memory/localStorage cache first
export async function getTracksByIds(trackIds: string[]): Promise<Map<string, SpotifyTrack>> {
    const result = new Map<string, SpotifyTrack>()
    const missing: string[] = []
    const seen = new Set<string>()

    for (const id of trackIds) {
        if (!id || seen.has(id)) continue
        seen.add(id)
        const cached = getCachedSpotifyMeta(id)
        if (cached) {
            result.set(id, cached)
        } else {
            missing.push(id)
        }
    }

    if (missing.length === 0 || !CLIENT_ID || !CLIENT_SECRET) {
        return result
    }

    const CHUNK_SIZE = 50
    for (let i = 0; i < missing.length; i += CHUNK_SIZE) {
        const chunk = missing.slice(i, i + CHUNK_SIZE)
        try {
            const response = await fetchWithSpotifyAuth(
                `https://api.spotify.com/v1/tracks?ids=${chunk.join(',')}`
            )
            if (!response.ok) continue

            const data = await response.json()
            if (Array.isArray(data?.tracks)) {
                for (const track of data.tracks) {
                    if (!track?.id) continue
                    const mapped = mapSingleTrack(track)
                    setCachedSpotifyMeta(mapped.id, mapped)
                    result.set(mapped.id, mapped)
                }
            }
        } catch (err) {
            console.error('Spotify batch tracks error:', err)
        }
    }

    return result
}

// Public unauthenticated fallback for exact title + 300x300 Spotify album art
const oEmbedInFlight = new Map<string, Promise<{ title: string; thumbnailUrl: string } | null>>()

export async function getSpotifyOEmbed(
    trackUrl: string
): Promise<{ title: string; thumbnailUrl: string } | null> {
    const trackId = extractSpotifyTrackId(trackUrl)
    if (!trackId) return null

    const existing = oEmbedInFlight.get(trackId)
    if (existing) return existing

    const promise = (async () => {
        try {
            const canonicalUrl = `https://open.spotify.com/track/${trackId}`
            const response = await fetch(
                `https://open.spotify.com/oembed?url=${encodeURIComponent(canonicalUrl)}`
            )
            if (!response.ok) return null
            const data = await response.json()
            if (!data?.title && !data?.thumbnail_url) return null
            return {
                title: data.title || '',
                thumbnailUrl: data.thumbnail_url || '',
            }
        } catch {
            return null
        } finally {
            oEmbedInFlight.delete(trackId)
        }
    })()

    oEmbedInFlight.set(trackId, promise)
    return promise
}

function mapSingleTrack(track: RawSpotifyTrack & { id: string }): SpotifyTrack {
    return {
        id: track.id,
        name: track.name || '',
        artists: Array.isArray(track.artists)
            ? track.artists.map((a) => a.name || '').filter(Boolean).join(', ')
            : '',
        albumName: track.album?.name || '',
        // Prefer 300x300 (index 1) for crisp yet lightweight art, fallback to 640px or 64px
        albumImage:
            track.album?.images?.[1]?.url ||
            track.album?.images?.[0]?.url ||
            track.album?.images?.[2]?.url ||
            '',
        url: track.external_urls?.spotify || `https://open.spotify.com/track/${track.id}`,
        previewUrl: track.preview_url || null,
    }
}
