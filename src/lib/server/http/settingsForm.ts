import { z } from 'zod';
import type { SettingEntry } from '$lib/components/settings/settingEntries';
import { Checkbox } from '$lib/schemas';

const Text = z.string().max(10_000);

/**
 * The schema of a settings form with `entries`: their values, by key. A secret left blank, or a field whose `enabledBy`
 * toggle is off (the browser doesn't send it), keeps its value: it isn't among them
 */
export function settingsFields(entries: SettingEntry[]) {
    const shape = Object.fromEntries(entries.map(entry => {
        const field = fieldOf(entry);
        return [entry.key, entry.enabledBy ? field.optional() : field];
    }));
    return z.object(shape).transform(values => {
        const changed = entries.filter(entry => {
            const enabled = !entry.enabledBy || values[entry.enabledBy] === true;
            const blankSecret = entry.kind == 'secret' && values[entry.key] === '';
            return enabled && !blankSecret;
        });
        return Object.fromEntries(changed.map(({ key }) => [key, values[key]]));
    });
}

function fieldOf(entry: SettingEntry): z.ZodType {
    if (entry.kind == 'toggle') return Checkbox;
    if (entry.kind == 'number') {
        return z.string().regex(/^\d+$/, `${entry.label}: a whole number, 0 or more`).transform(Number);
    }
    if (entry.kind == 'choice') {
        const values = entry.options.map(({ value }) => value);
        return z.string().refine(value => values.includes(value), `${entry.label}: one of ${values.join(', ')}`);
    }
    if (entry.kind == 'lines') {
        return Text.transform(lines => lines.split('\n').map(line => line.trim()).filter(Boolean));
    }
    if (entry.kind == 'secret') return Text;
    return Text.trim();
}
