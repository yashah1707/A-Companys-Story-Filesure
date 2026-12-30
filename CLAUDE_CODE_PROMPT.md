# Build "A company's story" (FileSure take-home project)

You are helping me build a take-home project for FileSure (filesure.in), which holds the official records of Indian companies and LLPs. Read this whole file first. Then reply with a short plan and any questions, and wait for my OK before writing code.

The data is in `filings.json` in this folder. Copy it, unchanged, to `data/filings.json`. If I have added screenshots of the original brief in `brief/`, read them too. If this file and the brief disagree, the brief wins: tell me.

## 1. The problem we are solving

Companies file forms every year, and the raw list is hard to read. Build one page that turns one made-up company's filings into a story a business owner understands **in one minute**.

The brief says the page must:

1. Show what happened to the company, year by year.
2. Show how revenue and profit changed.
3. Find the problems hidden in the data, and tell the reader how each was handled.
4. Work as well on a phone as on a laptop.

**Scoring:** AI steering 35, system architecture 20, functionality 20, presentation 15, design 10. They use automated checks and AI to assess it.

**What I must send by Thursday 31 December 2026, 11:59 pm India time:** a live link that opens without signing in, a public GitHub repository with all the code, my full unedited AI chats, and a video. If I am shortlisted, I will have to change this page live, so keep the code simple.

They will judge:

- how clear and pleasant it is the first time, with no instructions
- layout, typography, spacing and colour
- phone and laptop
- what it shows when the input is empty, wrong or very long

Design it as if it goes live on filesure.in tomorrow, for CAs, lawyers and business owners. FileSure knows every problem planted in the data and will check which ones we found.

Do not add features beyond this file. If you think something is missing, ask me.

## 2. Honesty rules (most important)

- Never change a number or date silently. Keep the original value beside any corrected value.
- Never invent data. A missing year is a gap, not zero and not an estimate.
- Say only what the filings show. Do not claim one event caused another (for example, that a director left because of the loss).
- `filed` is the date a form was filed, not always the date the event happened. Write "filed on".
- Every number and sentence is built by code from the data. No AI calls when the page runs.
- State clearly on the page that the company and figures are made up.

## 3. Problems the code must find

Find these with general rules. Do not hard-code filing IDs, years, amounts or the number of problems in the app. The one exception is the deadline extension for 2019-20 (see "Also worth knowing"), which is a legal fact, not data. The rules must also work on another company's file.

**Eight problems**

| # | Problem | Where | What to do | Confidence |
|---|---|---|---|---|
| 1 | Units are mixed (rupees, lakhs, crores) | Accounts | Convert all to whole rupees for calculation | Certain |
| 2 | Same filing appears twice | S1081 | Count once | Certain |
| 3 | Date in a different format | S1081, `29/10/2019` | Read as 29 October 2019 | Certain |
| 4 | No accounts for a year | 2020-21 | Show a gap. Never estimate | Certain |
| 5 | Two sets of accounts for one year | 2021-22: S1166, then S1171 marked "Revised" | Use the revised one. Show the original: revenue 402.9 to 412.9 lakh, profit 31.5 to 29.8 lakh | Certain |
| 6 | Unit label looks wrong | 2023-24, S1239: 8.91 "lakhs" | Treat as crores (891 lakh), mark "Corrected", show the filed value | Very likely |
| 7 | Loan repaid before it was registered | S1190 (30 Jun 2019) and S1102 (20 Jan 2020), Sample Bank, ₹1.2 crore | Flag only. Do not change the date | Cannot be settled from this file |
| 8 | Annual returns missing | 2018-19, 2019-20, 2020-21, 2021-22, 2023-24 | List the years as one problem. Say "not in this file", never "not filed" | Certain they are not in this file |

