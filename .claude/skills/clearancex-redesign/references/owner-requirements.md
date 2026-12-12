# Owner requirements (source of truth)

Saved 2026-11-27. Keep the owner's words; add new requests at the bottom with a date.

## The owner's message (lightly corrected for spelling)

> The app UI is very flat and overcomplicated. The adding-new-container steps, re-adding fees after a container is entered, the main vault needs three clicks to show while it has to stand loudly on the main dashboard and also on its own page. I don't appreciate the UI/UX. You have to redesign every single page, component, color and design system.
> But not by your choice: by looking at the top apps that have the most satisfying UX (the top-rated ones). See people's reactions, study them, see why people like and feel great about the apps, compare them to our app, then decide, or tell me if you found a great design system that contains all the details I mentioned. This app will be handed to a 50-year-old customer who has little to no tech experience.

## Problems the owner named

1. Everything looks flat.
2. Adding a container takes too many steps.
3. Fees/expenses have to be entered again after the container is saved.
4. The main vault takes three clicks to see. It must be loud on the home dashboard and also have its own page.
5. Settings was not redesigned in the last pass.

## What the owner prefers

1. **Shipping lines with their logos** instead of plain names.
2. **More icons on every page**, so the owner knows what is going on at a glance.
3. **Expense lines on the add-expenses page:**
   - An "add line" (+) button opens a popup list of the expense types saved in Settings.
   - The owner can mark expense types as default, each with its default currency.
   - Default types already appear as lines when the page opens.
   - The owner can change which types are default, and their currency, right from the add-expenses page, not only in Settings.
   - Removing an expense line (or a default type) takes one tap.
4. **WhatsApp sharing for every container detail and every debit or credit transaction**, sent as the receipt itself (JPEG picture) or as plain text. The owner picks which before sending.
5. **Gradient backgrounds and elegant, sleek components** for real design taste.
6. **Redesign Settings** and all its sub-pages.

## Page checklist (every redesign must cover all of these)

Checked = done in the 2026-11-27 redesign. Re-check each one whenever the look changes again.

Main app (`src/app/(app)/`):
- [x] Home dashboard (main vault hero first)
- [x] Containers list
- [x] Add container (short, expenses inside)
- [x] Container detail (big actions, WhatsApp share)
- [x] Edit container
- [x] Money home, money action form, receipt (WhatsApp picture/text), journal
- [x] Accounts: traders list + page, parties list + page, vaults list + page
- [x] Settings home and every sub-page: company, charge-types, parties, shipping-lines (logos), ports, sizes, expense-categories, receipts, vaults, currency, display, account
- [x] Login
- [ ] Print pages: receipt (A5), container (A4), statement (kept plain on purpose for paper; the receipt picture sent on WhatsApp uses the same receipt layout)
- [x] Shared pieces: sidebar, bottom nav, mobile header, global search, dialogs, empty states, toasts

Earlier mockup canvas the owner saw: https://claude.ai/artifact/BEX51MUjAfCAtFDMv5uZLQ (home desktop + phone, vault page, 3-step add container). A starting point only; it lacked Settings, logos, WhatsApp pictures and the gradient look.

## Later requests

