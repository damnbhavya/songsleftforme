// Shared canvas types and theme color helpers for card export

export type AspectRatio = '1:1' | '9:16'

export interface ExportCardData {
    recipientName: string
    message: string | null
    dateStr: string
    trackName: string
    artistName: string
    albumArt: string | null
}

export interface ExportOptions {
    showMessage?: boolean
}

export interface CardAsset {
    file: File
    blob: Blob
    objectUrl: string
    filename: string
}

export interface ThemeColors {
    bg: string
    bgLight: string
    fg: string
    fgDark: string
    accent: string
    cardBg: string
    isNewsprint: boolean
    isDark: boolean
    playerText: string
    badgeText: string
}

// Exact native Instagram/social sizes — sharp without wasting mobile CPU/RAM
export const DIMENSIONS: Record<AspectRatio, { width: number; height: number }> = {
    '1:1': { width: 1080, height: 1080 },
    '9:16': { width: 1080, height: 1920 },
}

export function readActiveTheme(): ThemeColors {
    const styles = getComputedStyle(document.documentElement)
    const isNewsprint = document.documentElement.classList.contains('theme-newsprint')
    const isDark = document.documentElement.classList.contains('theme-dark')
    const get = (name: string, fallback: string) => styles.getPropertyValue(name).trim() || fallback

    if (isNewsprint) {
        return {
            bg: '#F5F0E6',
            bgLight: '#EDE8DC',
            fg: '#1A1A1A',
            fgDark: '#1A1A1A',
            accent: '#2A2A2A',
            cardBg: '#FFFDF8',
            isNewsprint: true,
            isDark: false,
            playerText: '#F5F0E6',
            badgeText: '#F5F0E6',
        }
    }

    const fg = get('--color-fg', '#FFDAE2')
    return {
        bg: get('--color-bg', '#FF3F6A'),
        bgLight: get('--color-bg-light', '#FF6B8A'),
        fg,
        fgDark: get('--color-fg-dark', '#B71036'),
        accent: get('--color-accent', '#B71036'),
        cardBg: get('--color-card-bg', '#FFDAE2'),
        isNewsprint: false,
        isDark,
        playerText: fg,
        badgeText: fg,
    }
}
