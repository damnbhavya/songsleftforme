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
    drawSoundwave,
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

        const songBoxPad = 34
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
                songBoxPad +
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

        ctx.font = `700 44px "BricolageGrotesque", system-ui, sans-serif`
        ctx.fillStyle = theme.playerText
        ctx.fillText(truncateText(ctx, data.trackName || 'Untitled track', songTextMaxW), W / 2, cursorY)
        cursorY += titleBlockH

        ctx.font = `500 31px "BricolageGrotesque", system-ui, sans-serif`
        ctx.fillStyle = hexToRgba(theme.playerText, 0.74)
        ctx.fillText(truncateText(ctx, data.artistName || 'Spotify track', songTextMaxW), W / 2, cursorY)
        cursorY += artistBlockH

        const barHeights = [14, 28, 18, 34, 22, 30, 14]
        const barW = 7
        const barGap = 8
        const totalWaveW = barHeights.length * barW + (barHeights.length - 1) * barGap
        drawSoundwave(ctx, theme, (W - totalWaveW) / 2, cursorY + waveBlockH / 2 + 2, barHeights, barW, barGap, 0.82)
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

        const headerRowY = cardY + cardPadTop
        drawCardHeaderRow(ctx, theme, data.recipientName, data.dateStr, cardX + cardPadX, headerRowY, innerW, pillH)

        const playerX = cardX + cardPadX
        const playerY = headerRowY + pillH + gapAfterHeader

        ctx.save()
        drawThemedBox(ctx, theme, playerX, playerY, innerW, playerH, playerRadius, theme.accent, 6, 2)
        ctx.restore()

        const artX = playerX + playerPad
        const artY = playerY + playerPad
        drawAlbumArt(ctx, theme, albumImg, artX, artY, artSize, artRadius, 0.44, 2)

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

        drawSoundwave(ctx, theme, playerX + innerW - playerPad - waveW, centerY, [20, 40, 28, 48, 22], 7, 6, 0.78)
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
