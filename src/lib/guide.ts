// The finance guide (PRD NF09: a trained committee member updates an order status in under 2 minutes
// without developer help). One source of truth: the admin Help page shows it, and docs/finance-guide.md
// is generated from it (npm run guide) so the printable copy never drifts. Plain words, no jargon.
export type GuideSection = { id: string; title: string; summary: string; steps: string[]; tips?: string[] };

export const GUIDE: GuideSection[] = [
  {
    id: "quick-status",
    title: "Update an order's status (the 2-minute job)",
    summary: "This is the thing you will do most. It takes four steps.",
    steps: [
      "Tap Orders in the sidebar, then tap the order's Order ID. Use the search box if you have the buyer's name, email, Order ID or Submission Reference.",
      "On the right, under Decision, fill in the form for the next step. Shipping needs the courier and tracking number; delivery needs a note and a date.",
      "Tap the button, for example Move to In Production. A note for the buyer is optional and is printed in their email.",
      "That is it. The buyer is emailed and their tracking page updates straight away.",
    ],
    tips: ["Statuses only move forward. If you tapped the wrong one, see Fix a mistake below."],
  },
  {
    id: "sign-in",
    title: "Signing in",
    summary: "Use the Google account the Technology team added for you.",
    steps: ["Open the admin address and tap Sign in with Google.", "Choose your own Google account.", "If you see \"That Google account does not have admin access\", it was not added yet. Ask the Technology team."],
    tips: ["You are signed out after about 8 hours. Just sign in again."],
  },
  {
    id: "order-list",
    title: "Reading the order list",
    summary: "The list is sorted so the orders that need you come first.",
    steps: [
      "Orders marked Check first are at the top: a receipt number used twice, a receipt that does not match, or one that could not be read.",
      "The Receipt reading column is a hint from the buyer's phone. It never confirms a payment. You always compare the receipt yourself.",
      "Use the search box (Order ID, Submission Reference, name or email), or tap More filters for status, payment, product and receipt reading. Tap Clear filters to start again.",
    ],
    tips: ["A reused reference number means the same payment may be claimed twice. Open both orders before confirming either."],
  },
  {
    id: "confirm",
    title: "Confirm a payment",
    summary: "Do this once you have seen the money arrive.",
    steps: [
      "Open the order. The receipt is on the left, with zoom buttons.",
      "Check three things against the receipt: the amount equals the Total the buyer owes, the reference number matches, and the payment really reached your account.",
      "Tap Confirm payment.",
      "The buyer gets Email 2 with their Order ID and a tracking link, and you land on the next order that is waiting.",
    ],
    tips: ["Payments are always confirmed one at a time, on purpose."],
  },
  {
    id: "reject",
    title: "Reject a payment",
    summary: "Use this when the receipt is unreadable, the amount is wrong, or the reference is invalid.",
    steps: [
      "Open the order and choose the reason under Reason for rejecting.",
      "Tap Reject payment.",
      "The buyer gets Email 9 with the reason and the merch ticket form to send a new receipt within 48 hours.",
    ],
  },
  {
    id: "corrected-receipt",
    title: "Add a corrected receipt",
    summary: "When a buyer whose payment was rejected sends a new receipt through the merch ticket form.",
    steps: [
      "Find the order with the Submission Reference in their ticket. It looks like SR-1A2B3C4D.",
      "Under Add the corrected receipt, choose the image they sent, pick the payment channel and type the reference number.",
      "Tap Save corrected receipt. The order goes back to Pending Payment and you check it like any other. The buyer is not emailed.",
    ],
    tips: ["The old receipt is kept. You can still open it under Payment records on the order page."],
  },
  {
    id: "ship-deliver",
    title: "Production, shipping and delivery",
    summary: "What each step asks for, and where the details go.",
    steps: [
      "Move to In Production: add the production batch if you use one, such as Batch 2. It is in the buyer's email and on the packing list.",
      "Move to Out for Shipping: choose J&T or LBC and type the tracking number. The buyer sees both in the email and on their tracking page.",
      "Move to Received Successfully: write how delivery was confirmed, and the date. The buyer never sees this note.",
      "Typed something wrong? Open Fix a typo under Production and shipping. The status stays the same and the buyer is not emailed.",
    ],
    tips: ["If the buyer was already emailed a wrong tracking number, tell them the right one yourself. Their tracking page shows the corrected number."],
  },
  {
    id: "packing-list",
    title: "Print a packing list",
    summary: "One block per order with boxes to tick, plus totals for the supplier.",
    steps: ["On the order list, tap Packing list.", "Choose which orders to include, and a production batch if you want just one. Tap Apply.", "Tap Print. You can also save it as a PDF from the print window."],
    tips: ["It holds buyers' names, numbers and addresses. Keep printed copies private and shred them afterwards."],
  },
  {
    id: "bulk",
    title: "Move many orders at once",
    summary: "For example, everything that is now in production.",
    steps: [
      "On the order list, tick the orders (the box at the top ticks all of them on the page). A greyed-out box means that order can't be moved in bulk: hover or focus it to see why.",
      "In the bar at the bottom, choose Move to and the status, then fill in what it asks for. For shipping, every order needs its own tracking number.",
      "Tap Update selected orders. Each buyer is emailed for their own order.",
      "Orders that cannot make that move, or have no tracking number, are skipped and listed.",
    ],
    tips: ["Set production batch only changes the batch and emails nobody. Canceling, refunds, and confirming or rejecting payments are done one order at a time."],
  },
  {
    id: "cancel-refund",
    title: "Cancel and refund",
    summary: "An order can be canceled any time before it ships.",
    steps: [
      "Open the order and find Cancel this order. Type the reason: the buyer reads it in Email 6.",
      "Answer whether any money was received. If yes, check the amount. If no, the order closes with no refund steps and the email says no payment was recorded.",
      "To start a refund, check the refund amount and tap Move to Refund in Process. If it is lower than what came in, say why: the buyer reads it in Email 7.",
      "When the money has been sent, type the payout reference and the date, then tap Move to Refund Successful. Email 8 shows both.",
    ],
    tips: [
      "If a receipt was uploaded but you cannot find the payment, reject it first instead of canceling. The buyer then has 48 hours to send a new receipt.",
      "If the money turns up after you answered No, open the canceled order, tap Money was found later and type the amount. The refund steps open.",
    ],
  },
  {
    id: "correct",
    title: "Fix a mistake",
    summary: "If a status was set by accident.",
    steps: [
      "Open the order and tap Set a wrong status right.",
      "Choose the correct status and write what went wrong.",
      "Tap Save correction. It is recorded in the history with your name and the buyer is not emailed.",
    ],
    tips: ["A correction can go back or skip ahead within the same line (production to delivery, or cancel to refund). It cannot move an order back into payment checking."],
  },
  {
    id: "export",
    title: "Export orders to a spreadsheet",
    summary: "A CSV file you can open in Excel or Google Sheets.",
    steps: ["Filter the list the way you want it (or leave it as it is for everything).", "Tap Export CSV above the table.", "Open the file. Each row has a link back to the order."],
    tips: ["The file holds buyers' personal details. Keep it private and delete it when you are done."],
  },
  {
    id: "shop-audit-data",
    title: "Shop audit and Data",
    summary: "Two read-only views in the sidebar for checking sales.",
    steps: [
      "Shop audit lists every paid order with its items, buyer and tracking status. Filter it, then tap Export CSV for a spreadsheet.",
      "Data counts paid orders per product, per region and per year level, with a daily trend. Pick a week of a month or your own dates, then tap Show the numbers.",
    ],
    tips: ["Shop audit exports hold buyers' personal details too. Keep them private."],
  },
  {
    id: "audit",
    title: "See who did what",
    summary: "The audit log records every confirmation, rejection, status change, correction, export, product edit and store switch.",
    steps: ["Tap Audit log in the sidebar, under Manage.", "Use Show to pick one kind of action.", "Each row says who, what and when, lists the old and new values, and links to the order."],
    tips: ["Nobody can edit or delete it."],
  },
  {
    id: "emails",
    title: "Check that emails went out",
    summary: "Every email the system sends is listed, including the ones that failed.",
    steps: ["Tap Email log in the sidebar, under Manage.", "Tap Not delivered only to see problems.", "Gmail allows a limited number of emails a day. If it is nearly used up, actions that need an email wait and tell you so."],
  },
  {
    id: "store-launch",
    title: "Open or close the store, and the launch date",
    summary: "Both are on the Store page: tap Store in the sidebar, under Manage. The Open or Closed tag beside it shows the store's state.",
    steps: [
      "Tap Close the store to stop new orders and payments at once. Buyers see a friendly message. Orders already in stay yours to work on. Tap Reopen the store to open it again.",
      "The launch date controls the landing page countdown. Type a new date and time (Manila) and tap Save launch date.",
      "To see what buyers will see, tap Preview countdown or Preview launch day. It opens in a new tab and changes nothing: only signed-in admins see the preview.",
    ],
    tips: ["Don't change the real launch date just to preview it. Use the preview buttons."],
  },
  {
    id: "problems",
    title: "If something looks wrong",
    summary: "Check the System page, then tell the Technology team.",
    steps: ["Tap System in the sidebar, under Manage. A ⚠ marks anything that needs attention: the database, the nightly backup, emails, errors.", "Tell the Technology team what you were doing and what you saw. Release notes, at the bottom of the sidebar, lists what changed in each version."],
  },
];

export function renderGuideMarkdown(sections: GuideSection[] = GUIDE): string {
  const out = ["# Finance guide", "", "How to run the START: COLLECTIONS admin area. This file is generated from `src/lib/guide.ts` (run `npm run guide`); the same text is on the admin Help page. Edit that file, not this one.", ""];
  for (const s of sections) {
    out.push(`## ${s.title}`, "", s.summary, "", ...s.steps.map((t, i) => `${i + 1}. ${t}`), "");
    if (s.tips?.length) out.push(...s.tips.map((t) => `> ${t}`), "");
  }
  return `${out.join("\n").trimEnd()}\n`;
}
