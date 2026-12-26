// Renders a fast, crisp, theme-aware JPEG keepsake card for a dedication.
// Uses native Instagram/social dimensions (1080px wide), cached pattern tiles,
// layered soft shadows (no slow mobile shadowBlur), and JPEG 0.94 so phones
// render and encode in tens of milliseconds instead of seconds.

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

interface ThemeColors {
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
const DIMENSIONS: Record<AspectRatio, { width: number; height: number }> = {
    '1:1': { width: 1080, height: 1080 },
    '9:16': { width: 1080, height: 1920 },
}

const JPEG_QUALITY = 0.94
const IMAGE_FETCH_TIMEOUT_MS = 4000
const FONT_WAIT_TIMEOUT_MS = 1200

export function getExportDimensions(ratio: AspectRatio) {
    return DIMENSIONS[ratio]
}

export function isInAppBrowser(): boolean {
    if (typeof navigator === 'undefined') return false
    const ua = navigator.userAgent || ''
    return /Instagram|FBAN|FBAV|FB_IAB|Snapchat|Line\/|MicroMessenger|Twitter|LinkedInApp|TikTok|BytedanceWebview/i.test(ua)
}

function readActiveTheme(): ThemeColors {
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

function hexToRgba(hex: string, alpha: number): string {
    const clean = hex.replace('#', '').trim()
    if (clean.length === 3) {
        const r = parseInt(clean[0] + clean[0], 16)
        const g = parseInt(clean[1] + clean[1], 16)
        const b = parseInt(clean[2] + clean[2], 16)
        return `rgba(${r}, ${g}, ${b}, ${alpha})`
    }
    if (clean.length === 6) {
        const r = parseInt(clean.slice(0, 2), 16)
        const g = parseInt(clean.slice(2, 4), 16)
        const b = parseInt(clean.slice(4, 6), 16)
        return `rgba(${r}, ${g}, ${b}, ${alpha})`
    }
    return `rgba(255, 255, 255, ${alpha})`
}

function roundRectPath(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
) {
    const radius = Math.min(r, w / 2, h / 2)
    ctx.beginPath()
    if (radius <= 0) {
        ctx.rect(x, y, w, h)
        ctx.closePath()
        return
    }
    ctx.moveTo(x + radius, y)
    ctx.arcTo(x + w, y, x + w, y + h, radius)
    ctx.arcTo(x + w, y + h, x, y + h, radius)
    ctx.arcTo(x, y + h, x, y, radius)
    ctx.arcTo(x, y, x + w, y, radius)
    ctx.closePath()
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
    if (ctx.measureText(text).width <= maxWidth) return text
    let trimmed = text
    while (trimmed.length > 0 && ctx.measureText(trimmed + '…').width > maxWidth) {
        trimmed = trimmed.slice(0, -1)
    }
    return trimmed + '…'
}

function wrapText(
    ctx: CanvasRenderingContext2D,
    text: string,
    maxWidth: number,
    maxLines = 5
): string[] {
    const lines: string[] = []
    const paragraphs = text.split('\n')

    for (const paragraph of paragraphs) {
        const words = paragraph.split(/\s+/).filter(Boolean)
        if (words.length === 0) continue

        let currentLine = ''
        for (const word of words) {
            const candidate = currentLine ? `${currentLine} ${word}` : word
            if (ctx.measureText(candidate).width <= maxWidth) {
                currentLine = candidate
            } else if (currentLine) {
                lines.push(currentLine)
                if (ctx.measureText(word).width > maxWidth) {
                    let chunk = ''
                    for (const ch of word) {
                        if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
                            lines.push(chunk)
                            chunk = ch
                        } else {
                            chunk += ch
                        }
                    }
                    currentLine = chunk
                } else {
                    currentLine = word
                }
            } else {
                let chunk = ''
                for (const ch of word) {
                    if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
                        lines.push(chunk)
                        chunk = ch
                    } else {
                        chunk += ch
                    }
                }
                currentLine = chunk
            }
        }
        if (currentLine) lines.push(currentLine)
    }

    if (lines.length <= maxLines) return lines
    const clipped = lines.slice(0, maxLines)
    clipped[maxLines - 1] = truncateText(ctx, clipped[maxLines - 1], maxWidth)
    return clipped
}

