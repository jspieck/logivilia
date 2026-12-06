<template>
  <div class="privacy-page">
    <template v-if="locale === 'en'">
      <h2>Privacy</h2>
      <p class="notice">This is a courtesy translation. Only the German version is legally binding.</p>
      <p>
        This page describes what data Logivilia stores, what for, and how you can view or delete it.
        The controller is the operator named in the <router-link to="/impressum" class="navLink">legal notice</router-link>;
        you will also find the contact details for privacy questions there.
      </p>

      <h3>Without an account</h3>
      <p>You can solve all puzzles without an account. In that case Logivilia does not store any personal data in its database.</p>
      <ul>
        <li>
          <strong>Server logs:</strong> The server logs every request (IP address, time, requested address,
          browser identifier, referrer). The logs are used for operation and troubleshooting and are deleted by the host according to its retention periods.
        </li>
        <li>
          <strong>Abuse protection:</strong> For login, registration, password reset, solution checks and saving drafts, the server counts
          requests per IP address. These counters are kept in memory only and expire after at most 15 minutes.
        </li>
        <li>
          <strong>In your browser:</strong> Your login (a token and your user profile) is kept in <em>sessionStorage</em> and deleted when
          you close the tab. In <em>localStorage</em> we remember whether you have acknowledged the cookie notice, your
          language, whether the site is shown light, dark or like your device, the puzzle you opened last (number, type and name, for “Continue” on the start page), your unfinished
          games with their time, and, without an account, your best time per puzzle and one editor draft per puzzle type. A puzzle solved without a connection
          is kept there (answer, time and, if logged in, your user number) until it has been sent. For offline play the
          browser also keeps a copy of the app and of the puzzles you opened (no personal data). Logivilia sets no tracking or advertising cookies and uses no analytics services.
        </li>
      </ul>

      <h3>With an account</h3>
      <p>When you sign up, we store:</p>
      <ul>
        <li><strong>Account data:</strong> username, e-mail address, password (as a hash only), role, registration date,
          whether your e-mail address is confirmed, when you last changed your password, and temporarily the tokens from confirmation and password links (as a hash only).
          While you change your e-mail address, we also keep the new address until you confirm it.</li>
        <li><strong>Signed-in devices:</strong> for every login we store browser, operating system and kind of device
          (computer, phone or tablet, read from the browser identifier), the time of the login and of the last activity, and when the login expires (after one week).
          We store neither your IP address nor your location. You see the list under <strong>Settings › Account &amp; security</strong>
          and can sign out one device or all of them there; signing out deletes the entry. Expired entries are deleted at your next login, all of them when you delete your account.</li>
        <li><strong>Profile:</strong> your profile picture (one of the animals offered), the colour of your profile header and your favourite puzzle type.
          They are visible to everyone on your public profile.</li>
        <li><strong>Optional profile details:</strong> gender, year of birth, city and “About me”.
          “About me” is visible to everyone on your public profile; city, gender and age only if you allow it under
          <strong>Settings › Privacy</strong> (city is shown by default, gender and age are not). You can change or clear the details at any time.</li>
        <li><strong>Settings:</strong> your choices under Privacy (which details are shown, whether you appear in the leaderboard),
          your puzzle settings (timer, hiding solved puzzles, light or dark display, language) and which e-mails you want to receive.
          We use the language for the e-mails we send you.</li>
        <li><strong>Activity:</strong> which puzzles you solved, when and in what best time, your unfinished puzzles
          (saved game and time, so you can continue on another device; deleted once the puzzle is solved or restarted), your ratings, comments and upvotes, and the
          puzzles you have published. Solved puzzles appear as numbers on your profile and, unless you switch it off under Privacy, in the leaderboard,
          comments appear with your username below the puzzle.</li>
        <li><strong>Your own puzzles:</strong> drafts from the editors (content, name and time of the last save), so you can
          continue on any device; a draft is deleted when you delete it or submit the puzzle made from it. An admin reviews
          submitted puzzles before they are published; until then only you and the admins can see them. For this we store
          the review status and, if an admin sends a puzzle back for revision, the admin's note.</li>
        <li><strong>Achievements, XP and level:</strong> from your activity (solved puzzles and times, published puzzles,
          other players' solves and ratings of your puzzles, your ratings, upvotes on your comments) we work out achievement tiers
          (Bronze, Silver, Gold) and store which tier you reached when. Your XP and level follow from them.
          Reached tiers are kept even if the numbers change later. Your level is visible to everyone on your public profile,
          as is a title if you choose one under <strong>Settings › Profile</strong>, and the up to three achievements you pin to the
          <strong>showcase</strong> (Achievements tab). How rare a tier is, we only show as a share of all players, without names.</li>
        <li><strong>Learning paths:</strong> when you are logged in, we store which lessons under <strong>Learn</strong> you finished and when,
          so your progress follows you to other devices and counts for the "Graduate" achievement. Lessons you finished before logging in
          are kept in your browser and added to your account when you log in. Without an account, progress stays in your browser only.</li>
        <li><strong>Public profile, following and reports:</strong> everyone can see your public profile with your published puzzles
          (with solves and ratings by other players), your latest comments, your showcase and – unless you switch it off under
          <strong>Settings › Privacy</strong> – your recently solved puzzles, your ranks and, for logged-in players, a comparison of their
          numbers with yours. If you follow someone, we store whom you follow and since when; the person sees that you follow them,
          everyone else only sees the number of followers. If you report a profile, we store the reason, your optional description and
          who reported it; only the admins see this, never the reported person. A report is kept until the reporting or the reported
          account is deleted.</li>
      </ul>
      <p>
        Your e-mail address is never public. We only use it for the confirmation link, password resets,
        confirming a password change, changing your e-mail address (a confirmation link to the new address and a notice to the
        previous one), messages about your submitted puzzles (approved, or sent back for revision with
        the admin's note) and, if you have not switched them off under <strong>Settings › Notifications</strong>, messages about
        new comments on your puzzles (at most one per day and puzzle) and replies to your comments, each with the commenter's
        username and the comment, as well as a weekly e-mail listing the new puzzles of the people you follow. Admins also receive an e-mail with your username and the puzzle's name when you submit a puzzle.
        The e-mails are sent via Logivilia's own mail server.
        The legal basis is the performance of the user agreement (Art. 6 (1) (b) GDPR); for the optional
        profile details it is your consent (Art. 6 (1) (a) GDPR), which you can withdraw by deleting the details.
      </p>

      <h3>External content</h3>
      <p>
        When you open the site, your browser loads icons and fonts from <em>unpkg.com</em>, <em>cdn.materialdesignicons.com</em>
        and <em>use.fontawesome.com</em>. Some logic puzzles show images loaded from other websites. For technical reasons,
        these providers receive your IP address.
      </p>

      <h3>Your rights</h3>
      <p>
        You have the right to access, rectification, erasure, restriction of processing, data portability and objection,
        as well as the right to lodge a complaint with a data protection supervisory authority. You can exercise two of them yourself when
        logged in, under <strong>Settings › My data</strong>:
      </p>
      <ul>
        <li><strong>Download data:</strong> all data stored for your account, including your settings, signed-in devices, achievements, finished lessons, whom you follow, who follows you and the profiles you reported, as a JSON file.</li>
        <li><strong>Delete account:</strong> immediately deletes your account with solved puzzles, ratings, comments, upvotes, achievements, finished lessons,
          follows (both ways), reports made by you or about you, drafts, signed-in devices and puzzles that were not published yet.
          Puzzles you have published remain available to other players, but are no longer linked to your account.</li>
      </ul>
      <p>For anything else, write to us at the address given in the legal notice.</p>
    </template>
    <template v-else>
      <h2>Datenschutz</h2>
      <p>
        Diese Seite beschreibt, welche Daten Logivilia speichert, wofür und wie Sie sie einsehen oder löschen können.
        Verantwortlich ist der im <router-link to="/impressum" class="navLink">Impressum</router-link> genannte Betreiber;
        dort finden Sie auch die Kontaktdaten für Fragen zum Datenschutz.
      </p>

      <h3>Ohne Konto</h3>
      <p>Sie können alle Rätsel ohne Konto lösen. Dabei speichert Logivilia keine personenbezogenen Daten in seiner Datenbank.</p>
      <ul>
        <li>
          <strong>Server-Logs:</strong> Der Server protokolliert jede Anfrage (IP-Adresse, Zeitpunkt, aufgerufene Adresse,
          Browserkennung, Referrer). Die Logs dienen dem Betrieb und der Fehlersuche und werden vom Hoster nach dessen Fristen gelöscht.
        </li>
        <li>
          <strong>Missbrauchsschutz:</strong> Für Anmeldung, Registrierung, Passwort-Zurücksetzen, die Lösungsprüfung und das Speichern von Entwürfen zählt der Server
          Anfragen pro IP-Adresse. Diese Zähler liegen nur im Arbeitsspeicher und verfallen nach höchstens 15 Minuten.
        </li>
        <li>
          <strong>Im Browser:</strong> Ihre Anmeldung (ein Token und Ihr Benutzerprofil) liegt im <em>sessionStorage</em> und wird beim
          Schließen des Tabs gelöscht. Im <em>localStorage</em> merken wir uns, ob Sie den Cookie-Hinweis bestätigt haben, Ihre
          Sprache, ob die Seite hell, dunkel oder wie Ihr Gerät angezeigt wird, das zuletzt geöffnete Rätsel (Nummer, Art und Name, für „Weiterspielen“ auf der Startseite), Ihre
          angefangenen Rätsel mit ihrer Zeit und, ohne Konto, Ihre Bestzeit je Rätsel sowie je Rätselart einen Entwurf aus
          dem Editor. Ein ohne Verbindung gelöstes
          Rätsel liegt dort (Lösung, Zeit und, wenn angemeldet, Ihre Benutzernummer), bis es übertragen ist. Für das
          Spielen ohne Verbindung speichert der Browser außerdem eine Kopie der App und der geöffneten Rätsel (keine
          personenbezogenen Daten). Logivilia setzt keine Tracking- oder Werbe-Cookies und nutzt keine Analysedienste.
        </li>
      </ul>

      <h3>Mit Konto</h3>
      <p>Wenn Sie sich registrieren, speichern wir:</p>
      <ul>
        <li><strong>Kontodaten:</strong> Benutzername, E-Mail-Adresse, Passwort (nur als Hash), Rolle, Registrierungsdatum,
          ob Ihre E-Mail-Adresse bestätigt ist, wann Sie Ihr Passwort zuletzt geändert haben, sowie zeitweise die Tokens aus Bestätigungs- und Passwort-Links (nur als Hash).
          Während Sie Ihre E-Mail-Adresse ändern, speichern wir außerdem die neue Adresse, bis Sie sie bestätigt haben.</li>
        <li><strong>Angemeldete Geräte:</strong> zu jeder Anmeldung Browser, Betriebssystem und Geräteart
          (Computer, Smartphone oder Tablet, aus der Browserkennung gelesen), den Zeitpunkt der Anmeldung und der letzten Aktivität sowie wann die Anmeldung abläuft (nach einer Woche).
          Ihre IP-Adresse und Ihren Standort speichern wir dabei nicht. Die Liste sehen Sie unter <strong>Einstellungen › Konto &amp; Sicherheit</strong>;
          dort können Sie einzelne oder alle Geräte abmelden, das Abmelden löscht den Eintrag. Abgelaufene Einträge werden bei Ihrer nächsten Anmeldung gelöscht, alle beim Löschen des Kontos.</li>
        <li><strong>Profil:</strong> Ihr Profilbild (eines der angebotenen Tiere), die Farbe Ihres Profilkopfs und Ihre Lieblingsrätselart.
          Sie sind auf Ihrem öffentlichen Profil für alle sichtbar.</li>
        <li><strong>Freiwillige Profilangaben:</strong> Geschlecht, Geburtsjahr, Wohnort und „Über mich“.
          „Über mich“ ist auf Ihrem öffentlichen Profil für alle sichtbar, Wohnort, Geschlecht und Alter nur, wenn Sie es unter
          <strong>Einstellungen › Privatsphäre</strong> erlauben (der Wohnort ist anfangs sichtbar, Geschlecht und Alter nicht). Sie können die Angaben jederzeit ändern oder leeren.</li>
        <li><strong>Einstellungen:</strong> Ihre Wahl unter Privatsphäre (welche Angaben sichtbar sind, ob Sie in der Bestenliste erscheinen),
          Ihre Rätsel-Einstellungen (Timer, gelöste Rätsel ausblenden, helle oder dunkle Darstellung, Sprache) und welche E-Mails Sie bekommen möchten.
          Die Sprache nutzen wir für die E-Mails an Sie.</li>
        <li><strong>Aktivität:</strong> welche Rätsel Sie wann und in welcher Bestzeit gelöst haben, Ihre angefangenen Rätsel
          (Spielstand und Zeit, damit Sie auf einem anderen Gerät weiterspielen können; gelöscht, sobald das Rätsel gelöst
          oder neu gestartet ist), Ihre Bewertungen, Kommentare und Upvotes sowie die
          Rätsel, die Sie veröffentlicht haben. Gelöste Rätsel erscheinen als Zahlen auf Ihrem Profil und, sofern Sie es unter Privatsphäre nicht abschalten, in der Bestenliste,
          Kommentare mit Ihrem Benutzernamen unter dem Rätsel.</li>
        <li><strong>Eigene Rätsel:</strong> Entwürfe aus den Editoren (Inhalt, Name und Zeitpunkt der letzten Speicherung),
          damit Sie auf jedem Gerät weiterarbeiten können; ein Entwurf wird gelöscht, sobald Sie ihn löschen oder das Rätsel
          daraus einreichen. Eingereichte Rätsel prüft ein Admin, bevor sie veröffentlicht werden; bis dahin sehen nur Sie
          und die Admins sie. Dazu speichern wir den Prüfstatus und gegebenenfalls den Hinweis des Admins, wenn er ein Rätsel
          zur Überarbeitung zurückschickt.</li>
        <li><strong>Erfolge, XP und Level:</strong> aus Ihrer Aktivität (gelöste Rätsel und Zeiten, veröffentlichte Rätsel,
          Lösungen und Bewertungen Ihrer Rätsel durch andere, Ihre Bewertungen, Upvotes auf Ihre Kommentare) ermitteln wir Erfolgsstufen
          (Bronze, Silber, Gold) und speichern, welche Stufe Sie wann erreicht haben. Daraus ergeben sich Ihre XP und Ihr Level.
          Erreichte Stufen bleiben erhalten, auch wenn sich die Zahlen später ändern. Ihr Level ist auf Ihrem öffentlichen Profil für alle sichtbar,
          ebenso ein Titel, wenn Sie unter <strong>Einstellungen › Profil</strong> einen wählen, und die bis zu drei Erfolge, die Sie in der
          <strong>Vitrine</strong> anheften (Reiter Erfolge). Wie selten eine Stufe ist, zeigen wir nur als Anteil aller Spieler, ohne Namen.</li>
        <li><strong>Lernpfade:</strong> Wenn Sie angemeldet sind, speichern wir, welche Lektionen unter <strong>Lernen</strong> Sie wann abgeschlossen haben,
          damit Ihr Fortschritt auf anderen Geräten weitergeht und für den Erfolg „Absolvent“ zählt. Lektionen, die Sie vor der Anmeldung abgeschlossen haben,
          liegen in Ihrem Browser und werden bei der Anmeldung in Ihr Konto übernommen. Ohne Konto bleibt der Fortschritt nur in Ihrem Browser.</li>
        <li><strong>Öffentliches Profil, Folgen und Meldungen:</strong> Ihr öffentliches Profil kann jeder sehen, mit Ihren veröffentlichten Rätseln
          (samt Lösungen und Bewertungen durch andere), Ihren neuesten Kommentaren, Ihrer Vitrine und – sofern Sie es unter
          <strong>Einstellungen › Privatsphäre</strong> nicht abschalten – Ihren zuletzt gelösten Rätseln, Ihren Rangplätzen und für angemeldete
          Spieler einem Vergleich ihrer Zahlen mit Ihren. Wenn Sie jemandem folgen, speichern wir, wem Sie seit wann folgen; die Person sieht,
          dass Sie ihr folgen, alle anderen nur die Zahl der Follower. Wenn Sie ein Profil melden, speichern wir den Grund, Ihre freiwillige
          Beschreibung und wer gemeldet hat; das sehen nur die Admins, nie die gemeldete Person. Eine Meldung bleibt gespeichert, bis das
          meldende oder das gemeldete Konto gelöscht wird.</li>
      </ul>
      <p>
        Die E-Mail-Adresse ist nie öffentlich. Wir nutzen sie nur für den Bestätigungslink, das Zurücksetzen des Passworts,
        die Bestätigung einer Passwortänderung, das Ändern der E-Mail-Adresse (ein Bestätigungslink an die neue und ein Hinweis
        an die bisherige Adresse), Nachrichten zu Ihren eingereichten Rätseln (freigegeben oder zur
        Überarbeitung zurückgeschickt, mit dem Hinweis des Admins) und, sofern Sie sie unter
        <strong>Einstellungen › Benachrichtigungen</strong> nicht abbestellt haben, Nachrichten über neue Kommentare zu Ihren Rätseln
        (höchstens eine pro Tag und Rätsel) und Antworten auf Ihre Kommentare, jeweils mit dem Benutzernamen des Kommentierenden und dem Kommentar,
        sowie einmal pro Woche eine Übersicht über neue Rätsel der Personen, denen Sie folgen. Admins erhalten außerdem eine E-Mail mit Ihrem
        Benutzernamen und dem Namen des Rätsels, wenn Sie ein Rätsel einreichen. Die E-Mails werden über den eigenen
        Mailserver von Logivilia versendet.
        Rechtsgrundlage ist die Erfüllung des Nutzungsverhältnisses (Art. 6 Abs. 1 lit. b DSGVO); für die freiwilligen
        Profilangaben Ihre Einwilligung (Art. 6 Abs. 1 lit. a DSGVO), die Sie durch Löschen der Angaben widerrufen können.
      </p>

      <h3>Externe Inhalte</h3>
      <p>
        Beim Aufruf der Seite lädt Ihr Browser Symbole und Schriftarten von <em>unpkg.com</em>, <em>cdn.materialdesignicons.com</em>
        und <em>use.fontawesome.com</em>. Einige Logikrätsel zeigen Bilder, die von anderen Websites geladen werden. Diese Anbieter
        erhalten dabei technisch bedingt Ihre IP-Adresse.
      </p>

      <h3>Ihre Rechte</h3>
      <p>
        Sie haben das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und Widerspruch
        sowie auf Beschwerde bei einer Datenschutz-Aufsichtsbehörde. Zwei davon können Sie direkt selbst ausüben, wenn Sie
        angemeldet sind, unter <strong>Einstellungen › Meine Daten</strong>:
      </p>
      <ul>
        <li><strong>Daten herunterladen:</strong> alle zu Ihrem Konto gespeicherten Daten, auch Ihre Einstellungen, angemeldeten Geräte, Erfolge, abgeschlossene Lektionen, wem Sie folgen, wer Ihnen folgt und welche Profile Sie gemeldet haben, als JSON-Datei.</li>
        <li><strong>Konto löschen:</strong> löscht Ihr Konto mit gelösten Rätseln, Bewertungen, Kommentaren, Upvotes, Erfolgen, abgeschlossenen Lektionen,
          Follows (in beide Richtungen), Meldungen von Ihnen und über Sie, Entwürfen, angemeldeten Geräten und noch nicht veröffentlichten Rätseln sofort.
          Von Ihnen veröffentlichte Rätsel bleiben für andere Spieler erhalten, aber ohne Verbindung zu Ihrem Konto.</li>
      </ul>
      <p>Für alles andere schreiben Sie uns an die im Impressum genannte Adresse.</p>
    </template>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n'

const { locale } = useI18n()
</script>

<style scoped>
.notice {
  font-style: italic;
  color: var(--lv-muted, #6b6b6b);
}
.privacy-page {
  padding: 2rem;
  max-width: 760px;
}
.privacy-page h3 {
  margin-top: 1.5rem;
  margin-bottom: 0.5rem;
  font-size: 1.15rem;
}
.privacy-page ul {
  list-style: disc;
  padding-left: 1.5rem;
  margin-bottom: 1rem;
}
.privacy-page li {
  margin-bottom: 0.5rem;
}
.privacy-page p {
  margin-bottom: 1rem;
}
</style>
