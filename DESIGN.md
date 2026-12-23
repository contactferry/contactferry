# Contactferry design system

This file is for anyone, person or AI tool, who changes the Contactferry interface. Read it before you add a screen, a component or a theme.

The code is the source of truth. Colours live in `src/popup/themes.css`, shared styles in `src/popup/styles.css`, and every word in `src/i18n`. A unit test fails if the colour table below differs from the code.

## What we are designing

Contactferry is a small tool that saves a person's own WhatsApp contacts to a file. People open it a few times a year, often because they are changing phones and are worried about losing numbers. The popup has one job: show what will be saved, then save it.

- **Show the contacts before the save button.** People trust a list they can check.
- **Say what a number means, next to the number.** An early version showed a gauge, and it was mistaken for a loading bar.
- **Keep the personality in the header area.** The cards leaving the book, the ticket edge and the book cover give each theme its character. Lists, fields and buttons stay plain.
- **Never promise more than we can do.** If WhatsApp has not stored a number, say so and explain why.

## Size

- The popup is 26.25rem wide (420px at the default font size) and 600px high. Chrome allows no more than 800 × 600.
- The page has four fixed parts, from top to bottom: header, counts, tabs, save bar. Only the list between the tabs and the save bar scrolls. Filters scroll away with it, and the search stays in view. There is no save bar while there is nothing to save, as in Compare before a file is chosen.
- The same page opens in a full tab, at most 680px wide.
- Anything that needs a file picker opens in the full tab, because Chrome may close the popup while a file is being chosen.

## Type

One family, IBM Plex Sans Arabic, bundled with the extension. It covers Arabic and Latin, so mixed names look even. Weights: 400 and 600 only.

| Use | Class | Size |
| --- | --- | --- |
| Counts | `text-count` | 1.625rem |
| Problem title | `text-lg` | 1.125rem |
| Body, lists, buttons | none, set on `body` | 0.875rem |
| Notes, notices | `text-note` | 0.8125rem |
| Second line in a row | `text-xs` | 0.75rem |

**Set text sizes in rem, never px.** The root size follows the font size chosen in Chrome, between 16px and 20px, and everything has to grow together.

Chrome also gives extension pages its own body font, at 75% size, and that rule beats Tailwind's layers. The plain `body` rule in `styles.css` puts our font and size back. Without it, body text shrinks to 12px and notes look larger than the text they explain.

Use `tabular-nums` for phone numbers and counts, so digits line up.

## Logo

A phone book shaped like the letter C keeps your people safe, and a contact's card slides out of it to go with you.

- The source is `assets/logo.svg`. Run `npm run icons` after changing it, and copy the shapes to `Logo.tsx`.
- The book is `#0f7a5c`, which shows on both light and dark browser toolbars. On a dark header it takes the colour of the text. The card is always `#ff6b4a`.
- Do not mirror it for Arabic. The C is a letter.
- Do not add a speech bubble, a telephone or WhatsApp's green. WhatsApp's guidelines rule out look-alikes.

## Colour

Components use token names only, never a hex value. The drawing of the cards and the logo are the exceptions.

| Token | Role |
| --- | --- |
| `surface` | The page |
| `raised` | The save bar and the selected format |
| `overlay` | The menu and dialogs |
| `field` | Inputs, and rows under the pointer |
| `line` | Dividers, and menu items while pressed |
| `text`, `quiet` | Main and second text |
| `accent`, `accent-pressed`, `on-accent` | The main button, the same button while pressed, and its label |
| `mark` | The selected tab or format, text buttons, focus ring |
| `hero`, `on-hero`, `hero-alt` | The area behind the counts, the first count, the second count |
| `frame` | The cover around the page, in themes that have one |
| `good`, `warn`, `bad` | The icon of a message |
| `good-soft`, `warn-soft`, `bad-soft` | The box behind a message |
| `corner` | Corner radius of buttons, fields and boxes |

### Values

