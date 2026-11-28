// Texts of the e-mails the server sends, in German and English. The language
// is the one the visitor uses the site in: the frontend sends its locale as
// Accept-Language (frontend/src/services/Api.js); German is the default.

const MAIL_LOCALES = ['de', 'en'];

/** 'de' or 'en' for a request. */
function mailLocale (req) {
  const match = req && typeof req.acceptsLanguages === 'function' && req.acceptsLanguages(...MAIL_LOCALES);
  return MAIL_LOCALES.includes(match) ? match : 'de';
}

const SIGNATURE = {
  de: 'Mit freundlichen Grüßen\nIhr Logivilia Team',
  en: 'Best regards\nYour Logivilia team'
};

const TEXTS = {
  de: {
    forgot: ({ appUrl, link }) => ({
      subject: '[Logivilia] Informationen zum Zurücksetzen des Passworts',
      text: `Sie erhalten diese E-Mail, da Sie (oder jemand anderes) das Zurücksetzen des Passworts Ihres Accounts bei ${appUrl} beantragt hat.\n` +
        'Bitte klicken Sie auf folgenden Link oder kopieren Sie diesen in Ihren Browser, um diesen Prozess fertigzustellen.\n\n' +
        `${link} \n\n` +
        'Wenn Sie das Zurücksetzen Ihres Passworts nicht beantragt haben, ignorieren Sie bitte diese E-Mail und Ihr Passwort bleibt unverändert.\n\n' +
        SIGNATURE.de
    }),
    verify: ({ link }) => ({
      subject: '[Logivilia] Bitte bestätigen Sie Ihre E-Mail-Adresse',
      text: 'Willkommen bei Logivilia!\n\n' +
        'Bitte bestätigen Sie Ihre E-Mail-Adresse, indem Sie auf folgenden Link klicken oder ihn in Ihren Browser kopieren. ' +
        'Erst danach können Sie Kommentare schreiben und eigene Rätsel veröffentlichen.\n\n' +
        `${link} \n\n` +
        'Wenn Sie sich nicht bei Logivilia registriert haben, ignorieren Sie diese E-Mail bitte.\n\n' +
        SIGNATURE.de
    }),
    resetDone: () => ({
      subject: '[Logivilia] Passwort erfolgreich geändert',
      text: 'Sie erhalten diese E-Mail, da Sie das Passwort erfolgreich geändert haben.\n' +
        'Sie können sich nun mit Ihrem neuen Passwort anmelden.\n\n' +
        SIGNATURE.de
    }),
    puzzleSubmitted: ({ name, type, author, link }) => ({
      subject: `[Logivilia] Neues Rätsel zur Freigabe: ${name}`,
      text: `${author} hat ein Rätsel eingereicht, das auf Freigabe wartet:\n\n` +
        `${name} (${type})\n\n` +
        'Hier können Sie es ansehen, testen und freigeben oder zurückschicken:\n' +
        `${link} \n\n` +
        SIGNATURE.de
    }),
    puzzleApproved: ({ name, link }) => ({
      subject: `[Logivilia] Ihr Rätsel „${name}“ ist veröffentlicht`,
      text: `Gute Nachricht: Ihr Rätsel „${name}“ wurde geprüft und ist jetzt für alle sichtbar.\n\n` +
        `${link} \n\n` +
        'Vielen Dank für Ihren Beitrag!\n\n' +
        SIGNATURE.de
    }),
    puzzleRejected: ({ name, note, link }) => ({
      subject: `[Logivilia] Ihr Rätsel „${name}“ braucht noch Änderungen`,
      text: `Ihr Rätsel „${name}“ wurde geprüft, ist aber noch nicht veröffentlicht. Hinweis vom Admin:\n\n` +
        `${note}\n\n` +
        'Unter „Meine Rätsel“ können Sie es überarbeiten; beim Speichern wird es erneut eingereicht.\n' +
        `${link} \n\n` +
        SIGNATURE.de
    }),
    emailChange: ({ link }) => ({
      subject: '[Logivilia] Bitte bestätigen Sie Ihre neue E-Mail-Adresse',
      text: 'Sie möchten Ihr Logivilia-Konto auf diese E-Mail-Adresse umstellen.\n' +
        'Bitte bestätigen Sie die Adresse, indem Sie auf folgenden Link klicken oder ihn in Ihren Browser kopieren. ' +
        'Bis dahin bleibt Ihre bisherige Adresse gültig.\n\n' +
        `${link} \n\n` +
        'Wenn Sie das nicht beantragt haben, ignorieren Sie diese E-Mail bitte.\n\n' +
        SIGNATURE.de
    }),
    emailChangeNotice: ({ email }) => ({
      subject: '[Logivilia] Ihre E-Mail-Adresse soll geändert werden',
      text: `Für Ihr Logivilia-Konto wurde die neue E-Mail-Adresse ${email} angegeben. ` +
        'Sobald sie bestätigt ist, gehen alle E-Mails dorthin und Sie melden sich mit ihr an.\n\n' +
        'Wenn Sie das nicht waren, ändern Sie bitte sofort Ihr Passwort und melden Sie sich in den Einstellungen überall ab.\n\n' +
        SIGNATURE.de
    }),
    commentNew: ({ name, author, text, link, settings }) => ({
      subject: `[Logivilia] Neuer Kommentar zu „${name}“`,
      text: `${author} hat Ihr Rätsel „${name}“ kommentiert:

${text}\n\n` +
        `${link} \n\n` +
        `Sie bekommen höchstens eine solche E-Mail pro Tag und Rätsel. Abbestellen: ${settings}\n\n` +
        SIGNATURE.de
    }),
    commentReply: ({ name, author, text, link, settings }) => ({
      subject: `[Logivilia] ${author} hat auf Ihren Kommentar geantwortet`,
      text: `${author} hat auf Ihren Kommentar zu „${name}“ geantwortet:

${text}\n\n` +
        `${link} \n\n` +
        `Abbestellen: ${settings}\n\n` +
        SIGNATURE.de
    }),
    // Weekly: new puzzles by the people the user follows (utils/followMails.js).
    followDigest: ({ items, settings }) => ({
      subject: items.length === 1
        ? `[Logivilia] Neues Rätsel von ${items[0].author}`
        : `[Logivilia] ${items.length} neue Rätsel von Leuten, denen Sie folgen`,
      text: 'Diese Woche neu von Leuten, denen Sie folgen:\n\n' +
        items.map(i => `„${i.name}“ (${i.type}) von ${i.author}\n${i.link}`).join('\n\n') +
        `\n\nSie bekommen diese E-Mail höchstens einmal pro Woche. Abbestellen: ${settings}\n\n` +
        SIGNATURE.de
    }),
    test: () => ({
      subject: '[Logivilia] Test-E-Mail',
      text: 'Diese Test-E-Mail bestätigt, dass Logivilia E-Mails versenden kann.'
    })
  },
  en: {
    forgot: ({ appUrl, link }) => ({
      subject: '[Logivilia] Resetting your password',
      text: `You are receiving this e-mail because you (or someone else) asked to reset the password of your account at ${appUrl}.\n` +
        'Please click the following link, or copy it into your browser, to complete the process.\n\n' +
        `${link} \n\n` +
        'If you did not ask to reset your password, please ignore this e-mail and your password will stay unchanged.\n\n' +
        SIGNATURE.en
    }),
    verify: ({ link }) => ({
      subject: '[Logivilia] Please confirm your e-mail address',
      text: 'Welcome to Logivilia!\n\n' +
        'Please confirm your e-mail address by clicking the following link or copying it into your browser. ' +
        'Only then can you write comments and publish your own puzzles.\n\n' +
        `${link} \n\n` +
        'If you did not sign up for Logivilia, please ignore this e-mail.\n\n' +
        SIGNATURE.en
    }),
    resetDone: () => ({
      subject: '[Logivilia] Password changed',
      text: 'You are receiving this e-mail because you have successfully changed your password.\n' +
        'You can now log in with your new password.\n\n' +
        SIGNATURE.en
    }),
    puzzleSubmitted: ({ name, type, author, link }) => ({
      subject: `[Logivilia] New puzzle to review: ${name}`,
      text: `${author} submitted a puzzle that is waiting for review:\n\n` +
        `${name} (${type})\n\n` +
        'You can open, try and approve it or send it back here:\n' +
        `${link} \n\n` +
        SIGNATURE.en
    }),
    puzzleApproved: ({ name, link }) => ({
      subject: `[Logivilia] Your puzzle “${name}” is published`,
      text: `Good news: your puzzle “${name}” has been reviewed and is now visible to everyone.\n\n` +
        `${link} \n\n` +
        'Thank you for your contribution!\n\n' +
        SIGNATURE.en
    }),
    puzzleRejected: ({ name, note, link }) => ({
      subject: `[Logivilia] Your puzzle “${name}” needs changes`,
      text: `Your puzzle “${name}” has been reviewed but is not published yet. Note from the admin:\n\n` +
        `${note}\n\n` +
        'You can revise it under “My puzzles”; saving it submits it again.\n' +
        `${link} \n\n` +
        SIGNATURE.en
    }),
    emailChange: ({ link }) => ({
      subject: '[Logivilia] Please confirm your new e-mail address',
      text: 'You want to move your Logivilia account to this e-mail address.\n' +
        'Please confirm the address by clicking the following link or copying it into your browser. ' +
        'Until then your current address stays in use.\n\n' +
        `${link} \n\n` +
        'If you did not ask for this, please ignore this e-mail.\n\n' +
        SIGNATURE.en
    }),
    emailChangeNotice: ({ email }) => ({
      subject: '[Logivilia] Your e-mail address is about to change',
      text: `The new e-mail address ${email} was entered for your Logivilia account. ` +
        'Once it is confirmed, all e-mails go there and you log in with it.\n\n' +
        'If this was not you, please change your password at once and sign out everywhere in the settings.\n\n' +
        SIGNATURE.en
    }),
    commentNew: ({ name, author, text, link, settings }) => ({
      subject: `[Logivilia] New comment on “${name}”`,
      text: `${author} commented on your puzzle “${name}”:

${text}\n\n` +
        `${link} \n\n` +
        `You get at most one such e-mail per day and puzzle. Unsubscribe: ${settings}\n\n` +
        SIGNATURE.en
    }),
    commentReply: ({ name, author, text, link, settings }) => ({
      subject: `[Logivilia] ${author} replied to your comment`,
      text: `${author} replied to your comment on “${name}”:

${text}\n\n` +
        `${link} \n\n` +
        `Unsubscribe: ${settings}\n\n` +
        SIGNATURE.en
    }),
    followDigest: ({ items, settings }) => ({
      subject: items.length === 1
        ? `[Logivilia] New puzzle by ${items[0].author}`
        : `[Logivilia] ${items.length} new puzzles by people you follow`,
      text: 'New this week from people you follow:\n\n' +
        items.map(i => `“${i.name}” (${i.type}) by ${i.author}\n${i.link}`).join('\n\n') +
        `\n\nYou get this e-mail at most once a week. Unsubscribe: ${settings}\n\n` +
        SIGNATURE.en
    }),
    test: () => ({
      subject: '[Logivilia] Test e-mail',
      text: 'This test e-mail confirms that Logivilia can send e-mails.'
    })
  }
};

/**
 * { subject, text } of one e-mail.
 * @param {'forgot'|'verify'|'resetDone'|'test'|'puzzleSubmitted'|'puzzleApproved'|'puzzleRejected'|'emailChange'|'emailChangeNotice'|'commentNew'|'commentReply'|'followDigest'} kind
 * @param {string} locale
 * @param {object} [params]
 */
function mailText (kind, locale, params = {}) {
  const texts = TEXTS[MAIL_LOCALES.includes(locale) ? locale : 'de'];
  return texts[kind](params);
}

module.exports = { mailLocale, mailText, MAIL_LOCALES };