function drawSparkle(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    outerR: number,
    color: string
) {
    const innerR = outerR * 0.28
    ctx.save()
    ctx.fillStyle = color
    ctx.beginPath()
    for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI) / 4 - Math.PI / 2
        const r = i % 2 === 0 ? outerR : innerR
        const x = cx + Math.cos(angle) * r
        const y = cy + Math.sin(angle) * r
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
    }
    ctx.closePath()
    ctx.fill()
    ctx.restore()
}

function drawMusicNoteGlyph(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    size: number,
    color: string
) {
    ctx.save()
    ctx.fillStyle = color
    ctx.strokeStyle = color
    ctx.lineWidth = Math.max(2, size * 0.1)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    ctx.beginPath()
    ctx.ellipse(cx - size * 0.12, cy + size * 0.28, size * 0.22, size * 0.16, -0.35, 0, Math.PI * 2)
    ctx.fill()

    ctx.beginPath()
    ctx.moveTo(cx + size * 0.06, cy + size * 0.24)
    ctx.lineTo(cx + size * 0.06, cy - size * 0.34)
    ctx.quadraticCurveTo(cx + size * 0.36, cy - size * 0.28, cx + size * 0.32, cy - size * 0.02)
    ctx.stroke()

    ctx.restore()
}

function getBestMobileArtUrl(url: string): string {
    // Spotify CDN: upgrade tiny 64px or 300px to crisp 640px (fast ~120–200KB download)
    if (url.includes('scdn.co/image/') || url.includes('spotifycdn.com/image/')) {
        return url
            .replace('ab67616d00001e02', 'ab67616d0000b273')
            .replace('ab67616d00004851', 'ab67616d0000b273')
    }
    // iTunes artwork: cap at 600x600 (matches max rendered box without fetching huge 1200px files)
    if (url.includes('mzstatic.com/image/')) {
        return url.replace(/\/\d+x\d+bb\./, '/600x600bb.')
    }
    return url
}

function drawCoverImage(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    x: number,
    y: number,
    w: number,
    h: number
) {
    const imgAspect = img.width / img.height
    const boxAspect = w / h
    let sx = 0
    let sy = 0
    let sw = img.width
    let sh = img.height
    if (imgAspect > boxAspect) {
        sw = img.height * boxAspect
        sx = (img.width - sw) / 2
    } else if (imgAspect < boxAspect) {
        sh = img.width / boxAspect
        sy = (img.height - sh) / 2
    }
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h)
}

// Cache only successfully decoded images (never permanently cache transient mobile failures)
const imageCache = new Map<string, HTMLImageElement>()

async function fetchSingleCorsImage(url: string): Promise<HTMLImageElement | null> {
    const cached = imageCache.get(url)
    if (cached) return cached

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), IMAGE_FETCH_TIMEOUT_MS)

    try {
        const response = await fetch(url, { mode: 'cors', signal: controller.signal })
        if (!response.ok) return null
        const blob = await response.blob()
        const objectUrl = URL.createObjectURL(blob)

        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image()
            el.onload = () => resolve(el)
            el.onerror = () => reject(new Error('Image decode failed'))
            el.src = objectUrl
        })

        imageCache.set(url, img)
        return img
    } catch {
        return null
    } finally {
        clearTimeout(timer)
    }
}

async function loadBestCorsImage(url: string | null): Promise<HTMLImageElement | null> {
    if (!url) return null
    const bestUrl = getBestMobileArtUrl(url)
    if (bestUrl !== url) {
        const img = await fetchSingleCorsImage(bestUrl)
        if (img) return img
    }
    return fetchSingleCorsImage(url)
}

function waitForFontsBriefly(): Promise<void> {
    if (!document.fonts?.ready) return Promise.resolve()
    return new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, FONT_WAIT_TIMEOUT_MS)
        document.fonts.ready
            .then(() => resolve())
            .catch(() => resolve())
            .finally(() => clearTimeout(timer))
    })
}

