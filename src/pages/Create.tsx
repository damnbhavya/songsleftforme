import { useState, useCallback } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import DOMPurify from 'dompurify'
import { supabase } from '../lib/supabase'
import { isValidSpotifyUrl, type SpotifyTrack } from '../lib/spotify'
import { fetchItunesPreview } from '../lib/itunes'
import SpotifySongSearch from '../components/SpotifySongSearch'
import SongPlayer from '../components/SongPlayer'
import ColorPickerFAB from '../components/ColorPickerFAB'
import HoverBoldText from '../components/HoverBoldText'
import { SparkleHover } from '../components/TwinklingSparkles'
import { ArrowLeft, AudioLines } from 'lucide-react'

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
                <div className="text-center max-w-sm mx-auto animate-fade-up">
                    <h2 className="text-3xl sm:text-4xl font-brand italic font-bold text-fg leading-snug mb-3">
                        sent into the void.
                    </h2>

                    <p className="text-sm text-fg/60 font-medium max-w-xs mx-auto leading-relaxed">
                        your song is live — someone will see it soon.
                    </p>

                    {/* progress bar */}
                    <div className="mt-8 w-32 mx-auto h-px bg-fg/15 rounded-full overflow-hidden">
                        <div
                            className="h-full bg-fg/35 rounded-full"
                            style={{ animation: 'progress-fill 4s linear forwards' }}
                        />
                    </div>
                    <p className="text-xs text-fg/25 mt-3 font-medium">returning home...</p>
                </div>

                <style>{`
                    @keyframes progress-fill {
                        from { width: 0% }
                        to   { width: 100% }
                    }
                `}</style>
            </div>
        )
    }

    return (
        <div className="min-h-screen grid-bg">
            <Link
                to="/"
                className="fixed top-5 left-5 z-50 w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-accent/80 text-fg flex items-center justify-center hover:bg-accent transition-all duration-200 cursor-pointer shadow-lg backdrop-blur-sm"
            >
                <ArrowLeft className="w-5 h-5 sm:w-6 sm:h-6" />
            </Link>

            <Link
                to="/about"
                className="fixed top-5 right-5 z-50 w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-accent/80 text-fg flex items-center justify-center hover:bg-accent transition-all duration-200 cursor-pointer shadow-lg backdrop-blur-sm"
            >
                <AudioLines className="w-5 h-5 sm:w-6 sm:h-6" />
            </Link>

            <div className="text-center pt-20 pb-6 px-4 animate-fade-up">
                <SparkleHover>
                    <h1 className="text-5xl sm:text-6xl md:text-7xl font-brand italic text-fg whitespace-nowrap">
                        <HoverBoldText text="dedicate a song" baseWeight={400} hoverWeight={800} radius={3} />
                    </h1>
                </SparkleHover>
            </div>

            <form onSubmit={handleSubmit} className="max-w-lg mx-auto px-6 pb-20">
                <div className="rounded-3xl bg-card-bg shadow-card p-6 sm:p-8 transition-all duration-300 animate-fade-up delay-1">
                    {/* recipient name — auto-resizing input inside an accent pill */}
                    <div className="mb-5">
                        <div className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-accent">
                            <span className="text-base font-bold text-fg">to:</span>
                            <div className="relative">
                                {/* invisible span that sizes the input to fit the text */}
                                <span className="invisible text-base font-bold whitespace-pre" aria-hidden="true">
                                    {recipientName || 'someone'}
                                </span>
                                <input
                                    type="text"
                                    placeholder="someone"
                                    maxLength={MAX_NAME_LENGTH}
                                    value={recipientName}
                                    onChange={(e) => setRecipientName(e.target.value)}
                                    className="absolute inset-0 bg-transparent text-base font-bold text-fg placeholder:text-fg/50 outline-none w-full"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="mb-5">
                        {selectedTrack && isValidSpotifyUrl(spotifyUrl) ? (
                            <div>
                                <SongPlayer
                                    spotifyUrl={spotifyUrl}
                                    songTitle={songTitle}
                                    trackName={selectedTrack.name}
                                    artistName={selectedTrack.artists}
                                    albumArt={selectedTrack.albumImage || fallbackArt}
                                    previewUrl={previewUrl}
                                    onPreviewResolved={handlePreviewResolved}
                                />
                                <button
                                    type="button"
                                    onClick={handleRemoveTrack}
                                    className="mt-2 text-xs font-medium text-fg-dark/50 hover:text-fg-dark/80 transition-colors cursor-pointer"
                                >
                                    remove
                                </button>
                            </div>
                        ) : (
                            <SpotifySongSearch
                                onTrackSelect={handleTrackSelect}
                                currentUrl={spotifyUrl}
                            />
                        )}
                    </div>

                    <div className="mb-5">
                        <textarea
                            placeholder="what you wish you could say..."
                            rows={3}
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            className={`w-full px-4 py-3 bg-transparent text-lg leading-relaxed text-fg-dark/90 font-medium placeholder:text-fg-dark/30 outline-none resize-none rounded-2xl border-2 transition-colors duration-200 ${isCharLimitExceeded
                                ? 'border-red-400'
                                : 'border-fg-dark/15 focus:border-accent'
                                }`}
                        />
                        <div className="flex justify-end mt-1">
                            <span
                                className={`text-xs font-medium ${isCharLimitExceeded ? 'text-red-500' : charCount >= MAX_MESSAGE_LENGTH - 10 ? 'text-amber-600' : 'text-fg-dark/60'
                                    }`}
                            >
                                {charCount}/{MAX_MESSAGE_LENGTH}
                            </span>
                        </div>
                    </div>
                </div>

                {submitError && (
                    <div className="mt-4 p-4 bg-red-500/10 border border-red-500/20 rounded-2xl text-sm text-red-400 font-medium">
                        {submitError}
                    </div>
                )}

                <button
                    type="submit"
                    disabled={!isFormValid || isSubmitting}
                    className="w-full mt-6 h-13 bg-accent text-fg rounded-full font-bold text-lg transition-all duration-200 hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed shadow-md hover:shadow-lg cursor-pointer animate-fade-up delay-2"
                >
                    {isSubmitting ? (
                        <span className="flex items-center justify-center gap-2">
                            <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                            </svg>
                            Sending...
                        </span>
                    ) : (
                        'share'
                    )}
                </button>
            </form>

            <ColorPickerFAB />
        </div>
    )
}
