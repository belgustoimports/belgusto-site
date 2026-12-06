# Belgusto Imports website: how-to guide

This folder is your whole website. Keep a copy of it somewhere safe (or on GitHub, see step 2).

```
site/                  ← the website itself
  index.html             homepage, shop, about, FAQ, contact
  products.json          ★ YOUR PRODUCTS AND STORE SETTINGS — the only file you normally edit
  images/                put product photos here
  thank-you.html         page customers see after paying
  privacy.html           privacy policy (review the wording)
  styles.css, app.js     design and shop logic (leave these alone)
netlify/functions/
  checkout.js            connects the cart to Stripe (leave alone)
netlify.toml             hosting settings (leave alone)
```

---

## 1. Before going live: fill in your details

Open `site/products.json` in any text editor (Notepad, TextEdit, or right on GitHub). At the top:

```json
"store": {
  "name": "Belgusto Imports",
  "email": "",                 ← your contact email, e.g. "orders@belgustoimports.com"
  "phone": "",                 ← optional
  "instagram": "",             ← full link, e.g. "https://instagram.com/belgustoimports"
  "tiktok": "",                ← full link, or leave empty to hide
  "freeShippingOver": 100,     ← free shipping threshold in dollars
  "shippingRate": 9.99,        ← ⚠ flat shipping for smaller orders — SET YOUR REAL RATE
  "collectSalesTax": false,    ← set to true after turning on Stripe Tax (see step 4)
  "announcement": "Buon Natale · Complimentary shipping on orders over $100",  ← the bar at the very top
  "heroImage": "",             ← optional big photo behind the homepage headline, e.g. "images/hero.jpg"
  "holidayMode": true          ← Christmas look + gift guide. Set to false after the holidays
}
```

Also read through every product description and fix anything that isn't right for your products.

**Rules for editing this file** (it's strict about punctuation):
- Text goes inside "double quotes". Numbers and true/false do not.
- Every line inside a product ends with a comma, except the last one before `}`.
- Products are separated by `},` and the last product ends with just `}`.
- If the shop shows "Products couldn't load," there's a typo. Paste the file into https://jsonlint.com to find it.

## 2. Editing products

Each product looks like this:

```json
{
  "id": "bauli-pandoro-limonce-24oz",   ← unique name, lowercase with dashes, never change once live
  "brand": "Bauli",
  "name": "Pandoro Limoncè",
  "type": "pandoro",                    ← "panettone" or "pandoro" (picks the filter + drawing)
  "size": "24.9 oz",
  "price": 18.99,
  "compareAt": null,                    ← a higher "was" price to show a sale, e.g. 22.99, or null
  "soldOut": false,                     ← true = shows "Sold out", can't be bought
  "badge": "Best seller",               ← small label on the photo, or "" for none
  "image": "",                          ← e.g. "images/bauli-limonce.jpg" (otherwise a drawing shows)
  "description": "..."
}
```

- **Mark sold out / back in stock:** flip `soldOut` between `true` and `false`.
- **Change a price:** edit `price`. Checkout always charges the price in this file.
- **Add a product:** copy a whole `{ ... }` block, paste it after another one (add a comma between), and give it a new `id`.
- **Add a photo:** put a square JPG or WebP (about 1000×1000 px, under 300 KB) in `site/images/`, then set `"image": "images/your-file.jpg"`. Keep photos small. Huge photos are what made the old site slow.

## 3. Putting the site online (Netlify)

**Easiest way to edit later: GitHub + Netlify**
1. Make a free account at github.com and create a new repository called `belgusto-site`.
2. Click "uploading an existing file" and drag in everything from this folder (including the `site` and `netlify` folders and `netlify.toml`).
3. Make a free account at netlify.com → "Add new site" → "Import an existing project" → pick GitHub → choose `belgusto-site`. Leave the build settings as they are and click Deploy.
4. From now on, any change you save on GitHub (even from your phone, by opening `site/products.json` and clicking the pencil icon) goes live in about a minute.

## 4. Turning on payments (Stripe)

1. Make an account at stripe.com and complete the business verification so you can receive payouts.
2. In Stripe: Developers → API keys → copy the **Secret key** (starts with `sk_live_`). Never share it or paste it in the website files.
3. In Netlify: Site configuration → Environment variables → Add a variable:
   - Key: `STRIPE_SECRET_KEY`
   - Value: your secret key
   Then go to Deploys → "Trigger deploy" so it takes effect.
4. **Test first:** use your Stripe *test* key (`sk_test_...`) and test card `4242 4242 4242 4242` (any future date, any CVC). Once a test order works, swap in the live key and redeploy.
5. **Order emails:** in Stripe, go to Settings → Notifications and turn on emails for successful payments. Under Settings → Customer emails, turn on receipts for customers.
6. **Sales tax (optional):** turn on Stripe Tax in your Stripe dashboard, then set `"collectSalesTax": true` in `products.json`. Check with your accountant about what you need to collect.
7. **Apple Pay / Google Pay:** in Stripe, go to Settings → Payment methods and turn them on.

Each order appears in Stripe under Payments with the items, the customer's address and their phone number. Pack and ship as usual.

## 5. Contact form and email signups

These use Netlify Forms and work automatically once the site is on Netlify. Find submissions under your site → Forms. To get an email for each one: Forms → Form notifications → Add notification → Email.

## 6. Switching belgustoimports.com from Shopify

Do this last, once checkout has been tested.
1. In Netlify: Domain management → Add a domain → `belgustoimports.com`. Netlify will show you the DNS records to use.
2. Find where the domain is registered. If you bought it through Shopify, it's in Shopify admin → Settings → Domains. You can manage DNS there, or transfer the domain to a registrar.
3. Update the DNS records to the ones Netlify gave you. It can take up to a day to switch over. Netlify adds the free HTTPS certificate automatically.
4. Once the new site is working on your domain, cancel your Shopify plan. Don't cancel it before you've moved or transferred the domain if Shopify is where you bought it.

## Need changes?

Bring this folder (or your latest `products.json`) to Claude and describe what you want: new sections, seasonal banners, new products, design changes.
