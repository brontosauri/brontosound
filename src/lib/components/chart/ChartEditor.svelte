<script lang="ts">
    import { faCheck, faChevronDown, faEllipsis, faPause, faPlay, faPlus, faRotateLeft, faRotateRight } from '@fortawesome/free-solid-svg-icons';
    import { untrack } from 'svelte';
    import { MediaQuery } from 'svelte/reactivity';
    import Fa from 'svelte-fa';
    import { beforeNavigate } from '$app/navigation';
    import { writeBronto } from '$lib/chart/bronto';
    import type { Chart, ChartPos } from '$lib/chart/chart';
    import type { Playhead } from '$lib/chart/chartClock';
    import type { SongFile } from '$lib/api/songbook';
    import BottomSheet from '../controls/BottomSheet.svelte';
    import ToggleButton from '../controls/ToggleButton.svelte';
    import { Autosave } from './autosave.svelte';
    import ChordPicker from './ChordPicker.svelte';
    import DirectiveMenu, { DIRECTIVES } from './DirectiveMenu.svelte';
    import { ChartEditor, type Directive } from './chartEditor.svelte';
    import { ChartSync, type SyncContext } from './chartSync.svelte';
    import SyncButton from './SyncButton.svelte';
    import { laneKey } from './laneKeys';
    import { caretAt, hitAt } from './chartHits';
    import ChartMenu, { type MenuItem } from './ChartMenu.svelte';
    import ChartView from './ChartView.svelte';
    import { ChartPointer } from './chartPointer';
    import { textInput, type TextInputHandlers } from './textInput';
    import TimeSettings from './TimeSettings.svelte';

    /**
     * A .bronto chart, edited in place: the chart as drawn, with a caret (docs/songPage.md). Saved as you type;
     * Done goes back to viewing it. Full screen on phones, with a bar of tools above the keyboard.
     * Sync timestamps its lines along its audio file: the words are read-only meanwhile.
     */
    let { file, chart, sync, playhead, syncing, onSave, onDone }: {
        file: SongFile,
        chart: Chart,
        sync: SyncContext,
        playhead: Playhead | null, // when the player plays the chart or its audio file
        syncing: boolean, // start syncing
        onSave: (text: string) => Promise<void>,
        onDone: (chart: Chart) => void,
    } = $props();

    const autosave = new Autosave(text => onSave(text));
    const editor = new ChartEditor(untrack(() => chart), changed => autosave.change(writeBronto(changed)));
    const chartSync = new ChartSync(editor, untrack(() => sync));
    const phone = new MediaQuery('max-width: 639px');
    if (untrack(() => syncing)) chartSync.start();

    let sink = $state<HTMLTextAreaElement>();
    let area = $state<HTMLDivElement>();
    let menu = $state<{ x: number, y: number, items: MenuItem[] } | null>(null);
    let timeOpen = $state(false);
    let moreOpen = $state(false);
    let caretPlace = $state(''); // the textarea sits at the caret, for the keyboard's suggestions and so phones keep it in view
    let pickerPlace = $state('');
    let directivePlace = $state('');
    let directiveActive = $state(0);
    let viewport = $state<{ top: number, height: number } | null>(null); // a phone's screen above its keyboard
    let wordsOnly = false; // the next paste is Ctrl+Shift+V

    const focusSink = () => sink?.focus({ preventScroll: true });
    const pointer = new ChartPointer(editor, () => area, focusSink);

    async function done() {
        if (editor.chordEdit && !editor.finishChord(true)) return;
        if (await autosave.flush()) onDone(editor.chart);
    }

    beforeNavigate(() => { autosave.flush(); });
    $effect(() => {
        if (!chartSync.on) focusSink();
        return () => { autosave.flush(); };
    });

    /** While syncing, the keys are the player's (Space, ← →) and the sync's */
    function toggleSync() {
        if (chartSync.on) {
            chartSync.stop();
            focusSink();
        } else {
            if (editor.chordEdit && !editor.finishChord(true)) editor.finishChord(false);
            chartSync.start();
            sink?.blur();
        }
    }

    function closeChord(save: boolean) {
        if (editor.finishChord(save)) focusSink();
    }

    // The textarea and the chord picker follow the caret and the letter, wherever the lines put them
    $effect(() => {
        const { caret, chordEdit } = editor;
        void editor.chart; // a change moves the letters
        if (!area) return;
        const origin = area.getBoundingClientRect();
        const cell = (at: ChartPos) => area!.querySelector(`[data-line="${at.line}"] [data-ch="${at.ch}"]`);
        const place = (box: DOMRect, dy: number, dx: number) => `top: ${box.top - origin.top + area!.scrollTop + dy}px; left: ${Math.max(0, box.left - origin.left + dx)}px`;
        const caretCell = cell(editor.lane ?? caret);
        if (caretCell) {
            caretPlace = place(caretCell.getBoundingClientRect(), 0, 0);
            if (editor.directiveMenu !== null) directivePlace = place(caretCell.getBoundingClientRect(), caretCell.getBoundingClientRect().height + 4, 0);
            if (editor.focused && !chordEdit) caretCell.scrollIntoView({ block: 'nearest' });
        }
        const chordCell = chordEdit && cell({ line: chordEdit.line, ch: chordEdit.at });
        if (chordCell) {
            const box = chordCell.getBoundingClientRect();
            pickerPlace = place(box, box.height + 4, -Math.max(10, box.left + 262 - origin.right));
        }
    });

    // The time menu closes on a click elsewhere, or Escape
    $effect(() => {
        if (!timeOpen) return;
        const close = (event: Event) => {
            if (event instanceof KeyboardEvent) {
                if (event.key == 'Escape') timeOpen = false;
                return;
            }
            const inside = (event.target as Element).closest?.('[data-time-settings], [aria-controls="time-settings"]');
            if (!inside) timeOpen = false;
        };
        window.addEventListener('pointerdown', close);
        window.addEventListener('keydown', close);
        return () => {
            window.removeEventListener('pointerdown', close);
            window.removeEventListener('keydown', close);
        };
    });

    $effect(() => {
        const screen = window.visualViewport;
        if (!phone.current || !screen) return;
        const update = () => viewport = { top: screen.offsetTop, height: screen.height };
        update();
        screen.addEventListener('resize', update);
        screen.addEventListener('scroll', update);
        return () => {
            screen.removeEventListener('resize', update);
            screen.removeEventListener('scroll', update);
            viewport = null;
        };
    });

    // ---- Keys ----

    function onKeydown(event: KeyboardEvent) {
        if (event.isComposing) return;
        const { key } = event;
        const mod = (event.ctrlKey || event.metaKey) && !event.altKey;
        const handled = () => event.preventDefault();
        const letter = key.toLowerCase();
        if (editor.directiveMenu !== null && directiveKey(event)) return;
        if (key == 'Escape' && pointer.dragging) {
            handled();
            pointer.cancel();
        } else if (mod && letter == 'z') {
            handled();
            if (event.shiftKey) editor.redo();
            else editor.undo();
        } else if (mod && letter == 'y') {
            handled();
            editor.redo();
        } else if (editor.lane) {
            laneKey(editor, event);
        } else if (event.ctrlKey && key == 'ArrowUp') {
            handled();
            editor.enterLane();
        } else if (key == 'Escape') {
            if (editor.selection) editor.setCaret(editor.caret);
        } else if (mod) {
            if (letter == 'a') { handled(); editor.selectAll(); }
            else if (letter == 's') { handled(); autosave.flush(); }
            else if (letter == 'v' && event.shiftKey) wordsOnly = true;
            else if (key.startsWith('Arrow') || key == 'Home' || key == 'End') { handled(); editor.move(key, event.shiftKey, true); }
            else if (key == 'Backspace') { handled(); editor.backspace(true); }
            else if (key == 'Delete') { handled(); editor.deleteForward(true); }
        } else if (key.startsWith('Arrow') || key == 'Home' || key == 'End') {
            handled();
            editor.move(key, event.shiftKey, event.altKey);
        } else if (key == 'Backspace') {
            handled();
            editor.backspace(event.altKey);
        } else if (key == 'Delete') {
            handled();
            editor.deleteForward(event.altKey);
        } else if (key == 'Enter') {
            handled();
            editor.enter();
        }
    }

    /** L times the marked line, ↑ ↓ mark another, Del removes its timestamp, Esc stops syncing */
    function syncKey(event: KeyboardEvent) {
        if (!chartSync.on || event.altKey || (event.target as Element).closest?.('input, textarea, select')) return;
        const { key } = event;
        const letter = key.toLowerCase();
        if ((event.ctrlKey || event.metaKey) && (letter == 'z' || letter == 'y')) chartSync.undo(letter == 'y' || event.shiftKey);
        else if (event.ctrlKey || event.metaKey) return;
        else if (letter == 'l') chartSync.syncMarked();
        else if (key == 'ArrowUp' || key == 'ArrowDown') chartSync.step(key == 'ArrowUp' ? -1 : 1);
        else if (key == 'Delete' || key == 'Backspace') chartSync.removeMarkedTimestamp();
        else if (key == 'Escape') toggleSync();
        else return;
        event.preventDefault();
    }

    /** While syncing, a click on a line marks it */
    function onClick(event: MouseEvent) {
        if (!chartSync.on) return pointer.click(event);
        const hit = hitAt(event.target, event.clientX);
        if (hit) chartSync.mark(hit.line);
    }

    /** The `@` menu's keys: ↑ ↓ choose, Enter picks, Esc or any other key leaves `@` as typed. True if the key was the menu's. */
    function directiveKey(event: KeyboardEvent): boolean {
        if (event.key == 'ArrowDown' || event.key == 'ArrowUp') {
            directiveActive = (directiveActive + (event.key == 'ArrowDown' ? 1 : -1) + DIRECTIVES.length) % DIRECTIVES.length;
        } else if (event.key == 'Enter' || event.key == 'Tab') {
            editor.chooseDirective(DIRECTIVES[directiveActive].directive);
        } else {
            editor.chooseDirective(null);
            if (event.key != 'Escape') return false;
        }
        event.preventDefault();
        return true;
    }

    /** What's typed goes in the words; `[` writes a chord there instead, as in ChordPro */
    const typing: TextInputHandlers = {
        type: text => {
            if (editor.lane) return;
            if (text == '[') return chordAtCaret();
            editor.type(text);
            if (editor.directiveMenu !== null) directiveActive = 0;
        },
        compose: text => editor.compose(text),
        endComposition: () => editor.endComposition(),
        enter: () => editor.enter(),
        backspace: byWord => editor.backspace(byWord),
        deleteForward: byWord => editor.deleteForward(byWord),
    };

    function chordAtCaret() {
        const at = editor.selection?.start ?? editor.caret;
        editor.setCaret(at);
        editor.openChord(at.line, at.ch, 'text');
    }

    function onCopy(event: ClipboardEvent, cut = false) {
        const text = cut ? editor.cut() : editor.copy();
        if (text === null) return;
        event.clipboardData?.setData('text/plain', text);
        event.preventDefault();
    }

    function onPaste(event: ClipboardEvent) {
        event.preventDefault();
        editor.paste(event.clipboardData?.getData('text/plain') ?? '', wordsOnly ? 'words' : 'all');
        wordsOnly = false;
    }

    function onContextMenu(event: MouseEvent) {
        const hit = hitAt(event.target, event.clientX);
        if (!hit || chartSync.on) return;
        event.preventDefault();
        if (phone.current || pointer.touch) return; // holding is for dragging there
        if (editor.chordEdit) closeChord(true);
        focusSink();
        if (hit.kind == 'chord') {
            menu = { x: event.clientX, y: event.clientY, items: [
                { label: 'Change', run: () => editor.editChord(hit.id) },
                { label: 'Remove', keys: 'Del', run: () => editor.removeChord(hit.id) },
            ] };
            return;
        }
        const at = caretAt(hit, editor.lines);
        const selection = editor.selection;
        if (!selection || at.line < selection.start.line || at.line > selection.end.line) editor.setCaret(at);
        menu = { x: event.clientX, y: event.clientY, items: wordsMenu() };
    }

    /** The menu over the words: the clipboard, timestamps, and what the line is */
    function wordsMenu(): MenuItem[] {
        const items: MenuItem[] = [];
        if (editor.selection) {
            items.push(
                { label: 'Cut', keys: 'Ctrl+X', run: () => writeClipboard(editor.cut()) },
                { label: 'Copy', keys: 'Ctrl+C', run: () => writeClipboard(editor.copy()) },
            );
        }
        const stamped = editor.selectedTimestamps.length;
        if (stamped) {
            const label = stamped == 1 ? 'Remove timestamp' : 'Remove timestamps';
            items.push({ label, run: () => editor.removeSelectedTimestamps() });
        }
        items.push(
            { label: 'Paste', keys: 'Ctrl+V', run: () => pasteFromMenu('all') },
            { label: 'Paste chords only', run: () => pasteFromMenu('chords') },
        );
        if (editor.canSetKind) {
            items.push('separator');
            for (const { directive, label } of DIRECTIVES) {
                items.push({ label, checked: editor.caretKind == directive, run: () => toggleKind(directive) });
            }
        }
        return items;
    }

    /** The caret's line becomes that, or lyrics again if it is already */
    function toggleKind(directive: Directive) {
        editor.setKind(editor.caretKind == directive ? 'lyrics' : directive);
    }

    /** Touch drags need a listener that isn't passive, which Svelte's `ontouchmove` is */
    function notScrollingWhileDragging(element: HTMLElement) {
        element.addEventListener('touchmove', pointer.touchMove, { passive: false });
        return () => element.removeEventListener('touchmove', pointer.touchMove);
    }

    function writeClipboard(text: string | null) {
        if (text !== null) navigator.clipboard?.writeText(text);
    }

    async function pasteFromMenu(mode: 'all' | 'chords') {
        const text = await navigator.clipboard?.readText().catch(() => null) ?? editor.copiedText;
        if (text) editor.paste(text, mode);
        focusSink();
    }

    function openTimeSettings() {
        if (phone.current) moreOpen = true;
        else timeOpen = true;
    }

    function onBeforeUnload(event: BeforeUnloadEvent) {
        if (autosave.status == 'saved') return;
        autosave.flush();
        event.preventDefault();
    }

    let timeLabel = $derived(editor.chart.time == 'bars' ? `${editor.chart.beatsPerBar}/${editor.chart.beatUnit} · ${editor.chart.tempo} bpm` : 'Free time');
    const iconButton = 'inline-flex h-11 w-11 items-center justify-center rounded-lg text-gray-700 hover:bg-gray-100 disabled:text-gray-300 disabled:hover:bg-transparent focus:outline-none focus:ring-4 focus:ring-primary-300 sm:h-9 sm:w-9';
