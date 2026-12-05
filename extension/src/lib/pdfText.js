// The text of a PDF, read with whichever pdf.js build the caller loaded.
export async function pdfText(bytes, pdfjs) {
  // pdf.js hands the buffer to its worker, so it gets a copy.
  const task = pdfjs.getDocument({ data: new Uint8Array(bytes).slice() });
  try {
    const doc = await task.promise;
    const pages = [];
    for (let n = 1; n <= doc.numPages; n += 1) {
      const { items } = await (await doc.getPage(n)).getTextContent();
      pages.push(items.map((item) => item.str + (item.hasEOL ? '\n' : '')).join(''));
    }
    return pages.join('\n').trim();
  } finally {
    await task.destroy();
  }
}

// A scan holds pictures of words, so next to nothing comes out of it.
export const looksScanned = (text) => text.replace(/\s/g, '').length < 40;
