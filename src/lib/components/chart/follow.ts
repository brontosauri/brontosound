/**
 * Keep a chart's line in view as playback moves on to it, while the reader follows along:
 * not when they've scrolled away from the line before. Lines keep clear of the screen's edges by their scroll margins.
 */
export function followLine(root: HTMLElement, line: number, previous: number | null) {
    const lineAt = (i: number) => root.querySelector<HTMLElement>(`[data-line="${i}"]`);
    const before = previous === null ? null : lineAt(previous);
    if (before && !onScreen(before)) return;
    lineAt(line)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function onScreen(element: HTMLElement): boolean {
    const box = element.getBoundingClientRect();
    return box.bottom > 0 && box.top < window.innerHeight;
}
