async function pixels(bytes) {
  const picture = await createImageBitmap(new Blob([bytes], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const { width, height } = picture;
  const pen = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });
  pen.drawImage(picture, 0, 0);
  picture.close();
  return { width, height, rgba: pen.getImageData(0, 0, width, height).data };
}
function merged(p, count, last) {
  const n = p.width * Math.floor(p.height / count), from = new Uint32Array(p.rgba.buffer);
  const to = new Uint32Array(n), a = n, b = 2 * n, l = last && new Uint32Array(last.rgba.buffer);
  if (l) for (let i = 0; i < n; i++) to[i] = (from[i] & 255) | (from[a + i] & 255) << 8 | (from[b + i] & 255) << 16 | (l[i] & 255) << 24;
  else for (let i = 0; i < n; i++) to[i] = (from[i] & 255) | (from[a + i] & 255) << 8 | (from[b + i] & 255) << 16 | 0xff000000;
  return { width: p.width, height: n / p.width, rgba: new Uint8Array(to.buffer) };
}
onmessage = async ({ data: { id, files, planes } }) => {
  try {
    const [stack, kind, thirds, moves] = await Promise.all(files.map(pixels));
    const relief = merged(stack, planes, kind), lacquer = merged(thirds, 3);
    const n = relief.width * relief.height;
    if (planes === 4 && lacquer.width === relief.width) {
      for (let i = 0; i < Math.min(n, lacquer.rgba.length / 4); i++) lacquer.rgba[i * 4 + 3] = stack.rgba[(3 * n + i) * 4];
    }
    const sheets = [relief, lacquer];
    if (moves) sheets.push({ width: moves.width, height: moves.height, rgba: new Uint8Array(moves.rgba.buffer) });
    postMessage({ id, sheets }, sheets.map(s => s.rgba.buffer));
  } catch (e) {
    postMessage({ id, error: String(e) });
  }
};
