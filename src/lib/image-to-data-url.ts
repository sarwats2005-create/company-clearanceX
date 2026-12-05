/**
 * Shrinks a picked picture to at most `max` px on its longest side and returns it as a PNG data: URL (PNG keeps a
 * logo's transparency). Logos stay small enough to store in the database and print sharply. Browser only.
 */
export async function imageToDataUrl(file: File, max: number): Promise<string> {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bmp.width * scale));
    canvas.height = Math.max(1, Math.round(bmp.height * scale));
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png");
}