</script>

<svelte:window onbeforeunload={onBeforeUnload} onkeydown={syncKey} />

<!-- On phones: over the player (z-30), under the settings panel (z-40, drawn after it) -->
<div class="flex flex-col bg-white max-sm:fixed max-sm:inset-x-0 max-sm:top-0 max-sm:z-40 max-sm:h-[100dvh]"
    style={viewport ? `top: ${viewport.top}px; height: ${viewport.height}px` : ''}>
    <div class="flex min-h-[60px] shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-gray-200 py-2 pl-4 pr-3 sm:pl-5 sm:pr-4">
        <div class="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <span class="font-medium text-gray-900 [overflow-wrap:anywhere]">{file.name}</span>
            {#if autosave.error}
                <span class="text-[13px] text-red-700">Not saved: {autosave.error}</span>
            {:else if autosave.status == 'saved'}
                <span class="inline-flex items-center gap-1 text-[13px] text-gray-500"><Fa icon={faCheck} size="xs" />Saved</span>
            {:else}
                <span class="text-[13px] text-gray-500">Saving…</span>
            {/if}
        </div>
        <div class="flex items-center gap-1">
            {#if !phone.current}
                <div class="relative">
                    <button type="button" aria-haspopup="dialog" aria-expanded={timeOpen} aria-controls="time-settings" onclick={() => timeOpen = !timeOpen}
                        class="inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium tabular-nums text-gray-900 hover:bg-gray-100 focus:outline-none focus:ring-4 focus:ring-primary-300">
                        {timeLabel}<Fa icon={faChevronDown} size="xs" />
                    </button>
                    {#if timeOpen}
                        <div id="time-settings" data-time-settings role="dialog" aria-label="Time" class="absolute right-0 top-full z-30 mt-1 flex w-max flex-col gap-3 whitespace-nowrap rounded-lg border border-gray-200 bg-white p-3 shadow-lg">
                            <TimeSettings chart={editor.chart} onChange={time => editor.setTime(time)} itemClass="justify-between gap-6" />
                        </div>
                    {/if}
                </div>
                <SyncButton {sync} on={chartSync.on} class="mx-1 h-9 gap-2 px-3" onToggle={toggleSync} onPick={audio => sync.syncCopy(audio, editor.chart)} />
                <button type="button" class={iconButton} aria-label="Undo (Ctrl+Z)" title="Undo (Ctrl+Z)" disabled={!editor.canUndo} onclick={() => chartSync.undo()}><Fa icon={faRotateLeft} /></button>
                <button type="button" class={iconButton} aria-label="Redo (Ctrl+Y)" title="Redo (Ctrl+Y)" disabled={!editor.canRedo} onclick={() => chartSync.undo(true)}><Fa icon={faRotateRight} /></button>
            {/if}
            <button type="button" onclick={done}
                class="ml-1 inline-flex h-11 items-center rounded-lg bg-primary-700 px-4 text-sm font-medium text-white hover:bg-primary-800 focus:outline-none focus:ring-4 focus:ring-primary-300 sm:h-9">Done</button>
        </div>
    </div>

    <!-- The textarea inside takes the keyboard -->
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div bind:this={area} class="relative select-none [-webkit-touch-callout:none] max-sm:min-h-0 max-sm:flex-1 max-sm:overflow-y-auto"
        onpointerdown={chartSync.on ? undefined : pointer.down} onpointermove={pointer.move} onpointerup={pointer.up} onpointercancel={pointer.cancel}
        onpointerleave={pointer.leave} onclick={onClick} oncontextmenu={onContextMenu} {@attach notScrollingWhileDragging}>
        <textarea bind:this={sink} {@attach textInput(typing)} aria-label="The chart" spellcheck="false" autocomplete="off" rows="1"
            onkeydown={onKeydown} oncopy={event => onCopy(event)} oncut={event => onCopy(event, true)} onpaste={onPaste}
            onfocus={() => editor.focused = true} onblur={() => editor.focused = false}
            class="pointer-events-none absolute h-6 w-px resize-none overflow-hidden border-0 p-0 text-base opacity-0" style={caretPlace}></textarea>
        <ChartView chart={editor.chart} {playhead} timestamps={!!sync.audio} marked={chartSync.marked} follow={chartSync.on}
            marks={chartSync.on ? undefined : line => editor.marks(line)} placeholders={!chartSync.on} onTime={chartSync.on ? undefined : openTimeSettings} />
        {#if editor.directiveMenu !== null}
            <DirectiveMenu active={directiveActive} style={directivePlace} onPick={directive => { editor.chooseDirective(directive); focusSink(); }} />
        {/if}
        {#if editor.chordEdit && !phone.current}
            <ChordPicker edit={editor.chordEdit} suggestions={editor.chordSuggestions} sameChords={editor.sameChords} phone={false} style={pickerPlace}
                onDraft={draft => editor.setChordDraft(draft)} onToggleAll={() => editor.toggleChangeAll()}
                onDone={closeChord} onRemove={() => { editor.removeChord(editor.chordEdit!.id!); focusSink(); }} />
        {/if}
    </div>

    {#if phone.current}
        {#if chartSync.on}
            <!-- Over the player: play here, and tap as each line starts -->
            <div class="flex shrink-0 items-center gap-2 border-t border-gray-200 bg-white px-3 pb-3 pt-2">
                <button type="button" class="{iconButton} h-[52px] w-[52px] border border-gray-300" aria-label={sync.playing ? 'Pause' : 'Play'} onclick={() => sync.togglePlay()}>
                    <Fa icon={sync.playing ? faPause : faPlay} />
                </button>
                {#if chartSync.marked !== null}
                    <button type="button" class="h-[52px] min-w-0 flex-1 truncate rounded-lg bg-primary-700 px-4 text-base font-medium text-white hover:bg-primary-800"
                        onclick={() => chartSync.syncMarked()}>{chartSync.markedText || 'This line'}</button>
                {:else}
                    <span class="flex-1 text-center text-[15px] text-gray-600">Every line has a time</span>
                {/if}
                <button type="button" class="{iconButton} h-[52px] w-[52px] border border-gray-300" aria-label="Undo" disabled={!editor.canUndo} onclick={() => chartSync.undo()}><Fa icon={faRotateLeft} /></button>
            </div>
        {:else if editor.chordEdit}
            <ChordPicker edit={editor.chordEdit} suggestions={editor.chordSuggestions} sameChords={editor.sameChords} phone
                onDraft={draft => editor.setChordDraft(draft)} onToggleAll={() => editor.toggleChangeAll()}
                onDone={closeChord} onRemove={() => { editor.removeChord(editor.chordEdit!.id!); focusSink(); }} />
        {:else}
            <div class="flex shrink-0 items-center gap-0.5 border-t border-gray-200 bg-white px-2 py-1.5">
                <button type="button" class="inline-flex h-11 items-center gap-1.5 rounded-lg px-2.5 text-[15px] font-medium text-gray-900 hover:bg-gray-100"
                    onclick={chordAtCaret}><Fa icon={faPlus} size="sm" />Chord</button>
                <SyncButton {sync} plain class="h-11 gap-1.5 px-2.5 text-[15px]" onToggle={toggleSync} onPick={audio => sync.syncCopy(audio, editor.chart)} />
                <span class="flex-1"></span>
                <button type="button" class={iconButton} aria-label="Undo" disabled={!editor.canUndo} onclick={() => chartSync.undo()}><Fa icon={faRotateLeft} /></button>
                <button type="button" class={iconButton} aria-label="Redo" disabled={!editor.canRedo} onclick={() => chartSync.undo(true)}><Fa icon={faRotateRight} /></button>
                <button type="button" class={iconButton} aria-label="Chart settings" aria-haspopup="dialog" onclick={() => moreOpen = true}><Fa icon={faEllipsis} /></button>
            </div>
        {/if}
    {/if}
</div>

{#if menu}
    <ChartMenu x={menu.x} y={menu.y} label="Chart" items={menu.items} onClose={() => menu = null} />
{/if}

{#if moreOpen}
    <BottomSheet label="Chart settings" onClose={() => moreOpen = false}>
        <div class="flex flex-col gap-4 pt-2">
            <div class="grid grid-cols-2 gap-2">
                {#each DIRECTIVES as { directive, label } (directive)}
                    <ToggleButton on={editor.caretKind == directive} onclick={() => editor.setKind(editor.caretKind == directive ? 'lyrics' : directive)} class="h-11 justify-center text-[15px]">{label}</ToggleButton>
                {/each}
            </div>
            <TimeSettings chart={editor.chart} onChange={time => editor.setTime(time)} itemClass="justify-between" />
        </div>
    </BottomSheet>
{/if}
