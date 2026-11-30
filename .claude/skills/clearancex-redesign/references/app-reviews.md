# What real users say about top-rated apps (review research)

Researched 2026-11-27 from app-store, Trustpilot, Capterra and Smart Money People reviews, tech-press coverage of
user reactions, and user studies. Review summaries on those sites are partly AI-written and change often, so
read them as patterns, not measurements. Each section ends with **→ For ClearanceX**: what we do about it.

## Contents
1. Revolut
2. Wise
3. Monzo
4. WhatsApp (and older users)
5. Google Wallet / Google Pay
6. Google Photos, Gmail and Material You redesigns
7. The pattern across all of them
8. Sources

## 1. Revolut
- **Loved:** "easy to navigate". One reviewer says you "don't feel like you're fighting the app like you do with most banks". Multi-currency accounts, exchange rates and the app design come up again and again.
- **Hated:** customer support (AI-only replies, no phone, days of waiting) is the most consistent complaint on every platform. Next come blocked funds and restricted accounts without an explanation, onboarding loops (a 2026 Google Play review: sign-up kept redirecting to a credit-card advert), and bugs.
- **→ For ClearanceX:** the money-first home with round actions is the part people praise, so keep it. Never trap the owner: every error says in plain Arabic what happened and what to do next, and never shows a sales message or a dead end in the middle of a task.

## 2. Wise
- **Loved:** "simple and intuitive" (App Store). "Transparent pricing shown upfront" is praised in almost every summary, alongside speed and exchange rates. Ease of use and fair fees are mentioned together.
- **Hated:** fees that weren't clear (ATM commissions abroad), updating ID documents inside the app, slow support, verification steps that aren't explained.
- **→ For ClearanceX:** show the full amount and currency **before** saving: the confirmation sentence ("سيتم تسجيل … على التاجر …") is exactly Wise's "price upfront". Never let a number appear on a receipt that the owner didn't see on the confirm screen.

## 3. Monzo
- **Loved:** instant notifications ("Monzo pioneered push notifications when you make a purchase"), "the most intuitive" for sorting spending, "transparency and simplicity", a "fun design", "user friendly".
- **Hated:** fewer complaints about the app itself; mostly missing features (rewards).
- **→ For ClearanceX:** immediate, specific feedback after every action: a toast that names the thing ("تمت إضافة الحاوية MSCU…", "رقم الوصل ق-000012"), never a vague "تم". Friendly but plain words.

## 4. WhatsApp, and why older people use it
- **Why seniors pick it:** in a qualitative study of older adults in India, participants chose WhatsApp mainly for ease of use and staying in touch with family, and wanted services delivered **through WhatsApp rather than a new website or app**, because it is familiar. A healthcare prototype that copied WhatsApp's design attributes tested as easy to use for older adults.
- **But it isn't simple for them:** in a task study with 80 older adults, using WhatsApp had the lowest success rate of the four phone tasks tested (60.42%, against 83.44% for voice calls), with trouble on features like sending voice recordings. A study with 10 participants saw slow typing while looking at the keyboard, so auto-complete went unused.
- **Redesign backlash:** WhatsApp's 2026 iOS "Liquid Glass" look split users. Some complained about an "ugly green", others liked the darker dark mode. Even a tiny colour change upset users for months, and WhatsApp rolled back a small design tweak after backlash. The Windows app is criticised for lag, slow start and random log-outs.
- **→ For ClearanceX:**
  - Familiarity beats novelty. Copy WhatsApp's habits for sharing: a green button, a big obvious send, a picture of the receipt like a photo. The owner should feel "this is WhatsApp" when sharing.
  - Avoid typing. Use pickers, logos, default lines and remembered last choices instead of text fields. Every field the owner doesn't have to type is a win.
  - Once he has learned where something is, don't move it. Change the look carefully and in small steps (see §7).

