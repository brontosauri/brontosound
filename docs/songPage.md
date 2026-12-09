# Song page

A song's page shows its title and artist (click either to edit both), its folder in storage, the selected document, and a player fixed to the bottom of the screen. On phones the folder and viewer go edge to edge, and the player is one bar that opens a sheet with every control.

- **Folder**: icons for everything in the song folder, browsable into subfolders. Accent icons open in Brontosound; grey ones can only be downloaded. Upload, or files dropped on the folder, go into the folder shown, one at a time; a name already there is refused. New chart creates `chart.bronto` there (`chart 2.bronto` if taken) and opens it in the editor.
- **Viewer**: the selected document. Charts are drawn the same way, whatever their format (below); files Brontosound can't show get a download panel. `.bronto` charts and Markdown can be edited; other charts are only read, and Edit a copy writes `<name>.bronto` next to them and opens it in the editor. In Markdown's editor Ctrl+S saves and leaving with unsaved changes asks first. Delete, here or in the player, removes the file from storage and unpins it.
- **Player**: one source at a time: an audio or MIDI file, or a chart's track (a metronome counting through its bars). Opening a file puts it in the player; opening a chart leaves the player alone, and Play in the viewer header (a metronome when the chart plays its bars) puts the chart there and plays it. Charts count in 1---2---1-2-3-4; meanwhile the section and the bar playback starts in flash with the clicks. × closes the player. Options shows the practice settings, pin and delete; a dot on it means a setting is off its default.

One document and one audio file can be pinned (`Song.pinnedDocument`, `Song.pinnedAudio`, paths relative to the song folder). Pinned files open with the page; with nothing pinned, the first document and the first audio file by name do. A synced chart and its audio file open together (below).

## Syncing

A chart named after an audio file next to it (`take.wav.bronto` for `take.wav`) is synced with it: its lines' timestamps say when they start in it ([.bronto](bronto.md)). The two open together: opening either puts the audio file in the player and the chart in the viewer, and the chart's Play plays the audio file. While it plays, the line playing is highlighted and kept in view, and in Bars its bar; a click on a line's timestamp, in the margin, plays from there.

**Sync**, in the viewer and in the editor, timestamps the lines. A chart that isn't synced lists the audio files in its folder: picking one makes `<audio file>.bronto`, a copy of the chart in any format (the chart stays as it is), or opens the one there. While syncing, the words are read-only and the first line without a timestamp is marked: Space plays, L gives the marked line the time heard (0.12 s earlier while playing, for reaction) and marks the next. A click marks a line and plays from 2 s before its timestamp; ↑ ↓ mark another, Del removes its timestamp, Ctrl+Z undoes, Esc stops. While editing, Remove timestamps (right click on a selection) removes the selected lines' timestamps. On phones, a bar over the keyboard has Play, the marked line's words (tap as it starts) and Undo.

## Formats