**Rule for #6.** Flag a year only if its revenue is at least 10 times larger or smaller than BOTH neighbouring years with accounts, and exactly one other unit brings it within 5 times of both. Neighbours are the nearest years that have accounts, after converting units and choosing revised accounts. **Check the middle years first, then the first and last years against the corrected values.** The first and last years have only one neighbour, so never correct them; show a "please check" note if they look 10 times out. In this file no such note should appear. (If the last year is checked first, 2024-25 is wrongly flagged as 126 times too high.) Reason to show the reader: as filed, sales fall about 99% and then rise about 126 times. In crores, sales grow about 40% and then 26%, and the 8.6% profit margin fits the years around it.

**Rule for #1.** Store money as whole rupees, rounded to the nearest rupee, and change to lakh or crore only when showing it. Calculating in lakhs gives errors such as 18.400000000000002.

**Rule for #2 and #3.** Treat dates as plain year, month and day. Do not pass them through JavaScript time zones: 29 October 2019 shows as 28 October for a reader in New York. If a date like 05/06/2019 could be read two ways, read it as day first and add a "please check" note. Standardise dates first, then look for duplicates. The two S1081 records only match after the date is fixed. If two filings share an ID but their contents differ, keep both and flag them.

Any "please check" note appears in the problems section, under "Affects the story", and counts as a problem.

**Rule for #5.** Use the accounts marked "Revised". If none is marked, use the latest filed and add a "please check" note.

**Rule for #4 and #8 (missing filings).** The file does not say when it was made, so treat the newest filing date in it (30 October 2025) as the end of the file. Check years from the company's first financial year onwards. Count a filing as missing only if its usual last date (see "filing dates" below) is on or before the end of the file. So the 2024-25 annual return, usually due by 29 November 2025, is **not** missing: say it may not have been due yet. Do not mention 2025-26 at all.

**Rule for #7.** Match loans by lender and amount. Show the loan in January 2020 and attach the repayment to it as a warning, not as a normal 2019 event. Say that either the date is wrong or the repayment belongs to an earlier loan not in this file. Never say the loan is fully repaid or still owed. In another file, a repayment with no matching loan gets its own warning, and a loan with no repayment gets no comment. You may mention one weak hint: ID S1190 falls between filings from December 2022 and October 2023, but IDs are not always in date order, so this is not proof.

**Also worth knowing** (show separately, not in the problem count)

- The filings are not listed in date order, so we sorted them.
- The 2016-17 accounts cover only part of a year, because the incorporation record is dated 11 July 2016. Do not headline the growth from 2016-17 to 2017-18.
- The newest filing is from 30 October 2025. Say "latest accounts in this file", never "current".
- **The 2019-20 accounts were filed much later than usual.** They were filed on 12 January 2021, while every other year's first accounts were filed by 30 October. Show this here and on the timeline. Say it is later than the usual 30 October date, but that registrars extended the deadline for that year's annual meeting (where accounts are approved) by three months, which for most companies meant 31 December 2020, so it may still have been on time. Do not call it a missed deadline.
  - **Filing dates rule.** Usual last dates after a year ends: 30 October for accounts, 29 November for annual returns. For the company's first year, the meeting may be up to 9 months after the year ends, so do not flag the first year. Ignore revised accounts.
  - Filed after the usual date, in a year listed in the small, commented extension table: "later than usual, but that year's deadline was extended". Filed after the usual date in any other year: "filed after the usual last date". Never say "late fee" or "penalty".
  - In this file, only S1129 should be flagged, with the first message.

## 4. Correct results (use these in tests)

| Year | Revenue (₹ lakh) | Profit (₹ lakh) |
|---|---|---|
| 2016-17 | 18.4 | -3.1 |
| 2017-18 | 96.4 | 4.1 |
| 2018-19 | 214.7 | 18.2 |
| 2019-20 | 198.3 | -22.6 |
| 2020-21 | no accounts | no accounts |
| 2021-22 | 412.9 | 29.8 |
| 2022-23 | 638.0 | 54.0 |
| 2023-24 | 891.0 (corrected) | 77.0 (corrected) |
| 2024-25 | 1124.6 | 102.3 |

