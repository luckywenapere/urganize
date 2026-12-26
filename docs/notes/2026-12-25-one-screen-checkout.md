# One-screen checkout and all-in prices (2026-12-25, v1.336.0, #1837, no flag)

Paying took too many decisions, even for someone ready to pay. The phone checkout is now one screen: plan, price, one total, the offer, one Pay button, and the founder's number.

- **Prices:** Solo ₦5,300, Solo Plus ₦12,500, Pro ₦16,100, Pro Plus ₦41,300 a month; yearly is ten months. Oyin chose them (each one's digits add up to 8). Label and the dollar prices did not move.
- **All in.** Nothing is added at payment. This depends on a setting in the Bachs dashboard, not on code: our account must pay the fee. If it goes back to "Customer pays fees", buyers pay more than the screen says. `remoteCheckoutIsPaid` accepts both.
- **Everyone pays today's prices (founder, 2026-12-26, #1859).** For one day a team that paid before kept the old list; that rule is gone from the code, the terms and the help page. `PREVIOUS_PRICE_LIST_VERSION` stays only to read a period already paid for: moving up part way credits what the team paid and charges the new plan at today's price.
- **Not moved by code:** a card still renewing through Paystack is charged what its Paystack Plan says, until someone moves it by hand.
- **Next reprice:** change the prices, bump the version, and turn the previous list into a map by version so older paid periods still read right.
- **Where they pick how to pay** is Bachs's own page. Our tiles for bank transfer, OPay, card and USDT looked like buttons and did nothing, so they are gone.
- **Coming back without paying** lands on `/payment/callback?...&left=1`: it asks Bachs for a few seconds, then says "That didn't go through" with Try again and the number. **Paid** says "You're in" and goes straight to the first drop.
- The Paystack way (card or transfer choice, promo code) still draws when Bachs is off. Its card Plans are at the old prices, so a new team's card is refused there, never overcharged.

Limit messages ("Solo covers 1 drop at a time") name the next plan but no price. The plans page shows it.
