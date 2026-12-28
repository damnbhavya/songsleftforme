// Renders a fast, crisp, theme-aware JPEG keepsake card for a dedication.
// Uses native Instagram/social dimensions (1080px wide), cached pattern tiles,
// layered soft shadows (no slow mobile shadowBlur), and JPEG 0.94 so phones
// render and encode in tens of milliseconds instead of seconds.

import {
    drawAlbumArt,
    drawBackground,
    drawCardHeaderRow,
    drawCardSparkles,
    drawCardSurface,
    drawThemedBox,
    hexToRgba,
    loadBestCorsImage,
    truncateText,
    waitForFontsBriefly,
    wrapText,
} from './canvas'
import {
    DIMENSIONS,
    readActiveTheme,
    type AspectRatio,
    type CardAsset,
    type ExportCardData,
    type ExportOptions,
} from './types'

export type { AspectRatio, CardAsset, ExportCardData, ExportOptions }

const JPEG_QUALITY = 0.94

export function isInAppBrowser(): boolean {
    if (typeof navigator === 'undefined') return false
    const ua = navigator.userAgent || ''
    return /Instagram|FBAN|FBAV|FB_IAB|Snapchat|Line\/|MicroMessenger|Twitter|LinkedInApp|TikTok|BytedanceWebview/i.test(ua)
}