- 2026-11-27: "The skill creation is the last step for now; complete the redesign request." Do the redesign in the app itself.
- 2026-11-27: "Add system restore points and system reset like a reset option for a fresh start from zero but this option only comes when the user made a restore point on that specific day." Built as Settings → نقاط الاسترجاع (see `feature-specs.md` §6). The reset card only unlocks after the owner saves a point himself that same day (Baghdad time).
- 2026-11-27: **Money workflow for the Umm Qasr partnership** ("شراكة تخليص أم قصر"). The owner's words: the partnership is "a branch of ours (the owner) but not directly our vault, so they must get their own balance as well". When the partnership pays a container's expenses, the customer owes **the partnership** for them. The "أتعاب شركة" fee is owed by the customer to **the owner**. Answers from the question rounds:
  - Who collects: **both happen**. Sometimes the customer pays everything to the owner, sometimes the partnership's part straight to the partnership.
  - The partnership has **its own vault, dinar only**, shown in the app like the main vault.
  - Customer view: **depends who views**. The receipt or statement sent to the customer shows one total; inside the app the owner sees the split (owed to the partnership vs owed to the owner).
  - The fee is **100% the owner's**. The partnership only gets back the expenses it paid.
  - Customer pays the owner while owing both: **the owner chooses** on the receive-money screen which debt it pays (partnership, fee, or a split).
  - Partnership money the owner collects: **the owner owes it to the partnership until he records moving it** to the partnership's vault.
  - Paying expenses: **usually from the partnership's vault, sometimes the owner pays from the main vault on the partnership's behalf**. The app lets him choose.
  - Dollar expenses paid by the partnership: **converted to dinar** at a rate typed in (its vault is dinar only).
  - Money moves **both ways** between the partnership's vault and the main vault (handovers, profit taken out, cash topped up), each with a receipt.
  - The China clearance company ("شركة التخليص - الصين") stays an **outside company**: the customer owes the owner, and the owner owes China (unchanged).
  - The container already entered was **test data**. Only new entries need the new way.

## 2026-11-28: Shipping line logos

Owner (with a phone screenshot of the add-container page): "The shipping's line logo's are not sat great take care of it".
MSC and ONE were blurry website icons; the rest showed letters on colors. Fixed with sharp built-in logos for the 10 lines.
Also fixed: the bottom save bar let the form's text show through behind the buttons on his phone (bars are now almost solid).

## 2026-11-28: New money rules (replace the Umm Qasr branch vault of 2026-11-27)

Owner: "any amount that owner spends affects its main vault ... the owner cannot deposit or withdraw any other balances
from any party ... only in its main vault and its dollar vault"; "no money enters ... or leaves ... without clear reason and
logged". His example: fee 500,000 + clearance expenses 5,300,000 paid by Umm Qasr → customer owes 5,800,000, the owner owes
Umm Qasr 5,300,000; the customer pays 6,000,000 → main vault 700,000, Umm Qasr cleared, customer credit 200,000.
His answers: hand the companies' share over or not, chosen each time; remove the partnership's own vault; part payments go
to the clearance company first; overpayment stays as credit and is used on the next container; same rule for any company;
two companies on one container → he types the amounts; a reason is required on every movement, and the receipt shows who
and when; receipt shows amount + date/time, balance before and after, and the containers; oldest container first; his own
expenses come from the main or dollar vault; paying in the other currency converts at a typed rate; old data was test data.


## 2026-11-29: Demo data for every money situation

Owner: "Insert some demo data to make the app look like its working with reasonable names and values make it all financial
scenarios possible to test with". Built: `src/db/demo.ts` (37 containers, 16 traders, one trader per money story: overpayment
credit, paid into the vault then the company paid later, part payment, two companies, dollars for a dinar debt, cancelled
receipt/charge and refund), plus everyday payments, office expenses, exchange, deposit and withdrawal. Loaded from Settings →
نقاط الاسترجاع → "بيانات تجريبية" (only when there are no containers, password, automatic point first) or `pnpm db:demo`.

## 2026-11-30: Simpler money page, container stages, loud balances

