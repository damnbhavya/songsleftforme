import { lazy, memo, Suspense, useMemo, useState } from 'react'
import SongPlayer from './SongPlayer'
import type { Submission } from '../lib/supabase'
import { extractSpotifyTrackId, type SpotifyTrack } from '../lib/spotify'
import { resolveTrackMeta } from '../lib/trackCache'
import type { ExportCardData } from '../lib/cardExport'

const DedicationModal = lazy(() => import('./DedicationModal'))

interface DedicationCardProps {
    submission: Submission
    prefetchedMeta?: SpotifyTrack | null
}

function formatDate(dateStr: string): string {
    const d = new Date(dateStr)
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function DedicationCard({ submission, prefetchedMeta }: DedicationCardProps) {
    const [isModalOpen, setIsModalOpen] = useState(false)
    const recipientName = submission.recipient_name || 'Someone'
    const formattedDate = formatDate(submission.created_at)

    const exportData = useMemo<ExportCardData>(() => {
        const meta = resolveTrackMeta({
            trackId: extractSpotifyTrackId(submission.spotify_url),
            songTitle: submission.song_title,
            trackName: submission.track_name,
            artistName: submission.artist_name,
            albumArt: submission.album_art,
            bestMeta: prefetchedMeta,
        })

        return {
            recipientName,
            message: submission.message,
            dateStr: formattedDate,
            trackName: meta.trackName,
            artistName: meta.artistName,
            albumArt: meta.albumArt || null,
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
                            marqueeTitle
                        />
                    </div>

                    {submission.message && (
                        <p className="text-lg leading-relaxed text-fg-dark/90 font-medium selectable break-words">
                            {submission.message}
                        </p>
                    )}
                </div>
            </div>

            {isModalOpen && (
                <Suspense fallback={null}>
                    <DedicationModal
                        data={exportData}
                        onClose={() => setIsModalOpen(false)}
                    />
                </Suspense>
            )}
        </>
    )
}

export default memo(DedicationCard)