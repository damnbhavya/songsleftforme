import { PAGE_X, CTA } from '../lib/ui'
import { useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import DOMPurify from 'dompurify'
import { supabase } from '../lib/supabase'
import { isValidSpotifyUrl, type SpotifyTrack } from '../lib/spotify'
import { fetchItunesPreview } from '../lib/itunes'
import SpotifySongSearch from '../components/SpotifySongSearch'
import SongPlayer from '../components/SongPlayer'
import FitTitle from '../components/FitTitle'
import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowRight02Icon, Loading03Icon, MusicNote03Icon } from '@hugeicons/core-free-icons'

const MAX_MESSAGE_LENGTH = 80
const MAX_NAME_LENGTH = 25

function isMissingColumnError(error: { code?: string; message?: string }): boolean {
    if (error.code === 'PGRST204' || error.code === '42703') return true
    return /could not find the '.*' column|column .* does not exist/i.test(error.message || '')
}

export default function Create() {
    const navigate = useNavigate()
    const [recipientName, setRecipientName] = useState('')
    const [message, setMessage] = useState('')
    const [selectedTrack, setSelectedTrack] = useState<SpotifyTrack | null>(null)
    const [previewUrl, setPreviewUrl] = useState<string | null>(null)
    const [fallbackArt, setFallbackArt] = useState<string | null>(null)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [submitError, setSubmitError] = useState<string | null>(null)
    const [submitSuccess, setSubmitSuccess] = useState(false)

    const spotifyUrl = selectedTrack?.url || ''
    const songTitle = selectedTrack
        ? (selectedTrack.artists ? `${selectedTrack.name} — ${selectedTrack.artists}` : selectedTrack.name)
        : ''

    const handleTrackSelect = useCallback((track: SpotifyTrack) => {
        setSelectedTrack(track)
        setPreviewUrl(track.previewUrl || null)
        setFallbackArt(null)

        // Pre-fetch 30s iTunes preview in background so it plays instantly & gets cached in DB
        if (!track.previewUrl && track.name) {
            fetchItunesPreview(track.name, track.artists).then((itunes) => {
                setSelectedTrack((current) => {
                    if (!current || current.id !== track.id) return current
                    if (itunes.previewUrl) setPreviewUrl(itunes.previewUrl)
                    if (!current.albumImage && itunes.albumArt) setFallbackArt(itunes.albumArt)
                    return current
                })
            })
        }
    }, [])

    const handlePreviewResolved = useCallback((resolvedPreview: string | null, resolvedArt: string | null) => {
        if (resolvedPreview) setPreviewUrl(resolvedPreview)
        if (resolvedArt) setFallbackArt((prev) => prev || resolvedArt)
    }, [])

    const handleRemoveTrack = () => {
        setSelectedTrack(null)
        setPreviewUrl(null)
        setFallbackArt(null)
    }

    const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    const charCount = message.length
    const isCharLimitExceeded = charCount > MAX_MESSAGE_LENGTH
    const isFormValid =
        !isCharLimitExceeded &&
        spotifyUrl.trim() !== '' &&
        isValidSpotifyUrl(spotifyUrl)

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!isFormValid || isSubmitting) return

        setIsSubmitting(true)
        setSubmitError(null)

        try {
            // sanitize everything before it hits the database
            const sanitizedMessage = message.trim()
                ? DOMPurify.sanitize(message.trim())
                : null
            const sanitizedName = recipientName.trim()
                ? DOMPurify.sanitize(recipientName.trim())
                : 'someone'

            const basePayload = {
                recipient_name: sanitizedName,
                message: sanitizedMessage,
                spotify_url: spotifyUrl.trim(),
                song_title: songTitle || null,
            }

            const extendedPayload = {
                ...basePayload,
                track_name: selectedTrack?.name || null,
                artist_name: selectedTrack?.artists || null,
                album_art: selectedTrack?.albumImage || fallbackArt || null,
                preview_url: previewUrl || null,
            }

            let { error } = await supabase.from('submissions').insert(extendedPayload)

            // Fallback gracefully if optional cache columns haven't been added to Supabase yet
            if (error && isMissingColumnError(error)) {
                const retry = await supabase.from('submissions').insert(basePayload)
                error = retry.error
            }

            if (error) {
                console.error('Supabase error:', error)
                throw new Error(error.message || 'Database error')
            }

            setSubmitSuccess(true)
            setTimeout(() => {
                navigate('/')
            }, 4000)
        } catch (err: unknown) {
            console.error('Submit error:', err)
            setSubmitError('Something went wrong. Please try again.')
        } finally {
            setIsSubmitting(false)
        }
    }

    if (submitSuccess) {
        return (
            <div className="min-h-screen grid-bg flex items-center justify-center px-6">
                <h2 className="font-brand italic text-5xl sm:text-6xl text-fg text-center animate-fade-up">
                    your song is on the wall.
                </h2>
            </div>
        )
    }

    return (
        <div className="min-h-screen grid-bg">
            <header className={`${PAGE_X} pt-14 sm:pt-40 lg:pt-28 pb-10 animate-fade-up`}>
                <FitTitle text="dedicate a song" />
            </header>

            <form onSubmit={handleSubmit} className={`${PAGE_X} pb-28`}>
              <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] xl:gap-6">
                {/* questions — z-20 keeps the song results above what follows */}
                <div className="relative z-20 min-w-0 space-y-4 rounded-3xl bg-card-bg text-fg-dark shadow-card p-5 sm:p-6 animate-fade-up delay-1">
                    <div>
                        <label htmlFor="recipient" className="block mb-2 text-base font-bold text-fg-dark">who is this for?</label>
                        <input
                            id="recipient"
                            type="text"
                            placeholder="someone"
                            autoComplete="off"
                            maxLength={MAX_NAME_LENGTH}
                            value={recipientName}
                            onChange={(e) => setRecipientName(e.target.value)}
                            className="h-12 px-4 w-full rounded-2xl bg-fg-dark/[0.06] text-fg-dark text-lg font-medium placeholder:text-fg-dark/40 outline-none border-2 transition-colors border-transparent focus:border-accent"
                        />
                    </div>

                    <div>
                        <label htmlFor="song" className="block mb-2 text-base font-bold text-fg-dark">which song?</label>
                        <SpotifySongSearch
                            onTrackSelect={handleTrackSelect}
                            selectedTrack={selectedTrack}
                            onRemove={handleRemoveTrack}
                        />
                    </div>

                    <div>
                        <label htmlFor="message" className="block mb-2 text-base font-bold text-fg-dark">what do you want to say?</label>
                        <textarea
                            id="message"
                            placeholder="what you wish you could say..."
                            rows={2}
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            className={`block px-4 py-3 resize-none w-full rounded-2xl bg-fg-dark/[0.06] text-fg-dark text-lg font-medium placeholder:text-fg-dark/40 outline-none border-2 transition-colors ${isCharLimitExceeded ? 'border-red-400' : 'border-transparent focus:border-accent'}`}
                        />
                        <p className={`mt-1 text-right text-xs ${isCharLimitExceeded ? 'text-red-600 font-bold' : 'text-fg-dark/60 font-medium'}`}>
                            {charCount}/{MAX_MESSAGE_LENGTH}{isCharLimitExceeded && ' · too long'}
                        </p>
                    </div>
                </div>

                {/* live preview — mirrors DedicationCard */}
                <aside aria-label="Card preview" className="min-w-0 flex flex-col animate-fade-up delay-2">
                    <div className="flex-1 flex flex-col rounded-3xl bg-card-bg text-fg-dark shadow-card p-5 sm:p-6">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
                            <span className="text-sm font-bold px-4 py-1.5 rounded-full bg-accent text-fg tracking-wide break-all">
                                To: {recipientName.trim() || 'someone'}
                            </span>
                            <span className="text-sm text-fg-dark/60 font-semibold whitespace-nowrap">{today}</span>
                        </div>

                        <div>
                        {selectedTrack ? (
                            <div key={selectedTrack.id} className="animate-song-in">
                            <SongPlayer
                                key={selectedTrack.id}
                                spotifyUrl={spotifyUrl}
                                songTitle={songTitle}
                                trackName={selectedTrack.name}
                                artistName={selectedTrack.artists}
                                albumArt={selectedTrack.albumImage || fallbackArt}
                                previewUrl={previewUrl}
                                onPreviewResolved={handlePreviewResolved}
                            />
                            </div>
                        ) : (
                            <div className="min-h-[108px] rounded-2xl border-2 border-dashed border-fg-dark/20 flex items-center justify-center gap-2 text-sm font-semibold text-fg-dark/50">
                                <HugeiconsIcon icon={MusicNote03Icon} className="w-5 h-5" aria-hidden="true" />
                                your song
                            </div>
                        )}
                        </div>

                        <p className={`mt-4 flex-1 rounded-2xl bg-fg-dark/[0.06] px-4 py-3 text-lg leading-relaxed font-medium break-words ${message ? 'text-fg-dark/90' : 'text-fg-dark/40'}`}>
                            {message || 'your words show up here'}
                        </p>
                    </div>
                </aside>

                <div className="min-w-0 xl:col-span-2 animate-fade-up delay-2">
                    {submitError && (
                        <div role="alert" className="mb-4 p-4 bg-card-bg rounded-2xl text-sm text-red-600 font-medium">
                            {submitError}
                        </div>
                    )}
                    <button type="submit" disabled={!isFormValid || isSubmitting} className={`${CTA} w-full`}>
                        {isSubmitting ? 'sending...' : 'send it'}
                        <HugeiconsIcon
                            icon={isSubmitting ? Loading03Icon : ArrowRight02Icon}
                            className={`w-8 h-8 ${isSubmitting ? 'animate-spin' : ''}`}
                            aria-hidden="true"
                        />
                    </button>
                </div>
              </div>
            </form>
        </div>
    )
}