function drawCardHeaderRow(
    ctx: CanvasRenderingContext2D,
    theme: ThemeColors,
    recipientName: string,
    dateStr: string,
    x: number,
    y: number,
    innerW: number,
    pillH: number
) {
    const pillLabel = `To: ${recipientName || 'someone'}`
    ctx.font = `700 36px "BricolageGrotesque", system-ui, sans-serif`
    const maxPillW = innerW - 240
    const pillPadX = 32
    const displayPillText = truncateText(ctx, pillLabel, maxPillW - pillPadX * 2)
    const pillW = Math.min(maxPillW, ctx.measureText(displayPillText).width + pillPadX * 2)

    ctx.save()
    roundRectPath(ctx, x, y, pillW, pillH, theme.isNewsprint ? 0 : pillH / 2)
    if (theme.isNewsprint) {
        ctx.fillStyle = '#1A1A1A'
        ctx.fillRect(x + 4, y + 4, pillW, pillH)
        ctx.fillStyle = theme.accent
        ctx.fillRect(x, y, pillW, pillH)
        ctx.strokeStyle = '#1A1A1A'
        ctx.lineWidth = 2
        ctx.strokeRect(x, y, pillW, pillH)
    } else {
        ctx.fillStyle = theme.accent
        ctx.fill()
    }

    ctx.fillStyle = theme.badgeText
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    ctx.fillText(displayPillText, x + pillPadX, y + pillH / 2 + 1)

    ctx.font = `600 32px "BricolageGrotesque", system-ui, sans-serif`
    ctx.fillStyle = hexToRgba(theme.fgDark, 0.62)
    ctx.textAlign = 'right'
    ctx.fillText(dateStr, x + innerW, y + pillH / 2 + 1)
    ctx.restore()
}

// Fast 1-draw-call repeating halftone pattern (replaces ~2,800 individual arc/fill calls)
const dotPatternTiles = new Map<string, HTMLCanvasElement>()

function getDotPattern(ctx: CanvasRenderingContext2D, isNewsprint: boolean): CanvasPattern | null {
    const key = isNewsprint ? 'news' : 'reg'
    let tile = dotPatternTiles.get(key)
    if (!tile) {
        tile = document.createElement('canvas')
        tile.width = 38
        tile.height = 38
        const tctx = tile.getContext('2d')
        if (tctx) {
            tctx.fillStyle = isNewsprint ? 'rgba(26, 26, 26, 0.10)' : 'rgba(255, 241, 228, 0.14)'
            tctx.beginPath()
            tctx.arc(9, 9, 2, 0, Math.PI * 2)
            tctx.fill()

            tctx.fillStyle = isNewsprint ? 'rgba(26, 26, 26, 0.06)' : 'rgba(255, 241, 228, 0.08)'
            tctx.beginPath()
            tctx.arc(28, 28, 1.3, 0, Math.PI * 2)
            tctx.fill()
        }
        dotPatternTiles.set(key, tile)
    }
    return ctx.createPattern(tile, 'repeat')
}

function drawBackground(
    ctx: CanvasRenderingContext2D,
    theme: ThemeColors,
    W: number,
    H: number
) {
    ctx.fillStyle = theme.bg
    ctx.fillRect(0, 0, W, H)

    if (!theme.isNewsprint) {
        const grad = ctx.createRadialGradient(W / 2, H / 2, W * 0.08, W / 2, H / 2, Math.max(W, H) * 0.62)
        grad.addColorStop(0, hexToRgba(theme.bgLight, 0.55))
        grad.addColorStop(1, hexToRgba(theme.bg, 0))
        ctx.fillStyle = grad
        ctx.fillRect(0, 0, W, H)
    }

    const pattern = getDotPattern(ctx, theme.isNewsprint)
    if (pattern) {
        ctx.fillStyle = pattern
        ctx.fillRect(0, 0, W, H)
    }

    // Subtle editorial outer frame on Newsprint
    if (theme.isNewsprint) {
        const inset = 42
        ctx.strokeStyle = 'rgba(26, 26, 26, 0.35)'
        ctx.lineWidth = 2
        ctx.strokeRect(inset, inset, W - inset * 2, H - inset * 2)
        ctx.strokeStyle = 'rgba(26, 26, 26, 0.15)'
        ctx.lineWidth = 1
        ctx.strokeRect(inset + 10, inset + 10, W - (inset + 10) * 2, H - (inset + 10) * 2)
    }
}

