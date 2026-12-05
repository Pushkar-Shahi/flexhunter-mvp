// Every figure a text states, so a new one can be spotted. "one" is too common to count.
const WORDS = {
  two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20,
  thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, dozen: 12, hundred: 100,
  thousand: 1000, lakh: 100000, million: 1000000, crore: 10000000, billion: 1000000000
};
const SCALE = { k: 1000, m: 1000000 };
const FIGURE = new RegExp(
  `(\\d+(?:,\\d{2,3})*(?:\\.\\d+)?)(?:([km])(?!\\p{L}))?|(?<!\\p{L})(${Object.keys(WORDS).join('|')})s?(?!\\p{L})`,
  'giu'
);

export const numbersIn = (text) =>
  [...String(text ?? '').matchAll(FIGURE)].map(([, digits, suffix, word]) =>
    word ? String(WORDS[word.toLowerCase()]) : String(Number(digits.replaceAll(',', '')) * (SCALE[suffix?.toLowerCase()] ?? 1))
  );