Owner: "On financial page remove «دفع لتاجر» and «قبض من جهة» … the user does not have these situations"; "move the deposit and
withdraw action to private and personal action inside financial app and remove the subrouting CTA buttons on the vault cards";
"make the must write reason to do transactions optional and autofill the already reasoned ones below"; container stages
"1-تم تسجيل … any container is entered is automatically routed to … في الطريق … 2-موعد الوصول … only when container reached this
level owner can enter the expenses … it automatically reminds the owner to enter the expenses but optional to do it later";
"every party should has their own balance card shown loudly also shown on the dashboards"; and "«تم تسجيل» means counting all the
containers … no container leaves this level as if it's to decrease the counting".
His answers: overpayment stays as credit and a company's refund is a deposit with a reason (no refund button); a card
"أموالي الشخصية" with two big buttons; tap a past reason, empty = written by the app; stages في الطريق → وصل (picked date) →
تم التسليم; sea freight (أجور النقل البحري) is the only expense allowed before arrival, entered while adding, from a company he
picks (China, Dubai, Taiwan, Turkey… managed in Settings → الجهات); all three reminders (ask right away, orange home card,
"بدون مصاريف" tag); a big card per company on الحسابات and home; traders get their own page with a big card each.


## 2026-11-30: Traders page redesign

Owner (screenshot of التجار, the two total boxes and the trader cards marked): "REDESIGN THIS WHOLE PAGE … study the similar
UI/UX designs [Dribbble, Mobbin, Pinterest] … the two areas … look so boring and unprofessional". Also: "إضافة سطر" →
"إضافة مصاريف أخرى"; the personal إيداع / سحب card belongs on the vault page. Built from khata (shop ledger) apps' summary
("you'll get / you'll give", debt spread, filters with counts) and Wise's currency cards: a gradient summary card with both
totals and a bar of how many owe / have credit / are settled; status chips with counts; trader cards with a coloured first
letter, status and containers pills, each currency in a tinted box, and the last payment date.

## 2026-11-30: المالية, الحسابات and the home dashboard redesigned the same way

Owner: "do what redesign work you did with customer page with financial page and «الحسابات» page the main dashboard … go
through UI/UX design sources, analyze, study, take inspirations, learn from them then redesign". Also: "save it to your
memory: going for resources finding similar UI designs and trying to create something similar and working with our design
system", and "the two adding buttons sitting above each other … confusing" → only "+ جديد" is blue. Built (sources in
`app-reviews.md` §7b): المالية = vaults as cards on a gradient with this month's in/out, an action hub, an activity feed by day;
الحسابات = summary card with each company's share of what we owe, cards with open containers and our last payment; home =
"يحتاج انتباهك" cards, "رحلة الحاويات" pipeline, one "ما لنا وما علينا" card with every company in a list.


## 2026-12-05: Expense rules, receipt editing, stages, receipts page, external parties

Owner's list (Arabic terms kept): مصاريف الحاوية only after «وصول إلى أم قصر», each نوع المصروف once per container (used types
shown greyed/disabled), editing expenses; صفحة الوصلات to view, customise and manage receipts by category, سندات القبض and سندات
الصرف editable any time with the القاصة updating; stages تم التسجيل → وصول إلى أم قصر → خروج من أم قصر → تم التسليم with dates;
every incoming payment stays whole in القاصة الرئيسية, companies paid by hand only, every movement and edit in سجل المعاملات;
rename الحسابات → جهات خارجية and take القاصات out of it. Then: "user should not be able to write letters on an amount input …
it should respond with a red shake error".
His answers: remove the hand-over; edit in place keeping the receipt number with old → new history; the first stage is
"تم التسجيل · في الطريق" (no separate on-the-way step); no sea freight before arrival; receipts page with tabs + totals, receipt
look settings and edit history; expense edits can change everything; the vault list under «القاصة»; push to main each time.
Built: migration 0008 (stage `exited`, entry type `revision`, `superseded_by` on entries and charges, trigger lets an edited entry
hand its number to its replacement only); `reviseEntry` + `editMoney` + `editCharge`; `/money/receipts` (tabs, totals, edit buttons,
سجل التعديلات, تخصيص الوصل); «تعديل الوصل» page; number boxes refuse letters with a red shake and "اكتب أرقاماً فقط".

