import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X, Download, Check, Loader2, Eye, EyeOff, Share2 } from 'lucide-react'
import {
    renderDedicationCardCanvas,
    downloadDedicationCardImage,
    shareDedicationCardImage,
    type AspectRatio,
    type ExportCardData,
} from '../lib/exportCardImage'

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
    const [isRendering, setIsRendering] = useState(true)
    const [isSaving, setIsSaving] = useState(false)
    const [saved, setSaved] = useState(false)
    const [isSharing, setIsSharing] = useState(false)
    const [shareStatus, setShareStatus] = useState<'idle' | 'shared' | 'downloaded'>('idle')
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const hasMessage = Boolean(data.message?.trim())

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

    // Render WYSIWYG 2x canvas preview whenever ratio, message toggle, or card data changes
    useEffect(() => {
        const canvas = canvasRef.current
        if (!canvas) return

        let cancelled = false
        setIsRendering(true)

        renderDedicationCardCanvas(canvas, data, ratio, { showMessage })
            .catch((err) => console.error('Preview render failed:', err))
            .finally(() => {
                if (!cancelled) setIsRendering(false)
            })

        return () => {
            cancelled = true
        }
    }, [data, ratio, showMessage])

    const handleSave = async () => {
        if (isSaving || isSharing) return
        setIsSaving(true)
        setSaved(false)
        try {
            await downloadDedicationCardImage(data, ratio, { showMessage })
            setSaved(true)
            setTimeout(() => setSaved(false), 2000)
        } catch (err) {
            console.error('Failed to save image:', err)
        } finally {
            setIsSaving(false)
        }
    }

    const handleShare = async () => {
        if (isSharing || isSaving) return
        setIsSharing(true)
        setShareStatus('idle')
        try {
            const result = await shareDedicationCardImage(data, ratio, { showMessage })
            if (result === 'shared' || result === 'downloaded') {
                setShareStatus(result)
                setTimeout(() => setShareStatus('idle'), 2400)
            }
        } catch (err) {
            console.error('Failed to share image:', err)
        } finally {
            setIsSharing(false)
        }
    }

    const previewAspectClass =
        ratio === '1:1'
            ? 'aspect-square max-h-[58vh] sm:max-h-[62vh]'
            : 'aspect-[9/16] max-h-[62vh] sm:max-h-[66vh]'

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
                {/* Live WYSIWYG image preview */}
                <div
                    className={`dedication-modal-preview relative rounded-3xl overflow-hidden shadow-2xl transition-all duration-200 max-w-[90vw] ${previewAspectClass}`}
                >
                    <canvas
                        ref={canvasRef}
                        className="block w-full h-full object-contain"
                    />
                    {isRendering && (
                        <div className="absolute inset-0 bg-black/15 backdrop-blur-[2px] flex items-center justify-center">
                            <Loader2 className="w-7 h-7 text-white animate-spin" />
                        </div>
                    )}
                </div>

                {/* Row 1: Format + Message options */}
                <div className="dedication-modal-bar flex flex-wrap items-center justify-center gap-1.5 bg-card-bg/95 backdrop-blur-md p-1.5 rounded-full shadow-xl border border-black/5">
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
                </div>

                {/* Row 2: Save + Direct share actions (separate from options) */}
                <div className="dedication-modal-actions flex items-center justify-center gap-2.5">
                    <button
                        type="button"
                        onClick={handleSave}
                        disabled={isSaving || isSharing || isRendering}
                        className="dedication-modal-save flex items-center gap-2 h-11 px-6 rounded-full bg-card-bg text-fg-dark text-sm font-bold hover:bg-card-bg-hover active:scale-95 transition-all duration-150 shadow-xl cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                        {isSaving ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                saving…
                            </>
                        ) : saved ? (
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
                        disabled={isSharing || isSaving || isRendering}
                        className="dedication-modal-share flex items-center gap-2 h-11 px-6 rounded-full bg-accent text-fg text-sm font-bold hover:bg-accent-hover active:scale-95 transition-all duration-150 shadow-xl cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                        {isSharing ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                preparing…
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
                        ) : (
                            <>
                                <Share2 className="w-4 h-4" strokeWidth={2.5} />
                                share
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    )
}
