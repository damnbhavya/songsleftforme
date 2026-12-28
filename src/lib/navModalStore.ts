// lets an open modal put its controls in the nav bar
import { useSyncExternalStore } from 'react'

export interface NavModal {
    close: () => void
    closing: boolean
    ratio: '1:1' | '9:16'
    setRatio: (ratio: '1:1' | '9:16') => void
    hasMessage: boolean
    showMessage: boolean
    toggleMessage: () => void
}

let current: NavModal | null = null
const listeners = new Set<() => void>()

function emit() {
    listeners.forEach((listener) => listener())
}

export function setNavModal(modal: NavModal) {
    current = modal
    emit()
    return () => {
        if (current !== modal) return
        current = null
        emit()
    }
}

export function useNavModal() {
    return useSyncExternalStore(
        (listener) => {
            listeners.add(listener)
            return () => listeners.delete(listener)
        },
        () => current
    )
}
