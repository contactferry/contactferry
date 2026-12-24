<img src="assets/logo.svg" width="96" alt="Contactferry logo">

# Contactferry

A Chrome extension that exports your WhatsApp Web contacts with their real phone numbers. It works offline, only reads, and is free and open source.

- **Formats:** vCard 3.0 (`.vcf`), Google Contacts CSV, Excel and JSON
- **Correct numbers:** resolves WhatsApp's internal `@lid` identifiers and never passes one off as a phone number
- **Groups:** exports the members of the groups you choose, with a sheet and roles per group in Excel
- **Shared groups:** lists the people you never saved who are in several of your groups, most shared first
- **Check first:** shows the contacts before you save, and offers a 5-contact test file
- **Compare:** shows who is in WhatsApp but not in a contacts file you saved before
- **Countries:** filters the Contacts and Compare lists by the country of the number
- **Rescue copy:** saves everything in one zip, to keep before you change phones
- **QR code:** shows one contact as a code, to save it with your phone's camera
- **Large lists:** splits `.vcf` files (500 contacts each by default) and CSV files (3,000, the Google import limit)
- **Tags:** guesses work, doctors, delivery and family from the words in a name, and takes tags of your own
- **Languages:** English, Arabic, Bengali, Dutch, Filipino, French, German, Hindi, Indonesian, Italian, Malay, Malayalam, Marathi, Persian, Portuguese, Russian, Simplified Chinese, Spanish, Swahili, Tamil, Telugu, Turkish and Urdu
- **Themes:** Cards, Ticket, Phone book, Quiet, Bold and Night, or automatic day and night

Contactferry is an independent project, not affiliated with WhatsApp or Meta.

## Install

You need Node.js 22.12 or later.

