<script lang="ts">
    import NumberStepper from '../controls/NumberStepper.svelte';
    import SegmentedControl from '../controls/SegmentedControl.svelte';
    import type { Chart } from '$lib/chart/chart';
    import type { ChartTime } from './chartEditor.svelte';

    /** Free time, or Bars with their tempo, beats and bars per line */
    let { chart, onChange, itemClass = '' }: {
        chart: Chart,
        onChange: (time: Partial<ChartTime>) => void,
        itemClass?: string, // each control's layout
    } = $props();

    const options: { value: Chart['time'], name: string }[] = [{ value: 'free', name: 'Free time' }, { value: 'bars', name: 'Bars' }];
</script>

<SegmentedControl label="Time" {options} bind:value={() => chart.time, time => onChange({ time })} class={itemClass} />
{#if chart.time == 'bars'}
    <NumberStepper label="Tempo" bind:value={() => chart.tempo, tempo => onChange({ tempo })} min={20} max={300} unit="bpm" decreaseLabel="Slower" increaseLabel="Faster" class={itemClass} />
    <NumberStepper label="Beats in a bar" bind:value={() => chart.beatsPerBar, beatsPerBar => onChange({ beatsPerBar })} min={1} max={16} decreaseLabel="Fewer beats" increaseLabel="More beats" class={itemClass} />
    <NumberStepper label="Bars per line" bind:value={() => chart.barsPerLine, barsPerLine => onChange({ barsPerLine })} min={1} max={16} decreaseLabel="Fewer bars per line" increaseLabel="More bars per line" class={itemClass} />
{/if}
