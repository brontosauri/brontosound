/**
 * What a page changes on the server: one change at a time, in the order asked, so each response is the latest state.
 * `busy` while any waits; `error` tells why the last one failed
 */
export class Changes {
    error = $state('');
    #waiting = $state(0);
    #queue: Promise<unknown> = Promise.resolve();

    get busy(): boolean {
        return this.#waiting > 0;
    }

    /** Run `change` once those asked before are done: whether it was made */
    run(failure: string, change: () => Promise<unknown>): Promise<boolean> {
        this.#waiting++;
        const made = this.#queue.then(() => this.#attempt(failure, change));
        this.#queue = made;
        return made;
    }

    /** Never rejects, so the queue goes on */
    async #attempt(failure: string, change: () => Promise<unknown>): Promise<boolean> {
        this.error = '';
        try {
            await change();
            return true;
        } catch (error) {
            this.error = `${failure}: ${(error as Error).message}`;
            return false;
        } finally {
            this.#waiting--;
        }
    }
}