## 5. Google Wallet / Google Pay
- **Google Wallet's 2026 Material 3 Expressive redesign** split users. The grid of passes and its better overview were "mostly positive" on Reddit. Extra steps were hated: search was hidden behind "View More", and the switch from a one-swipe card carousel to a vertical list "made simple tasks more complicated than before for seemingly no good reason". Clearly separated cards, clearer on/off toggles and a bolder main action button were noted as improvements.
- **Google Pay in India** (originally Tez, 2017): built to replace cash with a simple payment app. Phone-number + OTP login, a language choice, regional languages and visual cues made it usable for first-time smartphone users, and older or less experienced users find it "more intuitive". The critique: in making it simple they removed things people needed (no search on the home screen), and users leave when the **basic task** is done badly, not because features are missing.
- **→ For ClearanceX:** every redesign must lower the tap count for the main jobs, never raise it. Count taps before and after (SKILL.md, step 2). Search stays visible in the top bar on every screen. Simple must never mean "the thing I need is hidden".

## 6. Google Photos, Gmail and Material You redesigns
- **Google Photos** rolled back a widely criticised redesign and restored its familiar navigation bar after frustration on Reddit, Google's support forums and social media.
- **Gmail's** Material You update was simpler and its compose button changed shape; the coverage was neutral. Dynamic colour was "subtle, so as not to rock the boat".
- **Material 3 Expressive** (Google's own research, below and in `google-material.md`): bigger, more prominent key buttons were spotted up to **4× faster**, and users aged 45+ performed **on par with younger users**. But **removing text labels from actions decreased usability**, and a strong minority preferred calmer versions.
- **→ For ClearanceX:** big, contained, labelled primary actions work for this owner's age group, which Google measured. Labels are never removed to save space. Keep the colour bold where it carries meaning (the vault, money in and out) and calm everywhere else.

## 7. The pattern across all of them
1. **People praise ease, speed and "no fighting the app"**, not visual style on its own.
2. **People punish moved or hidden things** (Photos, Wallet, WhatsApp colour). Familiarity is a feature.
3. **People punish surprises with money**: hidden fees, blocked funds, numbers they didn't expect.
4. **People punish dead ends**: no help, loops, unclear verification.
5. **Bigger, labelled, high-contrast key actions measurably help older users** (Google's eye-tracking research).

Turn these into a check on every change: *Did the main job get fewer taps? Did anything the owner knows move? Is every number shown before it is saved? Is there always a clear next step?*

## 7b. Design references studied for the 2026-11-30 redesigns (Mobbin, Dribbble)

Looked at real screens (Mobbin images) and shot descriptions (Dribbble pages often return only a page shell):
- **Revolut account summary**: balance card with pill actions ("Add money", "Transfer") and the latest transactions inside
  the same card, plus a row of coloured **To Do** cards. → home "يحتاج انتباهك" cards with a big number each.
- **Revolut Hub**: every action as a big colourful tile with a label, grouped in one place. → المالية "معاملة جديدة" hub
  (4 tiles in one card with an in/out/between tag) instead of one half-empty card per action.
- **Wise account home**: each currency in its own white card, then "All activity" grouped by date with round icons and the
  amount at the end. → المالية: the two vaults as white cards on the gradient; "آخر المعاملات" as a feed grouped by اليوم /
  أمس / date with + / − amounts.
- **Khata apps (Khatabook, TALIKHATA)**: "you'll get / you'll give" summary and debt spread on top, filters with counts,
  a coloured initial per customer. → التجار and الجهات summary cards; the companies bar shows each one's share of what we owe.
- **Logistics dashboards (Dribbble)**: shipments as a pipeline of stages. → home "رحلة الحاويات" with arrows between stages.
- Bank apps generally: "this month in / out". → المالية "دخل هذا الشهر / خرج هذا الشهر".

Mobbin: [Revolut account summary](https://mobbin.com/explore/screens/bc307b66-4fae-4b0f-a3c1-282766d70ea3),
[Revolut hub](https://mobbin.com/explore/screens/c9e3324d-70cf-453a-8766-36595eba5cba),
[Wise account home](https://mobbin.com/explore/screens/b56addbb-a616-490b-8dda-41ff42b8c310),
[PayPal payments home](https://mobbin.com/explore/screens/869cce7a-bbc0-4381-a74d-7dbf63685c94).
Dribbble: [TALIKHATA](https://dribbble.com/shots/15527883-TALIKHATA),
[Logistics dashboard](https://dribbble.com/shots/26538061-Logistics-Dashboard-Analytics-UI),
[Finance dashboard day/night](https://dribbble.com/shots/26132968-Finance-Dashboard-UI-Adaptive-Day-Morning-Night-Modes).

## 8. Sources
- Revolut: [Trustpilot](https://www.trustpilot.com/review/www.revolut.com), [Capterra](https://www.capterra.com/p/246352/Revolut-for-Business/reviews/), [Good Money Guide](https://goodmoneyguide.com/review/revolut/), [checkthat.ai summary](https://checkthat.ai/brands/revolut/reviews)
- Wise: [App Store reviews](https://apps.apple.com/us/app/wise-global-money-transfer/id612261027?see-all=reviews), [Trustpilot](https://nz.trustpilot.com/review/wise.com), [Capterra](https://www.capterra.com/p/234269/Wise/reviews/), [GetApp](https://www.getapp.com/finance-accounting-software/a/wise-1/)
- Monzo: [Trustpilot](https://uk.trustpilot.com/review/WWW.MONZO.COM), [Smart Money People](https://smartmoneypeople.com/monzo-reviews/product/current-account?page=1)
- WhatsApp and older adults: [Springer 2025, India qualitative study](https://link.springer.com/article/10.1007/s44192-025-00277-4), [WhatsApp-inspired healthcare app for older adults](https://link.springer.com/chapter/10.1007/978-3-031-49368-3_9), [Communicability of elderly interaction with WhatsApp](https://link.springer.com/chapter/10.1007/978-3-031-05028-2_21), [Usability of smartphone UIs for older adults (80 participants)](https://link.springer.com/chapter/10.1007/978-981-13-1628-9_9)
- WhatsApp redesign reactions: [GB News](https://www.gbnews.com/tech/whatsapp-liquid-glass-redesign-update), [PhoneArena: rollback](https://www.phonearena.com/news/whatsapp-rolls-back-a-small-design-tweak-that-caused-user-backlash_id157521), [Yahoo: colour change](https://au.news.yahoo.com/people-outraged-tiny-change-colour-163847919.html), [Digital Trends: Windows app](https://www.digitaltrends.com/social-media/whatsapp-for-windows-feels-worse-than-ever-and-im-tired-of-pretending-otherwise/)
- Google Wallet: [Android Authority: users divided](https://www.androidauthority.com/google-wallet-redesign-users-divided-3670879/), [Android Authority: a month later](https://www.androidauthority.com/google-wallet-card-redesign-still-bad-3730822/), [Notebookcheck](https://www.notebookcheck.net/Major-redesign-Google-Wallet-is-finally-becoming-easier-to-navigate.1274859.0.html), [Android Police](https://www.androidpolice.com/google-wallet-material-3-expressive-redesign-rolls-out/)
- Google Pay India: [UX Planet](https://uxplanet.org/is-google-pay-tez-a-well-designed-app-ux-case-study-12419e3768da?gi=079fa116b02a), [UX Collective critique](https://uxdesign.cc/google-pay-is-missing-the-one-thing-google-is-famous-for-5e9bf8cc1ea1?gi=2d3048e0eef8), [DataNext case study](https://www.datanext.ai/case-study/google-pay-upi-app/), [Medium: GPay vs PhonePe](https://medium.com/@princeinrealife/ux-case-study-1ff29cf293f2)
- Google Photos / Gmail: [WebProNews: Photos rollback](https://www.webpronews.com/google-photos-just-reversed-its-big-redesign-and-users-are-thrilled-about-going-backward/), [UX Planet: Gmail Material You](https://uxplanet.org/how-good-is-gmail-material-you-redesign-497035d4aeb0), [9to5Google: Material You in Google apps](https://9to5google.com/2025/04/29/google-apps-material-you/)
- Google research: [Expressive Material Design research](https://design.google/library/expressive-material-design-google-research)
