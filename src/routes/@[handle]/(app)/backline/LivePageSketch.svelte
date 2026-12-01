<!-- Backline's Live page, drawn in the accent tints: songs, the playhead, the bars -->
<svg role="img" aria-label="Backline's Live page" viewBox="0 0 320 180" class="h-auto w-full max-w-[320px]">
    <rect x="5" y="5" width="310" height="170" rx="10" class="fill-primary-50 stroke-primary-300" stroke-width="2" />
    <rect x="20" y="18" width="84" height="7" rx="3.5" class="fill-primary-200" />
    <rect x="268" y="16" width="32" height="11" rx="5.5" class="fill-primary-200" />
    <rect x="20" y="40" width="72" height="24" rx="4" class="fill-primary-500" />
    {#each [[96, 104], [204, 56], [264, 36]] as [x, width], i (i)}
        <rect {x} y="40" {width} height="24" rx="4" class="fill-primary-300" />
    {/each}
    {#each [[76, 136], [90, 196], [104, 96]] as [y, width], i (i)}
        <rect x="20" {y} {width} height="6" rx="3" class="fill-primary-200" />
    {/each}
    <line x1="62" y1="34" x2="62" y2="114" class="stroke-primary-700" stroke-width="2" stroke-linecap="round" />
    <rect x="20" y="124" width="280" height="40" rx="3" class="fill-white stroke-primary-300" stroke-width="1.5" />
    {#each { length: 13 }, i}
        <line x1={40 + i * 20} y1="124" x2={40 + i * 20} y2="164" class="stroke-primary-300" stroke-width="1.5" />
    {/each}
    {#each [34, 54, 94, 114, 134, 174, 194, 234, 254, 274] as x, i (i)}
        <rect {x} y="124" width="12" height="24" rx="1.5" class="fill-primary-400" />
    {/each}
</svg>
