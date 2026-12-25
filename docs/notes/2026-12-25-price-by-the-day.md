# The price by the day, and one thing we can't do (2026-12-25, v1.336.2, #1843, no flag)

Three pricing tips the founder asked for. Two are live; the third (live progress while the app loads) is still open on #1843.

- **By the day.** The picked plan on the plan wall, and the checkout, say what the plan costs a day: "About ₦175 a day. Less than a bottle of Coke." A roster plan says it per artist: "About ₦530 a day, ₦175 an artist." The rule is `dayPriceLine` in `lib/day-price.ts`.
- **It follows the price.** It is worked out from the everyday price of the plan, period and price list on the screen, never from a first-month or code discount.
- **The comparison has a ceiling.** Coke shows only under ₦200 a day, coffee only under $1.50. Above that the line gives the number alone, so it cannot become untrue when a price moves. The Coke price itself was not looked up; ₦200 is set well below what we expect one to cost.
- **The honest line.** "Urganize can't promise you streams. It gets you ready for drop day." sits above the founder's offer on the plan wall for a first plan (`WALL_HONEST_LINE`). Do not change it to "we don't put your song on Spotify": Solo Plus, Pro and Pro Plus include delivery to stores.
