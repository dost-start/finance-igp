# Finance guide

How to run the START: COLLECTIONS admin area. This file is generated from `src/lib/guide.ts` (run `npm run guide`); the same text is on the admin Help page. Edit that file, not this one.

## Update an order's status (the 2-minute job)

This is the thing you will do most. It takes four steps.

1. Tap Orders in the sidebar, then tap the order's Order ID. Use the search box if you have the buyer's name, email, Order ID or Submission Reference.
2. On the right, under Decision, fill in the form for the next step. Shipping needs the courier and tracking number; delivery needs a note and a date.
3. Tap the button, for example Move to In Production. A note for the buyer is optional and is printed in their email.
4. That is it. The buyer is emailed and their tracking page updates straight away.

> Statuses only move forward. If you tapped the wrong one, see Fix a mistake below.

## Signing in

Use the Google account the Technology team added for you.

1. Open the admin address and tap Sign in with Google.
2. Choose your own Google account.
3. If you see "That Google account does not have admin access", it was not added yet. Ask the Technology team.

> You are signed out after about 8 hours. Just sign in again.

## Reading the order list

The list is sorted so the orders that need you come first.

1. Orders marked Check first are at the top: a receipt number used twice, a receipt that does not match, or one that could not be read.
2. The Receipt reading column is a hint from the buyer's phone. It never confirms a payment. You always compare the receipt yourself.
3. Use the search box (Order ID, Submission Reference, name or email), or tap More filters for status, payment, product and receipt reading. Tap Clear filters to start again.

> A reused reference number means the same payment may be claimed twice. Open both orders before confirming either.

## Confirm a payment

Do this once you have seen the money arrive.

1. Open the order. The receipt is on the left, with zoom buttons.
2. Check three things against the receipt: the amount equals the Total the buyer owes, the reference number matches, and the payment really reached your account.
3. Tap Confirm payment.
4. The buyer gets Email 2 with their Order ID and a tracking link, and you land on the next order that is waiting.

> Payments are always confirmed one at a time, on purpose.

## Reject a payment

Use this when the receipt is unreadable, the amount is wrong, or the reference is invalid.

1. Open the order and choose the reason under Reason for rejecting.
2. Tap Reject payment.
3. The buyer gets Email 9 with the reason and the merch ticket form to send a new receipt within 48 hours.

## Add a corrected receipt

When a buyer whose payment was rejected sends a new receipt through the merch ticket form.

1. Find the order with the Submission Reference in their ticket. It looks like SR-1A2B3C4D.
2. Under Add the corrected receipt, choose the image they sent, pick the payment channel and type the reference number.
3. Tap Save corrected receipt. The order goes back to Pending Payment and you check it like any other. The buyer is not emailed.

> The old receipt is kept. You can still open it under Payment records on the order page.

## Production, shipping and delivery

What each step asks for, and where the details go.

1. Move to In Production: add the production batch if you use one, such as Batch 2. It is in the buyer's email and on the packing list.
2. Move to Out for Shipping: choose J&T or LBC and type the tracking number. The buyer sees both in the email and on their tracking page.
3. Move to Received Successfully: write how delivery was confirmed, and the date. The buyer never sees this note.
4. Typed something wrong? Open Fix a typo under Production and shipping. The status stays the same and the buyer is not emailed.

> If the buyer was already emailed a wrong tracking number, tell them the right one yourself. Their tracking page shows the corrected number.

## Print a packing list

One block per order with boxes to tick, plus totals for the supplier.

1. On the order list, tap Packing list.
2. Choose which orders to include, and a production batch if you want just one. Tap Apply.
3. Tap Print. You can also save it as a PDF from the print window.

> It holds buyers' names, numbers and addresses. Keep printed copies private and shred them afterwards.

## Move many orders at once

For example, everything that is now in production.

1. On the order list, tick the orders (the box at the top ticks all of them on the page). A greyed-out box means that order can't be moved in bulk: hover or focus it to see why.
2. In the bar at the bottom, choose Move to and the status, then fill in what it asks for. For shipping, every order needs its own tracking number.
3. Tap Update selected orders. Each buyer is emailed for their own order.
4. Orders that cannot make that move, or have no tracking number, are skipped and listed.

> Set production batch only changes the batch and emails nobody. Canceling, refunds, and confirming or rejecting payments are done one order at a time.

## Cancel and refund

An order can be canceled any time before it ships.

1. Open the order and find Cancel this order. Type the reason: the buyer reads it in Email 6.
2. Answer whether any money was received. If yes, check the amount. If no, the order closes with no refund steps and the email says no payment was recorded.
3. To start a refund, check the refund amount and tap Move to Refund in Process. If it is lower than what came in, say why: the buyer reads it in Email 7.
4. When the money has been sent, type the payout reference and the date, then tap Move to Refund Successful. Email 8 shows both.

> If a receipt was uploaded but you cannot find the payment, reject it first instead of canceling. The buyer then has 48 hours to send a new receipt.
> If the money turns up after you answered No, open the canceled order, tap Money was found later and type the amount. The refund steps open.

## Fix a mistake

If a status was set by accident.

1. Open the order and tap Set a wrong status right.
2. Choose the correct status and write what went wrong.
3. Tap Save correction. It is recorded in the history with your name and the buyer is not emailed.

> A correction can go back or skip ahead within the same line (production to delivery, or cancel to refund). It cannot move an order back into payment checking.

## Export orders to a spreadsheet

A CSV file you can open in Excel or Google Sheets.

1. Filter the list the way you want it (or leave it as it is for everything).
2. Tap Export CSV above the table.
3. Open the file. Each row has a link back to the order.

> The file holds buyers' personal details. Keep it private and delete it when you are done.

## Shop audit and Data

Two read-only views in the sidebar for checking sales.

1. Shop audit lists every paid order with its items, buyer and tracking status. Filter it, then tap Export CSV for a spreadsheet.
2. Data counts paid orders per product, per region and per year level, with a daily trend. Pick a week of a month or your own dates, then tap Show the numbers.

> Shop audit exports hold buyers' personal details too. Keep them private.

## See who did what

The audit log records every confirmation, rejection, status change, correction, export, product edit and store switch.

1. Tap Audit log in the sidebar, under Manage.
2. Use Show to pick one kind of action.
3. Each row says who, what and when, lists the old and new values, and links to the order.

> Nobody can edit or delete it.

## Check that emails went out

Every email the system sends is listed, including the ones that failed.

1. Tap Email log in the sidebar, under Manage.
2. Tap Not delivered only to see problems.
3. Gmail allows a limited number of emails a day. If it is nearly used up, actions that need an email wait and tell you so.

## Open or close the store, and the launch date

Both are on the Store page: tap Store in the sidebar, under Manage. The Open or Closed tag beside it shows the store's state.

1. Tap Close the store to stop new orders and payments at once. Buyers see a friendly message. Orders already in stay yours to work on. Tap Reopen the store to open it again.
2. The launch date controls the landing page countdown. Type a new date and time (Manila) and tap Save launch date.
3. To see what buyers will see, tap Preview countdown or Preview launch day. It opens in a new tab and changes nothing: only signed-in admins see the preview.

> Don't change the real launch date just to preview it. Use the preview buttons.

## If something looks wrong

Check the System page, then tell the Technology team.

1. Tap System in the sidebar, under Manage. A ⚠ marks anything that needs attention: the database, the nightly backup, emails, errors.
2. Tell the Technology team what you were doing and what you saw. Release notes, at the bottom of the sidebar, lists what changed in each version.
