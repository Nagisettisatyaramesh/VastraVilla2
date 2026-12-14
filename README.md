# Vastra Villa — Luxury Saree Storefront and Back Office

> **The new storefront, "The Digital Couture House", is in [`couture/`](couture/README.md).** It uses the same API, database and back office described here. This page covers the earlier static storefront and the server setup.

An editorial, 3D e-commerce front end for a saree-only brand. It uses plain HTML, CSS and JS with no build step.

**Brand palette:** Deep Wine `#481B2B`, Antique Gold `#C3A16B`, Warm Ivory `#F8F3EA`, Forest Green `#263E35`, Dusty Rose `#D9B9B4`, Charcoal `#292522`.
**Type:** Cormorant Garamond (headings and italic editorial accents) with Manrope (body).

## Run locally

### Storefront only (no database)
```
python -m http.server 5173
```
Open http://localhost:5173. Three.js, GSAP, Lenis, fonts and the demo photos load from CDNs, so an internet connection is needed. Without the server the bag, sign-in and orders stay in the browser (this is how the static Vercel copy runs).

### Full system: storefront and back office on PostgreSQL
Needs Node.js 20+ and PostgreSQL 14+ (tested on 17).

1. Create the database user and database. Run this once and type your **postgres** password when asked:
   ```
   & "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -f "server\db\create-local-db.sql"
   ```
   `create-local-db.sql` is not committed. It creates the role `vastra` and the database `vastra_villa`; its password matches `DATABASE_URL` in `server/.env`. On another machine, copy `server/.env.example` to `server/.env` and fill it in.
2. Install, create the tables and load the starting data (24 sarees, locations, sample vendors, coupons):
   ```
   cd server
   npm install
   npm run setup
   npm start
   ```
3. Open:
   - Storefront: http://localhost:4000
   - Back office: http://localhost:4000/admin (also installable on a phone)
   - Seller portal: sellers apply from the back-office sign-in page and use the same address once approved.

   The first admin login is `ADMIN_EMAIL` / `ADMIN_INITIAL_PASSWORD`, which `npm run setup` writes into `server/.env`. Change the password under **My account** and turn on two-factor sign-in.

`npm test` is not wired up. The API test suite (`node test/e2e.js http://localhost:4000`) creates test records, so run it against a throwaway database only.

#### Development mode, until provider keys are added to `server/.env`
| Feature | Without keys |
|---|---|
| Customer OTP (SMS) | The code is shown on the sign-in page ("Test mode") |
| Online payment (Razorpay: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`) | The payment is simulated at checkout; no money is taken |
| SMS / WhatsApp / email notifications | Recorded under **Notifications** in the back office with status "logged" instead of being sent |
| Courier (Shiprocket) | AWB numbers and tracking links are entered by hand when shipping an order |

Set `NODE_ENV=production` on a live server. That turns all the test-mode shortcuts above off.

### What the back office covers
Roles and permissions with per-branch access, an IP allow-list, two-factor sign-in and an activity log. Products with barcode/QR labels, and stock across shop, godown, exhibitions and damaged goods, including transfers, adjustments, alerts and an item ledger. Vendors and purchasing: requests, quotes, POs, goods receipts with damaged pieces, bills, payments and returns. POS billing with split payments, gift vouchers and store credit, and thermal receipts or A4 GST invoices. B2B sales with credit limits, quotations and returns. Customers, loyalty and referrals. Coupons, discounts, festival price lists and shipping zones. Orders, shipments and COD. Double-entry accounts (P&L, balance sheet, trial balance, cash book, expenses, bank reconciliation). GST summary, GSTR-1 and purchase GST. Reports, the marketplace (seller approval, commission and settlements) and notifications.

## Pages
| File | What it is |
|---|---|
| `index.html` | Home page. **A** 3D silk-ribbon hero with gold particles; intro statement; **B** shop by category (8 weaves); **C** new arrivals; **D** heritage story ("Every Thread Holds a Story."); **E** shop by occasion; **F** Signature Collection, a scroll-driven 3D installation; **G** best sellers rail; **H** craftsmanship techniques; **I** lookbook; exhibitions and trade enquiries; **J** newsletter and footer |
| `shop.html` | Shop All and every collection. Filters: price, colour, fabric, occasion, saree type, weaving technique, zari, availability. Sorting is included and everything is kept in the URL: `?cat=banarasi`, `?occasion=Wedding`, `?tag=new`, `?zari=Pure%20Zari`, `?q=red`, `?max=10000` |
| `product.html?id=N` | Product page. Gallery views: draped, full saree, pallu close-up, border, fabric texture, and a **3D view**. Also hover zoom, quantity (limited by stock), add to bag, buy now, PIN-code delivery estimate, fabric and blouse details, care notes, and related sarees |
| `wishlist.html` | Saved sarees |
| `cart.html` | Bag with quantities, move to wishlist and summary |
| `checkout.html` | Indian address (+91 mobile, PIN, state/UT, optional GSTIN), standard or express shipping, UPI, card, net banking or COD (₹50,000 cap). Coupons `VILLA10` and `WELCOME500`. Shows an order confirmation |
| `account.html` | Sign-in and registration (front-end demo, with a retailer/trade option), overview, order history, addresses, profile |
| `track.html` | Order tracking timeline. Try the demo order `VV-DEMO-1001` with mobile `9876543210` |

## Structure
- `assets/css/style.css`: the design system (tokens, components, motion, responsive rules at 1240 / 980 / 600 px)
- `assets/js/data.js`: catalogue of 24 sarees, plus categories, occasions, exhibitions and states. **Replace it with the API later.**
- `assets/js/app.js`: the shared shell. Loader, header with image mega menus (transparent over dark sections), smooth scrolling (Lenis), page transitions, bag, wishlist, account and orders store, quick view, search, product cards and scroll reveals
- `assets/js/three-scene.js`: Three.js hero ribbons, Signature Collection installation and product 3D viewer
- `assets/js/saree-art.js`: generated saree artwork for the full, border and 3D views
- `assets/js/home.js`, `shop.js`, `product.js`, `checkout.js`, `pages.js`: page logic

## Images: replace before launch
All photographs are **demo images from Unsplash** (free Unsplash License), hotlinked by ID in `data.js`. Replace them with Vastra Villa's own product photography before going live: the product photos must show the actual saree being sold. For each product, shoot the full saree, pallu, border, fabric close-up and a draped image.

## Placeholders to fill in
- WhatsApp number (`https://wa.me/910000000000` in `app.js`)
- Store address and social media links in the footer (`app.js`)
- Exhibition dates and venues (`data.js`)

## Not built yet
- Native Android/iOS apps. The back office is a responsive web app that installs on a phone from the browser.
- Social (Google/Facebook) sign-in. Customers sign in with a mobile OTP.
- Live SMS, WhatsApp, email, Razorpay and Shiprocket connections. These need the business's own accounts and API keys (see the development-mode table above).
