/**
 * Saving as you type: a change is saved once typing pauses, one save at a time, the latest text winning.
 * A failed save is tried again with the next change, or by `flush`.
 */
export class Autosave {
    status = $state<'saved' | 'saving' | 'unsaved'>('saved');
    error = $state<string | null>(null);
    private pending: string | null = null;
    private timer: ReturnType<typeof setTimeout> | undefined;
    private running: Promise<boolean> | null = null;

    constructor(private save: (text: string) => Promise<void>, private delay = 800) {}

    change(text: string) {
        this.pending = text;
        this.status = 'unsaved';
        clearTimeout(this.timer);
        this.timer = setTimeout(() => this.flush(), this.delay);
    }

    /** Save what's pending now; true once everything is saved */
    async flush(): Promise<boolean> {
        clearTimeout(this.timer);
        while (this.running) await this.running;
        if (this.pending === null) return !this.error;
        this.running = this.saveNext();
        const saved = await this.running;
        this.running = null;
        return saved && (this.pending === null || this.flush());
    }

    private async saveNext(): Promise<boolean> {
        const text = this.pending!;
        this.pending = null;
        this.status = 'saving';
        try {
            await this.save(text);
            this.error = null;
            this.status = this.pending === null ? 'saved' : 'unsaved';
            return true;
        } catch (e) {
            this.pending ??= text;
            this.error = (e as Error).message;
            this.status = 'unsaved';
            return false;
        }
    }
}
