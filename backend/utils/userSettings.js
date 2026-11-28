// Reading and validating the settings columns of a User (migration
// 20261128-01). Options and defaults live in shared/userSettings.json, so the
// frontend shows the same choices. Stored JSON may be null, a string (MariaDB
// returns JSON columns as text) or miss keys added later: settingsOf() always
// returns complete objects.

// Relative path on purpose (see utils/apiError.js).
const OPTIONS = require('../../shared/userSettings.json');

const { defaults: DEFAULTS } = OPTIONS;
const HEADER_COLORS = Object.keys(OPTIONS.headerColors);

function parse (value) {
  if (value == null) return {};
  if (typeof value === 'string') {
    try { return parse(JSON.parse(value)); } catch { return {}; }
  }
  return typeof value === 'object' && !Array.isArray(value) ? value : {};
}

// Keeps only the known keys, with the stored value when it has the right type.
function complete (stored, defaults, valid) {
  const source = parse(stored);
  const result = {};
  for (const [key, fallback] of Object.entries(defaults)) {
    result[key] = key in source && valid(key, source[key]) ? source[key] : fallback;
  }
  return result;
}

const isBool = (_key, value) => typeof value === 'boolean';

const PREFERENCE_CHECKS = {
  timer: v => typeof v === 'boolean',
  hideSolved: v => typeof v === 'boolean',
  theme: v => OPTIONS.themes.includes(v),
  locale: v => v === null || OPTIONS.locales.includes(v)
};
const validPreference = (key, value) => PREFERENCE_CHECKS[key](value);

/** The Vitrine: unique badge keys, at most pinnedMax (stored JSON may be text). */
function pinnedOf (value) {
  let list = value;
  if (typeof list === 'string') {
    try { list = JSON.parse(list); } catch { list = null; }
  }
  if (!Array.isArray(list)) return [...DEFAULTS.pinnedAchievements];
  return [...new Set(list.filter(k => typeof k === 'string'))].slice(0, OPTIONS.pinnedMax);
}

/** Every setting of `user`, with defaults filled in. */
function settingsOf (user) {
  const source = typeof user.toJSON === 'function' ? user.toJSON() : user;
  return {
    avatar: OPTIONS.avatars.includes(source.avatar) ? source.avatar : DEFAULTS.avatar,
    headerColor: HEADER_COLORS.includes(source.headerColor) ? source.headerColor : DEFAULTS.headerColor,
    titleKey: OPTIONS.titles.includes(source.titleKey) ? source.titleKey : DEFAULTS.titleKey,
    favoriteType: OPTIONS.favoriteTypes.includes(source.favoriteType) ? source.favoriteType : DEFAULTS.favoriteType,
    pinnedAchievements: pinnedOf(source.pinnedAchievements),
    privacy: complete(source.privacy, DEFAULTS.privacy, isBool),
    preferences: complete(source.preferences, DEFAULTS.preferences, validPreference),
    notifications: complete(source.notifications, DEFAULTS.notifications, isBool)
  };
}

/** Language for e-mails to `user`: the stored one, else `fallback`. */
function localeOf (user, fallback = 'de') {
  return settingsOf(user).preferences.locale || fallback;
}

const thisYear = () => new Date().getFullYear();

// Plain-field checks; each returns the cleaned value or undefined if invalid.
const FIELD_CHECKS = {
  city: v => (typeof v === 'string' && v.length <= OPTIONS.cityMax ? v.trim() : undefined),
  gender: v => (OPTIONS.genders.includes(v) ? v : undefined),
  birthyear: v => {
    if (v === null || v === '') return null;
    const year = Number(v);
    return Number.isInteger(year) && year >= 1900 && year <= thisYear() ? year : undefined;
  },
  bio: v => (typeof v === 'string' && v.length <= OPTIONS.bioMax ? v : undefined),
  avatar: v => (OPTIONS.avatars.includes(v) ? v : undefined),
  headerColor: v => (HEADER_COLORS.includes(v) ? v : undefined),
  // Only titles the user unlocked with a Gold tier (context.unlockedTitles).
  titleKey: (v, context) => (v === null || (OPTIONS.titles.includes(v) && context.unlockedTitles.includes(v)) ? v : undefined),
  // Vitrine: up to pinnedMax different badges the user has reached a tier of
  // (context.reachedKeys), in the order shown.
  pinnedAchievements: (v, context) => (Array.isArray(v) && v.length <= OPTIONS.pinnedMax &&
    new Set(v).size === v.length && v.every(k => typeof k === 'string' && context.reachedKeys.includes(k))
    ? [...v]
    : undefined),
  favoriteType: v => (v === null || v === '' ? null : OPTIONS.favoriteTypes.includes(v) ? v : undefined)
};

const OBJECT_CHECKS = {
  privacy: [DEFAULTS.privacy, isBool],
  preferences: [DEFAULTS.preferences, validPreference],
  notifications: [DEFAULTS.notifications, isBool]
};

// Fields whose check needs the user's achievements (UserController loads
// them only when the body has one of these).
const ACHIEVEMENT_FIELDS = ['titleKey', 'pinnedAchievements'];

/**
 * Validates a PATCH body. Only known fields are allowed; privacy,
 * preferences and notifications may be partial and are merged into the
 * stored values. `context` lists what the user unlocked:
 * { unlockedTitles, reachedKeys } (utils/achievements.js unlocked()).
 * Returns { changes } or { error: field }.
 */
function validatePatch (body, user, context = {}) {
  const ctx = { unlockedTitles: context.unlockedTitles || [], reachedKeys: context.reachedKeys || [] };
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'body' };
  const current = settingsOf(user);
  const changes = {};
  for (const [field, value] of Object.entries(body)) {
    if (FIELD_CHECKS[field]) {
      const clean = FIELD_CHECKS[field](value, ctx);
      if (clean === undefined) return { error: field };
      changes[field] = clean;
    } else if (OBJECT_CHECKS[field]) {
      const [defaults, valid] = OBJECT_CHECKS[field];
      if (!value || typeof value !== 'object' || Array.isArray(value)) return { error: field };
      for (const [key, v] of Object.entries(value)) {
        if (!(key in defaults) || !valid(key, v)) return { error: field };
      }
      changes[field] = { ...current[field], ...value };
    } else {
      return { error: field };
    }
  }
  return { changes };
}

module.exports = { OPTIONS, DEFAULTS, ACHIEVEMENT_FIELDS, settingsOf, localeOf, validatePatch };
