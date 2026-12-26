import { useState, useEffect, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { HugeiconsIcon } from '@hugeicons/react'
import { Cancel01Icon, Download04Icon, Tick02Icon, Loading03Icon, Share08Icon } from '@hugeicons/core-free-icons'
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
import { getActiveThemeName, THEME_CHANGE_EVENT } from '../lib/themes'
import { setNavModal } from '../lib/navClose'

interface DedicationModalProps {
    data: ExportCardData
    onClose: () => void
}

export default function DedicationModal({ data, onClose }: DedicationModalProps) {
    const [ratio, setRatio] = useState<AspectRatio>('1:1')
    const [showMessage, setShowMessage] = useState(true)
    const [themeName, setThemeName] = useState<string>(() => getActiveThemeName())
    const [assetState, setAssetState] = useState<{ key: string; asset: CardAsset } | null>(null)
    const [failedKey, setFailedKey] = useState<string | null>(null)
    const [saved, setSaved] = useState(false)
    const [showLongPressHint, setShowLongPressHint] = useState(() => isInAppBrowser())
    const [isSharing, setIsSharing] = useState(false)
    const [shareStatus, setShareStatus] = useState<'idle' | 'shared' | 'downloaded' | 'failed'>('idle')
    const assetRef = useRef<CardAsset | null>(null)
    const hasMessage = Boolean(data.message?.trim())
    const { recipientName, message, dateStr, trackName, artistName, albumArt } = data
    const requestKey = `${themeName}|${ratio}|${showMessage}|${recipientName}|${message ?? ''}|${dateStr}|${trackName}|${artistName}|${albumArt ?? ''}`
    const asset = assetState?.asset ?? null
    const isBuilding = assetState?.key !== requestKey && failedKey !== requestKey
    const buildFailed = failedKey === requestKey && !asset

    // Redraw the card when the theme is changed from the nav bar
    useEffect(() => {
        const sync = () => setThemeName(getActiveThemeName())
        window.addEventListener(THEME_CHANGE_EVENT, sync)
        return () => window.removeEventListener(THEME_CHANGE_EVENT, sync)
    }, [])

    // play the exit animation first, then unmount
    const [closing, setClosing] = useState(false)
    const requestClose = useCallback(() => setClosing(true), [])
    useEffect(() => {
        if (!closing) return
        const timer = setTimeout(onClose, 220)
        return () => clearTimeout(timer)
    }, [closing, onClose])

    // Show the card controls in the nav bar while the modal is open
    useEffect(
        () =>
            setNavModal({
                close: requestClose,
                closing,
                ratio,
                setRatio,
                hasMessage,
                showMessage,
                toggleMessage: () => setShowMessage((prev) => !prev),
            }),
        [requestClose, closing, ratio, hasMessage, showMessage]
    )

    // Lock background scroll & allow Escape to close
    useEffect(() => {
        const prevOverflow = document.body.style.overflow
        document.body.style.overflow = 'hidden'

        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') requestClose()
        }
        window.addEventListener('keydown', onKeyDown)

        return () => {
            document.body.style.overflow = prevOverflow
            window.removeEventListener('keydown', onKeyDown)
        }
    }, [requestClose])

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
            aria-label={`Dedication card for ${data.recipientName}`}
            onClick={requestClose}
            className={`${closing ? 'modal-closing ' : ''}dedication-modal-backdrop fixed inset-0 z-[10000] bg-black/65 backdrop-blur-md flex flex-col items-center justify-center p-4 pt-28 sm:p-6 sm:pt-28 animate-fade-in`}
        >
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
                            <HugeiconsIcon icon={Loading03Icon} className="w-7 h-7 text-white animate-spin" />
                        </div>
                    )}
                </div>

                {/* Row 2: Save + Direct share actions (separate from options) */}
                <div className="dedication-modal-actions flex w-full min-w-[280px] items-center justify-center gap-2.5">
                    <button
                        type="button"
                        onClick={handleSave}
                        disabled={!asset || isBuilding || isSharing}
                        className="dedication-modal-save flex flex-1 items-center justify-center gap-2 h-13 px-6 rounded-full bg-card-bg text-fg-dark font-sans font-bold text-base hover:bg-card-bg-hover active:scale-95 transition-all duration-150 shadow-xl cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                        {saved ? (
                            <>
                                <HugeiconsIcon icon={Tick02Icon} className="w-4 h-4" strokeWidth={2.75} />
                                saved!
                            </>
                        ) : (
                            <>
                                <HugeiconsIcon icon={Download04Icon} className="w-4 h-4" strokeWidth={2.5} />
                                save
                            </>
                        )}
                    </button>

                    <button
                        type="button"
                        onClick={handleShare}
                        disabled={!asset || isBuilding || isSharing}
                        className="dedication-modal-share flex flex-1 items-center justify-center gap-2 h-13 px-6 rounded-full bg-accent text-fg font-sans font-bold text-base hover:bg-accent-hover active:scale-95 transition-all duration-150 shadow-xl cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                        {isSharing ? (
                            <>
                                <HugeiconsIcon icon={Loading03Icon} className="w-4 h-4 animate-spin" />
                                sharing…
                            </>
                        ) : shareStatus === 'shared' ? (
                            <>
                                <HugeiconsIcon icon={Tick02Icon} className="w-4 h-4" strokeWidth={2.75} />
                                shared!
                            </>
                        ) : shareStatus === 'downloaded' ? (
                            <>
                                <HugeiconsIcon icon={Tick02Icon} className="w-4 h-4" strokeWidth={2.75} />
                                saved to share
                            </>
                        ) : shareStatus === 'failed' ? (
                            <>
                                <HugeiconsIcon icon={Cancel01Icon} className="w-4 h-4" strokeWidth={2.75} />
                                try long-press
                            </>
                        ) : (
                            <>
                                <HugeiconsIcon icon={Share08Icon} className="w-4 h-4" strokeWidth={2.5} />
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