- **2026-12-05, money colours:** money owed TO us (traders owe us, "لنا") is GREEN; money WE owe (to parties/companies, "علينا"/"لهم") is RED. Applies to every balance card, pill, figure and summary bar.
- **2026-12-05, trader cards:** a trader's credit with us ("له رصيد" / "له عندنا") is GREY, not red (it is his money waiting, not a debt). "Make the cards of customers louder": trader cards now have a green top edge and green-tinted card when he owes us, a bigger coloured initial and name, and what he owes in a solid green box with big white numbers.
- **2026-12-05, exactly three container stages:** (1) «تم التسجيل», shown as «في الطريق» in container lists; (2) «خروج من أم قصر», the container has left the Umm Qasr port and only now can expenses be entered; (3) «تم التسليم», allowed only when the container has expenses AND every trader on it has paid his whole account (nothing «عليه لنا»). «وصول إلى أم قصر» is removed. His answers: containers that were at «وصول» go back to «تم التسجيل»; delivered containers with no expenses go back to «خروج من أم قصر». The delivery button explains why it is blocked (no expenses / which trader owes how much) with an «أدخل المصاريف» button. The "late" alert is now "خرجت من أم قصر ولم تُسلَّم منذ أكثر من N أيام".
- **2026-12-05, company cards:** "do the same red box for company cards": what we owe a company sits in a solid red box with big white numbers, red top edge and red-tinted card; what a company owes us is the same in green.
- **2026-12-05, animated icons:** owner asked for `@hugeicons-animated-vue` "everywhere". That pack is Vue and cannot run in this React app; the React twin `@hugeicons-animated` (MIT, 227 icons) lacks the trade icons (container, vault, receipt, ship, money). Owner chose: key actions only. `src/components/app/animated-icons/` (files from its shadcn registry; `animated()` makes each a drop-in for an Untitled icon that plays when its button/link is tapped or mouse-hovered, and once when its nav tab is the current page; still for reduced motion). Used on: nav home/money/traders/settings/المزيد, «+ جديد» and its new container/new trader items, add (Plus) buttons, edit, save, print, delete, sign out, global search, Excel download. Everything else stays Untitled UI.
- **2026-12-05, React Bits effects:** owner asked for `@react-bits` and chose four effects for the key places only. In `src/components/app/effects/` (registry files untouched in `react-bits/`, our wrappers beside them; uses `gsap`): **counting money** (`MoneyCount`) on the vault card, the traders/companies summary cards and the home «لنا / علينا» boxes; **cards glide in** (`GlideIn`) for trader and company cards and the home «يحتاج انتباهك» cards; **gold shine** around the edge (`ShineBorder`) of the vault card and the summary cards; **moving light** (`AuroraBackdrop`) inside those cards and behind the login card. I warned that our motion rules said no counting money; he chose it, so it has guard rails (see `motion.md` §3).
## 2026-12-12: Calmer, organized screens (no feature removed)

Owner: "make the total app screen by screen UX feel better and less chaos … we want simplest versions and that does not mean
removing any feature … organize section by section as if they look separate from each other … keep it simple and working".
His answers: home shows the 6 newest containers then «عرض كل الحاويات»; bright gradient only on things you tap (navigation,
action tiles, main buttons), soft tinted icons for section titles and list rows; detail pages (container, vault, trader, company)
get tabs under the top card, one section at a time; sections are labeled zones (soft icon + title + hint + thin line, more space,
cards hold content only, no boxes inside boxes).
Built: `Section` zone and `IconTile soft` (`icon-tile.tsx`); `HOME_PAGE_SIZE = 6`; `?tab=` tabs on container
(المصاريف/المراحل/الحصص/المعلومات/السجل), vault (حركة القاصة/ملاحظات, «أموالي الشخصية» stays above), trader and company
(كشف الحساب/ملاحظات); zones on home and المالية; page gaps 8–10.
- **2026-12-12, look:** gradients are dark navy, no purple tint. App background gets a dotted grid (dotted lines, dot at each crossing) that is clear in the middle and fades in toward the edges (`bg-grid` in `app.css`, fixed layer in `(app)/layout.tsx`).
