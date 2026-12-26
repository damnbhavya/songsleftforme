import { PAGE_X, CTA } from '../lib/ui.ts'
import { useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { supabase, type Submission } from '../lib/supabase'
import { extractSpotifyTrackId, getTracksByIds, type SpotifyTrack } from '../lib/spotify'
import DedicationCard from '../components/DedicationCard'
import FitTitle from '../components/FitTitle'
import { HugeiconsIcon } from '@hugeicons/react'
import { Search01Icon, ArrowRight02Icon, Loading03Icon } from '@hugeicons/core-free-icons'

export default function Home() {
    const location = useLocation()
    const [submissions, setSubmissions] = useState<Submission[]>([])
    const [trackMetaMap, setTrackMetaMap] = useState<Map<string, SpotifyTrack>>(() => new Map())
    const [searchQuery, setSearchQuery] = useState('')
    const [isLoading, setIsLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null)

    // show toast when redirected back from email moderation link
    useEffect(() => {
        const params = new URLSearchParams(location.search)
        const action = params.get('action')
        if (!action) return

        const toastMap: Record<string, { message: string; type: 'success' | 'error' | 'info' }> = {
            removed: { message: 'submission removed from the page.', type: 'info' },
            approved: { message: '✓ submission approved and live!', type: 'success' },
            rejected: { message: 'submission removed.', type: 'info' },
            error: { message: 'something went wrong. check Supabase logs.', type: 'error' },
            invalid: { message: 'invalid link.', type: 'error' },
            unauthorized: { message: 'unauthorized.', type: 'error' },
        }

        const t = toastMap[action]
        if (t) {
            setToast(t)
            // clean up the URL without reloading
            window.history.replaceState({}, '', '/')
            setTimeout(() => setToast(null), 4000)
        }
    }, [location.search])


    useEffect(() => {
        async function fetchSubmissions() {
            setIsLoading(true)
            setError(null)
            try {
                const { data, error: fetchError } = await supabase
                    .from('submissions')
                    .select('*')
                    .eq('status', 'approved')
                    .order('created_at', { ascending: false })

                if (fetchError) throw fetchError
                const rows = data || []
                setSubmissions(rows)

                // Batch-fetch Spotify metadata (up to 50/req, cached in localStorage)
                // only for legacy rows that don't have cached track details in the DB yet
                const uncachedTrackIds = rows
                    .filter((s) => !s.album_art || !s.track_name || !s.artist_name)
                    .map((s) => extractSpotifyTrackId(s.spotify_url))
                    .filter((id): id is string => Boolean(id))

                if (uncachedTrackIds.length > 0) {
                    getTracksByIds(uncachedTrackIds).then((map) => {
                        if (map.size > 0) {
                            setTrackMetaMap(map)
                        }
                    })
                }
            } catch (err) {
                console.error('Failed to fetch submissions:', err)
                setError('Could not load dedications. Please try again later.')
            } finally {
                setIsLoading(false)
            }
        }

        fetchSubmissions()
    }, [])



    const filteredSubmissions = useMemo(() => {
        const query = searchQuery.trim().toLowerCase()
        if (!query) return submissions

        return submissions.filter((s) =>
            [s.recipient_name, s.song_title, s.message].some((field) =>
                field?.toLowerCase().includes(query)
            )
        )
    }, [submissions, searchQuery])

    return (
        <div className="min-h-screen grid-bg">
            {/* approval toast */}
            {toast && (
                <div className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] px-5 py-3 rounded-full text-sm font-semibold shadow-lg transition-all duration-300 ${toast.type === 'success' ? 'bg-accent text-fg' :
                        toast.type === 'error' ? 'bg-red-500/90 text-white' :
                            'bg-fg-dark/80 text-fg'
                    }`}>
                    {toast.message}
                </div>
            )}

            {/* hero */}
            <header className={`${PAGE_X} relative z-10 pt-40 lg:pt-28 pb-10 animate-fade-up`}>
                <FitTitle text="songs left for me" />

                <div className="mt-10 flex flex-col xl:flex-row xl:items-center gap-3">
                    <label className="relative xl:flex-1">
                        <HugeiconsIcon icon={Search01Icon} className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-fg-dark/40" strokeWidth={2.5} />
                        <input
                            type="text"
                            aria-label="Search dedications"
                            placeholder="search for a name or song"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full h-14 pl-13 pr-5 rounded-full bg-card-bg text-fg-dark placeholder:text-fg-dark/40 outline-none border-2 border-transparent focus:border-accent text-lg font-medium"
                        />
                    </label>
                    <Link to="/create" className={`${CTA} h-14 !text-2xl`}>
                        dedicate a song
                        <HugeiconsIcon icon={ArrowRight02Icon} aria-hidden="true" className="w-6 h-6 transition-transform group-hover:translate-x-1" />
                    </Link>
                </div>
            </header>

            {/* feed */}
            <section className={`${PAGE_X} pb-28 animate-fade-up delay-3`}>
                {isLoading ? (
                    <div className="flex border-t border-fg/40 py-12">
                        <div className="flex items-center gap-3 text-fg/60 text-lg">
                            <HugeiconsIcon icon={Loading03Icon} className="w-6 h-6 animate-spin" />
                            <span>loading dedications…</span>
                        </div>
                    </div>
                ) : error ? (
                    <div className="border-t border-fg/40 py-12">
                        <p className="text-fg/60 text-lg">{error}</p>
                        <button
                            onClick={() => window.location.reload()}
                            className="mt-4 px-8 py-3.5 bg-accent text-fg rounded-full text-lg font-semibold hover:bg-accent-hover transition-colors cursor-pointer"
                        >
                            Try again
                        </button>
                    </div>
                ) : filteredSubmissions.length === 0 ? (
                    <div className="border-t border-fg/40 py-12">

                        <h2 className="text-2xl font-bold text-fg mb-3">
                            {searchQuery ? 'no matches found' : 'no dedications yet'}
                        </h2>
                        <p className="text-fg-muted text-lg mb-6">
                            {searchQuery
                                ? 'no results found. try dedicating a song instead!'
                                : 'be the first to dedicate a song to someone special'}
                        </p>
                        {!searchQuery && (
                            <Link
                                to="/create"
                                className="inline-flex items-center gap-2 px-8 py-4 bg-accent text-fg rounded-full text-lg font-bold hover:bg-accent-hover transition-all duration-200 shadow-md hover:shadow-lg"
                            >
                                create the first one
                            </Link>
                        )}
                    </div>
                ) : (
                    <>
                        <p className="border-t border-fg/40 pt-5 mb-8 font-sans font-bold text-2xl text-fg">
                            {filteredSubmissions.length.toLocaleString()} song{filteredSubmissions.length !== 1 ? 's' : ''} shared{searchQuery ? ` matching "${searchQuery}"` : ''}
                        </p>

                        <MasonryGrid items={filteredSubmissions} trackMetaMap={trackMetaMap} />
                    </>
                )}
            </section>

        </div>
    )
}

// js-driven masonry layout — places cards row-by-row into columns
// (css columns don't preserve row order, so this does it manually)
const GAP = 32

function MasonryGrid({ items, trackMetaMap }: { items: Submission[]; trackMetaMap: Map<string, SpotifyTrack> }) {
    const [cols, setCols] = useState(3)
    const containerRef = useRef<HTMLDivElement>(null)
    const cardEls = useRef<Map<string, HTMLDivElement>>(new Map())
    const [containerHeight, setContainerHeight] = useState(0)

    // responsive column count
    useEffect(() => {
        function update() {
            const w = containerRef.current?.offsetWidth ?? window.innerWidth
            setCols(w >= 1080 ? 3 : w >= 680 ? 2 : 1)
        }
        update()
        window.addEventListener('resize', update)
        return () => window.removeEventListener('resize', update)
    }, [])

    // measure card heights and absolutely position them in columns
    const doLayout = useCallback(() => {
        const container = containerRef.current
        if (!container || items.length === 0) return

        const containerWidth = container.offsetWidth
        const colWidth = (containerWidth - GAP * (cols - 1)) / cols
        const colHeights = new Array(cols).fill(0)

        // item i goes into column (i % cols) so the row order is preserved
        items.forEach((item, i) => {
            const el = cardEls.current.get(item.id)
            if (!el) return

            const col = i % cols
            const x = col * (colWidth + GAP)
            const y = colHeights[col]

            el.style.position = 'absolute'
            el.style.left = `${x}px`
            el.style.top = `${y}px`
            el.style.width = `${colWidth}px`

            colHeights[col] = y + el.offsetHeight + GAP
        })

        setContainerHeight(Math.max(...colHeights) - GAP)
    }, [items, cols])

    // run layout after the browser paints
    useLayoutEffect(() => {
        doLayout()
    }, [doLayout])

    useEffect(() => {
        const onResize = () => doLayout()
        window.addEventListener('resize', onResize)
        return () => window.removeEventListener('resize', onResize)
    }, [doLayout])

    // re-layout when iframes/images inside cards finish loading
    useEffect(() => {
        const container = containerRef.current
        if (!container) return

        const observer = new MutationObserver(() => doLayout())
        observer.observe(container, { childList: true, subtree: true, attributes: true })

        const onLoad = () => doLayout()
        container.addEventListener('load', onLoad, true)

        return () => {
            observer.disconnect()
            container.removeEventListener('load', onLoad, true)
        }
    }, [doLayout])

    // scroll-reveal — cards fade in when they enter the viewport
    const observerRef = useRef<IntersectionObserver | null>(null)
    const setCardRef = useCallback((id: string) => (node: HTMLDivElement | null) => {
        if (node) {
            cardEls.current.set(id, node)
            if (!observerRef.current) {
                observerRef.current = new IntersectionObserver(
                    (entries) => {
                        entries.forEach((entry) => {
                            if (entry.isIntersecting) {
                                entry.target.classList.add('visible')
                                observerRef.current?.unobserve(entry.target)
                            }
                        })
                    },
                    { rootMargin: '50px', threshold: 0.1 }
                )
            }
            observerRef.current.observe(node)
        } else {
            cardEls.current.delete(id)
        }
    }, [])

    useEffect(() => {
        return () => observerRef.current?.disconnect()
    }, [])

    return (
        <div
            ref={containerRef}
            style={{ position: 'relative', height: containerHeight > 0 ? containerHeight : 'auto' }}
        >
            {items.map((submission, i) => (
                <div
                    key={submission.id}
                    ref={setCardRef(submission.id)}
                    className="card-reveal"
                    style={{ transitionDelay: `${(i % (cols * 2)) * 80}ms` }}
                >
                    <DedicationCard
                        submission={submission}
                        prefetchedMeta={(() => {
                            const id = extractSpotifyTrackId(submission.spotify_url)
                            return id ? trackMetaMap.get(id) ?? null : null
                        })()}
                    />
                </div>
            ))}
        </div>
    )
}