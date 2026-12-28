/** Removes EXIF (GPS, phone model), XMP and comments from a JPEG. Throws if it is not a JPEG. */
export function cleanJpeg(b: Buffer): Buffer {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) throw new Error('Not a JPEG photo');
  const out: Buffer[] = [b.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) throw new Error('Damaged JPEG photo');
    const m = b[i + 1];
    if (m === 0xff) { i++; continue; }
    if (m === 0xda) {
      // Keep picture data up to the end marker, and drop anything hidden after it.
      const end = b.lastIndexOf(Buffer.from([0xff, 0xd9]));
      out.push(b.subarray(i, end > i ? end + 2 : b.length));
      return Buffer.concat(out);
    }
    const len = b.readUInt16BE(i + 2);
    if (len < 2 || i + 2 + len > b.length) throw new Error('Damaged JPEG photo');
    const isMeta = (m >= 0xe1 && m <= 0xef) || m === 0xfe;
    if (!isMeta) out.push(b.subarray(i, i + 2 + len));
    i += 2 + len;
  }
  throw new Error('Damaged JPEG photo');
}
