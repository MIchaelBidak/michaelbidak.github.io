# The Bidak Group site: design notes (December 2026 rebrand)

This folder starts with an underscore so GitHub Pages does not publish it.
It is the working reference for anyone (human or AI) editing the site later.

## Why this rebrand

Mike is a startup headhunter. His market is AI startups and research labs, and his
main contacts are founders and engineering leaders. He places technical talent and has
also placed people across go-to-market, business operations and software engineering.

The previous look (warm cream and serif, modeled on a counseling practice) and the
previous words ("Software Engineering Recruiting", a human-versus-AI-tools angle) were
aimed at the wrong audience. The owner approved: a dark, research-lab style look plus
rewritten words.

## Goals

- Look at home next to the websites of frontier AI companies.
- Say plainly who Mike works with and what he hires for: engineering, engineering
  leadership, go-to-market and operations.
- Keep everything that is real: the bio, the six testimonials word for word, his
  photos, the contact form wiring.

## Non-goals

- No new clients, placements, numbers or logos. Nothing gets claimed that Mike has
  not said himself.
- No light theme, no build step, no framework. Plain HTML, one CSS file, four JS files
  of our own plus one small library in `vendor/` (smooth scrolling).

## Anti-goals (would make it a failure even if it "works")

- Copying another company's logo, images, animations or wording. The style is an
  influence only. The mark, the visuals and the copy are original.
- Copy that sounds machine-written: no em dashes, no "genuinely", no strings of
  punchy fragments, no "it's not X, it's Y" on repeat.
- Knocking AI. The audience builds it. The stance is: use the tools, keep the judgment.

## Approaches considered

1. **Re-skin only** (swap colors and fonts in the old CSS, keep the old page structure).
   Cheapest, but the old layout is built around big photo bands and serif type and
   would still read as the old site in dark paint.
2. **New design system, same pages, rewritten words (chosen).** Rebuild `styles.css`
   and the page markup around the new system, keep the URLs, rewrite the copy for the
   real audience, add one page for go-to-market and operations.
3. **Single long landing page.** Closest to a product launch site, but it would drop
   the service pages, testimonials page and articles that already exist and rank.

Chosen: 2. It keeps every existing URL working and gives the words room to change.

## Design system

**Color**
- Background `#0a0a0a`, raised surface `#101010`, text `#f5f3ee` (warm off-white)
- Muted text about 62% of the text color, dim text about 40%
- Hairlines `rgba(255,255,255,.10)`, stronger `rgba(255,255,255,.16)`
- One accent: orange `#e7620f`. Used for labels, tags, list dashes, one key button
  per page at most, and the lit point in the visuals. Never for body text.

**Type**
- Inter, weight 300 for headings and lede, 400 for body, 500 for buttons and nav
- JetBrains Mono, uppercase with wide tracking, for small labels, tags and dates
- Scale at desktop: h1 68/76, h2 50/60, h3 37/44, h4 27/32, lede 20/32, body 16/27
- Headings use slight negative tracking and `text-wrap: balance`

**Shape**
- Buttons are pills. Primary is off-white with black text. Secondary is transparent
  with a hairline border. `btn--accent` is the orange one.
- Cards: hairline border, 8px radius. Form card and call-to-action cards: 24px.
- Sections are separated by space (about 114px) and hairlines, not background bands.

**Mark**
- `[ • ]`: two thin brackets around one orange point. It means the one person picked
  out of the field. It sits centered in the menu bar and in the footer.
- Wordmark: BIDAK GROUP in wide-tracked capitals.

**Visuals**
- No stock photos. Each large section has an original canvas animation drawn by
  `visuals.js`: `field` (home hero: a drifting field where brackets lock onto one lit
  point and name a role), `grid` (engineering), `sphere` (leadership), `burst`
  (go-to-market), `cloud` (candidates), `wave` (call-to-action cards), `stream` (page
  heroes), and the small article pictures `signs` and `arcs`.
- To use one: `<canvas data-visual="grid" aria-hidden="true"></canvas>` inside a box
  that has a size. `data-focus="0.36"` moves the center left to leave room for words.
  The roles the home hero names come from its `data-labels` attribute.
- Canvases pause when off screen and draw a single still frame when the visitor has
  reduced motion turned on.
- `field` is no longer used by any page: the home page draws its own scene (see Scroll).
- Real photos of Mike and his family appear only where a person matters: the
  "Meet Mike" blocks and the About page.

## Scroll (added December 2026)

The home page has one moment the scroll performs, and every other page gets quiet
support. Owner asked for scrolling with more life; this is it.

