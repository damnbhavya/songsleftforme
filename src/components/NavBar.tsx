import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { HugeiconsIcon } from '@hugeicons/react'
import { Home09Icon, MusicNote03Icon, HeartIcon, BrushCleaningIcon, Cancel01Icon, SquareIcon, SmartPhone01Icon, ViewIcon, ViewOffIcon } from '@hugeicons/core-free-icons'
import { THEMES, NEWSPRINT, applyTheme, getActiveThemeName, areEasterThemesUnlocked, THEME_CHANGE_EVENT, type ThemeDef } from '../lib/themes'
import { useNavModal } from '../lib/navModalStore'

const ITEM =
    'nav-item flex items-center justify-center h-11 min-w-11 sm:px-4 rounded-[999px] text-sm font-bold whitespace-nowrap cursor-pointer focus-visible:outline-fg-dark'
const IDLE = 'text-fg-dark hover:bg-fg-dark/10'
const ACTIVE = 'bg-accent text-fg'

const PAGES = [
    { to: '/', label: 'home', icon: Home09Icon },
    { to: '/create', label: 'dedicate', icon: MusicNote03Icon },
    { to: '/about', label: 'about', icon: HeartIcon },
]

function Content({ icon, label }: { icon: typeof Home09Icon; label: string }) {
    return (
        <>
            <HugeiconsIcon icon={icon} className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span className="nav-label" aria-hidden="true"><span>{label}</span></span>
        </>
    )
}

export default function NavBar() {
    const { pathname } = useLocation()
    const modal = useNavModal()
    const motion = modal?.closing ? 'nav-leave' : 'nav-pop'
    const [themeName, setThemeName] = useState(getActiveThemeName)
    const [open, setOpen] = useState(false)
    // stays true until the close animation ends
    const [menuMounted, setMenuMounted] = useState(false)
    if (open && !menuMounted) setMenuMounted(true)
    const menuRef = useRef<HTMLDivElement>(null)
    const toggleRef = useRef<HTMLButtonElement>(null)
    const [justUnlocked, setJustUnlocked] = useState(false)

    useEffect(() => {
        const sync = () => setThemeName(getActiveThemeName())
        window.addEventListener(THEME_CHANGE_EVENT, sync)
        return () => window.removeEventListener(THEME_CHANGE_EVENT, sync)
    }, [])

    // close the theme menu on outside click or Escape
    useEffect(() => {
        if (!open) return
        const onDown = (e: PointerEvent) => {
            const target = e.target as Node
            if (menuRef.current?.contains(target) || toggleRef.current?.contains(target)) return
            setOpen(false)
        }
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false)
        }
        document.addEventListener('pointerdown', onDown, true)
        window.addEventListener('keydown', onKey)
        return () => {
            document.removeEventListener('pointerdown', onDown, true)
            window.removeEventListener('keydown', onKey)
        }
    }, [open])

    const [lastPathname, setLastPathname] = useState(pathname)
    // close the theme menu when the page changes
    if (pathname !== lastPathname) {
        setLastPathname(pathname)
        setOpen(false)
    }

    const pick = (theme: ThemeDef) => {
        // stay open the first time the secret theme unlocks, so it can be seen
        if (!applyTheme(theme).justUnlockedEaster) {
            setOpen(false)
            return
        }
        setJustUnlocked(true)
        setTimeout(() => setJustUnlocked(false), 2000)
    }

    const themes = areEasterThemesUnlocked() ? [...THEMES, NEWSPRINT] : THEMES

    return (
        <div className="nav-wrap fixed inset-x-0 z-[10001] flex justify-center px-2 pointer-events-none">
            <div className="relative">
                <nav aria-label="Main" className="app-nav pointer-events-auto relative flex items-center gap-2.5 sm:gap-1 p-2 rounded-[999px]">
                    {modal ? (
                        <>
                            <button key="close" type="button" onClick={modal.close} aria-label="Close" className={`${ITEM} ${IDLE} ${motion}`}>
                                <Content icon={Cancel01Icon} label="close" />
                            </button>
                            <button key="square" type="button" onClick={() => modal.setRatio('1:1')} aria-label="Square"
                                aria-pressed={modal.ratio === '1:1'} className={`${ITEM} ${modal.ratio === '1:1' ? ACTIVE : IDLE} ${motion}`}>
                                <Content icon={SquareIcon} label="square" />
                            </button>
                            <button key="story" type="button" onClick={() => modal.setRatio('9:16')} aria-label="Story"
                                aria-pressed={modal.ratio === '9:16'} className={`${ITEM} ${modal.ratio === '9:16' ? ACTIVE : IDLE} ${motion}`}>
                                <Content icon={SmartPhone01Icon} label="story" />
                            </button>
                            {modal.hasMessage && (
                                <button key="message" type="button" onClick={modal.toggleMessage}
                                    aria-label={modal.showMessage ? 'Hide message' : 'Show message'} className={`${ITEM} ${IDLE} ${motion}`}>
                                    <Content icon={modal.showMessage ? ViewIcon : ViewOffIcon} label={modal.showMessage ? 'message' : 'hidden'} />
                                </button>
                            )}
                        </>
                    ) : (
                        PAGES.map(({ to, label, icon }) => (
                            <Link key={to} to={to} aria-label={label} aria-current={pathname === to ? 'page' : undefined}
                                className={`${ITEM} ${pathname === to ? ACTIVE : IDLE} nav-pop`}>
                                <Content icon={icon} label={label} />
                            </Link>
                        ))
                    )}

                    <button ref={toggleRef} type="button" onClick={() => setOpen((v) => !v)} aria-label="Change theme" aria-expanded={open}
                        className={`${ITEM} ${open ? ACTIVE : IDLE}`}>
                        <Content icon={BrushCleaningIcon} label="theme" />
                    </button>
                </nav>

                {menuMounted && (
                    <div ref={menuRef}
                        onAnimationEnd={(e) => {
                            if (!open && e.target === e.currentTarget) setMenuMounted(false)
                        }}
                        className={`nav-menu ${open ? 'nav-menu-in' : 'nav-menu-out'} pointer-events-auto absolute bottom-full mb-3 left-1/2 -translate-x-1/2 w-max grid grid-cols-6 gap-2.5 p-4 rounded-3xl`}>
                        {themes.map((t) => (
                            <button key={t.name} type="button" onClick={() => pick(t)} title={t.name}
                                aria-label={`Switch to ${t.name} theme`} aria-pressed={themeName === t.name}
                                className={`nav-item w-8 h-8 rounded-[999px] cursor-pointer ${themeName === t.name ? 'ring-2 ring-fg-dark ring-offset-2 ring-offset-card-bg' : 'ring-1 ring-fg-dark/30'} ${t.name === NEWSPRINT.name ? `secret-theme-swatch ${justUnlocked ? 'secret-theme-reveal' : ''}` : ''}`}
                                style={t.name === NEWSPRINT.name ? undefined : { backgroundColor: t.isDark ? t.accent : t.bg }}
                            />
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}
