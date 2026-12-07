<script lang="ts" module>
    /** What the editor shows on a line: the caret, the selection, where a chord would go */
    export interface LineMarks {
        caret: number | null; // before this letter
        lane: number | null; // the chord lane's cursor, over this letter
        caretOn: boolean; // blinking: the editor has the keyboard
        selected: [number, number] | null; // letters from…to
        hover: number | null; // the letter a click above would put a chord on
        dropAt: number | null; // where a dragged chord lands
        dropName: string; // …and its name
        chordOn: number | null; // the chord being edited or dragged
    }
</script>

<script lang="ts">
    import { hasLane, isAnnotation, metaLabel, type ChartLine } from '$lib/chart/chart';
    import { barStarts, type BarGuess } from '$lib/chart/chartBars';
    import { formatTime } from '$lib/player/snap';
    import { BAR_LINE_WIDTH, EMPTY_BAR_WIDTH, roomFor } from '$lib/chart/chartLayout';
    import { fonts, measure } from '$lib/chart/textWidth.svelte';

    /**
     * A chart's line: each chord over its letter, bar lines as thin rules, guessed bars dashed.
     * Every letter is a cell (`data-ch`) with a lane above it for chords (`data-slot`), which is what the editor points at;
     * bar lines (`data-bar`) and guessed ones (`data-guess`) are dragged. A chord on a bar line is drawn just before it.
     */
    let { line, index, chordNames, guess, firstBar, gutter, timestampGutter, active, playingBar, marked, onPlay, marks, editing, placeholder }: {
        line: ChartLine,
        index: number,
        chordNames: string[], // as drawn: transposed
        guess: BarGuess,
        firstBar: number | null, // in Bars, the line's first bar, from 0
        gutter: boolean, // room for bar numbers
        timestampGutter: boolean, // room for the line's timestamp
        active: boolean, // the player is on this line
        playingBar: number | null, // …and on this bar of it, from 0
        marked: boolean, // the line to sync next: L gives it its timestamp
        onPlay?: () => void, // the timestamp, clicked
        marks: LineMarks | null,
        editing: boolean,
        placeholder: string, // when the line is empty
    } = $props();

    let rooms = $derived((fonts.ready, roomFor(line, chordNames, guess, measure)));
    let chordAt = $derived(new Map(line.chords.map((chord, i) => [chord.at, { chord, name: chordNames[i] }])));

    /** Cells in words, which stay together when the line wraps; each space or bar line on its own */
    let words = $derived.by(() => {
        const words: number[][] = [];
        let word: number[] | null = null, afterSpace = false;
        for (let i = 0; i <= line.text.length; i++) {
            const space = /[\s|]/.test(line.text[i] ?? '');
            if (!word || space || afterSpace) words.push(word = []);
            word.push(i);
            afterSpace = space;
        }
        return words;
    });

    /** How the line's letters look: lyrics, a section's name, a comment, the title, other metadata */
    let look = $derived(line.kind == 'lyrics' || line.kind == 'section' || line.kind == 'comment' || line.kind == 'title' ? line.kind : 'meta');
    let label = $derived(line.kind == 'key' || line.kind == 'capo' ? metaLabel(line.kind) : null);

    let starts = $derived(barStarts(line, guess));
    const isPlaying = (i: number) => playingBar !== null && i >= starts[playingBar] && i < (starts[playingBar + 1] ?? Infinity);
    const isSelected = (i: number) => !!marks?.selected && i >= marks.selected[0] && i < marks.selected[1];
    /** The nth guessed bar line, counting the empty bars after the words */
    const guessIndex = (i: number) => guess.at.indexOf(i);
    function cellStyle(i: number): string {
        const room = rooms[i];
        return [
            room.before && `margin-left: ${room.before}px; --room: ${room.before}px`,
            guess.at.includes(i) && `padding-left: ${BAR_LINE_WIDTH}px`,
        ].filter(Boolean).join('; ');
    }
</script>

