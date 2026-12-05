export function toBase64(bytes) {
  const view = new Uint8Array(bytes);
  let binary = '';
  // In pieces: one call per byte is slow, and one call for all of them overflows.
  for (let i = 0; i < view.length; i += 0x8000) binary += String.fromCharCode(...view.subarray(i, i + 0x8000));
  return btoa(binary);
}
