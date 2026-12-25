import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X, Download, Check, Loader2, Eye, EyeOff, Share2, PaintBucket } from 'lucide-react'
import {
    buildDedicationCardAsset,
    triggerAssetDownload,
    revokeAssetUrlLater,
    shareCardAsset,
    canNativeShareFile,
    isInAppBrowser,
    type AspectRatio,
    type CardAsset,
    type ExportCardData,
} from '../lib/exportCardImage'
import {
    THEMES,
    NEWSPRINT,
    applyTheme,
    getActiveThemeName,
    areEasterThemesUnlocked,
    type ThemeDef,
} from '../lib/themes'

interface DedicationModalProps {
    data: ExportCardData
    onClose: () => void
}

const RATIOS: { id: AspectRatio; label: string; boxClass: string }[] = [
    { id: '1:1', label: 'square', boxClass: 'w-3.5 h-3.5' },
    { id: '9:16', label: 'story', boxClass: 'w-2.5 h-[17px]' },
]

export default function DedicationModal({ data, onClose }: DedicationModalProps) {
    const [ratio, setRatio] = useState<AspectRatio>('1:1')
    const [showMessage, setShowMessage] = useState(true)
    const [themeName, setThemeName] = useState<string>(() => getActiveThemeName())
    const [showThemePicker, setShowThemePicker] = useState(false)
    const [easterUnlocked, setEasterUnlocked] = useState<boolean>(() => areEasterThemesUnlocked())
    const [justUnlocked, setJustUnlocked] = useState(false)
    const [assetState, setAssetState] = useState<{ key: string; asset: CardAsset } | null>(null)
    const [failedKey, setFailedKey] = useState<string | null>(null)
    const [saved, setSaved] = useState(false)
    const [showLongPressHint, setShowLongPressHint] = useState(() => isInAppBrowser())
    const [isSharing, setIsSharing] = useState(false)
    const [shareStatus, setShareStatus] = useState<'idle' | 'shared' | 'downloaded' | 'failed'>('idle')
    const assetRef = useRef<CardAsset | null>(null)
    const themePickerRef = useRef<HTMLDivElement>(null)
    const hasMessage = Boolean(data.message?.trim())
    const { recipientName, message, dateStr, trackName, artistName, albumArt } = data
    const requestKey = `${themeName}|${ratio}|${showMessage}|${recipientName}|${message ?? ''}|${dateStr}|${trackName}|${artistName}|${albumArt ?? ''}`
    const asset = assetState?.asset ?? null
    const isBuilding = assetState?.key !== requestKey && failedKey !== requestKey
    const buildFailed = failedKey === requestKey && !asset

    // Close theme swatch popover on outside click
    useEffect(() => {
        if (!showThemePicker) return
        const handler = (e: MouseEvent) => {
            if (themePickerRef.current && !themePickerRef.current.contains(e.target as Node)) {
                setShowThemePicker(false)
            }
        }
        document.addEventListener('mousedown', handler)
        return () => document.removeEventListener('mousedown', handler)
    }, [showThemePicker])

    const handleThemeSelect = (theme: ThemeDef) => {
        const { justUnlockedEaster, visited } = applyTheme(theme)
        setThemeName(theme.name)
        setEasterUnlocked(areEasterThemesUnlocked(visited))
        if (justUnlockedEaster) {
            setJustUnlocked(true)
            setShowThemePicker(true)
            setTimeout(() => setJustUnlocked(false), 2000)
        } else {
            setShowThemePicker(false)
        }
    }

    // Lock background scroll & allow Escape to close
    useEffect(() => {
        const prevOverflow = document.body.style.overflow
        document.body.style.overflow = 'hidden'

        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose()
        }
        window.addEventListener('keydown', onKeyDown)

        return () => {
            document.body.style.overflow = prevOverflow
            window.removeEventListener('keydown', onKeyDown)
        }
    }, [onClose])

    // Render to offscreen canvas & encode fast JPEG once whenever options change.
    // The preview renders a real <img> so long-press "Save to Photos" works everywhere,
    // Save downloads instantly, and Share keeps the mobile user gesture alive.
    useEffect(() => {
        let cancelled = false

        const payload: ExportCardData = {
            recipientName,
            message,
            dateStr,
            trackName,
            artistName,
            albumArt,
        }

        buildDedicationCardAsset(payload, ratio, { showMessage })
            .then((nextAsset) => {
                if (cancelled) {
                    revokeAssetUrlLater(nextAsset.objectUrl, 1000)
                    return
                }
                const prev = assetRef.current
                assetRef.current = nextAsset
                setAssetState({ key: requestKey, asset: nextAsset })
                setFailedKey(null)
                if (prev && prev.objectUrl !== nextAsset.objectUrl) {
                    revokeAssetUrlLater(prev.objectUrl, 60000)
                }
            })
            .catch((err) => {
                console.error('Card image build failed:', err)
                if (!cancelled) {
                    setFailedKey(requestKey)
                }
            })

        return () => {
            cancelled = true
        }
    }, [requestKey, recipientName, message, dateStr, trackName, artistName, albumArt, ratio, showMessage])

    // Clean up last object URL well after modal closes so iOS Safari can finish any pending download
    useEffect(() => {
        return () => {
            if (assetRef.current) {
                revokeAssetUrlLater(assetRef.current.objectUrl, 60000)
            }
        }
    }, [])

    const handleSave = () => {
        const readyAsset = assetRef.current
        if (!readyAsset || isSharing) return

        // In-app browsers (Instagram, Snapchat, etc.) often block <a download> silently.
        // Fall back to the native share sheet if available, or show the long-press hint.
        if (isInAppBrowser() && canNativeShareFile(readyAsset.file)) {
            handleShare()
            return
        }

        const ok = triggerAssetDownload(readyAsset)
        if (ok) {
            setSaved(true)
            setTimeout(() => setSaved(false), 1800)
            // On mobile Safari / WebViews, gently remind users about long-press just in case
            if (/iPhone|iPad|iPod/i.test(navigator.userAgent || '')) {
                setShowLongPressHint(true)
            }
        } else {
            setShowLongPressHint(true)
        }
    }

    const handleShare = () => {
        const readyAsset = assetRef.current
        if (isSharing || !readyAsset) return

        // Called synchronously inside the click handler (zero await before navigator.share!)
        // so Android Chrome / iOS Safari always open the native share sheet.
        setIsSharing(true)
        setShareStatus('idle')

        shareCardAsset(readyAsset, data)
            .then((result) => {
                if (result === 'unsupported') {
                    const ok = triggerAssetDownload(readyAsset)
                    setShareStatus(ok ? 'downloaded' : 'failed')
                    if (!ok) setShowLongPressHint(true)
                    setTimeout(() => setShareStatus('idle'), 2400)
                } else if (result === 'failed') {
                    setShareStatus('failed')
                    setShowLongPressHint(true)
                    setTimeout(() => setShareStatus('idle'), 2400)
                } else if (result === 'shared') {
                    setShareStatus('shared')
                    setTimeout(() => setShareStatus('idle'), 2400)
                }
            })
            .catch((err) => {
                console.error('Failed to share image:', err)
                setShareStatus('failed')
                setShowLongPressHint(true)
                setTimeout(() => setShareStatus('idle'), 2400)
            })
            .finally(() => {
                setIsSharing(false)
            })
    }

    const previewAspectClass =
        ratio === '1:1'
            ? 'aspect-square max-h-[56vh] sm:max-h-[62vh]'
            : 'aspect-[9/16] max-h-[60vh] sm:max-h-[66vh]'

    return createPortal(
        <div
            role="dialog"
            aria-modal="true"
            aria-label={`Dedication card for ${data.recipientName}`}
            onClick={onClose}
            className="dedication-modal-backdrop fixed inset-0 z-[10000] bg-black/65 backdrop-blur-md flex flex-col items-center justify-center p-4 sm:p-6 animate-fade-in"
        >
            {/* Close button */}
            <button
                type="button"
                onClick={(e) => {
                    e.stopPropagation()
                    onClose()
                }}
                aria-label="Close"
                className="dedication-modal-close fixed top-5 right-5 z-[10001] w-11 h-11 rounded-full bg-card-bg text-fg-dark flex items-center justify-center shadow-lg hover:scale-105 active:scale-95 transition-all duration-150 cursor-pointer"
            >
                <X className="w-5 h-5" strokeWidth={2.5} />
            </button>

            {/* Modal inner stack */}
            <div
                onClick={(e) => e.stopPropagation()}
                className="flex flex-col items-center gap-3.5 max-w-full animate-[modalPop_0.24s_ease-out]"
            >
                {/* Real <img> preview so mobile long-press "Save to Photos" works in every browser */}
                <div
                    className={`dedication-modal-preview relative rounded-3xl overflow-hidden shadow-2xl transition-all duration-200 max-w-[90vw] bg-black/15 ${previewAspectClass}`}
                >
                    {asset ? (
                        <img
                            src={asset.objectUrl}
                            alt={`Dedication card for ${data.recipientName}`}
                            className="block w-full h-full object-contain"
                            style={{
                                WebkitTouchCallout: 'default',
                                WebkitUserSelect: 'auto',
                                userSelect: 'auto',
                            }}
                        />
                    ) : (
                        <div className="w-full h-full min-w-[240px] min-h-[240px] flex items-center justify-center">
                            {buildFailed ? (
                                <p className="text-sm text-white/85 font-medium px-6 text-center">
                                    couldn&apos;t generate image. please try again.
                                </p>
                            ) : null}
                        </div>
                    )}
                    {isBuilding && (
                        <div className="absolute inset-0 bg-black/20 backdrop-blur-[2px] flex items-center justify-center">
                            <Loader2 className="w-7 h-7 text-white animate-spin" />
                        </div>
                    )}
                </div>

                {/* Row 1: Format + Message + Theme options */}
                <div className="dedication-modal-bar relative flex flex-wrap items-center justify-center gap-1.5 bg-card-bg/95 backdrop-blur-md p-1.5 rounded-full shadow-xl border border-black/5">
                    {RATIOS.map((r) => {
                        const active = ratio === r.id
                        return (
                            <button
                                key={r.id}
                                type="button"
                                onClick={() => setRatio(r.id)}
                                className={`dedication-modal-ratio flex items-center gap-1.5 h-10 px-4 rounded-full text-sm font-bold transition-all duration-150 cursor-pointer ${
                                    active
                                        ? 'bg-accent text-fg shadow-sm'
                                        : 'text-fg-dark/70 hover:text-fg-dark hover:bg-black/5'
                                }`}
                            >
                                <span
                                    className={`${r.boxClass} rounded-[3px] border-[1.75px] border-current inline-block flex-shrink-0`}
                                    aria-hidden="true"
                                />
                                {r.label}
                            </button>
                        )
                    })}

                    {hasMessage && (
                        <button
                            type="button"
                            onClick={() => setShowMessage((prev) => !prev)}
                            title={showMessage ? 'Hide message' : 'Show message'}
                            aria-pressed={!showMessage}
                            className={`dedication-modal-toggle flex items-center gap-1.5 h-10 px-4 rounded-full text-sm font-bold transition-all duration-150 cursor-pointer ${
                                showMessage
                                    ? 'bg-black/[0.07] text-fg-dark/85 hover:bg-black/[0.12] hover:text-fg-dark'
                                    : 'bg-accent/18 text-fg-dark hover:bg-accent/25'
                            }`}
                        >
                            {showMessage ? (
                                <>
                                    <Eye className="w-4 h-4" strokeWidth={2.25} />
                                    <span>message</span>
                                </>
                            ) : (
                                <>
                                    <EyeOff className="w-4 h-4" strokeWidth={2.25} />
                                    <span>hidden</span>
                                </>
                            )}
                        </button>
                    )}

                    {/* Theme picker */}
                    <div ref={themePickerRef} className="relative">
                        <button
                            type="button"
                            onClick={() => setShowThemePicker((prev) => !prev)}
                            title="Change theme"
                            aria-label="Change theme"
                            aria-expanded={showThemePicker}
                            className="dedication-modal-theme-btn flex items-center justify-center w-10 h-10 rounded-full bg-black/[0.07] text-fg-dark/85 hover:bg-black/[0.12] hover:text-fg-dark transition-all duration-150 cursor-pointer"
                        >
                            <PaintBucket className="w-4 h-4" strokeWidth={2.25} />
                        </button>

                        {showThemePicker && (
                            <div className="dedication-modal-theme-menu absolute bottom-12 right-0 z-[10002] grid grid-cols-6 gap-2 bg-player-bg/95 backdrop-blur-md p-3.5 rounded-2xl shadow-2xl border border-fg/15 min-w-[258px] animate-[modalPop_0.16s_ease-out]">
                                {THEMES.map((t) => {
                                    const active = themeName === t.name
                                    return (
                                        <button
                                            key={t.name}
                                            type="button"
                                            onClick={() => handleThemeSelect(t)}
                                            title={t.isDark ? `${t.name} (dark)` : t.name}
                                            aria-label={`Switch to ${t.name} theme`}
                                            className={`w-8 h-8 rounded-full cursor-pointer hover:scale-115 transition-transform duration-150 ${
                                                active
                                                    ? 'ring-2 ring-white scale-110 shadow-md'
                                                    : t.isDark
                                                        ? 'ring-2 ring-white/35'
                                                        : 'ring-2 ring-card-bg/40'
                                            }`}
                                            style={{ backgroundColor: t.isDark ? (t.accent || t.bg) : t.bg }}
                                        />
                                    )
                                })}

                                {easterUnlocked && (
                                    <button
                                        type="button"
                                        onClick={() => handleThemeSelect(NEWSPRINT)}
                                        title="📰 Newsprint"
                                        aria-label="Switch to Newsprint theme"
                                        className={`w-8 h-8 rounded-full cursor-pointer hover:scale-115 transition-all duration-300 secret-theme-swatch ${
                                            themeName === NEWSPRINT.name ? 'ring-2 ring-white scale-110' : ''
                                        } ${justUnlocked ? 'secret-theme-reveal' : ''}`}
                                    />
                                )}
                            </div>
                        )}
                    </div>
                </div>

                {/* Row 2: Save + Direct share actions (separate from options) */}
                <div className="dedication-modal-actions flex items-center justify-center gap-2.5">
                    <button
                        type="button"
                        onClick={handleSave}
                        disabled={!asset || isBuilding || isSharing}
                        className="dedication-modal-save flex items-center gap-2 h-11 px-6 rounded-full bg-card-bg text-fg-dark text-sm font-bold hover:bg-card-bg-hover active:scale-95 transition-all duration-150 shadow-xl cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                        {saved ? (
                            <>
                                <Check className="w-4 h-4" strokeWidth={2.75} />
                                saved!
                            </>
                        ) : (
                            <>
                                <Download className="w-4 h-4" strokeWidth={2.5} />
                                save
                            </>
                        )}
                    </button>

                    <button
                        type="button"
                        onClick={handleShare}
                        disabled={!asset || isBuilding || isSharing}
                        className="dedication-modal-share flex items-center gap-2 h-11 px-6 rounded-full bg-accent text-fg text-sm font-bold hover:bg-accent-hover active:scale-95 transition-all duration-150 shadow-xl cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                        {isSharing ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                sharing…
                            </>
                        ) : shareStatus === 'shared' ? (
                            <>
                                <Check className="w-4 h-4" strokeWidth={2.75} />
                                shared!
                            </>
                        ) : shareStatus === 'downloaded' ? (
                            <>
                                <Check className="w-4 h-4" strokeWidth={2.75} />
                                saved to share
                            </>
                        ) : shareStatus === 'failed' ? (
                            <>
                                <X className="w-4 h-4" strokeWidth={2.75} />
                                try long-press
                            </>
                        ) : (
                            <>
                                <Share2 className="w-4 h-4" strokeWidth={2.5} />
                                share
                            </>
                        )}
                    </button>
                </div>

                {showLongPressHint && (
                    <p className="text-xs text-white/75 font-medium text-center">
                        tip: you can also press &amp; hold the image to save it
                    </p>
                )}
            </div>
        </div>,
        document.body
    )
}