| Token | cards | ticket | phonebook | quiet | bold | night |
| --- | --- | --- | --- | --- | --- | --- |
| `surface` | `#ffffff` | `#e6f5f0` | `#fbf8f1` | `#ffffff` | `#ffffff` | `#10151d` |
| `raised` | `#ffffff` | `#e6f5f0` | `#fbf8f1` | `#ffffff` | `#ffffff` | `#181f2a` |
| `overlay` | `#ffffff` | `#e6f5f0` | `#fbf8f1` | `#ffffff` | `#ffffff` | `#202936` |
| `field` | `#eef4f2` | `#ffffff` | `#f1ebdd` | `#f2f3f5` | `#edf3f1` | `#2a3443` |
| `line` | `#dbe5e2` | `#bfdcd3` | `#ddd5c4` | `#e3e5e9` | `#e0e8e5` | `#364254` |
| `text` | `#10201d` | `#0d2b24` | `#1b2440` | `#16181d` | `#13231e` | `#f3ede4` |
| `quiet` | `#50635f` | `#46625b` | `#5b6072` | `#5c626e` | `#51615c` | `#a3adbb` |
| `accent` | `#0b4f43` | `#11614f` | `#b92b2b` | `#0b7350` | `#0e6e4f` | `#ff7f5c` |
| `accent-pressed` | `#07382f` | `#0b473a` | `#921f1f` | `#08573c` | `#0a523b` | `#e8633e` |
| `on-accent` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#ffffff` | `#24100a` |
| `mark` | `#0b4f43` | `#11614f` | `#b92b2b` | `#16181d` | `#0e6e4f` | `#ff7f5c` |
| `hero` | `#dcf0ea` | `#e6f5f0` | `#f1ebdd` | `#ffffff` | `#ffffff` | `#10151d` |
| `on-hero` | `#0b4f43` | `#11614f` | `#1b2440` | `#16181d` | `#0e6e4f` | `#f3ede4` |
| `hero-alt` | `#b93a10` | `#11614f` | `#1b2440` | `#5c626e` | `#b93a10` | `#ffab93` |
| `frame` | – | `#11614f` | `#1b2848` | – | – | – |
| `good` | `#3d6b0c` | `#3d6b0c` | `#3d6b0c` | `#3d6b0c` | `#3d6b0c` | `#a5d66f` |
| `good-soft` | `#e7f2d2` | `#e7f2d2` | `#e7f2d2` | `#e7f2d2` | `#e7f2d2` | `#25341d` |
| `warn` | `#7a4d00` | `#7a4d00` | `#7a4d00` | `#7a4d00` | `#7a4d00` | `#f0c566` |
| `warn-soft` | `#fdedc8` | `#fdedc8` | `#fdedc8` | `#fdedc8` | `#fdedc8` | `#3a2f18` |
| `bad` | `#a3154f` | `#a3154f` | `#a3154f` | `#a3154f` | `#a3154f` | `#ff9dbb` |
| `bad-soft` | `#fbe3ea` | `#fbe3ea` | `#fbe3ea` | `#fbe3ea` | `#fbe3ea` | `#43212f` |
| `corner` | `8px` | `8px` | `4px` | `6px` | `18px` | `6px` |

### Rules

- **The button colour never means "done".** Several themes have a green or red button. Messages use their own colours, always as a soft box with an icon, while buttons are always solid.
- **Never tell two states apart by colour alone.** Add an icon or words.
- **Text needs a contrast of at least 4.5:1** on its background. The unit test checks every pair in every theme.
- **Depth comes from colour in the night theme.** Each layer is one step lighter: `surface`, `raised`, `overlay`, `field`. Shadows cannot be seen on a dark page. In the light themes, only the menu and dialogs have a shadow.

## Components

