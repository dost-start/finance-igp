// What changed in each version of the shop, in plain words for finance and the committee. This list is
// the single source of truth: CHANGELOG.md is generated from it (npm run changelog), the admin
// "Release notes" page shows it, and a test makes sure the file and package.json agree with it.
// To release: add a new entry at the TOP, set package.json "version" to match, run npm run changelog.
export type ChangeKind = "added" | "changed" | "fixed" | "removed" | "security";
export type Change = { kind: ChangeKind; text: string };
export type Release = { version: string; date: string; title: string; changes: Change[] };

export const KIND_LABEL: Record<ChangeKind, string> = { added: "Added", changed: "Changed", fixed: "Fixed", removed: "Removed", security: "Security" };
const KIND_ORDER: ChangeKind[] = ["added", "changed", "fixed", "removed", "security"];

export const RELEASES: Release[] = [
  {
    version: "1.2.7",
    date: "2026-12-21",
    title: "Hidden admin",
    changes: [
      { kind: "changed", text: "The admin area is hidden from the public: every /admin address, the sign-in page included, shows the ordinary \"page not found\" page." },
      { kind: "added", text: "Admins open sign-in through a private link from the Technology team. The browser remembers it for 90 days, so signing out or an expired session leads back to sign-in as before." },
      { kind: "changed", text: "Admins who are already signed in see no change." },
    ],
  },
  {
    version: "1.2.6",
    date: "2026-12-21",
    title: "Smoother admin",
    changes: [
      { kind: "changed", text: "Every admin button presses in slightly when tapped and eases back, and colours fade on hover." },
      { kind: "changed", text: "On Shop audit the order table fades in with its rows one after another, and the filter count and Clear link pop in when a filter is on." },
      { kind: "changed", text: "All of this is skipped on devices set to reduce motion." },
    ],
  },
  {
    version: "1.2.5",
    date: "2026-12-21",
    title: "A cleaner Shop audit",
    changes: [
      { kind: "changed", text: "Shop audit has one row of tools beside the order count: a search box, a Filters button and Export CSV. The filters open in a small panel instead of a big box at the top." },
      { kind: "changed", text: "The Filters button shows how many filters are on, and a Clear link appears next to it." },
      { kind: "changed", text: "The note under the Shop audit title is gone." },
    ],
  },
  {
    version: "1.2.4",
    date: "2026-12-21",
    title: "A simpler product page",
    changes: [
      { kind: "changed", text: "Adding or editing a product is one card instead of four numbered steps. On a wide screen the details sit on the left and the photos on the right, so most products fit on one screen." },
      { kind: "changed", text: "Sizes are chips: tap one to mark it sold out, tap the x to remove it, and add a missing size with its + button or the Other box." },
      { kind: "changed", text: "On sale, Save and Cancel sit in one bar under the form." },
    ],
  },
  {
    version: "1.2.3",
    date: "2026-12-21",
    title: "A tidier Products page",
    changes: [
      { kind: "changed", text: "The Products list is simpler: no intro text, Add a product sits beside the title, and the category tabs match the rest of the admin." },
      { kind: "changed", text: "The list no longer repeats sizes on every row. A product only gets a short note when one of its sizes is sold out." },
      { kind: "changed", text: "Stickers lists the three sticker sheets only. Single stickers and the old pick-5 pack are no longer sold, so they are left out." },
      { kind: "changed", text: "Only apparel asks for sizes. Pins, lanyards, bags and sticker sheets skip the Sizes step when you add or edit them." },
    ],
  },
  {
    version: "1.2.2",
    date: "2026-12-21",
    title: "A clearer Data page",
    changes: [
      { kind: "changed", text: "The Data page opens on this week, one bar per day. The arrows beside the dates step a week back or forward (a month, in the whole-month view)." },
      { kind: "changed", text: "The date picker sits behind the filter button next to the dates, and shows one way of picking at a time: by month or custom dates." },
      { kind: "changed", text: "Paid orders per day are bars instead of a line, in a shorter chart. Point at a bar to see its count." },
      { kind: "changed", text: "Days that haven't happened yet show as dashed outlines instead of zero, and today is marked." },
      { kind: "changed", text: "Short animations when the page loads, the dates change or the filter opens. They are off for people whose device asks for less motion." },
    ],
  },
  {
    version: "1.2.1",
    date: "2026-12-20",
    title: "Steadier shop header, and scroll the receipt with the keyboard",
    changes: [
      { kind: "fixed", text: "The page no longer jumps when the shop header changes as you scroll, and the pictures in the blue banner hold still under it, so it does not keep redrawing." },
      { kind: "fixed", text: "On an order, the receipt picture can be scrolled with the keyboard: press Tab until the picture is outlined, then use the arrow keys." },
    ],
  },
  {
    version: "1.2.0",
    date: "2026-12-20",
    title: "Sticker sheets, size guide, corrected receipts, shipping details and refunds",
    changes: [
      { kind: "added", text: "Stickers come as three A4 sheets at ₱30 each: START Squad, Debug Mode and The Mini Mix. Each page lists the designs on the sheet." },
      { kind: "added", text: "Shirts and jackets have a size guide in PH sizes, showing the flat width and the chest around." },
      { kind: "added", text: "Buyers get a Submission Reference after they send their receipt, to use in questions before their payment is verified. It is not an Order ID and does not work for tracking. Finance can search by it." },
      { kind: "added", text: "Finance can add the corrected receipt of a rejected order, which puts it back in review. Earlier receipts are kept, and the reused-reference warning checks them too." },
      { kind: "added", text: "Orders record the production batch, courier, tracking number, and how and when delivery was confirmed. Buyers see the courier and tracking number in the email and on the tracking page." },
      { kind: "added", text: "A printable packing list shows each order's items and delivery address, with totals per product and size for the supplier." },
      { kind: "added", text: "Refunds record the amount, the payout reference and the date sent. A lower refund needs a reason, which the buyer sees." },
      { kind: "changed", text: "An order can be canceled any time before it ships. Finance says whether money was received; if none was, there are no refund steps and the email does not mention a refund. If the money turns up later, finance can record it and start the refund." },
      { kind: "changed", text: "The shop follows the device's light or dark setting until the visitor picks one." },
      { kind: "changed", text: "The orders CSV has new columns at the end for the Submission Reference, production, shipping, delivery and refund details." },
      { kind: "changed", text: "Canceling and refunds are done one order at a time, because each needs its own answers." },
      { kind: "removed", text: "Single stickers are no longer sold. One left in a cart shows a message asking the buyer to remove it. Past orders still show them." },
    ],
  },
  {
    version: "1.1.1",
    date: "2026-12-18",
    title: "QA fixes for the admin area, cart and checkout",
    changes: [
      { kind: "added", text: "The Store page can preview the landing page's countdown and launch day in a new tab without changing the real launch date. Only signed-in admins see the preview." },
      { kind: "added", text: "Removing something from the cart can be undone for a few seconds." },
      { kind: "added", text: "The audit log shows the old and new values of each change, and the Products list shows a small photo of each product." },
      { kind: "changed", text: "Payment Confirmation is now called Payment Confirmed everywhere, matching the emails." },
      { kind: "changed", text: "Regions are listed in the standard order with NCR first, at checkout and in the Shop audit filter." },
      { kind: "changed", text: "Known university abbreviations show the full name on admin screens, payment channels show their proper names, and the Help page matches the current screens." },
      { kind: "changed", text: "The courier preview at checkout shows the name, mobile number, address, landmark and postal code." },
      { kind: "fixed", text: "The Shop audit table fits beside the sidebar and emails no longer break mid-word. The Orders list keeps the status visible on narrow screens." },
      { kind: "fixed", text: "Greyed-out order checkboxes say why, the More filters choices say what a blank means, and Unreadable or Not matching badges no longer stay on settled orders." },
      { kind: "fixed", text: "A wrong order link shows an admin page instead of the shop's not-found page, and admin pages show a quiet placeholder instead of Loading lines." },
      { kind: "fixed", text: "Checkout shows one progress bar and one Back to cart link, says when the school address is too short, and lines up the postal code field." },
      { kind: "fixed", text: "The header no longer covers the size buttons, adding past the limit of 20 says nothing was added, and typing more than 20 shows the limit instead of changing silently." },
    ],
  },
  {
    version: "1.1.0",
    date: "2026-12-18",
    title: "Written delivery address, sticker pack, Data tab and reliable emails",
    changes: [
      { kind: "added", text: "Checkout asks for a written delivery address instead of a Google Maps link: Region, Province, City or Municipality and Barangay from the government's official list (PSGC), then street, postal code and a landmark. The barangay box narrows the list as you type, and the email step shows the address exactly as the courier will see it." },
      { kind: "added", text: "Checkout asks for the buyer's year level (1st to 4th year, graduate studies, alumni, or non-DOST scholar). It shows on the order page, the Shop audit tab and both CSV downloads." },
      { kind: "added", text: "A Shop audit tab in the admin: paid orders only, read-only, in the 10 agreed columns, oldest first, with filters and its own CSV download." },
      { kind: "added", text: "A Data tab in the admin: paid orders counted per product, region and year level, by month, by week of the month or for any date range, with an orders-per-day chart and a table." },
      { kind: "added", text: "A Mix & Match Sticker Pack: buyers pick any 5 of the 16 sticker designs. The picks show in the emails, the order page and the CSVs. It is switched off until finance sets its price in Products." },
      { kind: "added", text: "Adding something to the cart now shows a clear pop-up, including when an item has reached its limit or the cart is full." },
      { kind: "added", text: "Every buyer email is saved together with the status change that sends it, and one that fails is tried again automatically each morning. The Email log has a Try again button, and an order page can resend the Payment Confirmed email with a new tracking link." },
      { kind: "changed", text: "The shop opens straight on the home page (old /shop links still work). The countdown page moved to /launch." },
      { kind: "changed", text: "Contact numbers must be Philippine mobile numbers, saved in one format (639XXXXXXXXX). The Order ID's region now comes from the delivery address, not the university." },
      { kind: "changed", text: "The shop uses the light theme unless someone picks dark, and the browser tab shows the START mark with the title START: Collections." },
      { kind: "removed", text: "The reserved puzzle space on the landing page: the puzzle feature has been dropped." },
      { kind: "security", text: "Rate limits on checkout, receipt upload and tracking can no longer be dodged by faking an address, and they now count each try before checking it." },
      { kind: "security", text: "A full content security policy limits what the pages can load, emails link only to the shop's own addresses, and the site is on the latest Next.js with no known vulnerabilities in what ships." },
    ],
  },
  {
    version: "1.0.0",
    date: "2026-11-11",
    title: "The redesigned shop, payment and admin area",
    changes: [
      { kind: "added", text: "Checkout now takes you one step at a time: about you, delivery, then email. Each step checks what you typed before the next opens, and a message goes away as soon as you fix that field." },
      { kind: "added", text: "The university or college field asks for the full name, and offers \"Do you mean ...?\" when someone types an abbreviation such as UP, DLSU or HAU (about 1,900 abbreviations known)." },
      { kind: "added", text: "The two email boxes on checkout tell the buyer straight away whether they match, and the home address label links to Google's guide on copying a Google Maps link." },
      { kind: "added", text: "The payment page has two steps: scan and pay (with a Copy amount button), then send the receipt by choosing or dropping a photo. After sending, a new screen explains what happens next." },
      { kind: "added", text: "The Payment Confirmed email now shows the buyer's tracking code (the last 4 digits of their contact number) so they can keep it with their Order ID." },
      { kind: "added", text: "Technology can upload product photos in the admin (up to 6 per product, reorder, first is the main photo) instead of asking a developer to add files. Photos are kept in the private Drive folder." },
      { kind: "added", text: "Products in the admin are grouped by the shop's categories (Apparel, Lanyards, Bags, Pins, Stickers) with a filter, and the add/edit product form is easier to fill in, with tappable kinds and sizes." },
      { kind: "changed", text: "The admin area has a sidebar instead of a top menu (a drawer on phones), a clearer Orders screen with a big waiting-for-verification panel, and card layouts on order detail, Help and Release notes." },
      { kind: "changed", text: "The audit log and email log are grouped by day (Today, Yesterday, then dates), and dates across the admin are shorter, like Nov 3, 2026, 10:27 AM." },
      { kind: "changed", text: "Checkout and payment keep the plain top header while scrolling, pages ease in, and the cart summary and order summaries are light cards in light mode. The footer no longer repeats the cart link." },
      { kind: "security", text: "Product photos are shown through a signed address, so only photos uploaded in the admin can ever be opened that way, never a receipt." },
    ],
  },
  {
    version: "0.3.0",
    date: "2026-10-27",
    title: "Sprint 3: demo-ready for finance",
    changes: [
      { kind: "added", text: "A landing page at the main address with a countdown to launch, a sneak peek of the products, the full lineup once the store opens, and a space reserved for the puzzle. The shop moved to /shop. Finance or tech can change the launch date from the admin home page." },
      { kind: "added", text: "A nightly backup of all orders and shop data to the private Drive folder, with a System page in the admin area showing health, the last backup, recent emails and any server errors, and a Back up now button." },
      { kind: "added", text: "A built-in guide for finance (Help in the admin area, also saved as docs/finance-guide.md) covering confirm, reject, bulk updates, cancel and refund, corrections, export, the audit log and the store lock." },
      { kind: "added", text: "Technology can add new products and set product photos by file name from the Products screen, with no code change." },
      { kind: "added", text: "A demo kit: 14 sample orders covering every status and receipt result, loaded and removed with one command, plus a step-by-step demo script." },
      { kind: "added", text: "A load test: 200 orders placed at the same moment with no failures and 500 visitors browsing at once with no errors." },
      { kind: "security", text: "Receipt uploads are limited per visitor, and server errors are logged with personal details removed." },
    ],
  },
  {
    version: "0.2.2",
    date: "2026-10-27",
    title: "Version numbers and release notes",
    changes: [
      { kind: "added", text: "Every version now has a number and a dated list of what changed. Finance and tech can read it under Release notes in the admin area, and it is kept in CHANGELOG.md in the code." },
      { kind: "added", text: "The health check shows which version is running." },
    ],
  },
  {
    version: "0.2.1",
    date: "2026-10-27",
    title: "Sprint 2 QA",
    changes: [
      { kind: "fixed", text: "Receipt reading now finds the reference number when a date follows it (for example \"Ref No. 0046567041072 Oct 27,2026 12:33 AM\") and accepts the 6-digit MariBank and InstaPay references. Plain words, dates and transaction-history lists are still never taken as a reference." },
      { kind: "fixed", text: "Accessibility: the Cart link and the + and − buttons are announced correctly by screen readers, the cart's picture link is no longer an unnamed link, and grey helper text is readable in dark mode." },
      { kind: "changed", text: "The refund timeframe (5 to 7 business days) and the rejection deadline (48 hours) are finance's final settings, not placeholders." },
      { kind: "removed", text: "The branded email layout was taken out again because it did not render correctly. Emails are back to clear text with clickable links." },
      { kind: "added", text: "Automated checks for hostile carts, forged admin sessions, a blurry receipt and an accessibility scan of every page, plus a written QA report for Sprints 1 and 2." },
    ],
  },
  {
    version: "0.2.0",
    date: "2026-10-27",
    title: "Sprint 2: run a launch-day queue",
    changes: [
      { kind: "added", text: "Receipt reading on the buyer's phone: the amount and reference are read in up to 15 seconds and never stop the buyer from submitting. Finance sees the reading next to what the buyer typed and the order total, with matches and mismatches marked. A reference number used on another order is flagged. Reading never confirms a payment." },
      { kind: "added", text: "The order list can be filtered by status, payment, product, receipt reading and search. Orders that need a closer look come first. Many orders can be moved to the next status together, with an optional note that goes into the buyers' emails, and the list exports to CSV." },
      { kind: "added", text: "Emails 3 to 8: In Production, Out for Shipping, Order Delivered, Canceled, Refund in Process and Refund Successful, each with an optional note from finance." },
      { kind: "added", text: "Cancel and refund statuses, and a way to correct a wrong status with a reason (recorded, and the buyer is not emailed)." },
      { kind: "added", text: "Email log screen that also shows emails that did not go out, and a guard that stops before Gmail's daily sending limit." },
      { kind: "added", text: "Audit log that every finance member can read, a product, price and size editor for the Technology team only, and a store lock switch that closes ordering and payments with a friendly message." },
      { kind: "added", text: "A limit on how many orders one visitor can create in a short time, and a real \"not found\" page for payment links that are not orders." },
      { kind: "added", text: "A branded email layout (it was live for a short time and was removed again in 0.2.1)." },
      { kind: "changed", text: "The buyer's tracking page now hides progress steps that finance corrected away." },
      { kind: "fixed", text: "A database hang that could freeze admin pages when several things loaded at once: queries now wait their turn." },
      { kind: "security", text: "Hostile carts, forged sessions and unsigned requests are refused on the server; every admin action checks the signed-in account first." },
    ],
  },
  {
    version: "0.1.1",
    date: "2026-10-26",
    title: "Sprint 1 polish",
    changes: [
      { kind: "added", text: "Emails now also come with a second copy that has clickable links, besides the plain text." },
      { kind: "added", text: "Placeholder pictures for the demo products." },
      { kind: "changed", text: "The site now runs in Singapore, next to the database, so admin pages respond faster." },
      { kind: "fixed", text: "Product pictures did not show on the shop pages; fixed." },
      { kind: "fixed", text: "The Track order link wrapped onto two lines on phones, and the privacy page title repeated the shop's name." },
    ],
  },
  {
    version: "0.1.0",
    date: "2026-10-26",
    title: "Sprint 1: from browsing to a confirmed order",
    changes: [
      { kind: "added", text: "The shop: product grid, product pages with sizes and quantity, a cart with a running total, usable down to a 360 px phone." },
      { kind: "added", text: "Checkout with name, university, delivery details (a Google Maps link and a landmark), contact number and email typed twice. The Order ID (R, a region code and six digits) stays hidden until finance confirms the payment." },
      { kind: "added", text: "Payment page: choose GCash, Landbank, GoTyme or MariBank, scan the QR, enter the reference number and upload the receipt, which is shrunk on the phone first." },
      { kind: "added", text: "Finance sign-in with Google for approved accounts only, an order list, and a review screen with a zoomable receipt beside the total and the details the buyer typed. Confirm or Reject, then the next order." },
      { kind: "added", text: "Emails 1 (order received), 2 (payment confirmed, with the Order ID and tracking link) and 9 (payment rejected, with the reason and the merch ticket form), sent from the finance Gmail as no-reply messages and all logged." },
      { kind: "added", text: "Tracking page: the Order ID plus the last 4 digits of the phone number, or the link from the email." },
      { kind: "added", text: "Privacy notice page." },
      { kind: "security", text: "Receipts and payment QR codes are kept in a private Google Drive folder and only shown through signed-in or order-specific routes; the tracking page shows status only and locks after repeated wrong tries; security headers on every page." },
    ],
  },
];