function drawCardSurface(
    ctx: CanvasRenderingContext2D,
    theme: ThemeColors,
    x: number,
    y: number,
    w: number,
    h: number,
    radius: number
) {
    ctx.save()
    if (theme.isNewsprint) {
        ctx.fillStyle = '#1A1A1A'
        ctx.fillRect(x + 12, y + 12, w, h)
        ctx.fillStyle = theme.cardBg
        ctx.fillRect(x, y, w, h)
        ctx.strokeStyle = '#1A1A1A'
        ctx.lineWidth = 3
        ctx.strokeRect(x, y, w, h)
    } else {
        // Layered translucent soft shadow — avoids expensive mobile software shadowBlur
        const layers = [
            { spread: 26, oy: 24, alpha: 0.025 },
            { spread: 18, oy: 18, alpha: 0.032 },
            { spread: 11, oy: 12, alpha: 0.04 },
            { spread: 5, oy: 7, alpha: 0.045 },
            { spread: 1, oy: 3, alpha: 0.05 },
        ]
        for (const l of layers) {
            roundRectPath(
                ctx,
                x - l.spread,
                y - l.spread * 0.4 + l.oy,
                w + l.spread * 2,
                h + l.spread * 1.4,
                radius + l.spread
            )
            ctx.fillStyle = `rgba(0, 0, 0, ${l.alpha})`
            ctx.fill()
        }
        roundRectPath(ctx, x, y, w, h, radius)
        ctx.fillStyle = theme.cardBg
        ctx.fill()

        if (theme.isDark) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)'
            ctx.lineWidth = 2
            ctx.stroke()
        }
    }
    ctx.restore()
}

function drawCardSparkles(
    ctx: CanvasRenderingContext2D,
    theme: ThemeColors,
    ratio: AspectRatio,
    W: number,
    H: number,
    cardX: number,
    cardY: number,
    cardW: number,
    cardH: number
) {
    if (theme.isNewsprint) return

    const sparkColor = hexToRgba(theme.fg, 0.45)
    const softSpark = hexToRgba(theme.fg, 0.28)
    drawSparkle(ctx, cardX - 24, cardY - 26, 18, sparkColor)
    drawSparkle(ctx, cardX + 24, cardY - 56, 10, softSpark)
    drawSparkle(ctx, cardX + cardW + 22, cardY + cardH + 22, 16, sparkColor)
    drawSparkle(ctx, cardX + cardW - 18, cardY + cardH + 54, 9, softSpark)

    if (ratio !== '1:1') {
        drawSparkle(ctx, cardX + cardW - 34, cardY - 40, 13, softSpark)
        drawSparkle(ctx, cardX + 34, cardY + cardH + 42, 12, softSpark)
    }

    ctx.fillStyle = hexToRgba(theme.fg, 0.26)
    const dots =
        ratio === '9:16'
            ? [
                  [118, 220, 6],
                  [W - 128, 280, 5],
                  [138, H - 220, 5],
                  [W - 126, H - 190, 7],
              ]
            : [
                  [104, 128, 5],
                  [W - 108, 148, 4],
                  [116, H - 120, 4],
                  [W - 106, H - 110, 5],
              ]
    for (const [dx, dy, dr] of dots) {
        ctx.beginPath()
        ctx.arc(dx, dy, dr, 0, Math.PI * 2)
        ctx.fill()
    }
}

