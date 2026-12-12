# VTL – Industrial Supply & Services

Website based on `VIS-WebSite.zip`, redesigned in a light theme (orange accent) after the sites of
Endress+Hauser (incl. the Applicator tool), VEGA, WIKA, Emerson, Siemens, ABB and Pepperl+Fuchs.

**Pages:** home (`/`), product finder (`/products`), Applicator (`/applicator`), industries (`/industries`),
photo credits (`/photo-credits`). Every page has the header, the footer, the contact form and the inquiry list.

**Brands:** all eight partner manufacturers are presented the same way (no lead brand, no highlighted brand, no brand
sorted first). The product finder holds the portfolios that are loaded as data (currently the Emerson and
Endress+Hauser files); every other brand appears through its technology families.

**Features:** online questionnaires (16 forms: instrument selection, datasheets, calibration) with PDF download ·
product finder with filters and search · mega menu · VTL Applicator (selection by process conditions or by industry,
six sizing tools incl. orifice plates) · industries with a guided choice for non-experts and real photos ·
English / Russian / Azerbaijani · control & safety systems (ICSS specification) · valve datasheet in the inquiry ·
brand overview · services · FAQ · inquiry list (like a cart) sent with the contact form · email notification of every
inquiry and questionnaire.

```
VIS-website/
├── frontend/                 static site (served by the backend)
│   ├── index.html            home: categories, Applicator teaser, questionnaires, ICSS, industries, brands, services, FAQ
│   ├── products.html         product finder (/products)
│   ├── applicator.html       Applicator tools (/applicator)
│   ├── industries.html       guided choice + industries in detail (/industries)
│   ├── photo-credits.html    authors and licences of the photos (/photo-credits)
│   ├── partials/             shared by all pages: head.html, header.html, contact.html, footer.html (incl. dialogs)
│   ├── css/styles.css
│   ├── js/main.js            catalog UI, finder, Applicator tools, industries + guide, inquiry list, contact form
│   ├── js/questionnaires.js  online questionnaires (home page) incl. PDF
│   ├── js/i18n.js            language switch (EN / RU / AZ) and translation of the page
│   ├── i18n/                 ru.json, az.json (English text → translation), keys.json (all English texts)
│   └── images/               logo, favicon, hero photo, category + plant illustrations (SVG)
│       ├── products/         one illustration per product family (<id>.svg)
│       ├── industries/       photo per industry (<industry id>.jpg)
│       ├── guide/            photo per "what to measure" type (flow, level, pressure, temperature, analysis, other)
│       ├── applications/     photo per application (<application id>.jpg)
│       └── photo-credits.json  author, licence and source of every photo
├── backend/
│   ├── server.js             zero-dependency Node server
│   ├── lib/applicator.js     selection + sizing logic
│   ├── lib/i18n.js           server-side translations (catalog texts, messages)
│   ├── lib/mailer.js         email notifications (minimal SMTP client)
│   └── data/                 catalog.json (technologies, categories, FAQ, ICSS, valve datasheet fields),
│                             industries.json, questionnaires.json, emerson-products.json, icss-products.json,
│                             eh-products.json, product-info.json, inquiries.json (received inquiries)
├── tools/                    translation check, Emerson / E+H product lists, image prompts
├── IMAGE-PROMPTS.md          prompts for the photos that are still missing
└── package.json
```

## Run

```bash
npm start            # http://127.0.0.1:3000
npm run dev          # restarts automatically when server.js or backend/lib/*.js changes
PORT=8080 HOST=0.0.0.0 npm start
```

No `npm install` is needed. You need Node 18 or newer.

The server reads the data files (`backend/data/*.json`) and the translations only at start-up: after changing them,
restart it (`npm run dev` restarts by itself only for code changes). Pages, partials, CSS, JS and photos are read on
every request, so a reload of the page is enough.

### Email notifications

