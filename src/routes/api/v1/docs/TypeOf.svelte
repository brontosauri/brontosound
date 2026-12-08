<script lang="ts">
    // A type, written out, with its named schemas linked to their place under Schemas
    import type { TypePart } from './jsonSchema';

    let { type }: { type: TypePart[] } = $props();
</script>

<code class="font-mono text-sm text-gray-900">{#each type as part, i (i)}{#if typeof part == 'string'}{part}{:else}<a href="#schema-{part.ref}" class="text-primary-800 hover:text-primary-900">{part.ref}</a>{/if}{/each}</code>