async function renderDedicationCardCanvas(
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

    let headerCenterY: number
    let footerY: number

    const trackTitle = data.trackName || 'Untitled track'
    const artistLabel = data.artistName || 'Spotify track'

    // Shared visual whitespace between the rendered glyphs and the card edges,
    // matching the 9:16 Story safe-zone proportions across both formats.
    const headerFontSize = ratio === '9:16' ? 116 : 96
    const headerFont = `italic 600 ${headerFontSize}px "SourceSerif4", Georgia, serif`
    const footerFontSize = ratio === '9:16' ? 46 : 40
    const footerFont = `700 ${footerFontSize}px "BricolageGrotesque", system-ui, sans-serif`

    ctx.textBaseline = 'middle'
    ctx.font = headerFont
    const headerMetrics = ctx.measureText('songs left for me')
    const headerDescent = headerMetrics.actualBoundingBoxDescent || headerFontSize * 0.31
    ctx.font = footerFont
    const footerMetrics = ctx.measureText('songsleftfor.me')
    const footerAscent = footerMetrics.actualBoundingBoxAscent || footerFontSize * 0.45

    const TITLE_VISUAL_GAP = 44
    // Extra breathing room below the card to clear the downward drop shadow / Newsprint offset
    const LINK_VISUAL_GAP = 64
    const headingGap = Math.round(headerDescent + TITLE_VISUAL_GAP)
    const footerGap = Math.round(footerAscent + LINK_VISUAL_GAP)

    if (ratio === '9:16') {
        // ─── 9:16 Instagram Story Layout (safe-zone padded, equal art padding on top/left/right) ───
        const minHeaderY = 292
        const maxFooterY = H - 230
        const windowTop = minHeaderY + headingGap
        const windowBottom = maxFooterY - footerGap
        const windowCenterY = (windowTop + windowBottom) / 2
        const maxCardH = windowBottom - windowTop
        const cardPadX = 48
        const cardPadTop = 46
        const cardPadBottom = 44
        const cardRadius = theme.isNewsprint ? 0 : 48

        const pillH = 78
        const gapAfterHeader = 32

        const msgFontSize = 39
        const msgLineHeight = Math.round(msgFontSize * 1.4)

        const songBoxPad = 34
        const songBoxPadBottom = 34
        const songBoxRadius = theme.isNewsprint ? 0 : 34
        const artRadius = theme.isNewsprint ? 0 : 22

        const gapAfterArt = 28
        const titleFont = `700 52px "BricolageGrotesque", system-ui, sans-serif`
        const titleLineH = 60
        const titleToArtistGap = 8
        const artistBlockH = 44

        const candidateWidths = [800, 760, 720, 680, 640]
        let cardW = candidateWidths[candidateWidths.length - 1]
        let innerW = cardW - cardPadX * 2
        let artSize = innerW - songBoxPad * 2
        let titleLines: string[] = []
        let msgLines: string[] = []
        let songBoxH = 0
        let gapAfterSongBox = 0
        let cardH = 0

        for (const w of candidateWidths) {
            const testInnerW = w - cardPadX * 2
            const testArtSize = testInnerW - songBoxPad * 2
            ctx.font = titleFont
            const testTitleLines = wrapText(ctx, trackTitle, testArtSize, 4)
            const testTitleBlockH = testTitleLines.length * titleLineH + titleToArtistGap
            ctx.font = `500 ${msgFontSize}px "BricolageGrotesque", system-ui, sans-serif`
            const testMsgLines = cleanMessage ? wrapText(ctx, cleanMessage, testInnerW - 12, 5) : []
            const testSongBoxH =
                songBoxPad +
                testArtSize +
                gapAfterArt +
                testTitleBlockH +
                artistBlockH +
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
            titleLines = testTitleLines
            msgLines = testMsgLines
            songBoxH = testSongBoxH
            gapAfterSongBox = testGapAfterSong
            cardH = testCardH

            if (testCardH <= maxCardH) break
        }

        const cardX = (W - cardW) / 2
        const cardY = windowCenterY - cardH / 2
        headerCenterY = Math.max(minHeaderY, cardY - headingGap)
        footerY = Math.min(maxFooterY, cardY + cardH + footerGap)

        drawCardSparkles(ctx, theme, ratio, W, H, cardX, cardY, cardW, cardH)
        drawCardSurface(ctx, theme, cardX, cardY, cardW, cardH, cardRadius)

        const headerRowY = cardY + cardPadTop
        drawCardHeaderRow(ctx, theme, data.recipientName, data.dateStr, cardX + cardPadX, headerRowY, innerW, pillH)

        const songBoxX = cardX + cardPadX
        const songBoxY = headerRowY + pillH + gapAfterHeader

        ctx.save()
        drawThemedBox(ctx, theme, songBoxX, songBoxY, innerW, songBoxH, songBoxRadius, theme.accent, 6, 2.5)
        ctx.restore()

        const artX = (W - artSize) / 2
        const artY = songBoxY + songBoxPad
        drawAlbumArt(ctx, theme, albumImg, artX, artY, artSize, artRadius, 0.34, 2.5)

        let cursorY = artY + artSize + gapAfterArt
        const songTextMaxW = innerW - songBoxPad * 2
        ctx.save()
        ctx.textAlign = 'center'
        ctx.textBaseline = 'top'

        ctx.font = titleFont
        ctx.fillStyle = theme.playerText
        titleLines.forEach((line, i) => {
            ctx.fillText(line, W / 2, cursorY + i * titleLineH)
        })
        cursorY += titleLines.length * titleLineH + titleToArtistGap

        ctx.font = `500 38px "BricolageGrotesque", system-ui, sans-serif`
        ctx.fillStyle = hexToRgba(theme.playerText, 0.74)
        ctx.fillText(truncateText(ctx, artistLabel, songTextMaxW), W / 2, cursorY)
        ctx.restore()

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
        // ─── 1:1 Card Layout (classic horizontal player card, same header/footer gaps as 9:16) ───
        const cardMarginX = 92
        const cardW = W - cardMarginX * 2
        const cardPadX = 56
        const cardPadTop = 50
        const cardPadBottom = 50
        const innerW = cardW - cardPadX * 2
        const cardRadius = theme.isNewsprint ? 0 : 48

        const pillH = 78
        const gapAfterHeader = 36

        const minPlayerH = 192
        const playerPad = 24
        const playerRadius = theme.isNewsprint ? 0 : 30
        const artSize = minPlayerH - playerPad * 2
        const artRadius = theme.isNewsprint ? 0 : 20
        const textOffsetX = playerPad + artSize + 30
        const textMaxW = innerW - playerPad - textOffsetX

        const titleFont = `700 44px "BricolageGrotesque", system-ui, sans-serif`
        const titleLineH = 52
        const titleToArtistGap = 8
        const artistLineH = 40
        ctx.font = titleFont
        const titleLines = wrapText(ctx, trackTitle, textMaxW, 4)
        const textGroupH = titleLines.length * titleLineH + titleToArtistGap + artistLineH
        const playerH = Math.max(minPlayerH, textGroupH + playerPad * 2)

        const msgFontSize = 38
        const msgLineHeight = Math.round(msgFontSize * 1.42)
        ctx.font = `500 ${msgFontSize}px "BricolageGrotesque", system-ui, sans-serif`
        const msgLines = cleanMessage ? wrapText(ctx, cleanMessage, innerW, 5) : []
        const gapAfterPlayer = msgLines.length > 0 ? 36 : 0
        const msgHeight = msgLines.length * msgLineHeight

        const cardH = cardPadTop + pillH + gapAfterHeader + playerH + gapAfterPlayer + msgHeight + cardPadBottom
        const cardX = (W - cardW) / 2
        const cardY = (H - cardH) / 2 + (headingGap - footerGap) / 2
        headerCenterY = Math.max(80, cardY - headingGap)
        footerY = Math.min(H - 52, cardY + cardH + footerGap)

        drawCardSparkles(ctx, theme, ratio, W, H, cardX, cardY, cardW, cardH)
        drawCardSurface(ctx, theme, cardX, cardY, cardW, cardH, cardRadius)

        const headerRowY = cardY + cardPadTop
        drawCardHeaderRow(ctx, theme, data.recipientName, data.dateStr, cardX + cardPadX, headerRowY, innerW, pillH)

        const playerX = cardX + cardPadX
        const playerY = headerRowY + pillH + gapAfterHeader

        ctx.save()
        drawThemedBox(ctx, theme, playerX, playerY, innerW, playerH, playerRadius, theme.accent, 6, 2)
        ctx.restore()

        const artX = playerX + playerPad
        const artY = playerY + (playerH - artSize) / 2
        drawAlbumArt(ctx, theme, albumImg, artX, artY, artSize, artRadius, 0.44, 2)

        const textX = playerX + textOffsetX
        const textTopY = playerY + (playerH - textGroupH) / 2

        ctx.save()
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'

        ctx.font = titleFont
        ctx.fillStyle = theme.playerText
        titleLines.forEach((line, i) => {
            ctx.fillText(line, textX, textTopY + i * titleLineH)
        })

        ctx.font = `500 34px "BricolageGrotesque", system-ui, sans-serif`
        ctx.fillStyle = hexToRgba(theme.playerText, 0.72)
        ctx.fillText(
            truncateText(ctx, artistLabel, textMaxW),
            textX,
            textTopY + titleLines.length * titleLineH + titleToArtistGap
        )
        ctx.restore()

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

    // ─── Top Brand Header (both formats) ───
    ctx.save()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = headerFont
    ctx.fillStyle = theme.isNewsprint ? theme.fgDark : hexToRgba(theme.fg, 0.97)
    ctx.fillText('songs left for me', W / 2, headerCenterY)
    ctx.restore()

    // ─── Bottom Website Link (both formats) ───
    ctx.save()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = footerFont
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
