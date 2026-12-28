// Shared by the browser and the server.

/** Names go onto other people's screens: letters, digits and a little punctuation only. */
export const cleanName = name => String(name ?? '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} .'’-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14)

/** Room codes leave out what is easily mixed up (0/O, 1/I/L). */
export const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const CODE_LENGTH = 6
export const cleanCode = code => String(code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH)
