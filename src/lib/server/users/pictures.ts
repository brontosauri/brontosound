import { error } from '@sveltejs/kit';
import { z } from 'zod';
import TypeOrm from '$lib/db';
import { Picture } from '$lib/db/entities/picture';
import { apiUrl } from '$lib/api';

// Avatars and band logos: PNG, JPEG or WebP, told apart by their bytes, never SVG (which can carry scripts). Users and
// bands keep their picture's id; the API shows its URL

export const MAX_PICTURE_BYTES = 500 * 1024;

const SIGNATURES: { mime: string, matches: (bytes: Uint8Array) => boolean }[] = [
    { mime: 'image/png', matches: bytes => [0x89, 0x50, 0x4e, 0x47].every((byte, i) => bytes[i] === byte) },
    { mime: 'image/jpeg', matches: bytes => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff },
    { mime: 'image/webp', matches: bytes => String.fromCharCode(...bytes.slice(0, 4)) == 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) == 'WEBP' },
];

/** The form that uploads one (PictureUpload.svelte) */
export const PictureForm = z.object({ picture: z.instanceof(File, { error: 'Choose a picture' }) });

/** Keeps an uploaded picture, replacing the `previous` one. Returns its id */
export async function savePicture(file: File, previous: string | null): Promise<string> {
    if (file.size == 0) error(400, 'Choose a picture');
    if (file.size > MAX_PICTURE_BYTES) error(413, 'Pictures can be 500 KB at most');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const mime = SIGNATURES.find(signature => signature.matches(bytes))?.mime;
    if (!mime) error(400, 'Pictures are PNG, JPEG or WebP');
    const pictures = await TypeOrm.getRepository(Picture);
    const { id } = await pictures.save(pictures.create({ data: Buffer.from(bytes), mime }));
    await deletePicture(previous);
    return id;
}

export async function deletePicture(id: string | null): Promise<void> {
    if (id) await (await TypeOrm.getRepository(Picture)).delete(id);
}

/** The picture, with its bytes */
export async function findPicture(id: string): Promise<Picture> {
    const pictures = await TypeOrm.getRepository(Picture);
    const picture = await pictures.createQueryBuilder('picture')
        .addSelect('picture.data')
        .where('picture.id = :id', { id })
        .getOne();
    if (!picture) error(404, 'No such picture');
    return picture;
}

/** Where the picture is, in the API */
export function pictureUrl(id: string | null): string | null {
    if (!id) return null;
    return apiUrl('GET /pictures/[id]', { params: { id } });
}
