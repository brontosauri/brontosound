# .bronto

A song's lyrics and chords, with its structure: sections, bars, and where lines start in a recording. The song page saves charts as `.bronto` files; Backline reads them for a song's structure.

.bronto is [ChordPro](https://www.chordpro.org/chordpro/) with bar lines and [LRC](https://en.wikipedia.org/wiki/LRC_(file_format)) timestamps, in UTF-8. Brontosound reads ChordPro and LRC files the same way, always in free time: their bars, if any, aren't to be trusted.

```
{title: When the Saints Go Marching In}
{key: G}
{time: 4/4}
{tempo: 120}
{x_bars_per_line: 4}

{x_section: Intro}
|[G]    |[D7]    |[G]    |[D7]

{x_section: Verse 1}
{comment: Softly}
[0:09.60]Oh when the |[G]saints go |marching |in |
Oh when the |saints go |marching |[D7]in |
```

## Lines

- A chord goes in brackets right before the letter it's played on: `marching [D7]in`. One chord per letter: chords without words sit on spaces (`[G]   [D7]`). A chord right before a bar line (`[C]|`) is played just before it, at the end of the bar. `[*Stop]` is an annotation.
- **Sections**: `{x_section: Verse 1}` starts a section, which lasts until the next one. Any name goes: Intro, Special, Solo 2… ChordPro's `{start_of_verse}`, `{start_of_chorus}`, `{start_of_bridge}` (with their labels) and `{chorus}` recalls are read as sections too, and written back as `{x_section}`; other ChordPro apps ignore `x_` directives, so they don't show section names.
- **Comments**: `{comment: Softly}` (and ChordPro's `{c}`, `{ci}`, `{cb}`, `{highlight}`), drawn in a box.
- **Timestamps**: `[m:ss.cc]` at the start of a line is when the line starts in the song's recording, its pickup included. The recording is the audio file the chart is named after: `take.wav.bronto` is synced with `take.wav`, next to it.
- Blank lines are kept. `#` lines are notes for whoever edits the file: not shown, not kept.

## Bars

`{time}` and `{tempo}` together make the chart count bars; without them it's in free time, and bar lines are drawn but not counted.

- `|` starts a bar. The words before a line's first `|` are its pickup, sung at the end of the bar before. A bar with no words (`[C]number |[Cm] |`) is a chord held, or a rest.
- A line without `|` lasts `{x_bars_per_line}` bars (2 if not given). Sections, comments, metadata and blank lines take none: each line starts where the one before ends.
- `{time: 6/8}`: beats in a bar, and the beat's note value. `{tempo}`: beats per minute.
- Timestamps place the bars in a recording: between two timestamped lines, bars are spread evenly over the time between them, so a take without a click is followed; before the first and after the last, the tempo holds. One timestamp is enough for a take with a click. A timestamp not later than the one before is ignored. A pickup is taken to last a beat for each of its words but the first: at least one, less than a bar.

## Metadata

`{title}`, `{subtitle}`, `{artist}`, `{key}` and `{capo}` are lines of the chart, shown where they are (Brontosound writes the ones it starts with first, then the time). `{composer}` and `{lyricist}` are read as subtitles, LRC's `[ti:…]` and `[ar:…]` as title and artist. Other directives aren't read, and aren't written back.