| Component | Use it for | States |
| --- | --- | --- |
| `.primary-button` | The one main action on the screen | Hover is halfway to pressed. Pressed uses `accent-pressed`. Disabled is half transparent. |
| `.text-button` | A second action | Underline thickens on hover. Text darkens when pressed. |
| `.header-button` | Icons and language in the header | Tints with its own text colour, so it works on any frame |
| `.segment` | One choice out of two to four | The selected one is raised, bold and outlined |
| `.field` | Text inputs and lists of options | |
| `.menu-item` | Rows in the menu | `field` on hover, `line` when pressed |
| `.floating` | The menu and dialogs | |
| `Notice` | What just happened, or what needs attention | `good`, `warn`, `bad` |
| `Problem` | A whole screen when there is nothing to list | An icon only for real faults, not for steps such as "open WhatsApp Web" |
| `Consent` | The first screen, once: what is read and where it stays | Nothing may be read before the click. If what is read changes, ask again |
| `PeopleTable` | Any list of people | Shows 100 at a time. A name opens its QR code, and every row shows a QR icon, brighter on hover and focus. The list is one Tab stop, with arrow keys inside it |
| `QrDialog` | One contact as a QR code | Black on white in every theme, because many cameras cannot read a light code on dark |
| `ContactFilters` | Search, saved or not, country and tag above a list of contacts | Everyone, saved and not saved are buttons, starting on everyone. They and the search stay in view while the list is at least 12rem high. Each option shows its count. The country and tag lists are hidden when they offer no choice |
| `Dialog` | A task or report over the page | One main button beside Close |
| `SaveNotice` | The result of saving a file | `good`, `bad`. Says where the file is and what to do with it next. Under a list it can be closed, and scrolls when there is little room |

- Every control has a visible focus ring. Never remove it.
- A message disappears when the thing it describes changes, for example when the filter changes after a save.
- An empty list says why it is empty. If a filter caused it, offer a button that clears the filter.
- Only the reading bar moves, and it stops for people who ask for less motion.

## Languages

The interface has 23 languages. Arabic, Persian and Urdu run right to left. Arabic is a first language here, not a translation.

- Use `start` and `end` (`ps-4`, `text-end`, `border-s`), never `left` and `right`.
- Wrap every name in `<bdi>` and every phone number in `<bdi dir="ltr">`. Without this, `+965` turns into `965+` in Arabic. Inside a sentence, use `isolate()`.
- Digits are Latin in every language, matching how phone numbers are written. `formatNumber` groups them the way each language does.
- The bundled font covers Latin and Arabic. Russian, Chinese and the Indian scripts use the system font.
- The language window shows every language at once, so that nobody has to scroll or type. The one in use and the browser's own come first. The rest are grouped by script, in the same order whatever language is showing. Do not group them by region: Arabic, English and French each belong to several. Each is named in its own script, with a flag beside it. The flag is only decoration: many countries share a language, so never show a flag without the name.
- Flags are pictures inside the extension, because Windows shows flag emoji as two letters.
- Put a count after a colon ("Hidden numbers: 3"). Arabic and Russian nouns change form with the number, and this avoids wrong grammar.
- Arrow keys follow the reading direction.
- Check Arabic and English in every theme, and every language in one theme. Russian and Portuguese have the longest words.

## Words

- Name things the way people see them: "Phone", "Google" and "Excel", not VCF, CSV and XLSX. File endings such as `.vcf` are fine where people have to recognise a file.
- A button says what will happen, with the amount: "Save 340 to a file".
- A problem says what is wrong, then what to do. It does not apologise or blame.
- Use sentence case and plain verbs. No exclamation marks, no emoji, no sales talk.
- Do not put LID, JID, IndexedDB or other internal terms on screen. They belong in the diagnostics report.

## Avoid

- Gradients, glass effects and glowing edges
- Grids of cards, and icons inside coloured squares
- Large figures with no words beside them
- Emoji used as icons. Draw icons in `Icon.tsx` on a 20 × 20 grid with a 1.4 line.
- Fonts, images or anything else loaded from the internet. The extension must work offline.
- Another company's logo, font or brand colours

## Add a theme

1. Add its name to `THEMES` and `THEME_LABELS` in `src/popup/themes.ts`.
2. Add its colours to `src/popup/themes.css`. The message colours are shared, so only a dark theme needs its own.
3. Add its label to every file in `src/i18n`.
4. Add its column to the table above.
5. Run the checks below.

A theme earns its place by a different idea, not only different colours.

## Before you finish

```sh
npm run typecheck
npm test
npm run build
npm run audit:bundle
npm run test:e2e
```

The last command saves pictures to `test-results`: every theme in Arabic and English, and every language. Look at them.
