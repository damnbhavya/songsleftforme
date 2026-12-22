import { useState, useCallback } from 'react'
import SongPlayer from './SongPlayer'
import DedicationModal from './DedicationModal'
import type { Submission } from '../lib/supabase'
import { extractSpotifyTrackId, type SpotifyTrack } from '../lib/spotify'
import { getCachedSpotifyMeta, parseSongTitle } from '../lib/trackCache'
import type { ExportCardData } from '../lib/exportCardImage'

interface DedicationCardProps {
    submission: Submission
    prefetchedMeta?: SpotifyTrack | null
}

function formatDate(dateStr: string): string {
    const d = new Date(dateStr)
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function DedicationCard({ submission, prefetchedMeta }: DedicationCardProps) {
    const [isModalOpen, setIsModalOpen] = useState(false)
    const recipientName = submission.recipient_name || 'Someone'
    const formattedDate = formatDate(submission.created_at)

    const buildExportData = useCallback((): ExportCardData => {
        const trackId = extractSpotifyTrackId(submission.spotify_url)
        const cached = trackId ? getCachedSpotifyMeta(trackId) : null
        const parsed = parseSongTitle(submission.song_title)

        return {
            recipientName,
            message: submission.message,
            dateStr: formattedDate,
            trackName:
                submission.track_name ||
                prefetchedMeta?.name ||
                cached?.name ||
                parsed.trackName ||
                'Untitled track',
            artistName:
                submission.artist_name ||
                prefetchedMeta?.artists ||
                cached?.artists ||
                parsed.artistName ||
                'Spotify track',
            albumArt:
                submission.album_art ||
                prefetchedMeta?.albumImage ||
                cached?.albumImage ||
                null,
        }
    }, [submission, prefetchedMeta, recipientName, formattedDate])

    const handleCardClick = (e: React.MouseEvent<HTMLDivElement>) => {
        const target = e.target as HTMLElement
        // Ignore clicks on interactive controls (play/pause, seek bar, spotify link)
        if (target.closest('a, button, [data-no-modal="true"]')) return
        // Ignore if the user is highlighting/selecting message text
        if (window.getSelection()?.toString().trim()) return

        setIsModalOpen(true)
    }

    return (
        <>
            <div
                onClick={handleCardClick}
                className="break-inside-avoid rounded-3xl overflow-hidden transition-all duration-300 hover:shadow-xl group bg-card-bg hover:bg-card-bg-hover shadow-card cursor-pointer"
            >
                <div className={`px-6 pt-5 ${submission.message ? 'pb-4' : 'pb-5'}`}>
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
                        <span className="text-sm font-bold px-4 py-1.5 rounded-full bg-accent text-fg tracking-wide">
                            To: {recipientName}
                        </span>
                        <span className="text-sm text-fg-dark/60 font-semibold">
                            {formattedDate}
                        </span>
                    </div>

                    <div className={submission.message ? 'mb-3' : ''}>
                        <SongPlayer
                            spotifyUrl={submission.spotify_url}
                            songTitle={submission.song_title}
                            trackName={submission.track_name}
                            artistName={submission.artist_name}
                            albumArt={submission.album_art}
                            previewUrl={submission.preview_url}
                            prefetchedMeta={prefetchedMeta}
                        />
                    </div>

                    {submission.message && (
                        <p className="text-lg leading-relaxed text-fg-dark/90 font-medium selectable break-all">
                            {submission.message}
                        </p>
                    )}
                </div>
            </div>

            {isModalOpen && (
                <DedicationModal
                    data={buildExportData()}
                    onClose={() => setIsModalOpen(false)}
                />
            )}
        </>
    )
}
