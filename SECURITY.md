# Security

## What Contactferry can access

| Manifest entry | Why |
| --- | --- |
| `scripting` | Runs the reader in your WhatsApp Web tab when you open the popup, once you have agreed |
| `https://web.whatsapp.com/*` | The only site it can read |

It requests nothing else: no `tabs`, `storage`, `cookies`, `history` or background worker.

## What it reads

[`src/collector/collect.ts`](src/collector/collect.ts) is the only code that touches WhatsApp's data. It:

- reads the stores `contact`, `out-contact`, `lid-pn-mapping`, `group-metadata` and `participant`, and copies only the listed name, identifier and membership fields
- reads your own identifier from `localStorage`, so that you are left out of the export
- counts the rows of the other stores for the diagnostics report, but never reads them, messages included
- uses read-only transactions, and aborts instead of creating or upgrading a database

It sends no messages and changes nothing in your account. If Chrome has put the WhatsApp tab to sleep, Contactferry reloads that tab so it can be read.

Files you choose in **Compare** are read in the page. Only their phone numbers and file names are kept, in memory, and they are gone when the page closes. A file over 200 MB is refused, and the same limit applies to the contact files a zip may unpack to.

## No network

The extension's Content Security Policy is:

```
script-src 'self'; object-src 'self'; connect-src 'none';
```

`connect-src 'none'` makes Chrome block `fetch`, `XMLHttpRequest` and WebSocket connections from the extension's pages. An end-to-end test confirms that `fetch` is blocked. The policy does not cover the reader while it runs inside the WhatsApp tab, but that function contains no network code and is short enough to check by eye.

## What it stores

Only your preferences, in the extension's `localStorage`: that you agreed to let it read, language, theme, file format, file size and tag settings. Tag settings include the names and words of tags you add yourself, so a person's name typed there is stored too. Contacts, and the tags guessed for them, stay in memory until the popup closes. So do your search, filters and chosen groups.

## Contact names are untrusted

Anyone can choose their own WhatsApp name, so names are treated as hostile input:

- **Invisible characters:** direction marks and control characters are removed.
- **CSV:** a name starting with `=`, `+`, `-`, `@`, tab or carriage return gets a leading `'`, so a spreadsheet does not run it as a formula. The phone column gets no `'`, because Google Contacts would import it as part of the number. That is safe: a phone value is always `+` followed by 7 to 15 digits.
- **Excel:** every cell is written as text, never as a formula.
- **vCard:** `\`, `,`, `;` and line breaks are escaped, so a name cannot add fields.
- **Interface:** React escapes all text, and the source never uses `innerHTML`.
- **Groups report:** the Rescue copy includes an HTML page. Names are escaped, and the page carries the policy `default-src 'none'; style-src 'unsafe-inline'`, which stops scripts and network requests.

## Check a build yourself

```sh
npm ci
npm run build
npm run audit:bundle
```

The audit fails if the built files contain network calls, `eval`, `new Function` or remote scripts, or if the manifest asks for anything beyond the table above. You can also open the popup, right-click it, choose **Inspect**, and watch the **Network** tab while you export: it lists only the extension's own files.

## Report a problem

Open an issue with the steps to reproduce it. It will be read, but there may be no reply. Do not attach exported files or screenshots that show real contacts.
