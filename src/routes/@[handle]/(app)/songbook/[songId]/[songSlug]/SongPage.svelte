<script lang="ts">
    import type { Playhead } from '$lib/chart/chartClock';
    import type { SyncContext } from '$lib/components/chart/chartSync.svelte';
    import FolderBrowser from '$lib/components/songFolder/FolderBrowser.svelte';
    import DocumentViewer from '$lib/components/viewer/DocumentViewer.svelte';
    import PlayerBar from '$lib/components/player/PlayerBar.svelte';
    import { pathJoin } from '$lib/urls';
    import { can } from '$lib/auth/permissions';
    import type { SongFile } from '$lib/api/songbook';
    import { untrack } from 'svelte';
    import SongHeader from './SongHeader.svelte';
    import { SongPageState } from './songPage.svelte';

    /** Header, folder, viewer, and the player at the bottom of the screen (docs/songPage.md) */
    let { data } = $props();

    const song = $derived(data.song);
    const songParams = $derived({ band: data.band.id, song: data.song.id });
    const editable = $derived(can(data, 'songbook.write')); // else the page only shows and plays
    // One per song (+page.svelte keys it), from the first load
    const page = untrack(() => new SongPageState(songParams, data.rootFiles, data.folderError, song.pins));

    let player = $state<PlayerBar>();
    let position = $state(0); // in the player, seconds
    let playing = $state(false);
    let countInClick = $state<boolean | null>(null);
    let playhead = $derived<Playhead | null>(page.follows && { seconds: position, follows: page.follows, countInClick });

    const sync: SyncContext = {
        get audio() { return page.audio; },
        get audioFiles() { return page.audioFiles; },
        get position() { return position; },
        get playing() { return playing; },
        togglePlay: () => player?.togglePlay(),
        seek: seconds => player?.seek(seconds),
        cue: () => page.cueAudio(),
        start: () => page.startSync(),
        syncCopy: (audio, chart) => page.syncCopy(audio, chart),
    };

    const isSame = (a: SongFile | null, b: SongFile) => a?.path == b.path;
</script>

<SongHeader song={songParams} initialTitle={song.title} initialArtist={song.artist} tags={song.tags} allTags={data.allTags}
    {editable} externalStorage={data.externalStorage} syncing={page.syncingFolder} onSync={() => page.sync()} />

<!-- Edge to edge on phones -->
<div class="flex flex-col gap-6 max-sm:-mx-6">
    <FolderBrowser {editable} rootName={song.folder} folderPath={page.folderPath} files={page.files} error={page.folderError}
        storagePath={pathJoin('', data.songsFolder, song.folder, page.folderPath).replace(/\/$/, '')} uploads={page.uploads.filter(upload => upload.folder == page.folderPath)}
        isInViewer={file => isSame(page.viewerFile, file)}
        isInPlayer={file => isSame(page.playerSource?.file ?? null, file)}
        isPinned={file => page.isPinned(file)}
        onBrowse={path => page.browse(path)} onOpen={file => page.open(file)} onNewChart={() => page.newChart()}
        onUpload={files => page.upload(files)} onDismissUpload={upload => page.dismissUpload(upload)} />

    <DocumentViewer {editable} song={songParams} file={page.viewerFile} document={page.document} error={page.documentError}
        pinned={!!page.viewerFile && page.pins.document == page.viewerFile.path} onTogglePin={() => page.togglePin('document')}
        playable={!!page.chartSource} inPlayer={page.chartInPlayer} onPlay={() => page.playChart()}
        bind:transpose={page.transpose} {playhead} {sync} syncing={page.syncing}
        bind:editing={page.editing} bind:unsavedText={page.unsavedText} onCloseEditor={() => page.leaveEditor()}
        onSaveText={text => page.saveText(page.viewerFile!, text)} onEditCopy={() => page.editCopy()}
        onSaveChart={text => page.saveChart(page.viewerFile!, text)} onChartDone={chart => page.closeChart(chart)} onDelete={() => page.deleteFile(page.viewerFile!)} />
</div>

{#if page.playerSource}
    <PlayerBar bind:this={player} {editable} song={songParams} source={page.playerSource} autoplay={page.autoplay} chartInViewer={page.chartInPlayer} bind:transpose={page.transpose}
        bind:position bind:playing bind:countInClick pinned={!!page.playerFile && page.pins.audio == page.playerFile.path} soundfonts={data.soundfonts} onTogglePin={() => page.togglePin('audio')}
        onClose={() => page.closePlayer()} onDeleteFile={() => page.deleteFile(page.playerFile!)} />
{/if}
