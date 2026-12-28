import { applyCursors } from './cursors'

export interface ThemeDef {
    name: string
    bg: string
    bgLight: string
    dark: string
    darkHover: string
    cardBg: string
    cardHover: string
    fg: string
    isDark?: boolean
    accent?: string
    accentHover?: string
    playerBg?: string
}

const LIGHT_THEMES: ThemeDef[] = [
    { name: 'Pink', bg: '#FF3F6A', bgLight: '#FF6B8A', dark: '#B71036', darkHover: '#9A0D2E', cardBg: '#FFDAE2', cardHover: '#FFB5C5', fg: '#FFDAE2' },
    { name: 'Blue', bg: '#3B82F6', bgLight: '#60A5FA', dark: '#1E3A5F', darkHover: '#162D4A', cardBg: '#DBEAFE', cardHover: '#BFDBFE', fg: '#DBEAFE' },
    { name: 'Red', bg: '#DC2626', bgLight: '#EF4444', dark: '#7F1D1D', darkHover: '#661515', cardBg: '#FEE2E2', cardHover: '#FECACA', fg: '#FEE2E2' },
    { name: 'Emerald', bg: '#10B981', bgLight: '#34D399', dark: '#065F46', darkHover: '#064E3B', cardBg: '#D1FAE5', cardHover: '#A7F3D0', fg: '#D1FAE5' },
    { name: 'Coral', bg: '#FF6B6B', bgLight: '#FF8E8E', dark: '#8B2252', darkHover: '#6E1A40', cardBg: '#FFE0E0', cardHover: '#FFC4C4', fg: '#FFE0E0' },
    { name: 'Amber', bg: '#F59E0B', bgLight: '#FBBF24', dark: '#92400E', darkHover: '#78350F', cardBg: '#FEF3C7', cardHover: '#FDE68A', fg: '#FFFBEB' },
]

const DARK_THEMES: ThemeDef[] = [
    {
        name: 'Obsidian',
        isDark: true,
        bg: '#0E0E10',
        bgLight: '#1D1D22',
        dark: '#E4E4E7',
        darkHover: '#F4F4F5',
        accent: '#2F2F36',
        accentHover: '#3C3C45',
        playerBg: '#27272D',
        cardBg: '#1A1A1E',
        cardHover: '#232329',
        fg: '#F4F4F5',
    },
    {
        name: 'Abyss',
        isDark: true,
        bg: '#0A101D',
        bgLight: '#15223B',
        dark: '#D4E2FF',
        darkHover: '#E8F0FF',
        accent: '#22365C',
        accentHover: '#2B4370',
        playerBg: '#1C2D4D',
        cardBg: '#131C2E',
        cardHover: '#1B2740',
        fg: '#E2ECFF',
    },
    {
        name: 'Plum',
        isDark: true,
        bg: '#110C18',
        bgLight: '#241833',
        dark: '#E6D8FA',
        darkHover: '#F3EBFF',
        accent: '#3B2657',
        accentHover: '#49306B',
        playerBg: '#32204A',
        cardBg: '#1B1426',
        cardHover: '#241B33',
        fg: '#F0E6FF',
    },
    {
        name: 'Doom',
        isDark: true,
        bg: '#08140C',
        bgLight: '#14331F',
        dark: '#D6F0DC',
        darkHover: '#E8F9EC',
        accent: '#1E6B3A',
        accentHover: '#268046',
        playerBg: '#16522C',
        cardBg: '#0F2216',
        cardHover: '#163020',
        fg: '#E6F5EA',
    },
    {
        name: 'Burgundy',
        isDark: true,
        bg: '#150B0E',
        bgLight: '#2B151D',
        dark: '#F5D6DF',
        darkHover: '#FCE9EE',
        accent: '#4A1F2D',
        accentHover: '#5B2738',
        playerBg: '#3E1A26',
        cardBg: '#211218',
        cardHover: '#2B1820',
        fg: '#FBE6EC',
    },
]

export const THEMES: ThemeDef[] = [...LIGHT_THEMES, ...DARK_THEMES]

// Easter egg theme — newspaper/editorial aesthetic
export const NEWSPRINT: ThemeDef = {
    name: 'Newsprint',
    bg: '#F5F0E6',
    bgLight: '#EDE8DC',
    dark: '#1A1A1A',
    darkHover: '#333333',
    cardBg: '#FFFDF8',
    cardHover: '#F5F0E6',
    fg: '#1A1A1A',
}

const EASTER_THEMES: ThemeDef[] = [NEWSPRINT]

const ALL_THEMES: ThemeDef[] = [...THEMES, ...EASTER_THEMES]

// Map renamed legacy theme keys so returning visitors keep their selection
const LEGACY_THEME_MAP: Record<string, string> = {
    Rose: 'Pink',
    Ocean: 'Blue',
    Forest: 'Doom',
}

export const THEME_CHANGE_EVENT = 'slfm-theme-change'

function setVar(name: string, value: string): void {
    document.documentElement.style.setProperty(name, value)
}