**The journey (home page only).** The old hero, the intro and the four "what I hire
for" bands are now one tall section, `.journey` in `index.html`, whose single screen
stays pinned while the visitor scrolls through it (about seven screens of scrolling).
`journey.js` draws one field of points on a canvas and reshapes it chapter by chapter:

| Chapter | Picture | Words |
|---|---|---|
| 0 | the field, with small brackets naming a role | Startup headhunter |
| 1 | the field gathers into the `[ • ]` mark, labeled First call, Signed offer, The hire | Now taking new searches |
| 2 | a board of chips that tilts up to face you | Engineering |
| 3 | a turning globe | Engineering leadership |
| 4 | a burst, everything flying outward | Go-to-market and operations |
| 5 | a loose cloud, brackets find one point | For candidates |

- The words live in `index.html` inside each `.chapter`, like any other copy.
- The timing lives at the top of `journey.js`: `ARRIVE` (where each picture is fully
  formed) and `LEAVE` (where it starts to go), as fractions of the scroll through the
  section. The stage height is `.js .journey` in `styles.css` (720svh, 680svh on phones).
- The role names in chapter 0 come from the canvas's `data-labels`, as before.
- A small readout at the bottom left shows the chapter and a progress bar.
- Tabbing to a link inside the scene scrolls to that chapter.
- Without JavaScript the chapters stack as ordinary sections.

**Every page (`scroll.js`).**
- Smooth scrolling with Lenis (`vendor/lenis.min.js`, MIT license in `vendor/`).
- Blocks below the first screen rise in the first time they come into view. Only
  blocks the visitor has not seen yet are hidden, so nothing on screen ever flashes.
- Page headers drift and fade as they scroll away.
- Numbered steps fill the rule under each step with orange as you read down.
- Each page's `<head>` has a one-line script that adds the `js` class. If `scroll.js`
  fails to load, that class is removed again so nothing stays hidden.

**Reduced motion.** Smooth scrolling, entrances and drifting stop. The home scene still
changes with the scrollbar (the visitor is driving it) but nothing moves on its own.

**Checking a change.** Scroll the home page top to bottom on a laptop and a phone, and
look at each chapter and the moments between them, not only the top of the page.

## Pages

| File | Purpose |
|---|---|
| `index.html` | Home |
| `engineering.html` | Engineering search |
| `leadership.html` | Engineering leadership search |
| `gtm-operations.html` | Go-to-market and operations search (new) |
| `candidates.html` | For candidates |
| `process.html` | How it works, with the intro-call form |
| `about.html` | About Mike |
| `testimonials.html` | Six testimonials, verbatim |
| `insights.html` + `insights-*.html` | Articles |
| `getstarted.html` | Contact form |
| `thanks.html`, `404.html` | Utility pages |

Menu, left to right: Hiring (Engineering, Engineering leadership, Go-to-market and
operations), Candidates, the mark, Insights, Company (About Mike, How it works,
Testimonials), then How it works and the Start a search button.

## Domain

- The file `CNAME` holds the site's address, `michaelbidak.com`. GitHub Pages reads it.
  Deleting it sends the site back to `michaelbidak.github.io`.
- The domain is registered at Squarespace, which also runs its DNS. It needs four A
  records for `@` (185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153)
  and a CNAME for `www` pointing at `michaelbidak.github.io`.
- The form's thank-you redirect (`_next`) points at `https://michaelbidak.com/thanks.html`.

## Editing the site

- The HTML files are the source of truth. There is no build step.
- The menu bar and footer are repeated in every page. Change one, change all of them
  the same way. The checker below fails if they drift apart.
- `404.html` has `<base href="/">` so it works at any address. Open it through the live
  site, not by double-clicking the file.
- After any edit, run `python3 _notes/check_site.py` from the site folder. It checks
  links, the two forms, the testimonials word for word, dashes in the copy, the shared
  menu bar and footer, and page basics.

## Voice

- First person. Plain sentences. Specific over clever.
- Audience: founders and engineering leaders at AI startups and research labs, and
  the people they want to hire.
- Honest notes stay: "I'm not an engineer", "if I can't help I'll say so".
- The nickname "Human HeadHunter" is part of Mike's story on the About page. It is no
  longer the site-wide tagline.

## Things that must not change without Mike saying so

- The testimonials. Copy them character for character, typos included.
- The form: `action`, the hidden `_subject`, `_captcha`, `_template`, `_next`,
  `_honey` fields and the field `name` values.
- Email `Michael@Bidakgroup.com`, the LinkedIn and Twitter links.

## Open items for Mike

- Confirm the role lists on the go-to-market and operations page.
- Name any AI clients he is allowed to name. None are named today.