export const CURRENT_VERSION = RELEASES[0].version;

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export function formatReleaseDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

// CHANGELOG.md, generated from RELEASES so the file and the admin page can never disagree.
export function renderChangelogMarkdown(releases: Release[] = RELEASES): string {
  const out = ["# Changelog", "", "What changed in each version of the START: COLLECTIONS shop, newest first. Versions follow major.minor.patch: a new sprint raises the middle number, a fix or polish raises the last. This file is generated from `src/lib/changelog.ts` (run `npm run changelog`); edit that file, not this one.", ""];
  for (const r of releases) {
    out.push(`## ${r.version}: ${r.title} (${r.date})`, "");
    for (const kind of KIND_ORDER) {
      const items = r.changes.filter((c) => c.kind === kind);
      if (items.length === 0) continue;
      out.push(`### ${KIND_LABEL[kind]}`, "", ...items.map((c) => `- ${c.text}`), "");
    }
  }
  return `${out.join("\n").trimEnd()}\n`;
}

export function groupChanges(release: Release): { kind: ChangeKind; label: string; items: string[] }[] {
  return KIND_ORDER.map((kind) => ({ kind, label: KIND_LABEL[kind], items: release.changes.filter((c) => c.kind === kind).map((c) => c.text) })).filter((g) => g.items.length > 0);
}
