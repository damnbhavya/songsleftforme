import { PAGE_X } from '../lib/ui'

function Bar({ className }: { className: string }) {
    return <div className={`skeleton ${className}`} />
}

function CardSkeleton() {
    return (
        <div className="rounded-3xl bg-card-bg text-fg-dark shadow-card px-6 py-5">
            <div className="flex justify-between gap-3 mb-4">
                <Bar className="h-8 w-28 rounded-full" />
                <Bar className="h-4 w-20 rounded self-center" />
            </div>
            <Bar className="h-[108px] rounded-2xl" />
            <Bar className="h-4 w-11/12 rounded mt-4" />
            <Bar className="h-4 w-1/2 rounded mt-2" />
        </div>
    )
}

export function FeedSkeleton() {
    return (
        <div role="status" aria-label="Loading dedications" className="@container border-t border-fg/40 pt-5 text-fg">
            <Bar className="h-7 w-48 rounded mb-8" />
            <div className="grid gap-8 @[680px]:grid-cols-2 @[1080px]:grid-cols-3">
                {Array.from({ length: 6 }, (_, i) => <CardSkeleton key={i} />)}
            </div>
        </div>
    )
}

const HEADER = `${PAGE_X} pt-14 sm:pt-40 lg:pt-28 pb-10`

function HomeSkeleton() {
    return (
        <>
            <div className={HEADER}>
                <Bar className="h-12 sm:h-24 w-full max-w-4xl rounded-2xl" />
                <div className="mt-10 flex flex-col xl:flex-row gap-3">
                    <Bar className="h-14 xl:flex-1 rounded-full" />
                    <Bar className="h-14 xl:w-72 rounded-full" />
                </div>
            </div>
            <div className={`${PAGE_X} pb-28`}>
                <FeedSkeleton />
            </div>
        </>
    )
}

function CreateSkeleton() {
    return (
        <>
            <div className={HEADER}>
                <Bar className="h-12 sm:h-24 w-full max-w-3xl rounded-2xl" />
            </div>
            <div className={`${PAGE_X} pb-28 grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] xl:gap-6`}>
                <div className="rounded-3xl bg-card-bg text-fg-dark shadow-card p-5 sm:p-6 space-y-4">
                    {[0, 1, 2].map((i) => (
                        <div key={i}>
                            <Bar className="h-4 w-40 rounded mb-3" />
                            <Bar className="h-12 rounded-2xl" />
                        </div>
                    ))}
                </div>
                <CardSkeleton />
                <Bar className="h-17 rounded-full xl:col-span-2" />
            </div>
        </>
    )
}

function AboutSkeleton() {
    return (
        <div className={`${PAGE_X} h-[100svh] flex flex-col justify-center gap-4 pb-20`}>
            <Bar className="h-16 sm:h-28 w-4/5 rounded-2xl" />
            <Bar className="h-16 sm:h-28 w-3/5 rounded-2xl mb-6" />
            <Bar className="h-5 w-full max-w-3xl rounded" />
            <Bar className="h-5 w-full max-w-2xl rounded" />
            <Bar className="h-5 w-1/2 max-w-md rounded" />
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
