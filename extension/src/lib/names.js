// Capitalised words a text uses that the known text never does, so a name the person never gave can be spotted.
const WORD = /[\p{L}\p{N}]+(?:[.'’-][\p{L}\p{N}]+)*[+#]*/gu;
const MONTH = /^(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sep(t(ember)?)?|oct(ober)?|nov(ember)?|dec(ember)?)$/;

export const wordsOf = (value) => value.match(WORD) ?? [];
const bare = (word) => word.replace(/['’]s$/, '');
export const plain = (word) => {
  const lower = bare(word).toLowerCase();
  return MONTH.test(lower) ? lower.slice(0, 3) : lower;
};
const startsSentence = (value, index) => /(^|[.!?•\n])["'“‘(\s]*$/.test(value.slice(0, index));

export const knownWords = (text) => new Set(wordsOf(text).map(plain));

// "I" and the first word of a sentence or bullet are capitalised anyway.
export function newNames(value, known) {
  const found = [];
  for (const { 0: word, index } of value.matchAll(WORD)) {
    if (!/\p{Lu}/u.test(word) || /^I(['’]|$)/.test(word) || startsSentence(value, index) || known.has(plain(word))) continue;
    found.push(bare(word));
  }
  return [...new Set(found)];
}
