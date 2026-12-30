# A company's story

A page that turns one made-up company's official filings into a story a business owner can read in about a minute. It starts with six key moments, then shows what happened each year, how revenue and profit changed, and which problems are in the data.

**Live page:** https://yashah1707.github.io/A-Companys-Story-Filesure/

The company, Tarangini Packaging Private Limited, and all its figures are made up. This is a take-home project for FileSure, not an official FileSure page.

## How to run it

There is nothing to install or build. The page needs a small local server, because browsers do not load JavaScript modules from a double-clicked file.

```
python -m http.server 8000
```

Then open http://localhost:8000. On some computers the command is `python3`.

To run the tests (we used Node.js 24, and there are no packages to install):

```
npm test
```

Without JavaScript, the page shows the headline, key moments and problems as plain text. That text is stored in `index.html`. After changing a rule or a sentence, update it with the command below. A test fails if it does not match what the code produces.

```
npm run plain-text
```

## How the data flows

```
filings.json → check → clean → build the story → show the page
```

| Step | File | What it does |
|---|---|---|
| Check | `src/validate.js` | Is the file usable? Is each record usable? |
| Clean | `src/clean.js`, `src/rules.js` | Runs one small rule at a time, in a fixed order. Each rule returns its changes and an explanation of them. |
| Build the story | `src/story.js`, `src/moments.js` | Writes every sentence from the cleaned data, and picks up to 6 key moments. |
| Show | `src/main.js`, `src/layout.js`, `src/render/` | Draws the header, key moments, chart, timeline and problems. |

The order matters. For example, the two copies of S1081 only match after their dates are read the same way.

**One example, S1239:** the filing says 8.91 lakhs. The check accepts it. The unit rule sees that it is far too small next to the years before and after, and that crores fits both. The story then shows ₹8.91 crore, marked "Corrected", with the filed value beside it.

`data/filings.json` is exactly the file we were given. The rules contain no filing IDs, amounts or problem count from it. The only fixed facts are the extended filing deadlines for 2019-20 and 2020-21.

## The 8 problems, and how we handled each one

**These affect the story**

1. **The unit for 2023-24 looks wrong.** S1239 says revenue of 8.91 lakhs, between ₹6.38 crore and ₹11.25 crore. We treated it as crores and marked it "Corrected". *Very likely.*
2. **No accounts for 2020-21.** We left a gap. We did not estimate or use zero. *Certain.*
3. **A loan was repaid before it was registered.** S1190 records ₹1.2 crore repaid to Sample Bank, filed on 30 June 2019. S1102 registers a loan of the same amount, filed on 20 January 2020. We changed nothing and show a warning on the loan. *Cannot be settled from this file.*
4. **Two sets of accounts for 2021-22.** S1166 says revenue of 402.9 lakhs and profit of 31.5 lakhs. S1171, marked "Revised", says 412.9 and 29.8. We used S1171 and still show the earlier figures. *Certain.*
5. **Annual returns are missing for 5 years:** 2018-19, 2019-20, 2020-21, 2021-22 and 2023-24. We listed the years. They are not in this file, which does not tell us whether they were filed. *Certain they are not in this file.*

**Small clean-ups**

6. **A date in a different format.** One copy of S1081 says 29/10/2019. We read it as 29 October 2019. *Certain.*
7. **The same filing appears twice.** S1081 is in the file two times. We counted it once, and show both copies in the original filings. *Certain.*
8. **Amounts are in different units:** rupees, lakhs and crores. We converted them all to rupees before comparing. *Certain.*

The page also lists smaller points that are not counted as problems. For example, the 2019-20 accounts were filed later than usual, but that year's deadline was extended.

## What we decided, and what we decided against

- **Flat stacks of boxes, not cartons on a conveyor belt.** The boxes are easy to count, and the flat shape shows the true heights, which matters to a CA. In the other design, an empty carton could be confused with the missing year.
- **Key moments are chosen by fixed rules.** The start and the latest accounts always come first. Then come losses, money raised, loans, a return to profit, missing accounts and director changes. The order of importance is our choice.
- **Short first, detail behind a click.** Each problem shows one line on what was wrong and one on what we did. Each year shows its headline, events and warnings. The accounts, the evidence and the original filings open below.
- **A gap, not an estimate, for the missing year.** We do not invent data.
- **"Please check", not a guess, when a wrong unit is unclear.** We first corrected each year on its own. Testing showed that this could change a correct year between two wrong ones. Now units are corrected only if no 10-times jump is left anywhere in the file. Otherwise nothing is corrected, and each jump is shown with both years.
- **A switch to "As filed".** Readers can see the filed figures and what our corrections changed.
- **Unusable records are listed separately, not counted as problems.** One bad record does not stop the rest of the story.
- **All nine years fit on a phone,** so the chart does not need to scroll. The bars are narrow, so there are also large previous and next buttons.
- **Plain HTML, CSS and JavaScript, not a framework.** The page is small, and this keeps it easy to change.
- **No AI when the page runs.** Code writes every sentence from the data, so the same file gives the same story.

## Other files

"Try another file" on the page opens your own `.json` file, which stays in your browser. There are also three samples: an empty file, a file with mistakes and a very long file.

## Known limits

**Units**
- If nearly every year has the wrong unit, the page can trust the wrong ones. We tried all 256 combinations of wrong years in this file. In 3 of them the page showed wrong figures without a warning, and at least 7 of the 8 years were wrong each time.
- A real collapse followed by a recovery can look like a wrong unit. Sales of 1,000, then 5, then 900 lakh are "corrected" to 1,000, 500 and 900.
- A profit that is 100 times too big is not flagged if the revenue looks normal.
- Short unit names such as "Lacs" and "Cr" are not recognised. Those records are listed as not usable.

**Other data**
- A director who left can still be listed if their name has an extra space in one filing.
- One mistyped year, such as 1924-25 for 2024-25, creates about 100 years, most of them shown as missing.
- Very large files freeze the page for a moment: about 1.5 seconds for 8,000 filings in our test. Files over 2 MB are refused.

**Browsers and testing**
- We tested in one Chromium-based browser, at phone and laptop sizes. We did not test Safari, Firefox, a real older phone or a screen reader.
- From the features it uses, the page should need iOS 15.4 (2022) or newer. If it cannot open, it shows a message and a retry button.
- After an update, a browser can keep the old version for up to 10 minutes.

## Credits

The font is [Inter](https://rsms.me/inter/), under the licence in `fonts/LICENSE.txt`.
