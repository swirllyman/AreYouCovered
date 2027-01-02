# Are you covered
One page: a few drop-down questions, then the expected, lowest and highest cost of common lab tests on a 2027 Washington plan. Every question can be skipped.
Static web app, no build step. Serve the folder with any web server, for example `npx serve`.

- `plans.js`: the 81 plans certified for Washington Healthplanfinder in 2027, and prices for 12 lab tests.
- `calc.js`: the cost rules. Test with `node tests/calc.test.js`.
- `reader.js`: reads an uploaded insurance card or Summary of Benefits and Coverage, entirely in the browser. Test with `node tests/reader.test.js`.
- `vendor/`: the PDF and photo readers it uses, loaded only when a file is uploaded.
- `app.js`, `style.css`, `index.html`: the page.
- `lang/*.json`: one file per language. Copy `en.json`, translate the values, and add the code to `LANGS` in `app.js`.

Known limits: lab prices are national 2019 employer-plan figures (Health Care Cost Institute), not each insurer's own rates,
except Labcorp and Quest rates for Coordinated Care (Ambetter), from its published file dated 2026-12-02,
and for LifeWise, from its published files dated 2026-12-21.
Hospital prices are always the national figures.
Expected is the average usual cost at labs outside a hospital. Lowest uses the best published rate (this insurer's, or any of the above if it has none).
Highest is the 90th percentile hospital price. With no plan chosen, full prices are shown.
Cascade plans use the state's shared design, checked against LifeWise, Coordinated Care and Kaiser documents. Other plans come from
Kaiser's guide or SimpliVera, a third-party site. Translations are AI drafts. Premiums and county availability are not included.
