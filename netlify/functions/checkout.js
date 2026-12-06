// Creates a Stripe Checkout session for the cart.
// Prices are always read from products.json on the server, so nobody can change a price in their browser.
// Needs one setting in Netlify: STRIPE_SECRET_KEY (Site settings → Environment variables).

const data = require("../../site/products.json");

const cents = (n) => Math.round(Number(n) * 100);

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return json(405, { error: "Method not allowed" });

  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return json(500, { error: "Checkout isn't set up yet (missing Stripe key)." });

  let items;
  try {
    items = JSON.parse(event.body || "{}").items;
  } catch {
    return json(400, { error: "Bad request" });
  }
  if (!Array.isArray(items) || items.length === 0 || items.length > 50) return json(400, { error: "Your cart is empty." });

  const store = data.store || {};
  const params = new URLSearchParams();
  let subtotal = 0;
  let i = 0;

  for (const item of items) {
    const p = (data.products || []).find((x) => x.id === item.id);
    const qty = Number(item.qty);
    if (!p) return json(400, { error: "An item in your cart is no longer available. Please refresh the page." });
    if (p.soldOut) return json(400, { error: `Sorry, ${p.brand} ${p.name} just sold out. Please remove it from your cart.` });
    if (!Number.isInteger(qty) || qty < 1 || qty > 20) return json(400, { error: "Please check the quantities in your cart." });

    subtotal += cents(p.price) * qty;
    params.append(`line_items[${i}][quantity]`, String(qty));
    params.append(`line_items[${i}][price_data][currency]`, "usd");
    params.append(`line_items[${i}][price_data][unit_amount]`, String(cents(p.price)));
    params.append(`line_items[${i}][price_data][product_data][name]`, `${p.brand} ${p.name} (${p.size})`);
    params.append(`line_items[${i}][price_data][product_data][metadata][id]`, p.id);
    i++;
  }

  const freeOver = store.freeShippingOver ? cents(store.freeShippingOver) : null;
  const shipAmount = freeOver !== null && subtotal >= freeOver ? 0 : cents(store.shippingRate || 0);

  const site = process.env.URL || `https://${event.headers.host}`;
  params.append("mode", "payment");
  params.append("success_url", `${site}/thank-you.html?order={CHECKOUT_SESSION_ID}`);
  params.append("cancel_url", `${site}/#cart`);
  params.append("shipping_address_collection[allowed_countries][0]", "US");
  params.append("phone_number_collection[enabled]", "true");
  params.append("billing_address_collection", "auto");
  params.append("shipping_options[0][shipping_rate_data][type]", "fixed_amount");
  params.append("shipping_options[0][shipping_rate_data][display_name]", shipAmount === 0 ? "Free shipping" : "Standard shipping");
  params.append("shipping_options[0][shipping_rate_data][fixed_amount][amount]", String(shipAmount));
  params.append("shipping_options[0][shipping_rate_data][fixed_amount][currency]", "usd");
  if (store.collectSalesTax) params.append("automatic_tax[enabled]", "true");

  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });
  const session = await res.json();
  if (!res.ok) {
    console.error("Stripe error:", session.error && session.error.message);
    return json(502, { error: "Checkout is having trouble right now. Please try again in a minute." });
  }
  return json(200, { url: session.url });
};

function json(status, body) {
  return { statusCode: status, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}