function getVisitedThemes(): Set<string> {
    try {
        const raw = localStorage.getItem('themes_visited')
        if (!raw) return new Set()
        const arr = JSON.parse(raw) as string[]
        const set = new Set<string>()
        for (const item of arr) {
            set.add(LEGACY_THEME_MAP[item] || item)
        }
        return set
    } catch {
        return new Set()
    }
}

function saveVisitedThemes(set: Set<string>): void {
    try {
        localStorage.setItem('themes_visited', JSON.stringify([...set]))
    } catch {
        // ignore storage errors
    }
}

// Unlock easter egg theme (Newsprint) after trying all 6 light themes
// (also stays unlocked if a returning user had already unlocked Newsprint before).
export function areEasterThemesUnlocked(visited?: Set<string>): boolean {
    try {
        if (localStorage.getItem('easter_themes_unlocked') === '1') return true
    } catch {
        // ignore
    }
    const set = visited ?? getVisitedThemes()
    const allLightVisited = LIGHT_THEMES.every((t) => set.has(t.name))
    const legacyUnlocked = set.size >= 10
    return allLightVisited || legacyUnlocked
}

export function getActiveThemeName(): string {
    try {
        const raw = localStorage.getItem('theme')
        const mapped = raw ? (LEGACY_THEME_MAP[raw] || raw) : null
        if (mapped && ALL_THEMES.some((t) => t.name === mapped)) return mapped
    } catch {
        // ignore
    }
    if (document.documentElement.classList.contains('theme-newsprint')) return NEWSPRINT.name
    return THEMES[0].name
}

export function applyTheme(theme: ThemeDef): {
    justUnlockedEaster: boolean
    visited: Set<string>
} {
    const isNewsprint = theme.name === NEWSPRINT.name

    document.documentElement.classList.remove('theme-newsprint', 'theme-dark')

    if (isNewsprint) {
        document.documentElement.classList.add('theme-newsprint')
        setVar('--color-bg', theme.bg)
        setVar('--color-bg-light', theme.bgLight)
        setVar('--color-fg', theme.fg)
        setVar('--color-fg-dark', theme.dark)
        setVar('--color-accent', '#2A2A2A')
        setVar('--color-accent-hover', '#1A1A1A')
        setVar('--color-player-bg', '#2A2A2A')
        setVar('--color-card-bg', theme.cardBg)
        setVar('--color-card-bg-hover', theme.cardHover)
        applyCursors('#1A1A1A')
    } else if (theme.isDark) {
        document.documentElement.classList.add('theme-dark')
        setVar('--color-bg', theme.bg)
        setVar('--color-bg-light', theme.bgLight)
        setVar('--color-fg', theme.fg)
        setVar('--color-fg-dark', theme.dark)
        setVar('--color-accent', theme.accent || theme.bgLight)
        setVar('--color-accent-hover', theme.accentHover || theme.cardHover)
        setVar('--color-player-bg', theme.playerBg || theme.cardBg)
        setVar('--color-card-bg', theme.cardBg)
        setVar('--color-card-bg-hover', theme.cardHover)
        applyCursors(theme.fg)
    } else {
        setVar('--color-bg', theme.bg)
        setVar('--color-bg-light', theme.bgLight)
        setVar('--color-fg', theme.fg)
        setVar('--color-fg-dark', theme.dark)
        setVar('--color-accent', theme.dark)
        setVar('--color-accent-hover', theme.darkHover)
        setVar('--color-player-bg', theme.dark)
        setVar('--color-card-bg', theme.cardBg)
        setVar('--color-card-bg-hover', theme.cardHover)
        applyCursors(theme.dark)
    }

    try {
        localStorage.setItem('theme', theme.name)
    } catch {
        // ignore
    }

    const visited = getVisitedThemes()
    let justUnlockedEaster = false

    if (!isNewsprint) {
        const wasUnlocked = areEasterThemesUnlocked(visited)
        visited.add(theme.name)
        saveVisitedThemes(visited)
        const nowUnlocked = areEasterThemesUnlocked(visited)
        if (nowUnlocked) {
            try {
                localStorage.setItem('easter_themes_unlocked', '1')
            } catch {
                // ignore
            }
        }
        justUnlockedEaster = !wasUnlocked && nowUnlocked
    }

    window.dispatchEvent(
        new CustomEvent(THEME_CHANGE_EVENT, { detail: { name: theme.name } })
    )

    return { justUnlockedEaster, visited }
}

export function restoreSavedTheme(): void {
    const saved = getActiveThemeName()
    const match = ALL_THEMES.find((t) => t.name === saved)
    if (match) applyTheme(match)
}

// saves the applied theme so the script in index.html can paint it before the app loads
export function keepThemeSnapshot(): void {
    const root = document.documentElement

    const save = () => {
        try {
            localStorage.setItem('theme-snapshot', JSON.stringify({
                style: root.getAttribute('style') ?? '',
                classes: Array.from(root.classList).filter((c) => c.startsWith('theme-')),
            }))
        } catch {
            // storage blocked: the theme still works, it just flashes on load
        }
    }

    save()
    new MutationObserver(save).observe(root, { attributes: true, attributeFilter: ['style', 'class'] })
}
