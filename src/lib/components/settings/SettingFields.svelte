<script lang="ts">
    import SettingField from './SettingField.svelte';
    import type { SettingEntry } from './settingEntries';

    // A form's settings, editable. One with `enabledBy` is disabled while that toggle is off
    let { entries }: { entries: SettingEntry[] } = $props();
    let toggled = $state<Record<string, boolean>>({});
    const isOn = (key: string) => toggled[key] ?? entries.some(entry => entry.key == key && entry.kind == 'toggle' && entry.value);
</script>

<!-- Drawn again when disabled or enabled: Flowbite's Label keeps a disabled look once its field was -->
{#each entries as entry (entry.key)}
    {@const disabled = !!entry.enabledBy && !isOn(entry.enabledBy)}
    {#key disabled}
        <SettingField {entry} editable {disabled} onToggle={on => toggled[entry.key] = on} />
    {/key}
{/each}
