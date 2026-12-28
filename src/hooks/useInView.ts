import { useEffect, useRef, useState } from 'react'

// turns true once the element has scrolled into view, then stays true
export function useInView<T extends Element>(threshold = 0.35) {
    const ref = useRef<T>(null)
    const [inView, setInView] = useState(false)

    useEffect(() => {
        const el = ref.current
        if (!el) return
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (!entry.isIntersecting) return
                setInView(true)
                observer.disconnect()
            },
            { threshold }
        )
        observer.observe(el)
        return () => observer.disconnect()
    }, [threshold])

    return [ref, inView] as const
}