export async function renderDedicationCardCanvas(
    canvas: HTMLCanvasElement,
    data: ExportCardData,
    ratio: AspectRatio,
    options: ExportOptions = {}
): Promise<void> {
    const showMessage = options.showMessage !== false
    const { width: W, height: H } = DIMENSIONS[ratio]

    canvas.width = W
    canvas.height = H

    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return

    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'

    // Load fonts and album art in parallel with timeouts so mobile never stalls
    const [, albumImg] = await Promise.all([
        waitForFontsBriefly(),
        loadBestCorsImage(data.albumArt),
    ])

    const theme = readActiveTheme()
    const cleanMessage = showMessage ? (data.message?.trim() || '') : ''

    drawBackground(ctx, theme, W, H)

    // ─── Top Brand Header (both formats; 9:16 respects Instagram Story top safe zone) ───
    const headerFontSize = ratio === '9:16' ? 116 : 96
    const headerCenterY = ratio === '9:16' ? 292 : 138

    ctx.save()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `italic 600 ${headerFontSize}px "SourceSerif4", Georgia, serif`
    ctx.fillStyle = theme.isNewsprint ? theme.fgDark : hexToRgba(theme.fg, 0.97)
    ctx.fillText('songs left for me', W / 2, headerCenterY)
    ctx.restore()

    // ─── Footer Link (both formats; 9:16 respects Instagram Story bottom safe zone) ───
    const footerY = ratio === '9:16' ? H - 230 : H - 82

    // Safe vertical window between top header and bottom footer
    const windowTop = ratio === '9:16' ? 372 : 210
    const windowBottom = footerY - (ratio === '9:16' ? 58 : 64)
    const windowCenterY = (windowTop + windowBottom) / 2

    if (ratio === '9:16') {
        // ─── 9:16 Instagram Story Layout (safe-zone padded, equal art padding on top/left/right) ───
        const maxCardH = windowBottom - windowTop
        const cardPadX = 48
        const cardPadTop = 46
        const cardPadBottom = 44
        const cardRadius = theme.isNewsprint ? 0 : 48

        const pillH = 68
        const gapAfterHeader = 32

        const msgFontSize = 39
        const msgLineHeight = Math.round(msgFontSize * 1.4)
        ctx.font = `500 ${msgFontSize}px "BricolageGrotesque", system-ui, sans-serif`

        // Equal padding around top, left, and right of the album art
        const songBoxPad = 34
        const songBoxPadX = songBoxPad
        const songBoxPadTop = songBoxPad
        const songBoxPadBottom = 32
        const songBoxRadius = theme.isNewsprint ? 0 : 34
        const artRadius = theme.isNewsprint ? 0 : 22

        const gapAfterArt = 28
        const titleBlockH = 52
        const artistBlockH = 38
        const waveBlockH = 36

        const candidateWidths = [800, 760, 720, 680, 640]
        let cardW = candidateWidths[candidateWidths.length - 1]
        let innerW = cardW - cardPadX * 2
        let artSize = innerW - songBoxPad * 2
        let msgLines: string[] = []
        let songBoxH = 0
        let gapAfterSongBox = 0
        let cardH = 0

        for (const w of candidateWidths) {
            const testInnerW = w - cardPadX * 2
            const testArtSize = testInnerW - songBoxPad * 2
            const testMsgLines = cleanMessage ? wrapText(ctx, cleanMessage, testInnerW - 12, 5) : []
            const testSongBoxH =
                songBoxPadTop +
                testArtSize +
                gapAfterArt +
                titleBlockH +
                artistBlockH +
                waveBlockH +
                songBoxPadBottom
            const testGapAfterSong = testMsgLines.length > 0 ? 32 : 0
            const testCardH =
                cardPadTop +
                pillH +
                gapAfterHeader +
                testSongBoxH +
                testGapAfterSong +
                testMsgLines.length * msgLineHeight +
                cardPadBottom

            cardW = w
            innerW = testInnerW
            artSize = testArtSize
            msgLines = testMsgLines
            songBoxH = testSongBoxH
            gapAfterSongBox = testGapAfterSong
            cardH = testCardH

            if (testCardH <= maxCardH) break
        }

        const cardX = (W - cardW) / 2
        const cardY = windowCenterY - cardH / 2

        drawCardSparkles(ctx, theme, ratio, W, H, cardX, cardY, cardW, cardH)
        drawCardSurface(ctx, theme, cardX, cardY, cardW, cardH, cardRadius)

        // Header pill + date
        const headerRowY = cardY + cardPadTop
        drawCardHeaderRow(ctx, theme, data.recipientName, data.dateStr, cardX + cardPadX, headerRowY, innerW, pillH)

        // Accented song card background
        const songBoxX = cardX + cardPadX
        const songBoxY = headerRowY + pillH + gapAfterHeader

        ctx.save()
        if (theme.isNewsprint) {
            ctx.fillStyle = '#1A1A1A'
            ctx.fillRect(songBoxX + 6, songBoxY + 6, innerW, songBoxH)
            ctx.fillStyle = theme.accent
            ctx.fillRect(songBoxX, songBoxY, innerW, songBoxH)
            ctx.strokeStyle = '#1A1A1A'
            ctx.lineWidth = 2.5
            ctx.strokeRect(songBoxX, songBoxY, innerW, songBoxH)
        } else {
            roundRectPath(ctx, songBoxX, songBoxY, innerW, songBoxH, songBoxRadius)
            ctx.fillStyle = theme.accent
            ctx.fill()
        }
        ctx.restore()

        // Big centered album art inside song card
        const artX = (W - artSize) / 2
        const artY = songBoxY + songBoxPadTop

        ctx.save()
        roundRectPath(ctx, artX, artY, artSize, artSize, artRadius)
        ctx.clip()
        if (albumImg) {
            drawCoverImage(ctx, albumImg, artX, artY, artSize, artSize)
        } else {
            ctx.fillStyle = hexToRgba(theme.playerText, 0.14)
            ctx.fillRect(artX, artY, artSize, artSize)
            drawMusicNoteGlyph(ctx, artX + artSize / 2, artY + artSize / 2, artSize * 0.34, hexToRgba(theme.playerText, 0.65))
        }
        ctx.restore()

        if (theme.isNewsprint) {
            ctx.strokeStyle = '#1A1A1A'
            ctx.lineWidth = 2.5
            ctx.strokeRect(artX, artY, artSize, artSize)
        }

        // Song details directly below album art
        let cursorY = artY + artSize + gapAfterArt
        const songTextMaxW = innerW - songBoxPadX * 2
        ctx.save()
        ctx.textAlign = 'center'
        ctx.textBaseline = 'top'

        ctx.font = `700 44px "BricolageGrotesque", system-ui, sans-serif`
        ctx.fillStyle = theme.playerText
        ctx.fillText(truncateText(ctx, data.trackName || 'Untitled track', songTextMaxW), W / 2, cursorY)
        cursorY += titleBlockH

        ctx.font = `500 31px "BricolageGrotesque", system-ui, sans-serif`
        ctx.fillStyle = hexToRgba(theme.playerText, 0.74)
        ctx.fillText(truncateText(ctx, data.artistName || 'Spotify track', songTextMaxW), W / 2, cursorY)
        cursorY += artistBlockH

        // Centered minimal soundwave bars
        const barHeights = [14, 28, 18, 34, 22, 30, 14]
        const barW = 7
        const barGap = 8
        const totalWaveW = barHeights.length * barW + (barHeights.length - 1) * barGap
        const waveStartX = (W - totalWaveW) / 2
        const waveCenterY = cursorY + waveBlockH / 2 + 2
        ctx.fillStyle = hexToRgba(theme.playerText, 0.82)
        for (let i = 0; i < barHeights.length; i++) {
            const bh = barHeights[i]
            roundRectPath(
                ctx,
                waveStartX + i * (barW + barGap),
                waveCenterY - bh / 2,
                barW,
                bh,
                theme.isNewsprint ? 0 : barW / 2
            )
            ctx.fill()
        }
        ctx.restore()

        // Optional message below song card
        if (msgLines.length > 0) {
            ctx.save()
            ctx.font = `500 ${msgFontSize}px "BricolageGrotesque", system-ui, sans-serif`
            ctx.fillStyle = hexToRgba(theme.fgDark, 0.92)
            ctx.textAlign = 'center'
            ctx.textBaseline = 'top'
            const msgStartY = songBoxY + songBoxH + gapAfterSongBox
            msgLines.forEach((line, i) => {
                ctx.fillText(line, W / 2, msgStartY + i * msgLineHeight)
            })
            ctx.restore()
        }
    } else {
        // ─── 1:1 Card Layout (classic horizontal player card) ───
        const cardMarginX = 92
        const cardW = W - cardMarginX * 2
        const cardPadX = 56
        const cardPadTop = 50
        const cardPadBottom = 50
        const innerW = cardW - cardPadX * 2
        const cardRadius = theme.isNewsprint ? 0 : 48

        const pillH = 68
        const gapAfterHeader = 36

        const playerH = 184
        const playerPad = 24
        const playerRadius = theme.isNewsprint ? 0 : 30
        const artSize = playerH - playerPad * 2
        const artRadius = theme.isNewsprint ? 0 : 20

        const msgFontSize = 38
        const msgLineHeight = Math.round(msgFontSize * 1.42)
        ctx.font = `500 ${msgFontSize}px "BricolageGrotesque", system-ui, sans-serif`
        const msgLines = cleanMessage ? wrapText(ctx, cleanMessage, innerW, 5) : []
        const gapAfterPlayer = msgLines.length > 0 ? 36 : 0
        const msgHeight = msgLines.length * msgLineHeight

        const cardH = cardPadTop + pillH + gapAfterHeader + playerH + gapAfterPlayer + msgHeight + cardPadBottom
        const cardX = (W - cardW) / 2
        const cardY = windowCenterY - cardH / 2

        drawCardSparkles(ctx, theme, ratio, W, H, cardX, cardY, cardW, cardH)
        drawCardSurface(ctx, theme, cardX, cardY, cardW, cardH, cardRadius)

        // Header row: "To: name" pill + Date
        const headerRowY = cardY + cardPadTop
        drawCardHeaderRow(ctx, theme, data.recipientName, data.dateStr, cardX + cardPadX, headerRowY, innerW, pillH)

        // Horizontal Song Player Bar
        const playerX = cardX + cardPadX
        const playerY = headerRowY + pillH + gapAfterHeader

        ctx.save()
        if (theme.isNewsprint) {
            ctx.fillStyle = '#1A1A1A'
            ctx.fillRect(playerX + 6, playerY + 6, innerW, playerH)
            ctx.fillStyle = theme.accent
            ctx.fillRect(playerX, playerY, innerW, playerH)
            ctx.strokeStyle = '#1A1A1A'
            ctx.lineWidth = 2
            ctx.strokeRect(playerX, playerY, innerW, playerH)
        } else {
            roundRectPath(ctx, playerX, playerY, innerW, playerH, playerRadius)
            ctx.fillStyle = theme.accent
            ctx.fill()
        }
        ctx.restore()

        // Album art
        const artX = playerX + playerPad
        const artY = playerY + playerPad

        ctx.save()
        roundRectPath(ctx, artX, artY, artSize, artSize, artRadius)
        ctx.clip()
        if (albumImg) {
            drawCoverImage(ctx, albumImg, artX, artY, artSize, artSize)
        } else {
            ctx.fillStyle = hexToRgba(theme.playerText, 0.14)
            ctx.fillRect(artX, artY, artSize, artSize)
            drawMusicNoteGlyph(ctx, artX + artSize / 2, artY + artSize / 2, artSize * 0.44, hexToRgba(theme.playerText, 0.65))
        }
        ctx.restore()

        if (theme.isNewsprint) {
            ctx.strokeStyle = '#1A1A1A'
            ctx.lineWidth = 2
            ctx.strokeRect(artX, artY, artSize, artSize)
        }

        // Track info + decorative mini soundwave bars
        const textX = artX + artSize + 28
        const waveW = 58
        const textMaxW = playerX + innerW - playerPad - waveW - 22 - textX
        const centerY = playerY + playerH / 2

        ctx.save()
        ctx.textAlign = 'left'
        ctx.textBaseline = 'alphabetic'

        ctx.font = `700 36px "BricolageGrotesque", system-ui, sans-serif`
        ctx.fillStyle = theme.playerText
        ctx.fillText(truncateText(ctx, data.trackName || 'Untitled track', textMaxW), textX, centerY - 6)

        ctx.font = `500 27px "BricolageGrotesque", system-ui, sans-serif`
        ctx.fillStyle = hexToRgba(theme.playerText, 0.72)
        ctx.fillText(truncateText(ctx, data.artistName || 'Spotify track', textMaxW), textX, centerY + 32)

        const barHeights = [20, 40, 28, 48, 22]
        const barW = 7
        const barGap = 6
        const waveStartX = playerX + innerW - playerPad - waveW
        ctx.fillStyle = hexToRgba(theme.playerText, 0.78)
        for (let i = 0; i < barHeights.length; i++) {
            const bh = barHeights[i]
            roundRectPath(
                ctx,
                waveStartX + i * (barW + barGap),
                centerY - bh / 2,
                barW,
                bh,
                theme.isNewsprint ? 0 : barW / 2
            )
            ctx.fill()
        }
        ctx.restore()

        // Optional Dedication Message
        if (msgLines.length > 0) {
            ctx.save()
            ctx.font = `500 ${msgFontSize}px "BricolageGrotesque", system-ui, sans-serif`
            ctx.fillStyle = hexToRgba(theme.fgDark, 0.92)
            ctx.textAlign = 'left'
            ctx.textBaseline = 'top'
            const msgStartY = playerY + playerH + gapAfterPlayer
            msgLines.forEach((line, i) => {
                ctx.fillText(line, cardX + cardPadX, msgStartY + i * msgLineHeight)
            })
            ctx.restore()
        }
    }

    // ─── Bottom Website Link (both formats) ───
    ctx.save()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `700 ${ratio === '9:16' ? 46 : 40}px "BricolageGrotesque", system-ui, sans-serif`
    ctx.fillStyle = theme.isNewsprint ? hexToRgba(theme.fgDark, 0.72) : hexToRgba(theme.fg, 0.88)
    ctx.fillText('songsleftfor.me', W / 2, footerY)
    ctx.restore()
}

