// Shared by the browser and the server.

/** Names go onto other people's screens: letters, digits and a little punctuation only. */
export const cleanName = name => String(name ?? '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} .'’-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14)

/** Room codes leave out what is easily mixed up (0/O, 1/I/L). */
export const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const CODE_LENGTH = 6
export const cleanCode = code => String(code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH)

/** One line of chat: no control or invisible formatting characters, not too long. */
export const CHAT_LENGTH = 200
export const cleanChat = text => [...(typeof text === 'string' ? text : '').normalize('NFC').replace(/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, CHAT_LENGTH).join('')
