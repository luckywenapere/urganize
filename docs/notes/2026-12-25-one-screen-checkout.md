# One-screen checkout and all-in prices (2026-12-25, v1.336.0, #1837, no flag)

Paying took too many decisions, even for someone ready to pay. The phone checkout is now one screen: plan, price, one total, the offer, one Pay button, and the founder's number.

- **Prices:** Solo ₦5,300, Solo Plus ₦12,500, Pro ₦16,100, Pro Plus ₦41,300 a month; yearly is ten months. Oyin chose them (each one's digits add up to 8). Label and the dollar prices did not move.
- **All in.** Nothing is added at payment. This depends on a setting in the Bachs dashboard, not on code: our account must pay the fee. If it goes back to "Customer pays fees", buyers pay more than the screen says. `remoteCheckoutIsPaid` accepts both.
- **A team that paid before keeps its prices**, on every plan and every renewal. `PREVIOUS_PRICE_LIST_VERSION` and `PREVIOUS_MONTHLY_NAIRA` in `packages/pricing` hold the old list; `loadPriceList` (`lib/referrals-server.ts`) decides from `profiles.paid_at` and `subscriptions.plan_version`; `priceListPaidOn` writes the list on every payment, read back from the amount, so a renewal at the old price stays on it. No database change.
- `loadPriceList` throws when it cannot read, and the payment stops. Pages that only show a price fall back to today's list.
- **Next reprice:** this holds two lists. Turn the previous one into a map by version before adding a third, or the oldest payers move up a list.
- **Known gap:** the "upgrade to Pro for ₦..." line in limit messages names today's price to everyone. An old payer is charged less than it says.
- **Where they pick how to pay** is Bachs's own page. Our tiles for bank transfer, OPay, card and USDT looked like buttons and did nothing, so they are gone.
- **Coming back without paying** lands on `/payment/callback?...&left=1`: it asks Bachs for a few seconds, then says "That didn't go through" with Try again and the number. **Paid** says "You're in" and goes straight to the first drop.
- The Paystack way (card or transfer choice, promo code) still draws when Bachs is off. Its card Plans are at the old prices, so a new team's card is refused there, never overcharged.

Limit messages ("Solo covers 1 drop at a time") name the next plan but no price, because the price depends on which list the team is on. The plans page shows it.
