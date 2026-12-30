import { PAGE_X, TITLE } from '../lib/ui'

function Bar({ className }: { className: string }) {
    return <div className={`skeleton ${className}`} />
}

function TitleSkeleton({ text }: { text: string }) {
    return (
        <div className={`${TITLE} whitespace-nowrap flex`}>
            <span className="skeleton inline-block max-w-full overflow-hidden rounded-2xl">
                <span aria-hidden="true" className="invisible">{text}</span>
            </span>
        </div>
    )
}

function CardSkeleton() {
    return (
        <div className="rounded-3xl bg-card-bg text-fg-dark shadow-card px-6 pt-5 pb-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
                <Bar className="h-8 w-28 rounded-full" />
                <Bar className="h-5 w-24 rounded" />
            </div>
            <Bar className="h-[108px] rounded-2xl" />
            <div className="mt-3 space-y-2 py-1">
                <Bar className="h-[18px] w-11/12 rounded" />
                <Bar className="h-[18px] w-1/2 rounded" />
            </div>
        </div>
    )
}

export function FeedSkeleton() {
    return (
        <div role="status" aria-label="Loading dedications" className="@container border-t border-fg/40 pt-5 text-fg">
            <Bar className="h-8 w-44 rounded mb-8" />
            <div className="grid gap-8 @[680px]:grid-cols-2 @[1080px]:grid-cols-3">
                {Array.from({ length: 6 }, (_, i) => <CardSkeleton key={i} />)}
            </div>
        </div>
    )
}

const HEADER = `${PAGE_X} pt-14 sm:pt-10 pb-10`

function HomeSkeleton() {
    return (
        <>
            <div className={HEADER}>
                <TitleSkeleton text="songs left for me" />
                <div className="mt-10 flex flex-col xl:flex-row xl:items-center gap-3">
                    <Bar className="h-14 xl:flex-1 rounded-full" />
                    <Bar className="h-14 w-full xl:w-[272px] rounded-full" />
                </div>
            </div>
            <div className={`${PAGE_X} pb-28 sm:pb-32`}>
                <FeedSkeleton />
            </div>
        </>
    )
}

function CreateSkeleton() {
    return (
        <>
            <div className={HEADER}>
                <TitleSkeleton text="dedicate a song" />
            </div>
            <div className={`${PAGE_X} pb-28 sm:pb-32 grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] xl:gap-6`}>
                <div className="min-w-0 rounded-3xl bg-card-bg text-fg-dark shadow-card p-5 sm:p-6 space-y-4">
                    <div>
                        <Bar className="h-6 w-32 rounded mb-2" />
                        <Bar className="h-12 rounded-2xl" />
                    </div>
                    <div>
                        <Bar className="h-6 w-28 rounded mb-2" />
                        <Bar className="h-12 rounded-2xl" />
                    </div>
                    <div>
                        <Bar className="h-6 w-48 rounded mb-2" />
                        <Bar className="h-[82px] rounded-2xl" />
                        <div className="mt-1 flex justify-end">
                            <Bar className="h-4 w-16 rounded" />
                        </div>
                    </div>
                </div>
                <div className="min-w-0 flex flex-col">
                    <div className="flex-1 flex flex-col rounded-3xl bg-card-bg text-fg-dark shadow-card p-5 sm:p-6">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
                            <Bar className="h-8 w-32 rounded-full" />
                            <Bar className="h-5 w-24 rounded" />
                        </div>
                        <Bar className="h-[108px] rounded-2xl" />
                        <Bar className="mt-4 flex-1 min-h-[52px] rounded-2xl" />
                    </div>
                </div>
                <Bar className="h-17 rounded-full xl:col-span-2" />
            </div>
        </>
    )
}

function AboutSkeleton() {
    return (
        <div className={`${PAGE_X} h-[100svh] flex flex-col justify-start pt-14 sm:pt-10 pb-28 sm:pb-32 gap-8 md:gap-12`}>
            <div className="self-start flex flex-col items-start gap-1.5 font-normal font-brand italic leading-[0.94] tracking-tight text-[clamp(3.25rem,min(16.5vw,12vh),9rem)] sm:text-[clamp(3.25rem,min(11vw,14vh),9rem)] lg:text-[length:min(calc((100vw_-_22rem)/8.6),21vh,13rem)]">
                <span className="skeleton inline-block max-w-full overflow-hidden rounded-2xl">
                    <span aria-hidden="true" className="invisible whitespace-nowrap">
                        some things<span className="hidden lg:inline"> are just</span>
                    </span>
                </span>
                <span className="skeleton inline-block lg:hidden max-w-full overflow-hidden rounded-2xl">
                    <span aria-hidden="true" className="invisible whitespace-nowrap">are just</span>
                </span>
                <span className="skeleton inline-block max-w-full overflow-hidden rounded-2xl">
                    <span aria-hidden="true" className="invisible whitespace-nowrap">hard to say.</span>
                </span>
            </div>

            <div className="w-full max-w-3xl space-y-4">
                <div className="space-y-2.5 py-1">
                    <Bar className="h-5 lg:h-6 w-full rounded" />
                    <Bar className="h-5 lg:h-6 w-11/12 rounded" />
                    <Bar className="h-5 lg:h-6 w-2/3 rounded" />
                </div>
                <div className="space-y-2.5 py-1">
                    <Bar className="h-5 lg:h-6 w-11/12 rounded" />
                    <Bar className="h-5 lg:h-6 w-1/2 rounded" />
                </div>
                <div className="py-1">
                    <Bar className="h-5 lg:h-6 w-40 rounded" />
                </div>
            </div>
        </div>
    )
}

export function PageSkeleton({ path }: { path: string }) {
    return (
        <div role="status" aria-label="Loading page" className="min-h-screen grid-bg text-fg">
            {path === '/create' ? <CreateSkeleton /> : path === '/about' ? <AboutSkeleton /> : <HomeSkeleton />}
        </div>
    )
}
