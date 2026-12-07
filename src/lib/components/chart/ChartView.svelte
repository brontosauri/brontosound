<script lang="ts">
    import { isPlaying, type ChartTimeline } from '$lib/chords/chartTimeline';
    import { chordTransposer, transposeKey } from '$lib/chords/chordSymbols';
    import { isAnnotation, metaField, metaLabel, chartKey, type Chart, type ChartLine } from '$lib/chart/chart';
    import { barRanges, guessBars } from '$lib/chart/chartBars';
    import ChartLineView, { type LineMarks } from './ChartLineView.svelte';

    /**
     * A chart, as every format but iReal Pro is drawn: its title and such, sections, comments, and chords over their letters (docs/songPage.md).
     * The editor draws through it too, with `marks`, so nothing moves between viewing and editing.
     */
    let { chart, transpose = 0, timeline = null, activeBar = null, marks, placeholders = false, onTime }: {
        chart: Chart,
        transpose?: number, // semitones
        timeline?: ChartTimeline | null, // when the chart is in the player
        activeBar?: number | null, // the bar the player is on
        marks?: (line: number) => LineMarks | null, // the editor's
        placeholders?: boolean, // say what goes in empty lines
        onTime?: () => void, // the time, clicked: the editor changes it
    } = $props();

    let transposeChord = $derived(chordTransposer(chartKey(chart), transpose));
    let ranges = $derived(barRanges(chart));
    /** The time goes after the metadata the chart starts with */
    let timeAt = $derived(chart.time == 'bars' ? Math.max(0, chart.lines.findIndex(line => !metaField(line))) : -1);
    let timeText = $derived(`${chart.beatsPerBar}/${chart.beatUnit} · ${chart.tempo} bpm`);

    const chordNames = (names: string[]) => names.map(name => isAnnotation(name) ? name.slice(1) : transposeChord(name));
    const shown = (line: ChartLine) => line.kind == 'key' && transpose ? { ...line, text: transposeKey(line.text, transpose) } : line;
    const onlyLine = $derived(chart.lines.length == 1);

    function placeholder(line: ChartLine): string {
        if (!placeholders) return '';
        const field = metaField(line);
        if (field) return metaLabel(field);
        return line.kind == 'section' ? 'Section name' : line.kind == 'comment' ? 'Comment' : onlyLine ? 'Type or paste lyrics and chords' : '';
    }
</script>

<div class="flex flex-col px-3 pb-10 pt-5 sm:px-10 sm:pt-7">
    {#each chart.lines as line, i (line.id)}
        {#if i == timeAt}
            {#if onTime}
                <button type="button" class="mb-3 mt-1 self-start rounded text-sm tabular-nums text-gray-500 hover:text-gray-900" title="Time" onclick={onTime}>{timeText}</button>
            {:else}
                <div class="mb-3 mt-1 text-sm tabular-nums text-gray-500">{timeText}</div>
            {/if}
        {/if}
        <ChartLineView line={shown(line)} index={i} chordNames={chordNames(line.chords.map(chord => chord.name))} guess={guessBars(chart, line)}
            firstBar={ranges[i]?.first ?? null} gutter={chart.time == 'bars' && !metaField(line)} active={isPlaying(timeline, activeBar, line)}
            marks={marks?.(i) ?? null} editing={!!marks} placeholder={placeholder(line)} />
    {/each}
</div>
