# ivyord HomeSwap v1.1 — community pilot

[Live marketplace](https://ivyord.com/homeswap/) · [Offline planner](https://ivyord.com/homeswap/index.html) · [Community implementation and moderation guide](V1.1.md)

This release adds real public member listings, access-key registration, separate sessions, photos, search by dates/capacity, exchange requests, inbox, reports and deletion. It is a limited free pilot, not a verified housing or booking service. The GeoNames data is a geographic catalog of 320,000 actual populated places (248 country/territory codes, including 346 places in Bulgaria), separately attributed under CC BY 4.0. No user database or credentials are included in GitHub. See V1.1.md for deployment and limitations.

## Original v1.0 offline planner

**Swap your home. Explore the world.** Open-source, multilingual prototype for temporary reciprocal home exchange: Bulgaria and the world.

[Live on ivyord.com](https://ivyord.com/homeswap/) · [Demo (GitHub Pages)](https://ivyord0.github.io/ivyord-homeswap/) · [ivyord.com](https://ivyord.com/) · [Open Travel](https://ivyord0.github.io/ivyord-open-travel/)

## Available in this release
- Precisely 1,250 international destination records: 248 non-Bulgarian ISO 3166-1 countries/territories and 1,002 ISO 3166-2 administrative subdivisions. Bulgaria is additional: the country and 28 subdivisions. The directory is geographic data, **not** real home inventory or a list of independent states.
- Bulgarian, English, German, French, Spanish, Italian, Portuguese, Dutch, Polish, Romanian, Greek, Turkish, Ukrainian, Russian, Arabic (RTL), Chinese, Japanese, Korean, Hindi and Indonesian. Country names use browser Intl.DisplayNames; Bulgarian subdivisions have Cyrillic labels in Bulgarian; other subdivision names retain source spelling. Translations are initial translations, not independently reviewed.
- Search, country/region filters, favorites, pagination, country reference-point map, external OpenStreetMap lookup, 12 plainly labeled fictional examples, guest capacity filter.
- Create a private browser-local home/profile draft with date range and wanted country. Check reciprocal sample matches by country and capacity; prepare message drafts, record demo feedback, export and clear local data. No authentication, sending, booking, public listing, real reviews or verification.
- Responsive layout, keyboard access, system/light/dark appearance, local storage and installable service worker. Offline mode is available after successful loading and worker installation. External links need a connection.

## Run locally
No npm dependencies, API keys, paid hosting or online database are required.
```sh
npm test
npm start
```
Open http://localhost:8080. Do not double click index.html; the local server is necessary for modules and service workers.

## Testing
`npm test`: directory count/uniqueness, international coverage, all HTML translation keys, filters, favorites, date validation, draft validation, reciprocal matching, map coordinates. `browser-check.py` is a reproducible interactive Chromium test (requires Playwright and its installed browser). It checks nine viewports, 20 locales, map, local drafts and offline reload. Physical Android/iPhone and independent language review remain pending.

## Privacy and safety boundary
This release is a static prototype with local-only storage. Do not enter private details or actual addresses. Drafts are not encrypted; someone with access to the browser may read them. Clearing browser data removes drafts; exported JSON is user-controlled. The pilot interest mailto opens a draft via the visitor’s own email client; it is voluntary and sends nothing automatically. No tracking, login, payment, insurance, actual availability, ratings, identity checks, or content publication are provided. No real exchange should be facilitated until reviewed security, moderation, identity/permission checks, accessibility, privacy, insurance and applicable legal obligations are addressed. No claim is made that any location is eligible for actual exchanges. Do not use the test samples as real listings.

## Data sources and licensing
Source geographic codes and subdivision names: Debian iso-codes data (ISO 3166-1 / ISO 3166-2), LGPL-2.1-or-later; see DATA-LICENSE.txt and LGPL-2.1.txt. The deterministic build-data.py uses the installed package and IANA tzdb zone.tab to associate approximate country-level reference points; these are not centroids or home coordinates. Country-level coverage includes ISO territories and does not imply a position on sovereignty; all regions are broad administrative references. Source dataset is not live or guaranteed current. Map is a schematic reference-point plot, not a basemap. Source spelling is retained for subdivisions.

Code and original UI are MIT (LICENSE). The geographic catalog retains its separate source license.

## Roadmap and revenue — no financial obligations
1. Validate interest through voluntary pilot feedback, first Bulgarian community (100 participant target), expand internationally; no claim of actual registrations yet.
2. Review local law, permissions, insurance, trust and safety, accessibility and privacy before activating accounts or exchanges. Use free services only within limits; stop before any billing, paid subscription or paid verification.
3. Build backend with secure authentication, verified consent, private messaging, calendar availability, actual listings and reporting/moderation; legal and security review required. Review options for non-reciprocal points only after pilot demand; points would not be money, a tradable asset or a promise of availability.
4. Monetization: optional disclosed links to verified existing ivyord travel partners (eSIM, flights, transfers, car rental, activities); optional premium features and grants/sponsorships only following approval and terms review. No commission or sponsorship is promised. No card, fee, charge or payment in this prototype.

## Website integration
The app is served at ivyord.com/homeswap/ through the existing Worker with a scoped static-asset proxy and localized navigation on the main website. It links back to existing ivyord Travel, eSIM and Open Travel and accepts a ?lang= locale query. The separate `integration.md` provides the exact website link/menu integration without touching existing services. Publish the link only once the demo works.

## v1.2 release candidate

See [V1.2.md](V1.2.md) for managed email authentication, password recovery, one profile picture, incident cases, draft exchange agreement, AI readiness and verification launch gates.
