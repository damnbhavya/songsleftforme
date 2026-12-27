// saves the applied theme so the script in index.html can paint it before the app loads
const KEY = 'theme-snapshot'

export function keepThemeSnapshot() {
    const root = document.documentElement

    const save = () => {
        try {
            localStorage.setItem(KEY, JSON.stringify({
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
