// Canvas drawing primitives, background pattern cache, and image/font loaders

import type { AspectRatio, ThemeColors } from './types'

const IMAGE_FETCH_TIMEOUT_MS = 4000
const FONT_WAIT_TIMEOUT_MS = 1200

export function hexToRgba(hex: string, alpha: number): string {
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

export function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
    if (ctx.measureText(text).width <= maxWidth) return text
    let trimmed = text
    while (trimmed.length > 0 && ctx.measureText(trimmed + '…').width > maxWidth) {
        trimmed = trimmed.slice(0, -1)
    }
    return trimmed + '…'
}

export function wrapText(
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

export async function loadBestCorsImage(url: string | null): Promise<HTMLImageElement | null> {
    if (!url) return null
    const bestUrl = getBestMobileArtUrl(url)
    if (bestUrl !== url) {
        const img = await fetchSingleCorsImage(bestUrl)
        if (img) return img
    }
    return fetchSingleCorsImage(url)
}

export function waitForFontsBriefly(): Promise<void> {
    if (!document.fonts?.ready) return Promise.resolve()
    return new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, FONT_WAIT_TIMEOUT_MS)
        document.fonts.ready
            .then(() => resolve())
            .catch(() => resolve())
            .finally(() => clearTimeout(timer))
    })
}

// Draws either a hard-edged Newsprint box with offset shadow or a rounded filled box
export function drawThemedBox(
    ctx: CanvasRenderingContext2D,
    theme: ThemeColors,
    x: number,
    y: number,
    w: number,
    h: number,
    radius: number,
    fill: string,
    shadowOffset = 6,
    lineWidth = 2
) {
    if (theme.isNewsprint) {
        ctx.fillStyle = '#1A1A1A'
        ctx.fillRect(x + shadowOffset, y + shadowOffset, w, h)
        ctx.fillStyle = fill
        ctx.fillRect(x, y, w, h)
        ctx.strokeStyle = '#1A1A1A'
        ctx.lineWidth = lineWidth
        ctx.strokeRect(x, y, w, h)
    } else {
        roundRectPath(ctx, x, y, w, h, radius)
        ctx.fillStyle = fill
        ctx.fill()
    }
}

export function drawAlbumArt(
    ctx: CanvasRenderingContext2D,
    theme: ThemeColors,
    albumImg: HTMLImageElement | null,
    x: number,
    y: number,
    size: number,
    radius: number,
    glyphScale: number,
    borderWidth = 2
) {
    ctx.save()
    roundRectPath(ctx, x, y, size, size, radius)
    ctx.clip()
    if (albumImg) {
        drawCoverImage(ctx, albumImg, x, y, size, size)
    } else {
        ctx.fillStyle = hexToRgba(theme.playerText, 0.14)
        ctx.fillRect(x, y, size, size)
        drawMusicNoteGlyph(
            ctx,
            x + size / 2,
            y + size / 2,
            size * glyphScale,
            hexToRgba(theme.playerText, 0.65)
        )
    }
    ctx.restore()

    if (theme.isNewsprint) {
        ctx.strokeStyle = '#1A1A1A'
        ctx.lineWidth = borderWidth
        ctx.strokeRect(x, y, size, size)
    }
}

export function drawSoundwave(
    ctx: CanvasRenderingContext2D,
    theme: ThemeColors,
    startX: number,
    centerY: number,
    barHeights: number[],
    barW: number,
    barGap: number,
    alpha: number
) {
    ctx.fillStyle = hexToRgba(theme.playerText, alpha)
    for (let i = 0; i < barHeights.length; i++) {
        const bh = barHeights[i]
        roundRectPath(
            ctx,
            startX + i * (barW + barGap),
            centerY - bh / 2,
            barW,
            bh,
            theme.isNewsprint ? 0 : barW / 2
        )
        ctx.fill()
    }
}

export function drawCardHeaderRow(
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
    drawThemedBox(ctx, theme, x, y, pillW, pillH, theme.isNewsprint ? 0 : pillH / 2, theme.accent, 4, 2)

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

export function drawBackground(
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

export function drawCardSurface(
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
        drawThemedBox(ctx, theme, x, y, w, h, 0, theme.cardBg, 12, 3)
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

export function drawCardSparkles(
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