function buildCardFilename(data: ExportCardData, ratio: AspectRatio): string {
    const slug = (data.recipientName || 'someone')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 24) || 'dedication'

    const ratioSlug = ratio === '1:1' ? 'square' : 'story'
    return `songsleftfor-me-${slug}-${ratioSlug}.jpg`
}

function dataUrlToBlob(dataUrl: string): Blob {
    const [meta, base64] = dataUrl.split(',')
    const mimeMatch = meta.match(/:(.*?);/)
    const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg'
    const binary = atob(base64)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i)
    }
    return new Blob([bytes], { type: mime })
}

function canvasToBlobFast(canvas: HTMLCanvasElement): Promise<Blob> {
    return new Promise<Blob>((resolve, reject) => {
        try {
            canvas.toBlob(
                (blob) => {
                    if (blob) {
                        resolve(blob)
                        return
                    }
                    // Rare fallback for older Safari/WebKit returning null
                    try {
                        resolve(dataUrlToBlob(canvas.toDataURL('image/jpeg', JPEG_QUALITY)))
                    } catch (err) {
                        reject(err)
                    }
                },
                'image/jpeg',
                JPEG_QUALITY
            )
        } catch (err) {
            reject(err)
        }
    })
}

export async function buildDedicationCardAsset(
    data: ExportCardData,
    ratio: AspectRatio,
    options: ExportOptions = {}
): Promise<CardAsset> {
    const canvas = document.createElement('canvas')
    await renderDedicationCardCanvas(canvas, data, ratio, options)
    const blob = await canvasToBlobFast(canvas)
    const filename = buildCardFilename(data, ratio)
    const file = new File([blob], filename, { type: 'image/jpeg' })
    const objectUrl = URL.createObjectURL(blob)
    return { file, blob, objectUrl, filename }
}

