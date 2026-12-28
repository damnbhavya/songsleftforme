import { CTA } from '../lib/ui'
import { Link } from 'react-router-dom'
import { SparkleHover } from '../components/TwinklingSparkles'
import TypeText from '../components/TypeText'
import { useInView } from '../hooks/useInView'
import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowRight02Icon, InstagramIcon, SpotifyIcon } from '@hugeicons/core-free-icons'

const STEPS = [
    'pick a song from spotify, or just paste the link.',
    'write a line or two, or leave it empty.',
    'send it. it goes up on the wall without your name on it.',
]

const SOCIALS = [
    { label: 'instagram', href: 'https://www.instagram.com/speakupspiderman/', icon: InstagramIcon },
    { label: 'spotify', href: 'https://open.spotify.com/user/31ohvk2dzwypbbidqvzijixfftfq', icon: SpotifyIcon },
]

// typewriter timing: seconds per letter
const HEADLINE_STEP = 0.045
const BODY_STEP = 0.012

const HEADLINE = ['some things', 'are just', 'hard to say.']
const BODY = [
    'so send a song instead. ',
    'songs left for me',
    ' is for the friend you miss, the person you never got to talk to, or anyone you keep thinking about.',
    'nobody will know it was you. there is ',
    'no account',
    ' to make and nothing to log in to.',
    'made by ',
    'bhavya',
]

// when each piece starts typing
function startTimes(texts: string[], step: number, from: number) {
    let time = from
    return texts.map((text) => {
        const start = time
        time += text.length * step
        return start
    })
}

const HEADLINE_AT = startTimes(HEADLINE, HEADLINE_STEP, 0.2)
const BODY_AT = startTimes(BODY, BODY_STEP, HEADLINE_AT[2] + HEADLINE[2].length * HEADLINE_STEP + 0.15)

const headline = (i: number) => <TypeText text={HEADLINE[i]} start={HEADLINE_AT[i]} step={HEADLINE_STEP} />
const body = (i: number) => <TypeText text={BODY[i]} start={BODY_AT[i]} step={BODY_STEP} />

const revealAfter = (seconds: number) => ({ '--reveal-delay': `${seconds}s` }) as React.CSSProperties

// side padding on large screens keeps text clear of the floating buttons
const SCREEN_CLASS = 'min-h-full snap-start flex flex-col px-6 sm:px-24 lg:px-44 justify-center pt-14 sm:pt-40 lg:pt-24 pb-28 sm:pb-20 lg:pb-32'

export default function About() {
    const [howRef, howInView] = useInView<HTMLElement>()

    return (
        <div className="h-[100svh] overflow-y-auto snap-y snap-mandatory motion-safe:scroll-smooth grid-bg relative z-10">
            {/* screen 1: two-line headline on desktop, three lines on smaller screens */}
            <section className={`${SCREEN_CLASS} gap-8 md:gap-12`}>
                <div className="self-start">
                    <SparkleHover>
                        <h1 aria-label={HEADLINE.join(' ')} className="font-normal font-brand italic text-fg leading-[1.02] tracking-tight text-[clamp(3.25rem,min(16.5vw,12vh),9rem)] sm:text-[clamp(3.25rem,min(11vw,14vh),9rem)] lg:text-[length:min(calc((100vw_-_22rem)/8.6),21vh,13rem)]">
                            <span aria-hidden="true" className="block whitespace-nowrap">
                                <span className="block lg:inline">{headline(0)}</span>{' '}
                                <span className="block lg:inline">{headline(1)}</span>
                            </span>
                            <span aria-hidden="true" className="block whitespace-nowrap">{headline(2)}</span>
                        </h1>
                    </SparkleHover>
                </div>

                <div className="max-w-3xl space-y-4 text-xl lg:text-2xl leading-relaxed lg:leading-relaxed text-fg font-medium text-pretty">
                    <p>
                        {body(0)}<strong>{body(1)}</strong>{body(2)}
                    </p>
                    <p>
                        {body(3)}<strong>{body(4)}</strong>{body(5)}
                    </p>
                    <p>
                        {body(6)}
                        <a href="https://bhavya.page" target="_blank" rel="noopener noreferrer"
                            className="font-bold">
                            {body(7)}
                        </a>
                    </p>
                </div>
            </section>

            {/* screen 2: left-aligned ledger, with the button as its closing row */}
            <section ref={howRef} className={`${SCREEN_CLASS} ${howInView ? 'in-view' : ''}`}>
                <div className="w-full max-w-7xl">
                    <div className="reveal self-start w-fit">
                        <SparkleHover compact>
                            <h2 className="font-normal font-brand italic text-fg leading-none whitespace-nowrap text-[clamp(2.75rem,min(11vw,15vh),10rem)]">
                                how it works
                            </h2>
                        </SparkleHover>
                    </div>

                    <ol className="mt-6 md:mt-[5vh] border-t border-fg/40 divide-y divide-fg/40 border-b text-fg">
                        {STEPS.map((text, i) => (
                            <li key={text}
                                style={revealAfter(0.25 + i * 0.18)}
                                className="reveal grid grid-cols-[2rem_1fr] md:grid-cols-[4rem_1fr] items-baseline py-4 md:py-[3vh] text-lg md:text-2xl font-medium">
                                <span aria-hidden="true">{i + 1}.</span>
                                <p className="text-pretty">{text}</p>
                            </li>
                        ))}
                    </ol>

                    <div className="reveal mt-[4vh]" style={revealAfter(0.8)}>
                    <Link to="/create"
                        className={`${CTA} w-full lg:text-5xl lg:pl-14`}>
                        <span className="font-brand italic text-3xl lg:text-5xl">dedicate a song</span>
                        <HugeiconsIcon icon={ArrowRight02Icon} aria-hidden="true"
                            className="w-8 h-8 lg:w-10 lg:h-10 shrink-0 motion-safe:transition-transform group-hover:translate-x-2" />
                    </Link>
                    </div>

                    <div className="reveal mt-3 flex flex-col gap-3" style={revealAfter(0.92)}>
                        {SOCIALS.map(({ label, href, icon }) => (
                            <a key={label} href={href} target="_blank" rel="noopener noreferrer"
                                className="w-full h-14 rounded-full border border-fg/40 text-fg text-lg font-bold flex items-center justify-center gap-3 hover:bg-fg/15 transition-colors">
                                <HugeiconsIcon icon={icon} className="w-6 h-6" aria-hidden="true" />
                                {label}
                            </a>
                        ))}
                    </div>
                </div>
            </section>
        </div>
    )
}