// The household code (docs/data-model.md, « Code format »): 8 characters without 0, O, 1, I or L,
// stored without the dash and shown as "7Q4M-X2KP". Shared by the forms and the route handlers.

export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 8;

/** What was typed → the stored form: uppercase, without spaces or dashes. Lookalikes are not guessed. */
export const normalizeCode = (typed: string) => typed.toUpperCase().replace(/[\s-]+/g, "");

/** A code that can exist: right length and alphabet (says nothing about whether it does). */
export const isCodeShape = (code: string) =>
  code.length === CODE_LENGTH && [...code].every((c) => CODE_ALPHABET.includes(c));

/** "7Q4MX2KP" → "7Q4M-X2KP"; a partial code is grouped the same way while typing. */
export const formatCode = (code: string) =>
  code.length > 4 ? `${code.slice(0, 4)}-${code.slice(4, CODE_LENGTH)}` : code;
