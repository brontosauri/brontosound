/**
 * The chart's keyboard input. A hidden textarea has the focus and stays empty: what's typed into it goes to the
 * editor instead. Composed text (accents, phone keyboards) arrives as it's composed, so it shows at once.
 * Keys that don't type (arrows, Enter, Backspace…) are the editor's keydown handler's: those that reach here
 * are the ones phone keyboards send without a key.
 */
export interface TextInputHandlers {
    type: (text: string) => void;
    compose: (text: string) => void; // replaces what was composed so far
    endComposition: () => void;
    enter: () => void;
    backspace: (byWord: boolean) => void;
    deleteForward: (byWord: boolean) => void;
}

/** A Svelte attachment for the hidden textarea */
export function textInput(handlers: TextInputHandlers) {
    return (sink: HTMLTextAreaElement) => {
        let composing = false;

        const onBeforeInput = (event: InputEvent) => {
            if (composing || event.inputType == 'insertCompositionText') return; // read on input
            event.preventDefault();
            switch (event.inputType) {
                case 'insertText': return event.data && handlers.type(event.data);
                case 'insertLineBreak': case 'insertParagraph': return handlers.enter();
                case 'deleteContentBackward': return handlers.backspace(false);
                case 'deleteWordBackward': return handlers.backspace(true);
                case 'deleteContentForward': return handlers.deleteForward(false);
                case 'deleteWordForward': return handlers.deleteForward(true);
            }
        };
        const onInput = () => {
            if (composing) handlers.compose(sink.value);
            else if (sink.value) { // a browser that didn't announce it
                handlers.type(sink.value);
                sink.value = '';
            }
        };
        const onCompositionStart = () => composing = true;
        const onCompositionEnd = (event: CompositionEvent) => {
            composing = false;
            handlers.compose(event.data ?? sink.value);
            handlers.endComposition();
            sink.value = '';
        };

        sink.addEventListener('beforeinput', onBeforeInput);
        sink.addEventListener('input', onInput);
        sink.addEventListener('compositionstart', onCompositionStart);
        sink.addEventListener('compositionend', onCompositionEnd);
        return () => {
            sink.removeEventListener('beforeinput', onBeforeInput);
            sink.removeEventListener('input', onInput);
            sink.removeEventListener('compositionstart', onCompositionStart);
            sink.removeEventListener('compositionend', onCompositionEnd);
        };
    };
}
