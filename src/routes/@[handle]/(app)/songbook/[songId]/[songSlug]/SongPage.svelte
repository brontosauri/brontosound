<script lang="ts">
    import { secondsPerBar } from '$lib/chords/chartTimeline';
    import FolderBrowser from '$lib/components/songFolder/FolderBrowser.svelte';
    import DocumentViewer from '$lib/components/viewer/DocumentViewer.svelte';
    import PlayerBar from '$lib/components/player/PlayerBar.svelte';
    import { pathJoin } from '$lib/misc';
    import { can } from '$lib/permissions';
    import type { SongFile } from '$lib/songFiles/songFile';
    import { untrack } from 'svelte';
    import SongHeader from './SongHeader.svelte';
    import { SongPageState } from './songPage.svelte';

    /** Header, folder, viewer, and the player at the bottom of the screen (docs/songPage.md) */
    let { data } = $props();

    const song = $derived(data.song);
    const editable = $derived(can(data.brontoSession, 'songbook.write')); // else the page only shows and plays
    // One per song (+page.svelte keys it), from the first load
    const page = untrack(() => new SongPageState(song.id, data.rootFiles, data.folderError, {
        pinnedDocument: song.pinnedDocument ?? null,
        pinnedAudio: song.pinnedAudio ?? null,
    }));

    let position = $state(0); // in the player, seconds
    let activeBar = $derived(page.chartInPlayer && page.playerSource?.kind == 'chart'
        ? Math.floor(position / secondsPerBar(page.playerSource.timeline))
        : null);

    const isSame = (a: SongFile | null, b: SongFile) => a?.path == b.path;
</script>

<SongHeader songId={song.id} initialTitle={song.title} initialArtist={song.artist ?? ''} tags={song.tags.map((tag: { name: string }) => tag.name)} allTags={data.allTags}
    {editable} syncing={page.syncing} onSync={() => page.sync()} />

<!-- Edge to edge on phones -->
<div class="flex flex-col gap-6 max-sm:-mx-6">
    <FolderBrowser {editable} rootName={song.storedDirName} folderPath={page.folderPath} files={page.files} error={page.folderError}
        storagePath={pathJoin('', song.songsFolder, song.storedDirName, page.folderPath).replace(/\/$/, '')} uploads={page.uploads.filter(upload => upload.folder == page.folderPath)}
        isInViewer={file => isSame(page.viewerFile, file)}
        isInPlayer={file => isSame(page.playerSource?.file ?? null, file)}
        isPinned={file => page.isPinned(file)}
        onBrowse={path => page.browse(path)} onOpen={file => page.open(file)} onNewChart={() => page.newChart()}
        onUpload={files => page.upload(files)} onDismissUpload={upload => page.dismissUpload(upload)} />

    <DocumentViewer {editable} songId={song.id} file={page.viewerFile} document={page.document} error={page.documentError}
        pinned={!!page.viewerFile && page.pins.pinnedDocument == page.viewerFile.path} onTogglePin={() => page.togglePin('pinnedDocument')}
        playable={!!page.chartSource} inPlayer={page.chartInPlayer} onPlay={() => page.playChart()}
        bind:transpose={page.transpose} {activeBar}
        bind:editing={page.editing} bind:unsavedText={page.unsavedText} onCloseEditor={() => page.leaveEditor()}
        onSaveText={text => page.saveText(page.viewerFile!, text)} onEditCopy={() => page.editCopy()}
        onSaveChart={text => page.saveChart(page.viewerFile!, text)} onChartDone={chart => page.closeChart(chart)} onDelete={() => page.deleteFile(page.viewerFile!)} />
</div>

{#if page.playerSource}
    <PlayerBar {editable} songId={song.id} source={page.playerSource} autoplay={page.autoplay} chartInViewer={page.chartInPlayer} bind:transpose={page.transpose}
        bind:position pinned={!!page.playerFile && page.pins.pinnedAudio == page.playerFile.path} soundfonts={data.soundfonts} onTogglePin={() => page.togglePin('pinnedAudio')}
        onClose={() => page.closePlayer()} onDeleteFile={() => page.deleteFile(page.playerFile!)} />
{/if}
