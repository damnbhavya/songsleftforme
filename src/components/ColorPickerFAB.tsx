import { useState, useRef, useEffect, useCallback } from 'react'
import { PaintBucket } from 'lucide-react'
import {
    THEMES,
    NEWSPRINT,
    THEME_CHANGE_EVENT,
    applyTheme,
    areEasterThemesUnlocked,
    restoreSavedTheme,
    type ThemeDef,
} from '../lib/themes'

export default function ColorPickerFAB() {
    const [open, setOpen] = useState(false)
    const [easterUnlocked, setEasterUnlocked] = useState(() => areEasterThemesUnlocked())
    const [justUnlocked, setJustUnlocked] = useState(false)
    const ref = useRef<HTMLDivElement>(null)

    // restore saved theme on mount
    useEffect(() => {
        restoreSavedTheme()
    }, [])

    // stay synced if theme is changed from the dedication share modal
    useEffect(() => {
        const handleThemeChange = () => {
            setEasterUnlocked(areEasterThemesUnlocked())
        }
        window.addEventListener(THEME_CHANGE_EVENT, handleThemeChange)
        return () => window.removeEventListener(THEME_CHANGE_EVENT, handleThemeChange)
    }, [])

    // close dropdown when clicking outside
    useEffect(() => {
        if (!open) return
        const handler = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
        }
        document.addEventListener('mousedown', handler)
        return () => document.removeEventListener('mousedown', handler)
    }, [open])

    const handleSelect = useCallback((theme: ThemeDef) => {
        const { justUnlockedEaster, visited } = applyTheme(theme)
        setEasterUnlocked(areEasterThemesUnlocked(visited))
        if (justUnlockedEaster) {
            setJustUnlocked(true)
            setOpen(true)
            setTimeout(() => setJustUnlocked(false), 2000)
        } else {
            setOpen(false)
        }
    }, [])

    return (
        <div ref={ref} className="fixed bottom-5 right-5 z-[9999]">
            <button
                onClick={() => setOpen(!open)}
                className="w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-accent/80 text-fg flex items-center justify-center hover:bg-accent transition-all duration-200 cursor-pointer shadow-lg backdrop-blur-sm"
            >
                <PaintBucket className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
            </button>

            {open && (
                <div className="absolute bottom-16 right-0 grid grid-cols-6 gap-2.5 bg-player-bg/95 backdrop-blur-md p-4 rounded-2xl shadow-lg border border-fg/15 min-w-[280px]">
                    {THEMES.map((t) => (
                        <button
                            key={t.name}
                            onClick={() => handleSelect(t)}
                            className={`w-9 h-9 rounded-full cursor-pointer hover:scale-120 transition-transform duration-150 ${
                                t.isDark ? 'ring-2 ring-white/35' : 'ring-2 ring-card-bg/50'
                            }`}
                            style={{ backgroundColor: t.isDark ? (t.accent || t.bg) : t.bg }}
                            title={t.isDark ? `${t.name} (dark)` : t.name}
                        />
                    ))}

                    {/* easter egg theme — unlocks after trying all 6 light themes */}
                    {easterUnlocked && (
                        <button
                            onClick={() => handleSelect(NEWSPRINT)}
                            className={`w-9 h-9 rounded-full cursor-pointer hover:scale-120 transition-all duration-300 secret-theme-swatch ${justUnlocked ? 'secret-theme-reveal' : ''}`}
                            title="📰 Newsprint"
                        />
                    )}
                </div>
            )}
        </div>
    )
}