| Kind | Extensions | Opens in |
| --- | --- | --- |
| Chart ([.bronto](bronto.md)) | `.bronto` | viewer + editor, + player in Bars |
| ChordPro | `.cho .chopro .chordpro .crd .pro` | viewer |
| Synced lyrics (LRC) | `.lrc` | viewer |
| OnSong | `.onsong` | viewer |
| iReal Pro | `irealb://` links in `.html` (iReal Pro's export) or `.txt` | viewer + player |
| Lyrics, with or without chords over them | `.txt` | viewer |
| Markdown, PDF | `.md .pdf` | viewer |
| Audio | `.wav .mp3 .ogg .opus .flac .m4a .aac .aif .aiff` | player |
| MIDI | `.mid .midi` | player |

- ChordPro and LRC are read as .bronto is, in free time: metadata, sections (`{chorus}` recalls are one) and comments as lines, grids as bars, tabs as plain lines. What a chart can't show isn't read: formatting directives, `{define}`, notation sections (`abc`, `ly`, `svg`, `textblock`), directives with an instrument or user selector. OnSong and chords over lyrics are in free time too: only a .bronto chart counts bars.
- OnSong: [metadata block](https://onsongapp.com/docs/features/formats/onsong/metadata), `Verse 1:` labels, bracketed chords and chords over lyrics, `(instructions)` as comments; `# notes` are hidden.
- iReal Pro: the format isn't published; parsing follows ireal-renderer and ireal-reader (MIT). Charts are drawn as iReal Pro does, see below.

## iReal Pro charts

Drawn as an SVG in iReal Pro's own units (`iRealLayout.ts`): a page 480 wide scaled to the width, rows of 16 cells 28.7 wide and 74 apart. Positions and sizes were measured on iReal Pro's desktop app and iOS screenshots; none of its code or glyphs are used (it draws its own vector glyphs). Free fonts stand in, bundled through Fontsource (OFL):

- **Roboto Condensed** for chords. Small chords (`s`) keep their height and are drawn narrower; qualities sit low, the bass under a slash; text too wide for its cells is squeezed (`svgFit.ts`).
- **Arimo** for text: it has Arial's widths, which iReal Pro uses, and authors line rhythms up with spaces. `<*74…>` raises text (0 below the bar, 74 above). iOS draws ♩ ♪ about 0.8 em wide, so they get that room.
- **Noto Music** for ♭ ♯, segno, coda, fermata and repeat signs; **Noto Sans Sundanese** as iReal Pro uses it, for characters systems lack.

## Charts

Every chart but iReal Pro's is drawn the same way: its title and such, sections, comments, and chords over their letters. A chord takes the room of the letters (spaces too, at their own width) up to the next chord or bar line; when that's not enough, what follows moves right (`chartLayout.ts`, letters measured in Ubuntu on a canvas). In Bars, bar lines are thin rules, each line's first bar is numbered in the margin, and lines without bar lines show dashed ones where their bars likely start. A chord on a bar line is drawn just before it.

The editor is the chart with a caret: nothing moves between viewing and editing, and everything shown can be changed there. It saves as you type; Done goes back to viewing.

- Type, select, copy and paste as in a text editor. Copy gives ChordPro. Paste reads ChordPro, chords over lyrics, LRC or plain text in place; a whole chart pasted into an empty one brings its time and tempo. Ctrl+Shift+V pastes the words only; Paste chords only (right click) puts the copied chords on the lines with words from the caret on, at the same share of each line.
- **Chords**: click above a letter, or type `[` in the words; Enter or `]` puts the chord there, and what's typed next goes under it. Click a chord to change it (All N changes every one like it; emptied, it goes); drag it to another letter. The picker offers the chart's chords, then its key's.
- **Chords from the keyboard**: Ctrl+↑ goes up to the chord lane. ← → move along the letters, Ctrl+← → from chord to chord, ↑ ↓ to the lines around; a chord's name or Enter writes a chord there, Del removes it; Space holds it, so the arrows move it, until Space or Esc. Ctrl+↓ or Esc goes back to the words.
- **Sections and comments**: `@` on a blank line asks what it's for: Section or Comment (↑ ↓ and Enter, or a click; any other key leaves `@` as typed). "Verse 1", "Chorus", "[Bridge]"… alone on a line become sections on Enter too (Ctrl+Z keeps the words). Right click on a blank line, or on one of them, switches it; Backspace on an empty one makes it lyrics again.
- **Metadata**: "Title: …", "Artist: …", "Subtitle: …", "Key: …" or "Capo: …" on a line becomes that on Enter, as OnSong writes it; Backspace at its start turns it back into words.
- **Time**: Free time, or Bars with tempo, beats in a bar and bars per line (the menu, or a click on the time over the chart). `|` is a bar line; typed right after another, it comes with a space per beat between them, for chords to sit on. Bar lines drag along their line, through letters and spaces alike; a click on a dashed one makes the line's guesses bar lines, and dragging one does so too, with that one where it's dropped.
- On touch screens, hold a chord or a bar line still, then drag it. On phones the editor is full screen, with Chord, Undo, Redo and ⋯ (Section, Comment, Time) above the keyboard.

Typing goes through a hidden textarea (`textInput.ts`), so composed text (accents, phone keyboards) shows as it's composed. The pointer is `chartPointer.ts`, the chord lane's keys `laneKeys.ts`.

## Playing a chart

Charts play in Bars: a line lasts its bars, and the line and bar playing are highlighted. In free time a line's length isn't known, and a guess one bar off is no use for rehearsing: edit a copy and switch it to Bars. iReal charts play one pass of the form (`iRealForm.ts`): repeats, endings, D.C., D.S., codas; the chart highlights the bar written. Tempo and time come from the chart, else 120 bpm in 4/4. Other charts play as written: they have no repeat signs. Key in the player and in the viewer is the same control.

## Player

Space plays and pauses. Click the timeline to set a start point: every play starts there. Click it again to clear it, calling off a jump waiting for it. Drag across it to loop a part. Arrows move 5 s.

**Snap to** (in Options) makes clicks land on the start of the beat, bar or section clicked in, loops end at the end of the last one, and arrows move one of them. While playing, these jumps wait for the unit playing to end, to the sample, as Backline does; meanwhile where they go blinks on the beat (the playhead's mark, and the section), as a launched clip does in a DAW. Charts offer None, Beat, Bar and Section (the default, Bar for a chart with one section); MIDI files None, Beat and Bar (the default), with beats and bars from the file's time signatures, 4/4 without. Audio files hold no beats: none. The start point's label follows the unit; with a mouse, hovering the timeline shows where a click lands.

- Tempo (Speed for audio files), Transpose (semitones, ±12) and Pitch (cents, ±50) can be typed or stepped.
- Audio files are decoded in memory, so playback starts at once from any point. Speed and pitch change independently through [SoundTouch](https://github.com/cutterbl/SoundTouchJS) (an AudioWorklet), bypassed at the original speed and pitch. Formats the browser can't decode (AIFF outside Safari) can't be played.
- MIDI files play through a soundfont (sampled General MIDI instruments and drums) or a small built-in synth (oscillators, noise drums), with tracks that can be switched off. **Sound** picks which; see below.

## Soundfonts

The player offers the built-in synth, every folder in `data/soundfonts/`, then `soundfonts` in herd settings (`[{ "name": …, "url": … }]`). `defaultSoundfont` (a name) is where users start; each user's last pick is kept (`User.soundfont`). With neither, the first soundfont after the synth.

A soundfont is the [MIDI.js](https://github.com/gleitz/midi-js-soundfonts) layout: `<instrument>-mp3.js` per GM instrument, plus `percussion-mp3.js` for drums. Only the instruments a file uses are loaded. An instrument that can't load plays through the built-in synth; if none can, the player says so.

Each instrument is normalised when it loads: its samples are scaled so the loudest peak is full scale, keeping the notes' relative levels. Soundfonts are recorded well below that (FluidR3 peaks around -20 dBFS), so unscaled they'd play far quieter than the built-in synth. The soundfont's balance between instruments is lost; velocities and track switches still set the mix. A limiter on the MIDI output keeps chords from clipping, with either sound.

- **Self-hosted** (no third-party requests): `npm run fetch-soundfont` downloads FluidR3_GM (MIT, ~300 MB) into `data/soundfonts/FluidR3_GM/`, served to signed-in users by `/api/v1/soundfonts/<name>/<file>`. `npm run fetch-soundfont -- <name> [<base URL>]` for another one.
- **By URL**: e.g. `https://gleitz.github.io/midi-js-soundfonts/MusyngKite/` (no drums) or `https://paulrosen.github.io/midi-js-soundfonts/FluidR3_GM/`. Every browser that plays a MIDI file then fetches from that host. The server must allow CORS.

## Code

- `src/lib/songFiles/`: file kinds by extension, loading a file into a `SongDocument`.
- `src/lib/chart/`: the `Chart` model; `bronto.ts` reads .bronto, ChordPro and LRC and writes .bronto; `chartFromParsed.ts` turns parsed OnSong and chords over lyrics into charts; edits, bars, the room chords take, and `chartClock.ts`: the line and bar playing, on the metronome or along the audio file.
- `src/lib/chords/`: ChordPro syntax, the OnSong, chords-over-lyrics and iReal parsers (into `ParsedChart` and `IRealSong`), transposition, `chartTimeline.ts` (bars for the player).
- `src/lib/player/`: one engine per source, behind `PlaybackEngine`; `transport.svelte.ts` holds the practice controls, `snap.ts` the beats, bars and sections they snap to. MIDI notes go to `MidiInstruments`: `sampler.ts` (soundfonts) or `midiSynth.ts`.
- `src/lib/server/files/soundfonts.ts`: the soundfonts on offer and the user's pick; `PATCH /api/v1/me` remembers it.
- `src/lib/components/{songFolder,viewer,chart,player}/`: in `chart/`, `ChartView` draws a chart and `ChartEditor` edits one (its state in `chartEditor.svelte.ts`, syncing in `chartSync.svelte.ts`). Which audio file goes with which chart: `src/lib/songFiles/chartAudio.ts`. The page is in `src/routes/@[handle]/(app)/songbook/[songId]/[songSlug]/`.
- The song is the API's, at `/api/v1/bands/{band}/songs/{song}`: `PATCH` changes its title and artist (its folder keeps its name); `/tags`, `/pins` and `/folder` are its own. `/files?folder=` lists a folder of the song folder; `/files/{path}` reads, uploads (POST), saves (PUT) and deletes a file, by its path in the song folder, which can't leave it. Files are sent as `application/octet-stream`: adapter-node caps bodies at 512K unless `BODY_SIZE_LIMIT` is set (the Dockerfile sets 200M).