19 records in the file, 18 after removing the duplicate. Starting capital: ₹1 lakh. Shareholders: 2 in 2016-17 and 2017-18, 5 in 2022-23. Directors at the end, according to this file: Meera Joshi and Farah Khan. Share allotment: 15,000 shares raised ₹45 lakh, which is ₹300 a share.

There are TWO loss years: 2016-17 and 2019-20. Do not write "one bad year".

**The year-by-year story the timeline should tell**

| Year | What happened |
|---|---|
| 2016-17 | Incorporated, record dated 11 July 2016, with directors Meera Joshi and Arvind Rao and capital of ₹1 lakh. Small loss in a part year |
| 2017-18 | First profit |
| 2018-19 | Sales more than doubled. Raised ₹45 lakh by issuing shares |
| 2019-20 | Sales dipped and it made a loss. ₹1.2 crore loan registered, with the repayment warning attached |
| 2020-21 | No accounts in the file. Arvind Rao left and Farah Khan joined, both filed on 2 December 2020 |
| 2021-22 | Back in profit, with sales about double 2019-20. Accounts later revised |
| 2022-23 | Sales up about 55%. 5 shareholders on record |
| 2023-24 | Sales up about 40%, using the corrected unit |
| 2024-25 | Sales passed ₹11 crore. Highest profit in the file, ₹1.02 crore |

These are facts to check against, not text to hard-code. The sentences must also read properly for another company's file.

## 5. The page, top to bottom

**The one-minute rule:** on a phone, the first screen must already give the company name, the one-sentence story and the latest numbers. Parts 1 to 5 below tell the whole story in short text. Details stay closed until the reader opens them.

1. **Header.** Company name, "made-up company" tag, and a one-sentence story, such as: "Sales grew from ₹96 lakh in its first full year (2017-18) to ₹11.2 crore in 2024-25, with a loss in 2019-20." Do not start the headline from the part first year.
2. **Key facts.** Latest revenue, latest profit, directors according to this file. Each says which year it is from.
3. **Data notice.** One line: "We found 8 problems in these filings and show how we handled each one", linking to the problems section. The number comes from the code.
4. **The main graphic: revenue and profit.** The design is described under "Graphics and design" below. Put a plain sentence above it saying what it shows.
5. **Year-by-year timeline.** Group by financial year (April to March). Put accounts and annual returns under the year they cover, and other filings under the year they were filed. Each year gets a short plain headline, the events, and any warning beside the event it affects. "See the original filing" opens the raw record. The missing year appears in the timeline too: accounts missing, director change shown.
6. **Problems we found.** For each: what was wrong, what the filing says, what we did, how sure we are. Put them in two groups, most important first: **"Affects the story"** (wrong unit label, missing accounts, loan dates, revised accounts, missing annual returns) and **"Small clean-ups"** (mixed units, duplicate, date format), shown as a compact list. Then "Also worth knowing".
7. **Try another file.** Small and near the bottom, so it does not distract. Upload a JSON file, plus sample buttons: empty, wrong, very long, and back to the original.
8. **Footer.** Where the data came from, "figures are made up", "Built by Yash Shah as a FileSure take-home project", link to the GitHub repository.

Write in simple English. Explain any filing term in a few words. Dates look like 29 October 2019.

**Money.** Below ₹1 crore, show lakh (₹45 lakh). From ₹1 crore, show crore with up to 2 decimals (₹4.13 crore). The headline may round to 1 decimal. The table shows every year in ₹ lakh with 1 decimal, so years are easy to compare. Write "loss of ₹3.1 lakh", not "-₹3.1 lakh profit". In the original filing view, show whole rupees with Indian grouping (₹1,20,00,000), using `Intl.NumberFormat('en-IN')`. Profit margin means profit divided by revenue.

