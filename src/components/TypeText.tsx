// typewriter text: every letter is laid out from the start (no layout shift),
// CSS reveals them one by one
interface TypeTextProps {
    text: string
    start: number // seconds before the first letter
    step: number // seconds per letter
}

export default function TypeText({ text, start, step }: TypeTextProps) {
    return (
        <>
            {Array.from(text).map((char, i) => (
                <span
                    key={i}
                    className="type-char"
                    style={{
                        '--type-delay': `${(start + i * step).toFixed(3)}s`,
                        '--type-step': `${step}s`,
                    } as React.CSSProperties}
                >
                    {char}
                </span>
            ))}
        </>
    )
}
