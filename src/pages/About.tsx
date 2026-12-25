import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import ColorPickerFAB from '../components/ColorPickerFAB'
import HoverBoldText from '../components/HoverBoldText'
import { SparkleHover } from '../components/TwinklingSparkles'
import {
    ArrowLeft,
    ArrowRight,
    Instagram,
    ShieldCheck,
    Zap,
    Download,
} from 'lucide-react'

const STEPS = [
    {
        step: '1',
        title: 'pick a song',
        text: 'Search Spotify or paste a link — choose the track that says it all.'
    },
    {
        step: '2',
        title: 'leave a note',
        text: 'Write a short message, or leave it blank and let the music speak.'
    },
    {
        step: '3',
        title: 'send it out',
        text: 'Share anonymously onto the wall — no accounts, no trace back to you.'
    },
]

const DETAILS = [
    { icon: ShieldCheck, label: '100% anonymous' },
    { icon: Zap, label: 'live instantly' },
    { icon: Download, label: 'save & share cards' },
]

export default function About() {
    const [showSocials, setShowSocials] = useState(false)

    // stagger the social buttons in after a short delay
    useEffect(() => {
        const timer = setTimeout(() => setShowSocials(true), 800)
        return () => clearTimeout(timer)
    }, [])

    return (
        <div className="min-h-screen grid-bg relative z-10">
            <Link
                to="/"
                aria-label="Back home"
                className="fixed top-5 left-5 z-50 w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-accent/80 text-fg flex items-center justify-center hover:bg-accent transition-all duration-200 cursor-pointer shadow-lg backdrop-blur-sm"
            >
                <ArrowLeft className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
            </Link>

            <ColorPickerFAB />

            {/* desktop social buttons — slide in from the right */}
            <div className="fixed bottom-24 sm:bottom-28 right-5 z-50 hidden sm:flex flex-col gap-3">
                <a
                    href="https://www.instagram.com/speakupspiderman/"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Instagram"
                    className="w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-accent/80 text-fg flex items-center justify-center hover:bg-accent transition-all duration-500 cursor-pointer shadow-lg backdrop-blur-sm"
                    style={{
                        transform: showSocials ? 'translateX(0)' : 'translateX(calc(100% + 2rem))',
                        opacity: showSocials ? 1 : 0,
                        transitionDelay: '150ms',
                    }}
                >
                    <Instagram className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
                </a>
                <a
                    href="https://open.spotify.com/user/31ohvk2dzwypbbidqvzijixfftfq"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Spotify"
                    className="w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-accent/80 text-fg flex items-center justify-center hover:bg-accent transition-all duration-500 cursor-pointer shadow-lg backdrop-blur-sm"
                    style={{
                        transform: showSocials ? 'translateX(0)' : 'translateX(calc(100% + 2rem))',
                        opacity: showSocials ? 1 : 0,
                        transitionDelay: '0ms',
                    }}
                >
                    <svg className="w-5 h-5 sm:w-6 sm:h-6 text-white" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
                    </svg>
                </a>
            </div>

            {/* heading */}
            <div className="text-center pt-20 pb-8 px-4 animate-fade-up">
                <SparkleHover>
                    <h1 className="text-5xl sm:text-7xl md:text-9xl font-brand italic text-fg whitespace-nowrap">
                        <HoverBoldText text="about" baseWeight={400} hoverWeight={800} radius={3} />
                    </h1>
                </SparkleHover>
            </div>

            <div className="max-w-3xl mx-auto px-6 sm:px-8 pb-24 space-y-12">
                {/* story card — matches dedication card language */}
                <article className="rounded-3xl bg-card-bg shadow-card p-6 sm:p-8 animate-fade-up delay-1 transition-all duration-300 hover:shadow-xl">
                    <div className="flex items-center justify-between gap-3 mb-6">
                        <span className="inline-flex items-center gap-1.5 text-sm font-bold px-4 py-1.5 rounded-full bg-accent text-fg tracking-wide">
                            for: everyone
                        </span>
                        <span className="text-xs sm:text-sm font-semibold text-fg-dark/55">
                            songsleftfor.me
                        </span>
                    </div>

                    <div className="space-y-4 text-base sm:text-lg leading-relaxed text-fg-dark/80 font-medium">
                        <p>
                            sometimes there are things you wish you could say, but never do.
                        </p>

                        <p>
                            <strong className="text-fg-dark font-bold">songs left for me</strong> is a place for those moments, a song for a friend, a stranger, someone you miss, or someone you never had the courage to speak to. Add a short note, or let the{' '}
                            <strong className="text-fg-dark font-bold">music speak for itself</strong>.
                        </p>

                        <p>
                            every dedication is <strong className="text-fg-dark font-bold">anonymous</strong>. No accounts, no logins, no trace back to you, just a song and a feeling left behind.
                        </p>
                    </div>

                    <div className="mt-6 pt-5 border-t border-fg-dark/12 flex flex-wrap items-center justify-between gap-3 text-sm">
                        <span className="text-fg-dark/60 font-medium">
                            made with late-night playlists by{' '}
                            <a
                                href="https://bhavya.page"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-fg-dark font-bold decoration-fg-dark/35 hover:decoration-fg-dark transition-colors"
                            >
                                bhavya
                            </a>
                        </span>
                    </div>
                </article>

                {/* subtle feature chips */}
                <div className="pb-50 flex flex-wrap items-center justify-center gap-5 animate-fade-up delay-2">
                    {DETAILS.map(({ icon: Icon, label }) => (
                        <span
                            key={label}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-card-bg text-fg-dark text-sm font-semibold shadow-card"
                        >
                            <Icon className="w-4 h-4 opacity-80" strokeWidth={2.25} />
                            {label}
                        </span>
                    ))}
                </div>

                {/* how it works — 3-step cards */}
                <section className="animate-fade-up delay-3">
                    <div className="text-center mb-6">
                        <SparkleHover compact>
                            <h2 className="text-5xl sm:text-6xl font-brand italic text-fg whitespace-nowrap">
                                <HoverBoldText text="how it works" baseWeight={400} hoverWeight={800} radius={3} />
                            </h2>
                        </SparkleHover>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        {STEPS.map(({ step, title, text }) => (
                            <div
                                key={step}
                                className="rounded-3xl bg-card-bg shadow-card p-5 sm:p-6 flex flex-col gap-3 transition-all duration-300 hover:shadow-xl hover:-translate-y-0.5"
                            >
                                <div className="flex items-center justify-between">
                                    <span className="w-8 h-8 rounded-full bg-accent text-fg text-xs font-bold flex items-center justify-center">
                                        {step}
                                    </span>
                                </div>
                                <div>
                                    <h3 className="text-lg font-bold text-fg-dark mb-1">
                                        {title}
                                    </h3>
                                    <p className="text-sm leading-relaxed text-fg-dark/75 font-medium">
                                        {text}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                {/* CTA */}
                <section className="text-center pt-20 animate-fade-up delay-4">
                    <div className="mb-5">
                        <SparkleHover compact>
                            <p className="text-md sm:text-2xl text-fg/90 max-w-xl mx-auto animate-fade-up delay-1">
                                <HoverBoldText text="have a song to share?" baseWeight={400} hoverWeight={800} radius={3} />
                            </p>
                        </SparkleHover>
                    </div>
                    <Link
                        to="/create"
                        className="inline-flex items-center gap-2 px-8 py-3.5 bg-accent text-fg rounded-full font-bold hover:bg-accent-hover transition-all duration-200 shadow-lg hover:shadow-xl hover:scale-[1.02] active:scale-[0.98]"
                    >
                        dedicate a song
                        <ArrowRight className="w-4 h-4" strokeWidth={2.5} />
                    </Link>
                </section>

                {/* mobile social icons — inline at the bottom */}
                <div className="pt-2 flex justify-center gap-4 sm:hidden animate-fade-up delay-5">
                    <a
                        href="https://www.instagram.com/inahospitalbed/"
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Instagram"
                        className="w-11 h-11 rounded-full bg-accent/80 text-fg flex items-center justify-center hover:bg-accent transition-all duration-200 cursor-pointer shadow-lg backdrop-blur-sm"
                    >
                        <Instagram className="w-5 h-5 text-white" />
                    </a>
                    <a
                        href="https://open.spotify.com/user/31ohvk2dzwypbbidqvzijixfftfq"
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Spotify"
                        className="w-11 h-11 rounded-full bg-accent/80 text-fg flex items-center justify-center hover:bg-accent transition-all duration-200 cursor-pointer shadow-lg backdrop-blur-sm"
                    >
                        <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
                        </svg>
                    </a>
                </div>
            </div>
        </div>
    )
}