**Growth.** Give a percentage only between two years in a row. After a missing year, name the year you compare with ("about double 2019-20"). When a loss becomes a profit, or the reverse, say so in words with no percentage.

## 6. Graphics and design

The page should be beautiful and memorable, but trustworthy enough for a CA. Put the visual effort into one strong idea instead of many effects.

**The strong idea: a chart built from packaging boxes.** The company makes packaging, so each year's revenue is a stack of illustrated cardboard boxes in inline SVG.

- Total stack height must be exactly proportional to revenue. The top box may be partly filled. No 3D effect that distorts the height.
- One box stands for a round amount, shown in the legend (for example "1 box = ₹1 crore"). The amount is 1, 2 or 5 times a power of ten, chosen so the tallest stack has 6 to 15 boxes. This always works for any company. Here, 1 box = ₹1 crore and the tallest stack is about 11 boxes.
- The missing year is an empty dashed outline labelled "No accounts in file". It has no height value.
- The corrected year has a clear "Corrected" mark.
- Profit and loss sit in a separate small chart directly below, on the same years, with losses below a zero line. Do not use two y-axes in one chart.
- Tapping, hovering or keyboard-focusing a year shows revenue, profit, margin and any warning.
- **A switch: "Cleaned" and "As filed".** "As filed" converts each accounts filing using the unit written in it, so the reader sees 2023-24 collapse. Where a year has more than one filing (the duplicate 2018-19, and the original and revised 2021-22), show them as thin stacks side by side, labelled with their filing IDs. The missing year stays empty in both views. "Cleaned" is the default. The change is animated. This one interaction shows the whole problem we solved.
- Offer the same data as a real HTML table under "View as table". Give the chart a one-sentence text summary for screen readers.

**Timeline.** One small custom SVG icon per event type (started, accounts, shares, loan, director, annual return), all drawn in one style. Where accounts are missing, draw that part of the timeline line dashed, and still show that year's other events (the director change).

**Look.** It should feel at home on FileSure. These colours were sampled from their project page:

- Brand purple `#a860b9`, ink `#192839`, page `#fafafa`, cards `#ffffff`, borders `#e5e7eb`, warning background `#fff6ed`
- White on `#a860b9` is only about 4.2:1, so use it only for text of 24px and above, or bold text of 19px and above. Use a darker purple such as `#7a3f8c` for links and small text.
- Cardboard browns belong only in the box chart.
- One clean sans-serif family, self-hosted, with a licence that allows it, and figures that line up in tables.
- Do not use FileSure's logo or suggest this is an official FileSure page.

**Avoid:** gradient backgrounds, glass effects, glowing blobs, emoji as icons, stock images, long intro animations, and a wall of identical cards.

**Motion.** Boxes stack once on load, in under one second. Respect `prefers-reduced-motion`. Content must be readable without waiting for animation.

**Phone.** Design at 360px first. No sideways page scrolling, tap targets at least 44px, all nine years readable in the chart, nothing available only on hover. With more than about 10 years, the chart may scroll inside its own box, with a clear hint. Then check 390, 768, 1024 and 1440px.

**Accessibility.** Text contrast of at least 4.5:1 (3:1 for the large sizes above), full keyboard use, visible focus, correct headings, and never colour alone to show a loss or warning.

## 7. How the code is organised

Plain HTML, CSS and JavaScript modules. No framework, no build step, no runtime packages. It will be hosted on GitHub Pages, so use relative paths. I must be able to explain it simply and change it live in an interview.

```
filings.json -> check -> clean (and record problems) -> build story -> show page
```

```
index.html
styles.css
data/filings.json
samples/            empty, wrong and very long files
src/validate.js     is this file usable?
src/clean.js        runs the rules in a fixed order
src/rules.js        one small function per rule
src/story.js        years, events and plain sentences
src/format.js       rupees and dates
src/render/         chart, timeline, problems, page states
src/main.js         connects everything
tests/
package.json        only "type": "module" and the test command, no packages
ai-chats/           I will fill this myself
README.md
```

