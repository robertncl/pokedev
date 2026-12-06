// Arabic-Indic, Persian, Devanagari and Bengali digits.
const NATIVE_DIGITS = /[٠-٩۰-۹०-९০-৯]/g;
const DIGIT_ZEROS = [0x660, 0x6f0, 0x966, 0x9e6];

// Folds what shouldn't matter when searching: case, accents ("flabebe" finds
// Flabébé), full-width characters, hiragana vs katakana, native digits,
// spaces and punctuation.
export const normalize = (value) =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60))
    .replace(NATIVE_DIGITS, (c) => {
      const code = c.charCodeAt(0);
      return String(code - DIGIT_ZEROS.find((zero) => code >= zero && code <= zero + 9));
    })
    .replace(/[^\p{L}\p{M}\p{N}]/gu, '');