<div data-line={index} class="chart-line relative flex items-end rounded-md pb-0.5 pr-3 {line.kind == 'section' ? 'pt-3.5' : 'pt-0.5'} {active ? 'bg-primary-100' : ''}"
    class:marked>
    {#if label}<span class="mr-1.5 shrink-0 text-sm leading-[22px] text-gray-500">{label}</span>{/if}
    {#if timestampGutter}
        <span class="flex w-11 shrink-0 items-center justify-end gap-1.5 self-start pr-2 text-xs tabular-nums leading-[26px] sm:w-16 {hasLane(line) ? 'mt-[22px]' : ''} {marked ? 'text-primary-900' : 'text-gray-500'}">
            {#if marked}<kbd class="hidden h-5 min-w-[20px] items-center justify-center rounded border border-primary-500 bg-white px-1 font-mono text-xs font-bold leading-none sm:inline-flex" title="Press L when this line starts">L</kbd>{/if}
            {#if line.time !== null && onPlay}
                <button type="button" class="rounded hover:text-gray-900" title="Play from here" onclick={onPlay}>{formatTime(line.time)}</button>
            {:else if line.time !== null}
                {formatTime(line.time)}
            {/if}
        </span>
    {/if}
    {#if gutter}
        <span class="w-9 shrink-0 self-start pr-3 text-right text-xs tabular-nums leading-[26px] text-gray-500 {hasLane(line) ? 'mt-[22px]' : ''}" aria-hidden="true">
            {firstBar === null ? '' : firstBar + 1}
        </span>
    {/if}
    <div class="flex min-w-0 flex-wrap items-end gap-y-1 {look == 'comment' ? 'max-w-full flex-none rounded bg-gray-100 px-2' : 'flex-1'}
        {hasLane(line) ? 'min-h-[48px]' : look == 'title' ? 'min-h-[30px]' : 'min-h-[22px]'}" class:editing>
        {#each words as word, w (w)}
            <span class="inline-flex items-end whitespace-nowrap">
                {#each word as i (i)}
                    {@const chord = chordAt.get(i)}
                    {@const char = line.text[i] ?? ''}
                    <span data-ch={i} data-bar={char == '|' ? '' : undefined} class="cell" class:bar-line={char == '|'} class:end={i == line.text.length} class:playing={isPlaying(i)} style={cellStyle(i)}>
                        {#if guess.at.includes(i)}
                            <button type="button" tabindex="-1" data-guess={guessIndex(i)} class="guess" aria-label="Keep these bar lines" title={editing ? 'Click to keep these bar lines, or drag one where it belongs' : undefined}></button>
                        {/if}
                        {#if hasLane(line)}
                            <span data-slot class="slot" class:hover={marks?.hover === i && !chord} class:lane={marks?.lane === i && !chord} class:blink={marks?.caretOn}>
                                {#if chord}
                                    <span data-chord={chord.chord.id} class="chord" class:annotation={isAnnotation(chord.chord.name)} class:before-bar={char == '|'}
                                        class:on={marks?.chordOn === chord.chord.id} class:focus={marks?.lane === i} class:selected={isSelected(i)}>{chord.name}</span>
                                {/if}
                                {#if marks?.dropAt === i}<span class="chord dropping">{marks.dropName}</span>{/if}
                            </span>
                        {/if}
                        <span class="letter {look}" class:selected={isSelected(i)} class:pointed={marks?.hover === i}>{char == '|' ? ' ' : char}</span>
                        {#if marks?.caret === i}<span class="caret" class:blink={marks.caretOn} class:small={!hasLane(line)}></span>{/if}
                    </span>
                {/each}
            </span>
        {/each}
        {#each { length: guess.emptyAfter }, n (n)}
            <span class="cell" class:playing={playingBar == guess.at.length + n} style="width: {EMPTY_BAR_WIDTH}px; flex: none; padding-left: {BAR_LINE_WIDTH}px">
                <button type="button" tabindex="-1" data-guess={guess.at.length + n} class="guess" aria-label="Keep these bar lines"></button>
                <span class="slot"></span><span class="letter"> </span>
            </span>
        {/each}
        {#if placeholder && !line.text && line.chords.length == 0}
            <span class="letter placeholder {look}">{placeholder}</span>
        {/if}
    </div>
</div>

<style>
    /* Colours: Tailwind's primary and gray (tailwind.config.cjs) */
    .cell { position: relative; display: inline-flex; flex-direction: column; }
    .cell.end { min-width: 24px; }
    /* The bar playing, over the room its chords take */
    .cell.playing { background: #FFD5CC; box-shadow: calc(-1 * var(--room, 0px)) 0 0 #FFD5CC; }
    .chart-line { scroll-margin: 24px 0 40vh; }
    .chart-line.marked { box-shadow: inset 0 0 0 1.5px #FE795D; }
    .slot { position: relative; display: block; height: 22px; }
    .editing .slot { cursor: pointer; }
    .slot.hover { background: #FFE4DE; }
    .letter { display: block; height: 26px; white-space: pre; font-size: 17px; line-height: 26px; color: #111827; }
    .letter.section { height: 22px; font-size: 15px; line-height: 22px; font-weight: 700; color: #4B5563; }
    .letter.comment { height: 22px; font-size: 14px; line-height: 22px; color: #374151; }
    .letter.title { height: 30px; font-size: 22px; line-height: 30px; font-weight: 700; color: #111827; }
    .letter.meta { height: 22px; font-size: 14px; line-height: 22px; color: #6B7280; }
    .letter.placeholder { margin-left: -24px; color: #9CA3AF; pointer-events: none; }
    .letter.selected { background: #FFD5CC; }
    .letter.pointed { box-shadow: inset 0 -2px 0 #EB4F27; }
    .editing .letter { cursor: text; }

    .chord {
        position: absolute; z-index: 1; left: -3px; bottom: 0; padding: 0 3px; border-radius: 4px; white-space: nowrap;
        font-size: 15px; line-height: 21px; font-weight: 700; color: #CC4522;
    }
    .chord.annotation { color: #4B5563; }
    .chord.before-bar { left: auto; right: 9px; }
    .chord.focus { background: #FFE4DE; color: #A5371B; box-shadow: 0 0 0 1.5px #FE795D; }
    .editing .chord { cursor: grab; }
    .editing .chord:hover, .chord.selected { background: #FFE4DE; }
    .chord.on, .chord.on:hover { background: #EB4F27; color: white; }
    .chord.dropping { z-index: 3; background: #EB4F27; color: white; pointer-events: none; box-shadow: 0 4px 12px rgb(17 24 39 / 0.2); }

    /* A bar line: a rule through the chord lane and the letters */
    .bar-line .letter { position: relative; width: 14px; }
    .bar-line .letter::before, .bar-line .slot::before { content: ''; position: absolute; left: 6px; width: 1.5px; background: #D1D5DB; }
    .bar-line .letter::before { top: 0; bottom: 3px; }
    .bar-line .slot::before { top: 4px; bottom: 0; }
    .editing .bar-line, .editing .bar-line .slot, .editing .bar-line .letter { cursor: ew-resize; }
    .editing .bar-line:hover .letter::before, .editing .bar-line:hover .slot::before { background: #FE795D; }

    /* The chord lane's cursor, from the keyboard */
    .slot.lane { background: #FFE4DE; }
    .slot.lane::after { content: ''; position: absolute; left: -1px; top: 2px; bottom: 2px; width: 2px; border-radius: 1px; background: #EB4F27; }
    .slot.lane.blink::after { animation: blink 1.06s steps(1) infinite; }

    /* Where a bar likely starts, in a line without bar lines */
    .guess { position: absolute; z-index: 1; left: 0; top: 4px; bottom: 3px; width: 14px; padding: 0; border: 0; background: transparent; pointer-events: none; }
    .guess::before { content: ''; position: absolute; left: 6px; top: 0; bottom: 0; border-left: 1.5px dashed #9CA3AF; }
    .editing .guess { pointer-events: auto; cursor: pointer; }
    .editing .guess:hover::before { border-left-color: #FE795D; }

    .caret { position: absolute; z-index: 2; left: -1px; bottom: 2px; width: 2px; height: 22px; background: #111827; pointer-events: none; }
    .caret.small { height: 18px; }
    .caret.blink { animation: blink 1.06s steps(1) infinite; }
    @keyframes blink { 50% { opacity: 0; } }
</style>