The rules run in this order, because later ones depend on earlier ones: dates, sort by date, duplicates, units, revised accounts, wrong unit label, missing accounts and annual returns, loan order, filing dates. Each rule returns the cleaned data and any problems it found, so a fix and its explanation can never disagree.

`data/filings.json` must stay exactly as downloaded. JavaScript modules do not run by double-clicking `index.html`, so put a one-line local server command in the README. Give the page a proper title, description, its own favicon and a useful `<noscript>` message. Do not put the original brief screenshots in the public repository: add `brief/` to `.gitignore`.

Everything before `render/` must be pure functions that never touch the page, so they can be tested with Node's built-in test runner (`node --test`). Each corrected value carries its original value, filing ID and reason.

## 8. Empty, wrong and very long input

Never show a blank page, `NaN`, `undefined` or a raw error. Each state says what happened and what to do next. Handle and test:

- empty file, `{}`, and an empty `filings` list
- text that is not JSON, and JSON of the wrong shape
- file over 2 MB: refuse politely
- missing or null revenue or profit, unknown unit, unknown form type, impossible date such as 2023-02-31, a date after today or before the company started, negative revenue, accounts with no financial year: keep the rest of the story, and list what was skipped
- no accounts at all, only one year of accounts, zero revenue
- a 300-character company name, very long director names, 500 filings, 30 years
- HTML or script inside a name: show it as text. Never put file data into `innerHTML`
- `filings.json` fails to load: show a message and a retry button

Uploaded files stay in the browser. Say so beside the upload button.

## 9. How to work with me

Work in these stages. **Stop after each one**, show me what you did, how you checked it and anything you are unsure about, then wait for my reply.

1. Plan and questions. List the main decisions still open, with 2 options and your recommendation for each, so I can choose
2. Data code and tests (no page yet). Show me the cleaned table and the problems found
3. Page structure and real text, phone first
4. Before building, describe 2 different versions of the box chart and let me pick. Then: box chart, "As filed" switch and timeline graphics
5. Empty, wrong and very long states
6. Checks: tests, browser screenshots at 360 and 1440px (use a browser tool you already have; do not add packages to the repository), keyboard, contrast, console errors
7. README and deployment

Rules:

- Check the numbers against `filings.json` yourself. If this file is wrong anywhere, tell me instead of following it.
- Look at the page in a real browser before saying it works. If you cannot, say so.
- Do not say something is tested unless you ran the test. Show the result.
- Make a small, clear git commit after each stage. Never rewrite history.
- Ask me before pushing to GitHub or deploying.
- Never write, edit or summarise anything in `ai-chats/`. I export the real chats myself.
- If I ask for something that breaks the brief or the honesty rules, tell me before doing it.
- Do not write a script for my video.

The README should be short: what it is, live link, how to run it, the data flow, the problems found and how each was handled, main decisions and what we decided against, and known limits. Write the problems as plain text, so they can be read without opening the page. Do not claim anything in it that we did not do.

## 10. Finished means

- [ ] A new visitor understands the company in one minute, without instructions
- [ ] All 8 problems are found by rules and explained on the page
- [ ] Changing a copy of the data (another year missing, another duplicate) changes the problems shown, which proves nothing is hard-coded
- [ ] Numbers match the "Correct results" table, and all tests pass
- [ ] The missing year is a gap, and the corrected year is labelled
- [ ] "As filed" and "Cleaned" both work
- [ ] It works at 360px and 1440px, by keyboard, with no console errors
- [ ] Empty, wrong and very long files all show helpful screens
- [ ] Dates are the same in India and New York time zones
- [ ] The live link opens in a private window without signing in
- [ ] The repository is public with all code pushed

Start with stage 1 only: your plan and your questions.
