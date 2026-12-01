# SortSense — Which bin does it go in?

A free, static web app that answers the everyday question people get wrong most often: **which bin does this go in?**

Look up 104 common household items — pizza boxes, batteries, coffee cups, plastic bags, electronics, food scraps — and get an instant answer (Recycle / Compost / Trash / Hazardous) with a one-line explanation of *why*. A 10-question "Which bin?" quiz tests what you actually know, and your best score is saved in your browser.

**Live demo:** https://nullurl.github.io/sort-sense/

## The waste problem it targets

Contamination is the quiet killer of recycling. A single greasy pizza box, plastic bag, or lithium battery in the wrong stream can send an entire truckload of recycling to landfill — and a lithium battery in a sorting facility can start a fire. Most of these mistakes are not laziness; they are guesswork at the bin, made in two seconds with no information. SortSense attacks exactly that moment of guesswork: it gives a fast, honest answer for the items people actually hold in their hands, explains the reason in one line so the rule sticks, and uses a quiz to surface the specific misconceptions (coffee cups, plastic bags, "recyclable" tubs) that cause the most contamination. It also refuses to guess where rules genuinely differ: 16 borderline items are flagged "check local rules" instead of being given a false confident answer, because a wrong confident answer is worse than no answer.

**How success would be measured:** the goal is fewer wrong items in the bin, so success is measured by learning, not traffic. The primary metric is quiz performance over repeat plays — the share of users whose score improves between their first and second quiz round, and which items are most often answered wrong (that list is the contamination hot-spot list). Secondary signals: how often "check local rules" items are looked up (people pausing instead of guessing), and repeat visits. If quiz scores do not improve with use, the explanations are failing and need rewriting; if a single item stays at the top of the wrong-answer list, that item's explanation is the next thing to fix.

## Features

- **Searchable database** — 104 household items, searchable by name or keyword (try "pizza", "battery", "coffee cup")
- **Category browse + filter** — Recycle (30), Compost (25), Trash (32), Hazardous (17)
- **Item detail view** — click any card for the full explanation, a better alternative where one exists (store drop-off, donation, take-back), and the local-rules warning when it applies
- **"Which bin?" quiz** — 10 random items, 4 bins, instant feedback with the reason for each answer
- **localStorage persistence** — best quiz score and recently viewed items, stored only in your browser
- **Honest scope** — a clear in-app disclaimer: rules vary by city, this is a general guide, not local ordinance

## How to run locally

No build step, no backend, no dependencies.

```bash
git clone https://github.com/nullurl/sort-sense.git
cd sort-sense
python3 -m http.server 8000
# open http://localhost:8000
```

Or just open `index.html` directly in a browser.

## Scope and honesty

- All classifications are defensible general recycling knowledge (e.g. "greasy cardboard can't be recycled — compost it", "film plastic jams sorting machines").
- No city-specific rules are stated anywhere in the app, and no official data is claimed.
- Items whose acceptance genuinely varies by city are marked **⚠ check local rules** (16 items) instead of being guessed.
- When in doubt, the app tells the user to check their local waste authority.

## Tech

Pure static HTML, CSS, and JavaScript. No framework, no backend, no tracking, no account. Data lives in `data.js`; logic in `app.js`; presentation in `styles.css` and `index.html`.

## License

MIT — see [LICENSE](LICENSE).