Every contact inquiry and questionnaire is saved in `backend/data/inquiries.json` **and** emailed to `MAIL_TO`
(default `creislerrrr@gmail.com`), with the customer as Reply-To. Sending needs an SMTP account (`backend/lib/mailer.js`);
without `SMTP_HOST` nothing is emailed and the server says so at start-up. With Gmail (use an
[app password](https://myaccount.google.com/apppasswords), 2-step verification must be on):

```bash
SMTP_HOST=smtp.gmail.com SMTP_PORT=465 SMTP_USER=you@gmail.com SMTP_PASS='abcd efgh ijkl mnop' npm start
# optional: MAIL_TO=sales@example.com  MAIL_FROM=noreply@example.com  SMTP_PORT=587 (STARTTLS)
```
The server log shows `[mail] sent to …` or the SMTP error for each message.

### Git: data files

`.gitignore` ignores `backend/data/*.json`, so the data files (`catalog.json`, `industries.json`,
`questionnaires.json`, the product lists …) are **not committed** and a fresh clone does not run. Add them with
`git add -f backend/data/<file>.json`, or change the rule so it only ignores `inquiries.json` (customer data).

## Start here (new to the project?)

The site has five pages plus a small Node server. There is no framework and no build step. The only thing the server
adds: a line `<!-- @include partials/header.html -->` in a page is replaced by that file, so the header, the contact
form, the footer and the dialogs exist once (`frontend/partials/`). `<body data-page="…">` tells `js/main.js` which
page it runs on. Links from one page to another carry the choice in the URL:

| URL | Opens |
|-----|-------|
| `/products?category=flow`, `?q=rosemount`, `?tech=coriolis`, `?family=…` | the finder with these filters |
| `/applicator?tool=size-dpflow` | one Applicator tool (see "Applicator tools") |
| `/applicator?variable=level` | the selection with that variable, already run |
| `/applicator?tool=industry&industry=power&app=drum-level` | the selection with the preset of an application |
| `/industries?id=water`, `/industries#guide` | one industry / the guided choice |
| `/#q-flow`, `/#q-group-calibration` | a questionnaire / a group of questionnaires |

**What happens when someone opens a page**

1. `backend/server.js` sends the page (with its partials), the CSS, the JS files and the images.
2. In the browser, `js/i18n.js` runs first: it picks the language (EN / RU / AZ), loads `i18n/<lang>.json` and replaces
   the English texts of the page with the translations.
3. `js/main.js` asks the server for the catalog (`GET /api/catalog?lang=ru`: products, categories, industries,
   questionnaires, FAQ …, already translated by `backend/lib/i18n.js`) and for the list of photos (`GET /api/photos`).
4. `main.js` builds the dynamic parts of that page (menu, finder, Applicator tools, industries, brands, FAQ) and listens
   for clicks (one click handler for the whole page, see `bindEvents()`). On the home page it hands the catalog to
   `js/questionnaires.js` (event `vis:catalog`).
5. The **Applicator** sends its forms to `POST /api/applicator/select` or `/api/applicator/sizing`;
   `backend/lib/applicator.js` ranks and sizes, `main.js` shows the result.
6. Products the visitor adds go into the **inquiry list** (kept in the browser's `localStorage`). The contact form sends
   the list to `POST /api/contact`; questionnaires go to `POST /api/questionnaire`. The server checks them, saves them
   in `backend/data/inquiries.json` and emails them.

**Where do I change …?**

| I want to change …                               | File |
|--------------------------------------------------|------|
| a text, section or layout of a page              | `frontend/*.html` (+ the translation in `frontend/i18n/ru.json`, `az.json`) |
| the header, contact form, footer or dialogs      | `frontend/partials/` |
| a questionnaire (fields, options, conditions)    | `backend/data/questionnaires.json` |
| an industry, its applications and presets        | `backend/data/industries.json` |
| a photo of an industry / application             | `frontend/images/industries|guide|applications/` (+ `photo-credits.json`) |
| colours, spacing, look of buttons/cards          | `frontend/css/styles.css` (Tailwind classes in the HTML for the rest) |
| products, categories, FAQ                        | `backend/data/catalog.json`, `emerson-products.json`, `eh-products.json`, `icss-products.json` |
| the texts in the product details window          | `backend/data/product-info.json` |
| how the Applicator chooses / sizes               | `backend/lib/applicator.js` |
| what happens on a click, how lists are drawn     | `frontend/js/main.js` (questionnaires: `js/questionnaires.js`) |
| who receives the emails                          | `MAIL_TO` environment variable (see "Email notifications") |
| a translation                                    | `frontend/i18n/ru.json` / `az.json`, then run `node tools/i18n-check.mjs` |

Every source file starts with a comment that explains what it does, and the files are split into sections
(`// ---------- … ----------`), so reading a file from the top is the easiest way in.

## API

| Method | Path              | Description |
|--------|-------------------|-------------|
| GET    | `/api/catalog?lang=` | Products, categories, industries, questionnaires, brands, FAQ (translated, gzipped) |
| GET    | `/api/photos`     | The photo files that exist in `images/industries`, `images/guide`, `images/applications` (read on every request) |
| POST   | `/api/applicator/select` | `{variable, medium, temperature, pressure, conductivity, ex, hygienic}` + optional sizing values (`flow, pipeDn, height, nozzle, density, dp, velocity, cleaning`) → ranked technologies, each suitable one with `sizing` |
| POST   | `/api/applicator/sizing` | `{variable, …}`: flow `{technology, medium, flow, pipeDn?}` → velocity per DN + recommended DN; dpflow `{medium, flow, density, pipeDn or pipeId, dp?, staticPressure?, viscosity?}` → β, bore, pressure loss, straight runs, DP range; level `{technology, medium, height, nozzle?, density?}`; pressure `{type, maxPressure, medium, temperature?, staticPressure?}`; temperature `{pipeDn, temperature, medium, velocity?}`; analysis `{pipeDn, temperature?, pressure?, cleaning?}` → headline, values, notes |
| POST   | `/api/questionnaire` | `{form, answers, lang}`: checked against `questionnaires.json` (required fields, numbers, known options; fields hidden by their `when` condition are dropped) → stored in `inquiries.json` with `type: "questionnaire"`, the raw `answers` and a readable English `summary`, emailed → `{ok, id}` (the visitor's reference number) |
| POST   | `/api/contact`    | `{name, company, email, message, project?, items?}` (`project` = the customer's project name / reference; each item: `{id, qty, tag, tagNo, datasheet?}`; `datasheet` is required for valves and actuators, see below) → saved to `inquiries.json`, emailed |
| GET    | `/api/inquiries`  | List inquiries; needs `ADMIN_TOKEN` env var + header `Authorization: Bearer <token>` |
| GET    | `/api/health`     | Health check |

## Notes
- Tailwind is loaded from the CDN (as in the original). For production, consider building Tailwind locally.
  pdfmake (questionnaire PDFs) is also loaded from a CDN, on the first PDF click.
- Phone number and email address in `frontend/partials/` (header, contact form, footer) are placeholders.
- Every product in `catalog.json` has an `image` path. To use a real photo, put it in `frontend/images/products/` and
  change that path.

## Applicator tools

- `/applicator` shows tabs; `?tool=<id>` opens one:
  - **Selection:** `select` (by process conditions: ranks every technology for medium, temperature, pressure, Ex,
    hygienic, conductivity; optional sizing values size each suitable one in the same result) and `industry`
    (by industry & application: fills in the preset of a typical application and runs the selection).
  - **Sizing:** `size-flow` (meter size and velocity per DN, check of the existing pipe), `size-dpflow` (orifice plate,
    ISO 5167-2 simplified: β, bore, permanent pressure loss, straight runs, DP transmitter range, Reynolds number),
    `size-level` (range, antenna, probe length, hydrostatic sensor range), `size-pressure` (sensor range, span,
    turndown), `size-temperature` (insertion length, sensor type, thermowell velocity check), `size-analysis`
    (assembly for the pipe size).
- Every result offers "Add to inquiry", the product details and the matching questionnaire.
- Logic: `backend/lib/applicator.js` (pure functions; `/api/applicator/select` and `/api/applicator/sizing`).

## Industries

- `backend/data/industries.json`: 13 industries (oil & gas, refining, gas processing & LNG, chemical, power, hydrogen &
  energy transition, water, food, life sciences, mining & metals, pulp & paper, marine, utilities). Each has a short
  `text` (home card), an `intro`, `segments`, `challenges`, `requirements` and `applications`.
- An application: `name`, `text`, recommended `technologies` (ids from `catalog.json` → products), the matching
  `questionnaire` id, and preset process conditions for the Applicator (`variable`, `medium`, `temperature`, `pressure`,
  `ex`, `hygienic`, `conductivity`, sizing values such as `flow`, `pipeDn`, `height`). Without `variable` the
  application has no Applicator button.
- **Guided choice** on top of `/industries`, for visitors without technical knowledge: industry → what to measure
  (plain words, grouped by the applications' `variable`) → application (skipped when only one fits) → result with
  "Show me the products" (`/products?tech=…`, the first recommended technology that has products),
  "Size it for my process" (Applicator with the preset) and "Let an engineer choose" (questionnaire). "Not sure? Ask
  an engineer" writes the choices so far into the contact form. `/industries#guide` links straight to it; a home page
  card (`/industries?id=…`) starts it at step 2.
- Below it, "All industries in detail": intro, segments, challenges, applications and product families per industry.
  The "Typical industries" in the product details come from this file too.

## Photos (industries, guide, applications)

- Files: `frontend/images/industries/<industry id>.jpg`, `frontend/images/guide/<flow|level|pressure|temperature|analysis|other>.jpg`,
  `frontend/images/applications/<application id>.jpg` (also .png / .webp), landscape 16:10, about 1600 × 1000 px.
  `GET /api/photos` lists what exists, so a new photo shows after a reload; until then the icon / drawing is shown.
- **63 of the 77 are real photos** from Wikimedia Commons and Openverse (Flickr), under free licences that allow
  commercial use (CC0, public domain, CC BY, CC BY-SA). Author, licence and source of each are in
  `frontend/images/photo-credits.json` and shown on `/photo-credits` (linked in the footer). CC BY and CC BY-SA
  **require** that attribution, so keep the page. When you replace a photo with your own, remove its entry.
- **14 are still missing** (level, analysis, furnace, hot vessels, steam flow, drum level, SWAS, CEMS, WFI, media
  preparation, stock chest, bunkering, engine room, steam metering). `IMAGE-PROMPTS.md` lists their image-generation
  prompts first (shared style, negative prompt, exact file names). It is built by `python3 tools/build-image-prompts.py`
  from `industries.json`: re-run it after adding industries or applications (it reports new ones without a scene).

## Online questionnaires

- Based on the PDF questionnaires (Опросные листы) and datasheets: flowmeters, level, level in a bypass chamber,
  pressure, temperature, density, liquid analysis, samplers, radiometric systems, recorders, WirelessHART,
  flowmeter datasheet, pressure transmitter datasheet, calibration of flow / pressure / temperature instruments.
- All forms live in `backend/data/questionnaires.json`. Every form gets the shared contact section, a "measuring
  points" section (tag numbers, quantity; `"positions": false` leaves it out) and the comment fields.
- Field types: `text`, `email`, `number`, `textarea`, `choice` (one option), `multi` (several), `mnm` (min / nom. / max),
  `minmax`; `"units": true` adds a unit input to a range, `"required": true` makes it mandatory,
  `"when": {"field": "x", "in": ["Yes"]}` shows the field only for those answers. Options are English strings; they are
  stored in English and translated for display (add the translations to `ru.json` / `az.json`).
- In the browser: answers are kept as a draft (localStorage) until sent, contact details are reused across forms,
  `/#q-<id>` opens a form directly.
- **PDF:** "Download PDF" and "Print" create a real PDF document of the answers (not a print of the page): VTL logo and
  contact line, questionnaire title, date, one question–answer table per answered section, readable option labels,
  page numbers; file name `VTL-<form>-<date>.pdf`. After sending, the thank-you box offers the same PDF with the
  reference number. Made with pdfmake (Roboto font: Latin, Cyrillic, Azerbaijani), loaded from the CDN on the first click.

## Emerson and Endress+Hauser portfolios

- No brand is sorted first: the finder orders by featured product pages, photos, current models and product-line size.
- **E+H only where Emerson has no equivalent:** the server leaves out every E+H product whose technology (Coriolis, radar,
  pH, pressure transmitter, …) Emerson also covers (see `backend/server.js`). `eh-products.json` keeps the full E+H
  portfolio, so removing that filter brings the products back.
- `backend/data/emerson-products.json` (~760 products: Rosemount, Micro Motion, Flexim, Fisher, Keystone, …) is built from
  the official Emerson product sitemap (`https://www.emerson.com/en.sitemap-index.xml`, spare-part numbers left out):
  ```bash
  python3 tools/fetch-emerson-pages.py tools/emerson-sitemap-urls.txt tools/emerson-pages.json   # names + descriptions, slow (rate limit)
  python3 tools/build-emerson-catalog.py tools/emerson-sitemap-urls.txt tools/emerson-pages.json backend/data/emerson-products.json
  ```
  The fetch step is optional: emerson.com rate-limits it heavily (HTTP 429). Without it, names are made from the URL.
- `backend/data/eh-products.json` holds the full E+H portfolio (~1,000 products), built from the official
  E+H sitemap: `python3 tools/build-eh-catalog.py tools/eh-sitemap-urls.txt backend/data/eh-products.json`
  (re-running keeps existing photos).
- **Product photos:** set `image` in `emerson-products.json` (kept when rebuilding). For E+H, get the official images
  (partner portal / sales contact), put them in one folder and run `python3 tools/import-images.py <folder>` (add
  `--dry-run` first to check the matching). File names must contain the product name or model code, e.g.
  `Promag_W400.jpg`, `FMR62B.png`. Photos are converted to a uniform 800x600 white-background JPEG in
  `frontend/images/eh/`. Products without a photo show the matching technology illustration.
- Confirm with the manufacturers that VTL may use their product photos on the website before going live.

## Product details

- The product details window shows written information instead of a link to the manufacturer: overview, product-line
  and product-type texts from `backend/data/product-info.json`, the measuring principle and typical technology data
  from `catalog.json`, typical industries (from `industries.json`) and the VTL services. Edit `product-info.json` to
  change the texts.

## Valve datasheet

- Every valve and actuator in an inquiry needs a datasheet with at least: **line size, fluid name, inlet pressure, outlet
  pressure (bar g), temperature (°C), actuation type (electric / pneumatic) and sand presence (yes / no)**, plus the
  optional valve duty (control / on-off / emergency shutdown).
- The fields are defined once in `catalog.json` → `valveDatasheet`: the contact form is built from it and the server
  validates against it (required fields, number ranges, outlet pressure ≤ inlet pressure). Add a field there and it
  appears in the form, the product details and the validation.
- Which products need it: category `valves` (Emerson / E+H portfolio) and the "Valve Positioners & Control Valves"
  family, except services, spare parts, software and positioners (`NO_DATASHEET` in `backend/server.js`).
- The values are saved per product in the browser's inquiry list and stored with the inquiry under `items[].datasheet`.

## Control & safety systems (ICSS)

- Based on the generic *Integrated Control and Safety System (ICSS) Specification* (Emerson DeltaV, BPCS + SIS).
  The section "Built to your ICSS specification" lists its main requirements (with section numbers) and the products
  that meet them: `catalog.json` → `icss`.
- The products from the specification (DeltaV, DeltaV SIS, CHARMs, AMS Device Manager, AMS 6500 ATG, DeltaV Simulate,
  Mimic, FIELDVUE DVC6200 / DVC6200 SIS, …) are in `backend/data/icss-products.json`, in the product category
  "Control & safety systems". They are kept out of `emerson-products.json`, because that file is regenerated from the
  Emerson sitemap.
- "Quote against your specification" fills the contact form with a short template; the customer sends the document
  itself by email.

## Languages (English, Russian, Azerbaijani)

- Switch in the top bar (and in the mobile menu): **EN · RU · AZ**. The choice is remembered (`localStorage`), and
  `?lang=ru` / `?lang=az` links open the site in that language. Without a choice, the browser language decides
  (Russian or Azerbaijani browsers get their language, everything else English). Switching reloads the page; the
  inquiry list is kept.
- **The English text is the key.** `frontend/i18n/ru.json` and `az.json` map each English text to its translation.
  A missing translation simply shows the English text, so a new English text never breaks the page.
- Where texts come from and who translates them:
  - The pages and partials: translated in the browser at start-up by `js/i18n.js` (a sentence with a link or
    `<strong>` is one entry, including its HTML tags). `data-i18n-skip` marks parts that are never translated.
  - `js/main.js`, `js/questionnaires.js`: `T('English text with {placeholders}', { … })`.
  - Catalog texts (categories, technologies, industries and their applications, questionnaires, FAQ, ICSS, valve
    datasheet, product-info texts, our own ICSS products, the product type line of every Emerson / E+H product):
    translated by the server, `GET /api/catalog?lang=ru` (`backend/lib/i18n.js`). Manufacturer product names
    (Rosemount 3051S …) stay as they are.
  - Category names can have their own translation under the key `"<name> (category)"`, e.g. `"Flow (category)"` →
    "Измерение расхода" in menus and filters, while `"Flow"` → "Расход" stays for the Applicator.
  - Terminology: Azerbaijani uses "axın" for flow ("axınölçən" = flowmeter), Russian "расход".
  - Applicator results and form errors: translated by the server from `lang` in the request body.
- Inquiries are stored with `lang`, so the reply can be in the customer's language.
- **After changing or adding English text**, run the check (needs Chromium; it reads all five pages):
  ```bash
  node tools/i18n-check.mjs           # missing / unused translations, broken {placeholders} or HTML tags
  node tools/i18n-check.mjs --write   # also writes i18n/keys.json and i18n/missing-ru.json / missing-az.json
  ```
  Translate the entries of `missing-<lang>.json` and add them to `<lang>.json`, then restart the server (it loads the
  dictionaries at start-up). Keep `{placeholders}` and HTML tags exactly; `{a}` (English "a / an") can be left out.
- Rules for new script texts: write whole sentences with placeholders (no words glued into a sentence, because
  Russian and Azerbaijani change word endings), and pass literal strings to `T()` / `t()` so the check finds them.