export function triggerAssetDownload(asset: CardAsset): boolean {
    try {
        const link = document.createElement('a')
        link.href = asset.objectUrl
        link.download = asset.filename
        link.rel = 'noopener'
        link.style.display = 'none'
        document.body.appendChild(link)
        link.click()
        setTimeout(() => link.remove(), 100)
        return true
    } catch {
        return false
    }
}

// Keep a short safety window before revoking object URLs so iOS Safari finishes downloads
export function revokeAssetUrlLater(url: string, delayMs = 60000): void {
    setTimeout(() => {
        try {
            URL.revokeObjectURL(url)
        } catch {
            // ignore
        }
    }, delayMs)
}

export function canNativeShareFile(file: File): boolean {
    return (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
    )
}

// Must be called directly inside a click handler with a pre-built CardAsset
// so mobile browsers (Android Chrome / iOS Safari) keep the user gesture alive.
export async function shareCardAsset(
    asset: CardAsset,
    data: ExportCardData
): Promise<'shared' | 'cancelled' | 'unsupported' | 'failed'> {
    if (!canNativeShareFile(asset.file)) {
        return 'unsupported'
    }

    try {
        await navigator.share({
            files: [asset.file],
            title: `${data.trackName} — for ${data.recipientName}`,
            text: `a song left for ${data.recipientName} on songsleftfor.me`,
        })
        return 'shared'
    } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
            return 'cancelled'
        }
        // Retry with files-only payload for apps/browsers that reject extra text fields
        try {
            await navigator.share({ files: [asset.file] })
            return 'shared'
        } catch (retryErr) {
            if (retryErr instanceof DOMException && retryErr.name === 'AbortError') {
                return 'cancelled'
            }
            console.error('Native share failed:', retryErr)
            return 'failed'
        }
    }
}