<script lang="ts">
    import { chordTransposer, transposeKey } from '$lib/chords/chordSymbols';
    import { isAnnotation, metaField, metaLabel, chartKey, type Chart, type ChartLine } from '$lib/chart/chart';
    import { barRanges, guessBars } from '$lib/chart/chartBars';
    import { chartClock, type Playhead } from '$lib/chart/chartClock';
    import ChartLineView, { type LineMarks } from './ChartLineView.svelte';
    import { followLine } from './follow';

    /**
     * A chart, as every format but iReal Pro is drawn: its title and such, sections, comments, and chords over their letters (docs/songPage.md).
     * The editor draws through it too, with `marks`, so nothing moves between viewing and editing.
     * While the player plays it, or its audio file, the line playing is highlighted, and in Bars its bar, which flashes while counting in.
     */
    let { chart, transpose = 0, playhead = null, timestamps = false, marked = null, follow = false, marks, placeholders = false, onTime, onPlayLine }: {
        chart: Chart,
        transpose?: number, // semitones
        playhead?: Playhead | null, // when the player plays the chart or its audio file
        timestamps?: boolean, // the lines' timestamps, in the margin
        marked?: number | null, // the line to sync next
        follow?: boolean, // keep the marked line, else the one playing, in view
        marks?: (line: number) => LineMarks | null, // the editor's
        placeholders?: boolean, // say what goes in empty lines
        onTime?: () => void, // the time, clicked: the editor changes it
        onPlayLine?: (line: number) => void, // a line's timestamp, clicked
    } = $props();

    let transposeChord = $derived(chordTransposer(chartKey(chart), transpose));
    let ranges = $derived(barRanges(chart));
    /** The time goes after the metadata the chart starts with */
    let timeAt = $derived(chart.time == 'bars' ? Math.max(0, chart.lines.findIndex(line => !metaField(line))) : -1);
    let timeText = $derived(`${chart.beatsPerBar}/${chart.beatUnit} · ${chart.tempo} bpm`);

    let follows = $derived(playhead?.follows ?? null);
    let clock = $derived(follows && chartClock(chart, follows));
    let place = $derived(clock && playhead ? clock(playhead.seconds) : null);
    let playingLine = $derived(place?.line ?? null);
    let playingBar = $derived(playhead?.countInClick === false ? null : place?.bar ?? null);

    const chordNames = (names: string[]) => names.map(name => isAnnotation(name) ? name.slice(1) : transposeChord(name));
    function shown(line: ChartLine): ChartLine {
        if (line.kind != 'key' || !transpose) return line;
        return { ...line, text: transposeKey(line.text, transpose) };
    }
    const onlyLine = $derived(chart.lines.length == 1);

    function placeholder(line: ChartLine): string {
        if (!placeholders) return '';
        const field = metaField(line);
        if (field) return metaLabel(field);
        if (line.kind == 'section') return 'Section name';
        if (line.kind == 'comment') return 'Comment';
        if (onlyLine) return 'Type or paste lyrics and chords';
        return '';
    }

    let root = $state<HTMLElement>();
    let followed: number | null = null;
    let following = $derived(follow ? marked ?? playingLine : null);
    $effect(() => {
        if (following !== null && root) followLine(root, following, followed);
        followed = following;
    });
</script>

<div bind:this={root} class="flex flex-col px-3 pb-10 pt-5 sm:px-10 sm:pt-7">
    {#each chart.lines as line, i (line.id)}
        {#if i == timeAt}
            {#if onTime}
                <button type="button" class="mb-3 mt-1 self-start rounded text-sm tabular-nums text-gray-500 hover:text-gray-900" title="Time" onclick={onTime}>{timeText}</button>
            {:else}
                <div class="mb-3 mt-1 text-sm tabular-nums text-gray-500">{timeText}</div>
            {/if}
        {/if}
        <ChartLineView line={shown(line)} index={i} chordNames={chordNames(line.chords.map(chord => chord.name))} guess={guessBars(chart, line)}
            firstBar={ranges[i]?.first ?? null} gutter={chart.time == 'bars' && !metaField(line)} timestampGutter={timestamps && !metaField(line)}
            active={playingLine == i} playingBar={playingLine == i && playingBar !== null && ranges[i] ? playingBar - ranges[i]!.first : null}
            marked={marked == i} onPlay={onPlayLine && (() => onPlayLine(i))}
            marks={marks?.(i) ?? null} editing={!!marks} placeholder={placeholder(line)} />
    {/each}
</div>
