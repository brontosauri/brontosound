<script lang="ts">
    // The herd at the bottom of the home page: hand-drawn brontosauruses in the orange's shades and sizes. Not the
    // Brontosound mark, which is never recoloured
    const HEAD_LOW = 'M10 24C9 18 15 13 23 13C30 13 34 18 34 24C35 38 44 54 62 60C70 62 76 58 86 53C100 46 122 44 138 54C150 61 158 72 166 82C176 94 188 104 199 112C186 112 168 106 152 99L150 128L136 128L136 104L130 104L130 126L119 126L118 100C108 103 96 103 88 100L88 128L74 128L74 104L69 104L69 126L59 126L58 92C50 84 40 66 31 44C29 37 25 31 19 31C14 31 10 28 10 24Z';
    const HEAD_UP = 'M14 12C13 6 19 1 27 1C34 1 38 6 38 12C38 32 44 52 62 60C70 62 76 58 86 53C100 46 122 44 138 54C150 61 158 72 166 82C176 94 188 104 199 112C186 112 168 106 152 99L150 128L136 128L136 104L130 104L130 126L119 126L118 100C108 103 96 103 88 100L88 128L74 128L74 104L69 104L69 126L59 126L58 92C50 82 38 58 35 32C34 25 30 19 24 19C18 19 14 16 14 12Z';

    // Notes above the singer's head, in the svg's units as seen (the group undoes the flip)
    const notes = [
        { x: 192, y: -22, scale: 1, fill: '#FE795D' },
        { x: 212, y: -42, scale: 0.7, fill: '#FFBCAD' },
    ];

    // Sizes are px at the full 320px height; the herd scales with the height it gets
    const px = (n: number) => `calc(${n} * 100cqh / 320)`;

    // Far ones first, pale and small; then the near ones
    const herd = [
        { path: HEAD_LOW, fill: '#FFD5CC', left: '4%', bottom: 34, width: 120, flip: true },
        { path: HEAD_UP, fill: '#FFBCAD', left: '25%', bottom: 36, width: 92 },
        { path: HEAD_UP, fill: '#FFD5CC', left: '57%', bottom: 34, width: 136, flip: true },
        { path: HEAD_LOW, fill: '#FFBCAD', left: '80%', bottom: 36, width: 104 },
        { path: HEAD_UP, fill: '#CC4522', left: '-3%', bottom: 10, width: 270, flip: true, eye: [24, 8] },
        { path: HEAD_LOW, fill: '#FE795D', left: '16%', bottom: 12, width: 156, eye: [20, 20] },
        { path: HEAD_LOW, fill: '#EF562F', left: `calc(16% + ${px(150)})`, bottom: 12, width: 70 },
        { path: HEAD_UP, fill: '#EB4F27', left: '37%', bottom: 8, width: 340, flip: true, eye: [24, 8], singing: true },
        { path: HEAD_LOW, fill: '#A5371B', left: '64%', bottom: 12, width: 200, eye: [20, 20] },
        { path: HEAD_UP, fill: '#FE795D', left: `calc(64% + ${px(196)})`, bottom: 12, width: 78 },
        { path: HEAD_UP, fill: '#EF562F', left: '86%', bottom: 10, width: 290, eye: [24, 8] },
    ];
</script>

<!-- Fills the space left in a flex column, 9-20rem; the inner box is the size container (on the flex item, cqh is 0) -->
<div aria-hidden="true" class="relative mt-auto min-h-36 max-h-80 flex-1 overflow-hidden">
    <div class="absolute inset-0 [container-type:size]">
        <div class="absolute inset-x-0 bottom-0 border-t border-primary-200 bg-primary-50" style="height: {px(44)}"></div>
        {#each herd as bronto, i (i)}
            <svg viewBox="0 0 200 130" overflow="visible" class="absolute" style="left: {bronto.left}; bottom: {px(bronto.bottom)}; width: {px(bronto.width)}; {bronto.flip ? 'transform: scaleX(-1)' : ''}">
                <path fill={bronto.fill} d={bronto.path} />
                {#if bronto.eye}<circle cx={bronto.eye[0]} cy={bronto.eye[1]} r="1.6" fill="#FFFFFF" />{/if}
                {#if bronto.singing}
                    <g transform="matrix(-1 0 0 1 200 0)">
                        {#each notes as note, i (i)}
                            <g transform="translate({note.x} {note.y}) scale({note.scale})" fill={note.fill}>
                                <ellipse cx="0" cy="12" rx="3.2" ry="2.4" transform="rotate(-20 0 12)" />
                                <ellipse cx="10" cy="9" rx="3.2" ry="2.4" transform="rotate(-20 10 9)" />
                                <path d="M2 12V2L13 -1V9H11.6V1.6L3.4 3.8V12Z" />
                            </g>
                        {/each}
                    </g>
                {/if}
            </svg>
        {/each}
    </div>
</div>
