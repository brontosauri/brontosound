<script lang="ts">
    /** A metronome, sized and coloured as the text around it: what plays a chart's bars */
    let { class: className = '' }: { class?: string } = $props();
</script>

<svg viewBox="0 0 16 16" class="h-[1em] w-[1em] {className}" fill="currentColor" aria-hidden="true">
    <path d="M6.2 1h3.6l3.6 13.2a.65.65 0 0 1-.63.8H3.23a.65.65 0 0 1-.63-.8zM4.4 11.5h7.2L9.1 2.4H6.9z" fill-rule="evenodd" />
    <path d="M7.6 11.4 12.9 3.2l1.05.7-5 7.5z" />
</svg>
