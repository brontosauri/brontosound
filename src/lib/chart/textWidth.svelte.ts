import type { Measure } from './chartLayout';

/**
 * Text widths in the chart's fonts, measured on a canvas. Until Ubuntu has loaded they are the fallback font's;
 * `fonts.ready` turns true when it has, so layouts that read it are measured again.
 */

export const LETTER_FONT = '17px Ubuntu';
export const CHORD_FONT = 'bold 15px Ubuntu';

export const fonts = $state({ ready: false });

let context: CanvasRenderingContext2D | null | undefined;
let widths: Record<string, number> = {};

function width(text: string, font: string): number {
    if (context === undefined) context = startMeasuring();
    if (!context) return text.length * 9; // on the server: the chart is measured again in the browser
    const key = font + text;
    if (widths[key] === undefined) {
        context.font = font;
        widths[key] = context.measureText(text).width;
    }
    return widths[key];
}

function startMeasuring(): CanvasRenderingContext2D | null {
    if (typeof document == 'undefined') return null;
    Promise.all([document.fonts.load(LETTER_FONT), document.fonts.load(CHORD_FONT)]).then(() => {
        widths = {};
        fonts.ready = true;
    });
    return document.createElement('canvas').getContext('2d');
}

export const measure: Measure = {
    letter: char => width(char, LETTER_FONT),
    chord: name => width(name, CHORD_FONT),
};
