# 5. Payment on Stripe's page, orders only from Stripe's messages

**Status:** accepted, 2027-01-01

- **Customers pay on Stripe's own page**, so card details never reach this site.
- **The server works everything out again** when payment starts: prices, discount, delivery and stock. The
  form sends the order value the customer saw, but only so they can be told if it has changed.
- **Stock is held for 31 minutes** from that moment. Stripe's page closes after the same time. A customer's
  own hold does not make their cart look sold out.
- **Only a signed message from Stripe creates an order**, and the details are then read from Stripe itself.
  The order, payment, stock, discount and cart change together or not at all. Repeated messages change
  nothing.
- **Stock is released only after Stripe confirms the page is closed**, so a payment can never arrive for
  stock that was given back.
- **The page customers return to only reads.** It answers the browser or account that started the payment.
- **Stripe Tax works out tax** from the delivery address and the registrations entered in Stripe. Which taxes
  to collect depends on the business, so no rates are written in this project. Stripe charges for it.
- **Cards, Apple Pay and Google Pay only.** Methods that take days to confirm would outlast the stock hold.
- **A clean-up job** settles payments whose message never arrived, and deletes expired carts, sessions, links
  and attempt counts. Unpaid checkouts hold an address, so they are deleted after 30 days.

## What Stripe receives

The customer's email, name and delivery address, and the items ordered. The privacy policy must say so.

## Still to do

- The business address, tax registrations and tax codes must be entered in Stripe before launch.
- Terms of sale must be written, and agreed to at checkout if legal advice says so.
- The clean-up job needs a schedule on the real host (Milestone 10), ideally every 15 minutes.
- Refunds, shipping updates and the shop's own new-order notice come with the admin area (Milestone 8).
  Until then, a refund made in Stripe does not show on the order.
