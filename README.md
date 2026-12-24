# Butcher Shop — Orders Program

A database for every customer order and item, replacing a hand-kept Excel sheet.
**Click a customer's name to see all of their orders**: every item, weight, price, cut instructions, dates and totals.

Every order has an **order number** (#47). It's shown big on screen, on the printed ticket and on the customer's confirmation, so staff can say "do number 47" instead of reading the whole order out.

**The tabs along the top:** **Prep board**, **Counter**, **Pickup slots**, **Order cards**, **Prep list** and **Customers**. The tab bar stays in view as you scroll; on a phone it sits at the bottom of the screen like an app. The header shows today's date, and the **＋ New order** button. Everything used less often is under **⋯ More**: all orders and search, the sales report, import from and export to Excel, store and payment connections, and refresh.

**Keyboard shortcuts** (on a computer, when you're not typing in a box): **1–6** switch tabs, **/** jumps to the search box, **N** starts a new order, **Esc** closes a pop-up. After you move an order along (Start, Picked up), a note at the bottom of the screen has an **Undo**.

- **Prep board** (home screen): every open order as a numbered ticket in **New → Preparing → Ready** columns, soonest pickup first. Overdue and due-today orders are highlighted. Each pickup day is a section you can fold: today, tomorrow and overdue start open, later days start folded with their order count (and how many are new). What you fold or open is remembered on that computer; searching opens every day. Deliveries (no pickup time) have their own **Deliveries** heading. On a tablet or phone the board shows one column at a time: tap **New**, **Preparing** or **Ready** at the top (with their counts).
  - Helpers tick each item as it's cut and packed. Ticking the first item moves the order to Preparing.
  - **🖨 Print** gives a ticket with a big number and a checklist to go with the meat or onto the bag.
  - **Full screen** hides the browser's and the tablet's own bars (address bar, clock, buttons) for more room; the program's header and tabs stay. Tap **Exit full screen** (or press Esc / use the back gesture) to leave.
- **New online orders** (website store, Stripe, or the program's own order page) appear **on the Prep board straight away**, marked **NEW**. You also get a pop-up, a count on the Prep board tab, and (after **🔔 Turn on alerts**) a chime and desktop notification. Press **Start** on an order to begin it; that also clears its NEW mark.
- **🧾 Counter** (for the front, taking and handing over orders): no re-typing orders into the register.
  - **Find the order:** type the pickup number, name or phone ("21", "alvarez", "0108"). Every open order, any day, can be found, so an early customer is too.
  - **Ready for pickup:** each order shows its shelf (📍 Cooler 2), what's in the bag, and **✓ Paid** or **Due $48.20**.
  - **Due at pickup:** ring **one line** on the register, *"Pre-order #21 · $48.20"* (items + tax shown underneath), take the money, then tap **💵 Paid · picked up**.
  - **Paid online:** just tap **✓ Picked up**.
  - **Confirming:** money and hand-over buttons ask for a second tap, so a slip doesn't hand over the wrong order. **Picked up today** has **Undo**.
  - **Not final yet:** an order still missing a scale price says so, since its amount isn't final. Refunds, card problems and payment links show their usual buttons first.
  - **Still being cut:** today's orders not ready yet, with how many items are packed.
  - **The counter computer:** tick **Open this screen first on this computer** and that computer always opens on Counter.
  - **📍 Shelf:** once an order is being cut, its ticket on the Prep board has a **Shelf** box ("Cooler 2"). Type where the packed bag goes and the counter sees it.
- **Customers:** the customer list is on the left. Click a name to see their full order history. The search box finds customers by name, phone, email **or item** (type "brisket" to see everyone who has ordered brisket).
- **Orders:** every order, organized the way he chooses with the **Organize by** switch. The program remembers his choice.
  - **👤 Customer:** each customer with all of their orders and items underneath.
  - **🥩 Item:** each cut with the **total needed**, then each order wanting it. For example, "Beef Brisket — 25 lb: #1 Tom 12 lb (trimmed), #3 Gary 5 lb (flat only)…". Items can be ticked off as packed. Search an item ("brisket") to see just that one.
  - **📅 Pickup day:** Overdue, Today, Tomorrow, then each following day, sorted by pickup time.
  - **# Order:** a plain list by order number.
  - **Filters:** open orders or all orders (or one status), a pickup date (overdue, today, tomorrow, next 7 days), and where the order came from (online, in-store, imported).
  - **🖨 Print this list** prints exactly what's on screen. Organized by Item, it makes a cut list for the back.
- **🔪 Prep list:** how much of each item, and each cut of it, is needed or was sold, grouped by meat (Beef, Pork, Poultry, Lamb). It has three tabs at the top, each with only what it needs: **🔪 Prep list**, **🎄 Holidays** and **💵 Sales**.
  - **🔪 Prep list tab (by pickup day):** everything due for pickup on a day, totalled so it can be cut and prepped.
    - **Which day it opens on:** the day being cut for, **Today** in the morning and **Tomorrow** from 1 PM.
    - **Day buttons:** Today, Tomorrow, Sat… each with its order count. They always cover the next 7 days and move on by themselves each day. **Next 7 days** and **📅 Pick dates** are at the end.
    - **Example:** For example: *Ribeye Steak 26 lb — 1.25" thick 4 lb (2 orders), 1" thick 5 lb (1 order), no special cut 12.5 lb*. Click **1 order** to open that order in a pop-up right there; **2 orders** or more opens a list of them (#number, name, day) to pick from. **🖨 Print** gives a checklist. The Prep list tab always opens as the prep list; the sales report (⋯ More → 💵 Sales report) keeps its own settings, so it can't leave the prep list showing the wrong thing. Items that haven't been ticked off as packed on the prep board are noted.
  - **💵 Sales tab (by order date, also ⋯ More → Sales report):** totals for today, yesterday, the last 7 or 30 days, this month, last month, this year, all time or chosen dates, with pounds, pieces, number of orders and dollars per item.
  - **⚙ Filters** (one button, showing how many are on):
    - **Pickup time slot.**
    - **Which orders:** all orders, phone and website (the default); website orders only; or phone & in-store only.
    - **Status:** every order except cancelled, only orders not yet picked up, or only picked-up orders.
  - **🥩 By item / ✂ By cut:** *By item* groups by meat and item. *By cut* groups by **type of cut**, using the website's option answers and typed cut instructions, for example *Spatchcock × 8: Whole Chicken × 8*, *✓ Crack & tie × 3: Prime Rib × 3 (42 lb)*, *Thickness: 1.5" × 4: Ribeye × 2, NY Strip × 2*. **"× N" is how many pieces to cut** (chickens by the piece; for by-the-pound items, the number of packages, e.g. *3 × 1.5 lb packs* = 3, otherwise one per order line), with the pounds beside it. Pick a day with the day buttons to see the counts for just that day. Special requests are listed with their order numbers, and items with no special cut come last. The **Cut** dropdown shows just one cut (with its count), e.g. only Spatchcock. "No thanks" answers aren't counted as jobs.
  - **Always up to date:** the list is added up from the orders every time, so new website orders, cancellations and weight changes show up within seconds while it's open.
  - **⬇ Excel** downloads the totals as a spreadsheet.
  - **Matching:** the same item spelled differently ("Ribeye Steak", "ribeye steak", "Ribeye Steak (per lb)") is counted together, and so is the same cut whatever packs it comes in: *Trimmed for smoking 20.5 lb (2 orders) · in 2 × 8 lb packs*.
  - **🎄 Holidays tab (Easter, Thanksgiving, Christmas):** everything due for pickup over a holiday rush, so you know how much turkey, prime rib, etc. to order.
    - **Choosing the holiday:** pick the holiday and the year. It opens on the next holiday, marked **Next**.
    - **Choosing the day:** **All days**, or one of its pickup days (each with its order count) to see just that day's prep list and pick lists.
    - **Views:** **📋 Summary** (the default), **By item**, **By cut**, and **🖨 Pick lists**. With all days chosen, *By item* and *By cut* add a **📅 Day by day** table, with one column per day plus a total. The same table is on the printout and at the bottom of the Excel download.
    - **Built-in holidays:** Easter (the Thursday–Saturday before), Thanksgiving (the Sunday–Wednesday before) and Christmas (Dec 19–24), for last year, this year and next year.
    - **✎ Edit holidays** changes the days, removes one, or adds others (Valentine's, New Year's…).
- **New order:** enter phone or walk-in orders, with a pickup date and ready-by time. Start typing a name to pick an existing customer.
- **Holiday phone orders** (instead of the holiday sheets): in the weeks before Thanksgiving and Christmas, **New order** shows the holiday menu, the same items and choices as the sheets. Each order is typed once, and the prep list, tickets and counter all use it.
  - **Pickup day:** tap one of the holiday days (Sat, Dec 19 … Thu, Dec 24).
  - **Items:** tap the item, then its choices. Examples: Prime Rib → **5** ribs, **Crack & tie: Yes**; Whole Turkey → **14-16**, **Seasoned: Yes**, Spatchcock; Filet Roast → Whole/Half; Ham → Spiral/Smoked/Fresh and Whole/Half; Leg of Lamb → Whole/Half and As-is/Butterfly/Boned/Rolled; sides Small/Large; pies 6"/9". **＋ / −** for more than one, and a note per item ("first 2 ribs").
  - **Prices:** fixed-price items (sides, pies, quiche, Wellington, Turducken) use the website's prices. Meat is priced at the scale: the ticket has a price box for it, like by-the-pound items.
  - **Estimates for meat:** as soon as the choices are tapped, meat shows an estimate, e.g. *5 ribs ≈ $412.38*. The estimates come from the website's prices and the sheets' notes:
    - Prime Rib: 2.5 lb a rib at $32.99/lb.
    - Filet Roast: Whole about 6.5 lb, Half about 3.5 lb, at $42.99/lb.
    - Turkey: the middle of its size range, at $5.99/lb, or $6.99/lb seasoned.
    - Ham, Leg of Lamb and the other meats: the website's prices.
  - **Where the estimate shows:** beside the ticket's scale-price box (*est. $412.38*), and in the amount due until the real price is typed. Typing the scale's price shows the difference straight away (*−$7.26*).
  - **Not yet estimated:** Dry Aged Prime Rib, Turkey Leg and Cornish Hen, until their prices are set.
  - **Size notes:** each item shows what to tell the customer, from the holiday sheets: "1 rib = about 2.5 lb", "Whole about 6–7 lb · Half about 3–4 lb", "All pre-paid"…
  - **Taken by:** your initials go on the order and the ticket (✎ SK). This computer remembers them.
  - **Missing a choice:** if a must-have choice is missing (how many ribs, the turkey size), the order isn't saved until it's picked.
- **📋 Summary** (Prep list → **🎄 Holidays** tab): the holiday sheets' Summary tab, worked out by the program. Every holiday item by pickup day, phone and website orders counted together:
  - **Prime Rib (sold by the rib):** total **ribs**, then **how many roasts of each size** (*1-rib roasts 10, 3-rib roasts 5…*), and a **Crack & tie** column beside each line showing how many of those roasts to crack & tie (*3-rib roasts 16 · Crack & tie 9*; on the total-ribs line it's every roast to crack & tie). Website orders count their number of ribs the same way. **Dry Aged Prime Rib** (pre-paid) has its own lines. (If a roast ever comes in by the pound, it's listed separately in lb.)
  - **🔪 Cut sheets, one per day:** under the totals, each pickup day gets its own card (*Monday, December 21 · 35 orders · Crack & tie: 14*). Prime rib is a table by size — **Ribs · Roasts · Crack & tie · Regular**, with a total line — so nobody has to subtract; everything else is listed beside it by meat. Tap a day (e.g. **Mon, Dec 21**) to see just that day's sheet. **🖨 Print** puts each day on its own page for the back.
  - **Totals for all days:** a table of every item per day with the day's order count, the total, and a **Crack & tie** column (also Seasoned / Spatchcock when ordered) — for ordering meat.
  - **One line per choice:** Filet Roast Whole / Half, Wellington Whole / Half / Mini, Ham Spiral / Smoked / Fresh, Leg of Lamb Whole / Half, sides Small / Large, pies 6" / 9", quiche Ham & Cheese / Spinach & Mushroom.
  - **Turkeys:** by size, seasoned or not, plus how many to spatchcock.
  - **Everything else** (steaks, sausage…) is listed at the end, so nothing is missed.
  - **🖨 Print** and **⬇ Excel** work as on the rest of the prep list.
  - **Every order counts:** the Summary always counts phone and website orders together, whatever the "Which orders" filter says.
  - **Last year beside this year:** a **Last year** column shows last year's total for every line, e.g. 6 ribs ordered so far against 626 last Christmas. Items sold last year that nobody has ordered yet this year are listed too, at 0. It shows when the whole holiday is chosen and last year's holiday is in the program.
- **🖨 Pick lists** (the button on the 🎄 Holidays tab; pick a day first for just that day's lists): the printed tabs of the holiday sheets, worked out by the program.
  - **A page per item** (Prime Rib, Filet Roast, Whole Turkey…), with every customer who ordered it, sorted by pickup day: pickup number, name, phone, what they ordered ("5 ribs · crack & tie"), the day and time, initials, notes, and a ☐ to tick when it's picked up.
  - **Totals by day** at the bottom of each item ("Ribs", "Crack & tie", "Whole", "Half"…).
  - **Website orders** are on it too, marked "(website)".
- **Import from Excel:** load the existing spreadsheet (.xlsx or .csv). See below.
- **Export to Excel:** download everything as a spreadsheet, one row per item.
- **Stripe:** paid Stripe Checkout and Payment Link orders come in by themselves as online orders, marked **💳 Paid**. See "Connecting Stripe" below.
- **Online order page** (`/`): customers pick cuts (listed Beef, Pork, Poultry, Lamb, like the counter), add cutting instructions, and choose a pickup date and time. It tells them up front that meat sold by the pound is priced on its actual weight. A pickup date is required, and they can't pick a day that has passed or a time too soon to have the order ready (see *Notice for online orders* below). When they're done they see their pickup number and exactly when to come ("Pickup: Thursday, December 3, 10:30 AM – 11:00 AM").

## Going live: checklist

1. **Website orders:** get an **Ecwid API token** for store 113477012 (with `read_orders`) from WebnehTech. Put `ECWID_STORE_ID` and `ECWID_TOKEN` in `.env`. See "Connecting the website store".
2. **Card charges and refunds:** create a restricted **Stripe key** (Checkout Sessions: Write, Refunds: Write, PaymentIntents: Write, Products: Read) and put it in `.env` as `STRIPE_SECRET_KEY`.
3. **Check two Stripe/Ecwid checkout settings with WebnehTech:**
   - Is the card **held** (authorize, charge later) or **charged** right away? Both work.
   - Are cards **saved** at checkout? This is needed to charge extra weight to the same card automatically.
4. **Clear the demo data:** close the program and delete the `data` folder once. After this, never delete it again.
5. **Import his real order history:** ⋯ More → Import from Excel.
6. **Check `.env`:**
   - Pickup hours (`PICKUP_OPEN` / `PICKUP_CLOSE`, closed days)
   - Orders per slot (`PICKUP_SLOT_MAX`)
   - Tax (`TAX_RATE`)
   - Weight check (`CHARGE_CHECK_PERCENT` / `CHARGE_CHECK_DOLLARS`)
   - `ADMIN_PASSWORD`, if it will be used from other devices
7. **Backups:** the program backs itself up every hour (see "Backing up"). Point `BACKUP_DIR` at a cloud folder or USB stick so the copies aren't on the same computer.
8. **First real orders:** check the first few website orders against My e-Shop: items, package sizes, options, tax and fees, pickup times. Tell me about anything that looks off.

## Starting the program

### Windows: install once, then use the desktop icon (recommended)

1. Install **Node.js** (the "LTS" version) from https://nodejs.org. You only need to do this once.
2. Double-click **`install-windows.bat`** in this folder. It takes about a minute, and asks whether the program should start by itself when the computer turns on.
3. From then on, double-click **Butcher Shop Orders** on the desktop, or find it in the Start menu.

How it behaves:
- **Its own window:** the program opens in a window without browser tabs or an address bar.
- **No black window:** it runs quietly in the background.
- **To stop it:** Start menu → **Stop Butcher Shop Orders**. Your data stays saved.
- **To update it:** Start menu → **Update Butcher Shop Orders** (see *Updating* below).
- **To remove the shortcuts:** double-click `uninstall-windows.bat`. Your data isn't touched.
- **If the icon doesn't open the program:** run `start-windows.bat` to see what's wrong. The program's own messages are saved in `data\server-error.log`.

The program opens straight to the orders. There's no login screen while no password is set, and only this computer can open the program.

### Updating to the latest version

One click gets the newest version. Your orders (the `data` folder) and settings (`.env`) are never touched.

- **Windows:** Start menu → **Update Butcher Shop Orders**. The first time, double-click **`update-windows.bat`** in the program folder instead; it adds the Start-menu shortcut for next time.
- **Mac:** close the program's Terminal window, then double-click **`update-mac.command`**.
- **What it does:** stops the program, gets the latest version, installs what it needs, and opens the program again. On Windows it ends with a message showing the latest change.
- **How it gets the new version:** with `git pull` if the folder was set up with git, otherwise by downloading it from GitHub.
- **If the program runs in a black window** (`start-windows.bat`), close that window first. The update tells you if it's still running.
- **If something goes wrong,** the program opens again with the version you had, and your orders are safe.

### Without installing (Windows or Mac)

Double-click **`start-windows.bat`** (Windows) or **`start-mac.command`** (Mac). Keep the black window open while you use the program; closing it stops the program. On a Mac, the first time, right-click `start-mac.command` and choose **Open**.

**On a Mac:**
- **Starting the program:** double-click `start-mac.command`. Keep its Terminal window open while using the program.
- **Demos:** double-click `demo-ecwid-orders.command`, `demo-stripe-orders.command` or `demo-online-orders.command`. The first time, right-click → **Open**.
- **Desktop icon and start-automatically:** the one-time installer (`install-windows.bat`) is Windows-only. On a Mac, drag `start-mac.command` to the Dock, or make an alias of it on the desktop.

## One click to an order

Click any order — a name on Pickup slots, **1 order** on the Prep list, a #number in a list — and it opens in a **pop-up** right where you are: items, payment, status, refund, print ticket. Close it (✕, Esc or click outside) and you're back where you were. **All their orders →** in the pop-up goes to the customer's page. Ctrl-click still opens the customer's page directly.

## Half-hour pickup slots

Customers, and staff entering phone orders, pick a **half-hour pickup slot**, such as "10:30 AM – 11:00 AM", from a list within opening hours. Orders are then organized by slot:
- **Prep board:** a foldable heading for each pickup day (*Tomorrow · Wed, Dec 16*), then one for each slot between the tickets, e.g. *10:30 AM – 11:00 AM · #11–20*.
- **🕐 Pickup slots tab:** the slot overview for a day: how full each slot is and who's in it. Each order's status tag (**New**, **Preparing**, **Ready**) is a button: click it when the customer picks up. The order then turns green with a **✓ Picked up** tag. If money is still due it asks whether you collected it (and records it), and if a refund or card charge is still open it opens the order to settle that first. **Undo** puts it back to Ready.
- **🗂 Order cards tab:** pick a day and see the same **order cards** as the prep board (tick items, scale prices, Start / Ready / Picked up), grouped by slot. Handy on slow days: one screen for the whole day.
- **Orders → 📅 Pickup day:** each day split into slots, with the number of orders in each.
- **📊 Item totals → Prep list:** choose a **time slot** to see what needs cutting for just those pickups.

Orders with other times, from imports or Stripe, go into the slot they fall in (10:47 → 10:30–11:00).

**Pickup numbers by slot:** every order with a pickup time gets a **pickup number** for its day from its slot's block. The first slot (10:00–10:30) uses **#1–10**, the second (10:30–11:00) **#11–20**, the third **#21–30**, and so on. So the number alone tells you when an order is due: #23 means the 11:00 slot.
- **Where it shows:** it's the big number on the prep board, tickets, printouts and the customer's confirmation ("Your pickup number 12"). The permanent order number is shown small, e.g. "Order 1047".
- **Each day:** numbers start again, so the pickup day is always shown alongside.
- **Cancelling** an order frees its number for the next order in that slot.
- **Orders without a pickup number** keep their permanent order number, shown with an outline instead of a solid box. That covers orders with no time set, a time outside opening hours, or an 11th order squeezed into a full slot.

**🕐 Slots tab:** pick a day (◀ ▶, Today, Tomorrow) to see every slot with a fill bar ("8 / 10"), the orders in it by number and name, and full slots in red.

**At most 10 orders per slot** for online orders:
- **Customers:** full slots are greyed out on the order page, and nearly full ones say "only 2 left". The program also re-checks when the order is placed, so two customers can't both take the last place.
- **Staff (New order):** each slot's count is shown, with a warning before adding to a full slot. Staff can still add it.
- **Imported and Stripe orders:** always accepted, since the customer has already paid. They do count toward the slot.
- **Changing the limit:** set `PICKUP_SLOT_MAX` in `.env` (0 = no limit), then restart.

**Notice for online orders:** a cut-to-order needs time, so the order page only offers pickups the shop can have ready.
- **Past days** can't be booked.
- **Today:** only slots starting at least **1 hour** from now. At 2:10 PM the first slot offered is 3:30 PM, and late in the day the page says *"It's too late to order for pickup today."*
- **Changing it:** set `PICKUP_LEAD_MINUTES` in `.env` (default 60), then restart.
- **Staff** entering an order with **New order** can still book any time, for walk-ins and regulars.

**Opening hours:** pickups run **10:00 AM – 6:00 PM**, except:
- **Mondays:** closed. Customers who pick a Monday see "Sorry, we're closed on Mondays".
- **Holiday weeks are the exception:** days inside a holiday pickup window (Thanksgiving, Christmas, or any you add under ✎ Edit holidays) are open with the normal hours, even a Monday. Customers can book the Monday before Christmas online.
- **Sundays:** 10:00 AM – 3:00 PM, so the last slot is 2:30–3:00 PM, with pickup numbers #91–100.

The program re-checks this when an order is placed. Staff can still book a closed day or time with **New order** after a warning, for special arrangements; those orders don't get a pickup number.

**Changing the hours:** edit `.env` and restart the program.
- **Normal hours:** `PICKUP_OPEN=10:00` and `PICKUP_CLOSE=18:00` (24-hour clock).
- **Closed days:** `PICKUP_CLOSED_DAYS=mon`, comma-separated. Leave it blank to open every day.
- **One day's hours:** `PICKUP_HOURS_SUN=10:00-15:00`, and the same for any other day (`PICKUP_HOURS_SAT=09:00-17:00`…).
- **Notice for same-day online orders:** `PICKUP_LEAD_MINUTES=60`.

## Holiday stock: how many you have

For a holiday rush, when there's only so much of something (40 filet roasts, 250 ribs of prime rib, 12 turkeys of each size):

1. **Set the amounts:** Prep list → 🎄 Holidays → pick the holiday → **📦 Set amounts**. Type how many you have of anything that's limited. Prime rib counts in ribs, and items with sizes (turkeys, filet, pies…) can also be set **by size**. Leave a box empty for no limit.
2. **What's left:** the **Stock** panel shows each limited item: how many are ordered, how many are left, and a bar. **Almost gone** items turn yellow, **sold out** ones red, and **over by N** means more was taken than you have. It counts every order picked up during the holiday's days, website and phone together; cancelled orders don't count. It updates by itself as orders come in.
3. **Taking a phone order:** on **New order**, the holiday items show what's left ("50 ribs left", "18-20 lb: 1 left", "sold out"). If an order asks for more than is left, it warns you before saving, and you can still take it.
4. **The website doesn't stop by itself.** This program counts what the store sells, but it can't close an item on the store. When something is almost gone, set that product's stock quantity in the Ecwid store admin, or turn the product off there.

The amounts are kept for each holiday separately, so Thanksgiving and Christmas each have their own.

## Season review: checking a holiday afterwards

When a holiday rush is over (or while it's on), Prep list → **Holidays** → pick the holiday → **Review** shows in one place:

- **How it went:** orders, sales after weighing, average order and customers, each against last year's same holiday (▲/▼ and last year's figure). How many customers also ordered last year.
- **Money check:** ordered (estimated) → after weighing (final) → paid online, paid at the counter, extra charged, refunded, waived → received. A green **Everything is settled** or how many orders still need a look.
- **Needs a look:** the orders to finish before closing the season, grouped, each opening with a click: never marked picked up (the day has passed), card charge failed, card still on hold, picked up with no payment recorded, still owes a balance, payment link not paid, refund owed. Orders brought in from the paper holiday sheets count in sales but aren't money-checked (their money was handled on paper).
- **Day by day:** orders, picked up, cancelled and sales per pickup day, and last year's orders on the same day of the holiday.
- **Best sellers:** the top items by sales, how much (lb or pieces), in how many orders, and last year's sales of the same item.
- **Cancelled orders,** listed.

**Print** gives the review on paper; **Excel** saves every order of the holiday with all its money columns (estimated, final, paid online, at the counter, extra charged, refunded, received, balance) for the books.

## Using a tablet in the shop

The program runs on the shop computer; a tablet (or phone, or another computer) uses it through its web browser over the shop's Wi-Fi.

1. **Set a password:** open the `.env` file in the program folder, type a password after `ADMIN_PASSWORD=`, save, and restart the program. (Without a password it only opens on the shop computer, for safety.) The first time, Windows may ask whether Node.js may use the network: choose **Allow** for private networks.
2. **Find the address:** on the shop computer, ⋯ More → **Connections & backups** shows it, e.g. `http://192.168.1.23:3000/admin.html`.
3. **On the tablet:** connect to the shop's Wi-Fi, open Chrome (Android) or Safari (iPad), type that address and log in. Then choose **Add to Home screen** in the browser menu so it opens like an app, full screen.
4. The tablet shows the same screens, sized for fingers (bigger tick boxes and buttons). Standing up, the tabs use their short names and the Prep board shows one column at a time (New / Preparing / Ready) with two tickets side by side; on its side it shows all three columns. The shop computer has to be on for the tablet to work.

## Importing the Excel spreadsheet

1. Click **Import from Excel** and choose the file. Old `.xls` files must be re-saved as `.xlsx` first (File → Save As → Excel Workbook).
2. The program guesses which column is which from the headings (customer name, phone, item, weight, price…). Check the guesses, and fix any that are wrong with the drop-downs. The preview shows exactly what will be imported.
3. Choose whether the imported orders are past orders (**Picked up / Delivered**) or still open (**New**), then click **Import**.

How the spreadsheet is read:
- **Grouping into orders:** rows with the same order number become one order. With no order number, rows for the same customer on the same date become one order.
- **Follow-on rows:** a row that has an item but no customer (common when one order spans several lines) is added to the customer above it.
- **Returning customers:** customers are recognised by email, then phone number (in any format, e.g. `(555) 201-4410` = `555.201.4410`), then name. Each customer appears once, with all of their orders.
- **Re-importing:** importing the same file again won't create duplicates. If the sheet has new rows, only the new orders are added.
- **Skipped rows:** rows with no customer or no item are listed after the import so you can check them.

## Importing the website store's order history

The website store's own export can be imported to bring in every past online order, with its customers. It also gives the prep list and the holiday Summary last year's numbers.

1. **Export from the store:** in Ecwid (My e-Shop) go to My Sales → Orders → Export, and download all orders as a .csv.
2. **Import it:** in the program, ⋯ More → **Import from Excel**, and choose that file. It's recognized as the store's export, so there are no columns to match up.
3. **What comes in:**
   - **Items with their choices:** sizes such as "14-16 lb" or "Half 10-12 lb", crack & tie, special requests.
   - **Pickup or delivery:** a pickup gets its day and time. A local delivery gets its day from the export's "Delivery date and time" column and the delivery window on its note (it doesn't take a pickup slot or pickup number).
   - **Payment:** paid or not, tax and the payment fee.
   - **Status:** past orders are marked picked up, and refunded or cancelled ones are cancelled. None show as NEW.
4. **Safe to repeat:** an order already in the program is skipped. It uses the same order key as the live store connection, so connecting the store later never adds an order twice. If an earlier import left delivery orders without their day, importing the export again fills the days in (and closes ones whose day has passed).

## Importing last year's holiday sheets

The holiday order workbooks (e.g. *2025 - Christmas - 4 day - PICK.xlsx*: a tab per item, one row per customer) can be imported too. Last year's phone orders then show in the prep list and the 📋 Summary next to the website's.

1. **Choose the workbook:** ⋯ More → **Import from Excel**, then choose the workbook. It's recognized: every tab is read, with no columns to match up.
2. **Pick the holiday:** check which holiday it's for. The program guesses from the file name ("2025 … Christmas"). The sheet's pickup days (SUN, MON…) become that holiday's dates. Easter, Thanksgiving and Christmas are already there for last year, this year and next year; for an older one (Easter 2024…), add it first under Prep list → ✎ Edit holidays.
3. **What comes in:**
   - **One order per customer per pickup day,** gathered from every tab (Prime Rib + Sides + Desserts). Each item gets the holiday menu's choices: ribs and crack & tie, Whole/Half, turkey size and seasoned or spatchcock, and so on.
   - **Initials and notes:** the initials become **Taken by**, and the notes go on the order.
   - **Status:** last year's orders are marked picked up.
4. **Skipped:**
   - **"O … ONLINE #27" rows:** these were website orders typed in by hand. Import the store's export for those.
   - **"Total…" rows** at the bottom of a tab.
   - **X's in front of a name:** on older sheets these mark picked-up orders. They're removed from the name.
   - **Other one-letter codes** ("D SHANKS, LOU") are dropped from the name. The row's note, such as "DRY AGE & PAID #123", stays on the order. A "D" row on the Prime Rib tab, and anything on the "Dry Aged Prime Rib (PP)" tab, becomes **Dry Aged Prime Rib**.
   - **Use the final version** of each workbook (e.g. "PICK FINAL - SORTED"). Rows already imported from an earlier copy are skipped, but changes to them aren't picked up.
5. **Safe to repeat:** importing the same workbook again adds nothing.

## Connecting the website store (Ecwid, the "My e-Shop" orders)

The website (springfieldbutcher.com) runs on **Duda**, and its online shop is an **Ecwid** store, **ID 113477012**. Once connected, every new website order appears on the **Online orders** tab within a minute, with no retyping.

What comes across from each order:
- **Customer:** name, phone and email. Returning customers join their existing history.
- **Items:** the **package size** the customer picked becomes pounds ("1.5 lbs" × 2 packages = 3 lb, priced per lb). **Special Requests** become the item's cut instructions.
- **Pickup or delivery:** the pickup day and time (which also gives the pickup number for that slot), or the delivery address.
- **Payment:** **💳 Paid** for card payments. Pay-at-pickup orders come in too, without the Paid label.
- **Order number:** Ecwid's own, kept as the program's order number, so it matches the My e-Shop app.

The program also keeps orders in step with Ecwid:
- **Paid later:** if a pay-at-pickup order is paid online afterwards, it gets marked **💳 Paid**.
- **Cancelled or refunded in Ecwid:** the order is marked cancelled.
- **Never twice:** orders are never added twice.

**To connect:** ask WebnehTech (or Duda support) for an **Ecwid API token** for store 113477012 with permission to **read orders** (`read_orders`). Then add these two lines to `.env` and restart:
```
ECWID_STORE_ID=113477012
ECWID_TOKEN=secret_...
```
The Online orders tab will then say **🛍 Website store connected**. The first time, it brings in the last 2 days of orders (`ECWID_FIRST_SYNC_DAYS` changes this). Never send the token by email or chat; only put it in `.env`.

**Demo (no token needed):** with the program open on **Online orders**, double-click **`demo-ecwid-orders.bat`** (or run `npm run demo-ecwid-orders`). It creates fake website orders shaped exactly like Ecwid's: products such as "Ground Chuck 85/15 — Amount per package: 1.5lbs", special requests, pickup times in the shop's slots, and paid or pay-at-pickup. The program picks them up within a few seconds through the same code it uses for the real store. Run `node scripts/demo-ecwid-orders.js --clear` to remove the demo file.

## Connecting Stripe

Once connected, every **paid** Stripe order (Checkout or Payment Links) appears on the **Online orders** tab with the customer's name, email, phone, items and quantities. It's marked **💳 Paid** on screen and on the printed ticket. Orders are never added twice, and unpaid or abandoned checkouts are ignored.

**Step 1: Give the program a read-only Stripe key.** This works on the shop computer as-is, and new paid orders appear within a minute.
1. In Stripe, go to **Developers → API keys → Create restricted key**.
2. Name it "Orders program". Set **Checkout Sessions: Write**, **Refunds: Write**, **PaymentIntents: Write** and **Products: Read**. Leave everything else as None. Create the key. The write permissions are only used when you click **Charge final**, **Charge card** or **Refund** after weighing.
3. Open the `.env` file and add the key on its own line: `STRIPE_SECRET_KEY=rk_live_...`. Never send this key by email or chat.
4. Restart the program. The Online orders tab will say **Stripe connected**.

The first time, it brings in paid orders from the last 2 days. To bring in more, set `STRIPE_FIRST_SYNC_DAYS=30` before the first start.

**Step 2 (optional, only when the program is hosted online): instant orders.**
1. In Stripe, go to **Developers → Webhooks → Add endpoint**.
2. Use the URL `https://YOUR-SITE/api/stripe/webhook` and choose the events `checkout.session.completed` and `checkout.session.async_payment_succeeded`.
3. Copy the **signing secret** into `.env` as `STRIPE_WEBHOOK_SECRET=whsec_...` and restart the program.

**Getting pickup date, time and cut instructions from Stripe.** In each Payment Link (or Checkout settings), add up to 3 **custom fields**, for example "Pickup date", "Pickup time" and "Cutting instructions".
- **Pickup date and time:** the program reads these into the order, so the prep board can sort by them.
- **Anything else:** added to the order notes, including dates it can't read, like "Saturday morning".

**Units.** Products whose name includes "per lb" (or that have the metadata `unit = lb` in Stripe) are shown in pounds. Everything else is shown as a count.

Totals shown are the item totals from Stripe; tax and shipping are not included.

## Test data

**Demo with the store's real orders (best for showing the program).** Double-click **`demo-real-orders.bat`** (Mac: `demo-real-orders.command`). It finds the website store's order export (`orders_….csv` in the program folder, Downloads or the Desktop, or drag the file onto the .bat), and opens a demo at **http://localhost:3001/admin**:
- **His real orders and customers,** all of them, with history and holidays (the holiday Summary and **Review** show real numbers against last year).
- **An everyday week:** a run of his recent ordinary days is moved onto this week, so the Prep board, Counter, Pickup slots and Order cards look like a working day: yesterday picked up, today part way through (picked up, ready, being cut, new), the next days to come, the last few website orders marked NEW. The busiest of those days becomes today.
- **A separate copy:** it lives in the `data-demo` folder and runs on its own address (port 3001). The real program and its `data` folder are never touched, and both can run at once. It's rebuilt fresh each time, so "today" is always today; whatever you click in the demo is thrown away next time.
- **Safe:** no Stripe, no live store connection and no backups in the demo, whatever `.env` says, so nothing can charge, refund or change a real order. If `.env` has a password, the demo uses it, so it opens on a tablet too (the address is under ⋯ More → Connections & backups).
- **Marked:** the header says **DEMO**, so it's never mistaken for the real program.
- **Stopping:** close its window.

**`samples/sample-orders.xlsx`** is a **fake** order log for trying the program out. It has 98 orders from 25 made-up customers: past orders, this week's orders, and Thanksgiving and Christmas orders. Import it with **Import from Excel**.

It is laid out like a hand-kept sheet, to give the importer a realistic test:
- A title row above the headings.
- Orders spread over several rows, often with the customer only on the first line.
- The same customer's phone number written different ways.
- The odd lowercase name, and a typed-in "2.5 lbs".
- A Status column, and Excel dates and times.

To make a fresh copy with dates around today, run `npm run sample-data`.

**Fake holiday orders.** With the program open, double-click **`demo-holiday-orders.bat`** (or run `npm run demo-holiday-orders`) to see a holiday rush filled in.
- **What it adds:** about 120 Christmas and 90 Thanksgiving phone orders for this year, entered with the holiday menu. Prime Rib by the rib with crack & tie, turkeys by size, hams, lamb, sides and pies, with initials and pickup days. Most pickups are on the busiest days.
- **Where to look:** Prep list → **Holidays** tab → **Christmas** or **Thanksgiving** → **Summary**. Then try **By item** and **By cut**, the Prep board and the Counter.
- **Marked as fake:** made-up names, 555 phone numbers, and "DEMO holiday order (fake)" in the notes.
- **Removing them:** `demo-holiday-orders.bat --remove` (or `node scripts/demo-holiday-orders.js --remove`) deletes every one of them again and leaves real orders alone.
- **Options:** `--christmas 200 --thanksgiving 0` changes how many of each.

**Fake online orders (live demo).** With the program open on the **Online orders** tab, double-click **`demo-online-orders.bat`** (or run `npm run demo-online-orders`). It acts like customers ordering on the website: 3 orders arrive right away, then one about every 20 seconds, 10 in total. Each one pops up with an alert, the unread count, the **NEW** ribbon and a ticket on the prep board.
- **Returning customers:** some of the fake online customers are also in the sample spreadsheet, so their history shows imported and online orders together.
- **Options:** `node scripts/demo-online-orders.js --count 20 --now 5 --every 10`
- **Stopping:** press Ctrl+C.

**Fake paid Stripe orders (demo, no Stripe account needed).** With the program open on **Online orders**, double-click **`demo-stripe-orders.bat`** (or run `npm run demo-stripe-orders`).
- **What it does:** it pretends to be Stripe telling the program "a customer just paid", sending the same signed message Stripe sends for a Payment Link payment. The program handles it with the same code it will use for real Stripe orders.
- **What you see:** orders arrive marked **💳 Paid**, with the pickup date and time and the cutting instructions the "customer" typed at checkout.
- **Marked as fake:** each one says "DEMO" in its notes.
- **When it works:** only while no real Stripe key is set up. Restart the program once after updating so the demo is ready. It switches off automatically once you add a real key.

To start over with an empty program, close the program and delete the `data` folder. **Don't do this once real orders are in it.**

## Website options (cuts and questions)

The website asks customers questions for many products, such as Size, *"Would you like us to crack and tie your roast?"*, Dry-Aged Options, Thickness and Special Requests. The program keeps each answer separate and shows it as a short, easy-to-scan label on the prep board, the customer page, order lists and printed tickets:
- **Packs:** `2 × 4 lb packs` when more than one pack was ordered.
- **Yes answers are highlighted** in green: `✓ Crack & tie`.
- **No / no-thanks answers are shown quietly:** `Dry-aged: no`.
- **Other choices:** `Thickness: 1.5"`, `Bone: Boneless`.
- **Special requests** stand out as a note: ✂ *Please trim excess fat. We will smoke this.*

Long questions get short labels, and hovering over a label shows the full question. The prep list and search use the things that actually need doing (yes answers, choices and special requests).

## Receipt totals: items, tax, payment fee

Each order keeps the same lines as the shop's receipt: **Items**, **VA Food Tax**, **Payment fee** and delivery (if any), adding up to the **Total** the card is charged.
- **Website (Ecwid) orders:** bring their exact tax and fees across.
- **Orders taken in the program** (phone, walk-in, order page): get VA Food Tax at 1%. Change it with `TAX_RATE` and `TAX_LABEL` in `.env`.
- **After weighing:** tax and the payment fee are recalculated at the same rates, so the automatic charge, refunds and "due at pickup" amounts use the true final total.
- **Where it shows:** the customer page shows each line (ordered → weighed). The printed ticket ends with the totals, *"Thank you for your order!"*, and the estimated-weight disclaimer.

## Payment status

Every order shows a payment label on tickets, order lists, slots and the customer page:

| Label | Meaning |
|---|---|
| **💳 Card on hold** | Card held at checkout; charge the final amount after weighing |
| **💳 Paid** | Paid online, nothing more to do |
| **💵 Pay at pickup** | Not paid yet; collect at the counter. The Ready ticket shows "Due at pickup $X" (the weighed price) and a **💵 Paid at pickup** button |
| **Owes $X** | Paid online, but the meat weighed more |
| **↩ Refund $X** | Paid online, but the meat weighed less |
| **💵 Paid in store** | Paid at the counter |

On the **customer page**, each order has a **Payment** box: order total, weighed total, paid online, extra charged to the card, paid at the counter, refunded, and **received so far**, with the date of each refund or payment. The customer's totals at the top show **Total spent**, **Paid so far**, and anything **Still to pay** or **Refund due**.

## Automatic card charges when an order is Ready

Typing a scale price never charges anything. When staff mark an order **Ready ✓** (weighed and packed), the program charges the card automatically:
- **💳 Card on hold:** charges the final weighed amount, and the rest of the hold is released to the customer.
- **Weighed more than was paid:** charges the extra to the same card the customer paid with.
- **Weighed less:** never automatic. The ticket shows **↩ Refund $X**, the only payment button.
- **Pay at pickup:** charged at the counter as usual (**💵 Paid at pickup**).

**Safety checks:**
- **Unweighed items:** if no scale price was typed for an item, the estimate is taken as correct and charged, with no question asked.
- **Weight check:** if the weighed total is **more than 10% or more than $5 over the estimate** (whichever comes first), nothing is charged yet. This catches typos like "$300" instead of "$30.00". The ticket shows the difference and asks to check the prices, then click **💳 Charge now**. To change the limits, set `CHARGE_CHECK_PERCENT` and `CHARGE_CHECK_DOLLARS` in `.env`.
- **Failed charges:** if a charge fails (card not saved at checkout, the bank wants the customer's approval, or the hold expired), the ticket shows why, with **Charge now**, **Charged in Stripe**, **Collected at pickup** and **Waive**.

## Weighed pricing: refunds and extra charges

Customers pay for an **estimated weight**. Once each by-the-pound item is cut and weighed, the scale prints its price. Type that **price** into the ⚖ **$** box under the item on the **prep board** ticket (no need to type the weight). The box shows the estimate beside it, and the difference (*+$4.54* or *−$4.96*) appears as you type. The order's difference is worked out from the prices you typed:

- **Weighed less, and paid online:** *"Refund $2.10"*.
  - **↩ Refund:** sends a partial refund to the customer's card through Stripe.
  - **No refund:** closes the difference without refunding.
- **Weighed more, and paid online:** *"Customer owes $1.25 more"*.
  - **💳 Charge card:** charges the difference straight to the same card the customer paid with, with no customer approval needed. This works when the card was saved at checkout. If it wasn't, the program says so.
  - **Charged in Stripe:** if you charged it yourself in the Stripe or shop dashboard.
  - **Collected at pickup:** if they pay the difference at the counter.
  - **Waive:** for small amounts you don't want to chase.
- **Paid at pickup** (not online): shows the weighed total to charge at the counter.

Every refund or charge needs a click and a confirmation. Nothing is charged or refunded automatically. Printed tickets have a **Scale price $ ____** column for writing the scale's price by hand.

**Card holds (authorize now, charge after weighing).** If the store's Stripe checkout **holds** the card instead of charging it, the order shows **💳 Card on hold** with the amount held and a "charge by" date (Stripe holds last about 7 days). After weighing, click **✓ Charge final $X**. It charges the weighed amount, and Stripe releases the rest of the hold to the customer automatically, so no refund or customer approval is needed.
- **Weighed less:** charges just the final amount.
- **Weighed more:** charges up to the amount held. It only charges more than the hold if Stripe allows it on that card ("overcapture", which has to be enabled in the checkout). Any remainder shows as **Owes $X**; use **💳 Charge card** to charge it to the same card.
- **Charged in Stripe:** if the hold was charged in the Stripe or shop dashboard instead, click this to record it.
- **Expired hold:** if the hold has expired, the program says so and the order switches to **Pay at pickup**.

**Already charged in full** (no hold): use **↩ Refund** for the difference, or **💳 Charge card** if it weighed more.

**The Stripe key** needs: **Checkout Sessions: Write**, **Refunds: Write**, **PaymentIntents: Write** (to charge card holds), **Products: Read**. See `.env.example`. With no key set (demo mode), refunds and links are simulated and marked DEMO.

## Backing up

All data is stored in one file: **`data/orders.db`**. The program backs it up by itself:

- **When:** every hour while the program is running, and each time it starts. Each day gets one file (`orders-2026-12-03.db`), refreshed every hour, so a dead computer loses at most an hour of orders.
- **How long:** the last 30 days are kept. Change it with `BACKUP_KEEP_DAYS` in `.env`.
- **Where:** `data\backups` by default. **Better:** a cloud folder or USB stick, so the copies survive if the computer dies. Set it in `.env`, e.g. `BACKUP_DIR=C:\Users\Shop\OneDrive\Butcher backups`, then restart.
- **Checking it:** ⋯ More → **Connections & backups** shows when the last copy was made, and has a **Back up now** button. It turns red if a backup failed (a full or unplugged USB stick, for example).
- **Restoring a backup:** stop the program (Start menu → Stop Butcher Shop Orders). In the `data` folder, rename `orders.db` to `orders-old.db` and delete `orders.db-wal` and `orders.db-shm` if they're there. Copy the backup you want into the `data` folder, rename it `orders.db`, and open the program.

**Export to Excel** also gives you a readable copy of everything.

## Settings (`.env` file)

| Setting          | Default            | Purpose                                     |
|------------------|--------------------|---------------------------------------------|
| `ADMIN_PASSWORD` | blank (no login)   | Set one to require a login. Needed to use the program from other devices or to host it online |
| `PORT`           | `3000`             | Port the program runs on                    |
| `DB_FILE`        | `data/orders.db`   | Where the database file is kept             |
| `BACKUP_DIR`     | `data/backups`     | Where the hourly backups go (`off` to turn them off) |
| `BACKUP_KEEP_DAYS` | `30`             | How many days of backups to keep            |
| `SESSION_SECRET` | auto-generated     | Only needed when hosting online             |
| `TRUST_PROXY`    | unset              | Set to `true` when hosted behind a proxy    |
| `STRIPE_SECRET_KEY` | unset           | Restricted Stripe key: brings in paid orders |
| `STRIPE_WEBHOOK_SECRET` | unset       | Optional: instant Stripe orders when hosted |

## Product list

The product list and prices offered on the online order form and suggested in **New order** are in `SEED_PRODUCTS` in `src/db.js`. Edit them before the first start. Imported and hand-entered items don't have to be on the list.

## For developers

```bash
npm install
npm test        # automated tests
npm start       # runs at http://localhost:3000/admin
```

Requires Node.js 22.13 or newer. The look (colours, type, buttons, cards) is defined in one design-system block at the end of `public/styles.css`; the Inter font is bundled in `public/fonts` (SIL Open Font License), so it works offline. It uses Node's built-in SQLite, so there's no database server to install.
Database tables: `customers`, `orders` (with `source`: online / manual / import), `order_items` and `products`.

The online order form (`/`) and the admin can also be installed on phones as apps (Progressive Web Apps) if the program is hosted online with HTTPS.
