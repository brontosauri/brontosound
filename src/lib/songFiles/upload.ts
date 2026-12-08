import { apiUrl } from '$lib/api';
import type { SongParams } from '$lib/api/routes';
import { joinPath } from './songFile';

/** A file on its way to the song folder, shown in the folder until it's there */
export interface Upload {
    file: File;
    folder: string; // relative to the song folder
    progress: number | null; // 0 to 1, null while waiting its turn
    error: string | null;
}

/** Send a new file to the song folder, reporting progress (which fetch can't) */
export function uploadSongFile(song: SongParams, upload: Upload, onProgress: (fraction: number) => void): Promise<void> {
    return new Promise((resolve, reject) => {
        const request = new XMLHttpRequest();
        const path = joinPath(upload.folder, upload.file.name);
        request.open('POST', apiUrl('POST /bands/[band]/songs/[song]/files/[...path]', { params: { ...song, path } }));
        request.setRequestHeader('Content-Type', 'application/octet-stream');
        request.upload.onprogress = event => {
            if (event.lengthComputable) onProgress(event.loaded / event.total);
        };
        request.onload = () => {
            if (request.status < 300) resolve();
            else reject(new Error(errorMessage(request)));
        };
        request.onerror = () => reject(new Error('The connection failed'));
        request.send(upload.file);
    });
}

function errorMessage(request: XMLHttpRequest): string {
    if (request.status == 413) return 'The file is too big for the server';
    try {
        return JSON.parse(request.responseText).message;
    } catch {
        return request.statusText;
    }
}
