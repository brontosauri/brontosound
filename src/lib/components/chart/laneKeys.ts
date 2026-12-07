import type { ChartEditor } from './chartEditor.svelte';

/**
 * Keys in the chord lane (Ctrl+↑ from the words). ← → move along the letters, Ctrl+← → from chord to chord,
 * ↑ ↓ to the lines around. A chord's name, or Enter, writes the chord there; Del removes it. Space holds it, so the
 * arrows move it, until Space or Esc. Ctrl+↓ or Esc goes back to the words. Other keys do nothing here.
 */
export function laneKey(editor: ChartEditor, event: KeyboardEvent) {
    const { key } = event;
    const mod = event.ctrlKey || event.metaKey;
    const lane = editor.lane!;
    if (key == 'Tab') return;
    event.preventDefault();
    if ((mod && key == 'ArrowDown') || (key == 'Escape' && editor.held === null)) editor.leaveLane();
    else if (key == 'Escape' || key == ' ') editor.toggleHold();
    else if ((key.startsWith('Arrow') || key == 'Home' || key == 'End') && !(mod && key == 'ArrowUp')) editor.moveLane(key, mod);
    else if (key == 'Enter' || key == 'F2') editor.openChord(lane.line, lane.ch, 'lane');
    else if (key == 'Delete' || key == 'Backspace') {
        const chord = editor.chordAtLane;
        if (chord) editor.removeChord(chord.id);
    } else if (/^[a-hn]$/i.test(key) && !mod) editor.openChord(lane.line, lane.ch, 'lane', key.toUpperCase());
}