```sh
npm install
npm run build
```

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Choose **Load unpacked** and select the `dist` folder.
3. Open [WhatsApp Web](https://web.whatsapp.com), wait for your chats to appear, then click the Contactferry icon. The first time, it says what it reads and waits for you to agree.

## Import the contacts

Try the 5-contact test file first. If the download is a `.zip`, extract it and import each file inside.

- **iPhone:** send the `.vcf` file to yourself, for example with AirDrop or Mail, open it and choose to add all contacts.
- **Android:** open the `.vcf` file on the phone, or use the import option in your contacts app.
- **Google Contacts:** open [contacts.google.com](https://contacts.google.com), choose **Import**, and pick the `.vcf` or `.csv` file.

## Compare with a backup

The **Compare** tab lists the people in WhatsApp who are not in an older contacts file, so you can save only them.

- **Files:** `.vcf`, `.csv` or `.zip`, several at once. Not Excel.
- **Full tab:** choosing a file opens Contactferry in a full tab, because Chrome may close the popup while a file is being chosen.
- **Numbers without a country code:** they are matched by their ending, which needs at least 7 digits.
- **When in doubt:** if Contactferry is unsure, it lists the contact as missing. A duplicate is better than a lost contact.

## Rescue copy

Open **⋯ > Rescue copy** before you change phones. The zip holds:

- all contacts as `.vcf` for iPhone and Android, and as CSV for Google Contacts
- an Excel file of the contacts and groups
- `groups_report.html`, a page that lists your groups, if you have any
- `README.txt` with the steps for importing

Search and filters do not affect it.

## QR code

Click a name in the Contacts, Shared groups or Compare list, then scan the code with your phone's camera. The code holds the name and number as a vCard, and is made in the browser without a network request.

A very long name is cut to about 40 Arabic or 80 Latin letters, so that the code stays easy to scan. Files always hold the full name.

## Tags

Contactferry guesses tags from words in a name, such as "Dr" or "driver". You can filter the Contacts and Compare lists by tag.

Open **⋯ > Tags** to turn a tag off or add your own, with the words to look for. English and Arabic words always count, plus those of the interface language.

Tags are guesses, so files leave them out until you turn on **Add tags to saved files**. They are then written as `CATEGORIES` in `.vcf` files, `Labels` in the Google CSV, a column in Excel, and `tags` in JSON.

## What the counts mean

WhatsApp stores many people under a private identifier (`@lid`) instead of a phone number. Contactferry looks up the number in the data WhatsApp keeps in your browser.

- **No number:** WhatsApp has not stored a number for this person on your device, so it cannot be exported. These are mostly people from groups whom you never saved. Their names appear on the last sheet of the Excel file.
- **`~Name`:** the name a person chose in WhatsApp. You have not saved them.
- **Hidden numbers** in a group: members whose number WhatsApp has not stored. Opening the group's info in WhatsApp Web first can help.

If nobody has a number, saving is turned off, because the files would hold names only.

WhatsApp does not document its storage and may change it. If the counts look wrong, open **⋯ > Diagnostics**, copy the report and attach it to an issue. The report holds table names, field names and counts, never your contacts.

## Privacy

Nothing is read until you agree, the first time you open Contactferry. Contacts are read into the popup's memory and discarded when it closes. Nothing is sent anywhere, and only your preferences are stored: your agreement, language, theme, file options and tag settings. See the [privacy policy](PRIVACY.md), and [SECURITY.md](SECURITY.md) for the details and how to check them.

Exported files contain other people's personal data. Store and share them with care.

## Support

Contactferry is a free project, made in spare time and offered as it is. There is no personal support.

If something breaks, [open an issue](https://github.com/contactferry/contactferry/issues) with the steps to reproduce it. Reports are read and problems are fixed when there is time, but there may be no reply. Issues are public, so leave out names, numbers and exported files.

You do not have to wait: the licence lets you change the code and share your own version.

## Develop

| Command | Purpose |
| --- | --- |
| `npm run dev` | Rebuild `dist` on every change |
| `npm run typecheck` | Check types |
| `npm test` | Run the unit tests |
| `npm run build` | Build the extension into `dist` |
| `npm run audit:bundle` | Check the build for network access, generated code and extra permissions |
| `npm run test:e2e` | Test the built extension in Chromium against a fake WhatsApp page |
| `npm run store:pictures` | Take the pictures for the Chrome Web Store, with invented contacts |
| `npm run package` | Build, check and zip the extension into `release` |
| `npm run icons` | Recreate the icons from `assets/logo.svg` |

The end-to-end tests need `npx playwright install chromium`, or `CHROMIUM_PATH` set to a Chromium you already have.

```
src/collector   runs in the WhatsApp tab and copies raw rows, with no logic
src/domain      pure functions: resolve numbers, merge people, assess quality
src/exporters   turn contacts into files
src/popup       React interface
src/i18n        one dictionary per language
```

Read [DESIGN.md](DESIGN.md) before changing the interface. It covers colours, type, components, Arabic layout, wording and how to add a theme.

Dependencies point one way: the popup and exporters use the domain, and the domain knows nothing about Chrome or the page. A phone number has its own type, `Phone`, that only `parsePhoneJid` can create, so the compiler rejects any other string.

### Add a language

1. Copy `src/i18n/en.ts` to a new file and translate the values. Keep placeholders such as `{count}`.
2. Add it to `LOCALES` and `LOCALE_NAMES` in `src/i18n/index.ts`, and to `RTL_LOCALES` if it is written right to left.
3. Add its flag to `src/popup/components/Flag.tsx` and put it beside the languages of its script in `src/popup/languages.ts`.
4. Add its words for tags to `BY_LANGUAGE` in `src/domain/tagKeywords.ts`.
5. Add its name and summary for the Chrome Web Store to `public/_locales`, and a description to `store/listings.md`.
6. Run the tests. They check the placeholders and that every view fits the popup.

The languages other than English and Arabic have not been reviewed by a native speaker yet. Corrections are welcome.

## Licence

[MIT](LICENSE). The bundled IBM Plex Sans Arabic font is under the [SIL Open Font License 1.1](public/IBM-Plex-LICENSE.txt). The flags come from [country-flag-icons](https://gitlab.com/catamphetamine/country-flag-icons) and the QR codes are made with [node-qrcode](https://github.com/soldair/node-qrcode), both under the MIT licence.
