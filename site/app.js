/* Belgusto Imports storefront.
   Prices, stock, photos and checkout come from Shopify (Storefront API).
   Store settings and optional nicer product wording live in products.json. */
{
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = n => '$' + Number(n).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const BRAND_NOTES = {'Balocco':'Fossano, Piemonte','Bauli':'Verona, Veneto','Motta':'Milano, Lombardia','Tre Marie':'Milano, Lombardia'};
const CART_KEY = 'belgusto-cart';
const PENDING_KEY = 'belgusto-checkout';
const KNOWN_BRANDS = ['Balocco','Bauli','Motta','Tre Marie'];

let STORE = {}, SHOP = {}, PRODUCTS = [], cart = {}, LIVE = false;
const state = {brand: 'All', type: 'All', sort: 'featured', inStock: false, guide: null};
const GUIDES = {
  under20: {it: 'Piccoli regali', title: 'Gifts under $20', text: 'Classic panettone and pandoro that make an easy, generous gift for coworkers, neighbors and hosts.', cls: '', test: p => p.price < 20},
  filled: {it: 'Qualcosa di speciale', title: 'Something special', text: 'Pistachio cream, lemon and chocolate: the modern favorites for anyone who has had the classic.', cls: 'red', test: p => /pistachio|chocolate|limon/i.test(p.name)},
  showpiece: {it: 'Per tutta la famiglia', title: 'For a crowd', text: 'Premium Tre Marie and the giant 10 kg panettone for big families, offices, restaurants and events.', cls: 'ink', test: p => p.brand === 'Tre Marie'}
};

/* ---------- Label tile (shown until you add a real photo) ---------- */
function art(p){
  const dark = p.type === 'pandoro';
  return `<div class="lbl${dark ? ' dark' : ''}" aria-hidden="true"><div class="frame">
    <span class="b">${esc(p.brand.toUpperCase())}</span>
    <span class="n">${esc(p.name)}</span>
    <span class="r"></span>
    ${p.type === 'other' ? '' : `<span class="t">${p.type === 'pandoro' ? 'Pandoro' : 'Panettone'}</span>`}
    <span class="s">${esc(p.size)}</span>
    <span class="o">Prodotto in Italia</span>
  </div></div>`;
}
const pic = p => p.image ? `<img class="photo" src="${esc(p.image)}" alt="${esc(p.imageAlt || p.brand + ' ' + p.name)}" loading="lazy" decoding="async">` : art(p);
const fullName = p => `${p.brand} ${p.name}`;

/* ---------- Cart storage ---------- */
function loadCart(){ try { cart = JSON.parse(localStorage.getItem(CART_KEY)) || {}; } catch(e){ cart = {}; } }
function saveCart(){ try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch(e){} }
const byId = id => PRODUCTS.find(p => p.id === id);
function cleanCart(){ for (const id of Object.keys(cart)) { const p = byId(id); if (!p || p.soldOut) delete cart[id]; } }

/* ---------- Shop grid ---------- */
function chips(){
  const brands = ['All', ...new Set(PRODUCTS.map(p => p.brand))];
  $('#brandChips').innerHTML = brands.map(b => `<button class="chip" data-brand="${esc(b)}" aria-pressed="${state.brand===b}">${b==='All'?'All brands':esc(b)}</button>`).join('');
  const types = [['All','Everything'],['panettone','Panettone'],['pandoro','Pandoro']];
  $('#typeChips').innerHTML = types.map(([v,l]) => `<button class="chip" data-type="${v}" aria-pressed="${state.type===v}">${l}</button>`).join('');
  $('#brandCards').innerHTML = brands.slice(1).map(b => { const n = PRODUCTS.filter(p=>p.brand===b).length; return `<button data-goto="${esc(b)}"><b>${esc(b)}</b><span>${esc(BRAND_NOTES[b] || 'Imported from Italy')}</span><em>${n} item${n===1?'':'s'} →</em></button>`; }).join('');
}
function renderGrid(){
  let list = PRODUCTS.map((p,i) => ({...p, i})).filter(p => !p.showpiece)
    .filter(p => state.brand==='All' || p.brand===state.brand)
    .filter(p => state.type==='All' || p.type===state.type)
    .filter(p => !state.inStock || !p.soldOut)
    .filter(p => !state.guide || GUIDES[state.guide].test(p));
  const sorters = {
    featured:(a,b)=> (a.soldOut-b.soldOut) || (!!b.badge - !!a.badge) || a.i-b.i,
    low:(a,b)=> (a.soldOut-b.soldOut) || a.price-b.price,
    high:(a,b)=> (a.soldOut-b.soldOut) || b.price-a.price,
    name:(a,b)=> fullName(a).localeCompare(fullName(b))
  };
  list.sort(sorters[state.sort]);
  const shelf = PRODUCTS.filter(p => !p.showpiece), inStock = shelf.filter(p=>!p.soldOut).length;
  $('#shopSub').textContent = `${inStock} items in stock${shelf.length>inStock ? `, ${shelf.length-inStock} coming back soon` : ''}.`;
  const gc = $('#guideChip');
  if (state.guide){ gc.hidden = false; gc.innerHTML = `Gift guide: ${esc(GUIDES[state.guide].title)} <button data-clear-guide>Clear</button>`; } else gc.hidden = true;
  if (!list.length){ $('#grid').innerHTML = `<div class="empty">Nothing matches those filters. <button class="chip" data-reset>Show everything</button></div>`; return; }
  $('#grid').innerHTML = list.map(p => `
    <article class="card">
      <button class="pic" data-view="${esc(p.id)}" aria-label="View ${esc(fullName(p))}">
        ${pic(p)}
        ${p.soldOut ? '<span class="badge out">Sold out</span>' : p.badge ? `<span class="badge">${esc(p.badge)}</span>` : (p.compareAt>p.price ? '<span class="badge">Sale</span>' : '')}
      </button>
      <div class="body">
        <span class="brand">${esc(p.brand)}</span>
        <h3><a href="#shop" data-view="${esc(p.id)}">${esc(p.name)}</a></h3>
        <div class="row"><span class="size">${esc(p.size)}</span><span class="dots" aria-hidden="true"></span><span class="price">${p.compareAt>p.price ? `<s>${money(p.compareAt)}</s>` : ''}${money(p.price)}</span></div>
        ${p.soldOut ? '<button class="add" disabled>Sold out</button>' : `<button class="add" data-add="${esc(p.id)}">Add to cart <span aria-hidden="true">+</span></button>`}
      </div>
    </article>`).join('');
}

/* ---------- Gift guide ---------- */
function renderGuide(){
  $('#guideGrid').innerHTML = Object.entries(GUIDES).map(([k,g]) => {
    const items = PRODUCTS.filter(p => !p.soldOut && g.test(p));
    if (!items.length) return '';
    const from = Math.min(...items.map(p => p.price));
    const fan = [...items].sort((a,b) => (!!b.image - !!a.image)).slice(0,3).map(p => `<span class="f">${pic(p)}</span>`).join('');
    return `<button class="tag tag-${k}" data-guide="${k}">
      <span class="fan" aria-hidden="true">${fan}</span>
      <span class="tag-it">${esc(g.it)}</span><b>${esc(g.title)}</b><span class="txt">${esc(g.text)}</span>
      <span class="tag-foot"><span>${items.length} gift${items.length>1?'s':''} · from <strong>${money(from)}</strong></span><span class="go">Shop these →</span></span></button>`;
  }).join('');
}

/* ---------- Shop window in the hero ---------- */
let duoMix = 'mix';
const BUNDLE = () => STORE.bundle && STORE.bundle.ids ? STORE.bundle : null;
function duoItems(){
  const B = BUNDLE(); if (!B) return [];
  return B.ids.map(byId).filter(p => p && !p.soldOut);
}
function duoChoice(){
  const [a, b] = BUNDLE().ids.map(byId);
  const ok = p => p && !p.soldOut;
  const opts = [];
  if (ok(a) && ok(b)) opts.push(['mix', '1 of each', `${a.name.split(' ')[0]} + ${b.name}`, {[a.id]:1, [b.id]:1}, [a, b]]);
  if (ok(a)) opts.push(['a', `2 ${a.name.split(' ')[0]}`, `2 × ${a.name}`, {[a.id]:2}, [a, a]]);
  if (ok(b)) opts.push(['b', `2 ${b.name.split(' ')[0]}`, `2 × ${b.name}`, {[b.id]:2}, [b, b]]);
  return opts;
}
function duoCard(k){
  const B = BUNDLE(); if (!B) return '';
  const opts = duoChoice(); if (!opts.length) return '';
  const cur = opts.find(o => o[0] === duoMix) || opts[0]; duoMix = cur[0];
  const [back, front] = cur[4];
  const full = back.price + front.price;
  const deal = money(B.price).replace('.00','');
  return `<article class="f-card f-duo" style="--k:${k}">
      <button class="f-pic duo-pic" data-view="${esc(front.id)}" aria-label="View ${esc(fullName(front))}">
        <img class="d-back" src="${esc(back.image)}" alt="" decoding="async"><img class="d-front" src="${esc(front.image)}" alt="" decoding="async">
        <span class="duo-sticker" aria-hidden="true">${B.qty} for<b>${deal}</b></span>
      </button>
      <span class="f-tag f-tag-g">Bundle · save ${money(full - B.price)}</span>
      <div class="f-body">
        <span class="brand">${esc(back.brand)} · ${esc(back.size)} each</span>
        <h3>${esc(cur[2])}</h3>
        ${opts.length > 1 ? `<div class="duo-opts" role="radiogroup" aria-label="Choose your two cakes">${opts.map(o => `<button role="radio" aria-checked="${o[0] === duoMix}" data-duo="${o[0]}">${esc(o[1])}</button>`).join('')}</div>` : ''}
        <span class="price">${money(B.price)} <s>${money(full)}</s></span>
        <button class="f-add" data-add-duo aria-label="Add the ${esc(B.title || 'bundle')} to cart">+</button>
      </div>
    </article>`;
}
function renderWindow(){
  const el = $('#featGrid'); if (!el) return;
  const B = BUNDLE(); const inDuo = id => B && B.ids.includes(id);
  const pool = PRODUCTS.map((p,i) => ({...p, i})).filter(p => !p.soldOut && p.image && !inDuo(p.id));
  const best = pool.filter(p => /best seller/i.test(p.badge));
  const rest = pool.filter(p => !/best seller/i.test(p.badge) && p.price < 100);
  const duo = duoCard(1);
  const picks = [...best, ...rest].slice(0, duo ? 3 : 4);
  if (!picks.length && !duo){ $('#featured').hidden = true; return; }
  const card = (p, k) => `<article class="f-card" style="--k:${k}">
      <button class="f-pic" data-view="${esc(p.id)}" aria-label="View ${esc(fullName(p))}"><img src="${esc(p.image)}" alt="" decoding="async"></button>
      ${p.badge ? `<span class="f-tag">${esc(p.badge)}</span>` : ''}
      <div class="f-body">
        <span class="brand">${esc(p.brand)}</span>
        <h3><a href="#shop" data-view="${esc(p.id)}">${esc(p.name)}</a></h3>
        <span class="price">${money(p.price)}</span>
        <button class="f-add" data-add="${esc(p.id)}" aria-label="Add ${esc(fullName(p))} to cart">+</button>
      </div>
    </article>`;
  el.innerHTML = duo ? (picks[0] ? card(picks[0], 0) : '') + duo + picks.slice(1).map((p, k) => card(p, k + 2)).join('')
                     : picks.map((p, k) => card(p, k)).join('');
}

/* ---------- The showpiece: one big cake, its own section ---------- */
function renderShowpiece(){
  const sec = $('#showpiece'); const p = PRODUCTS.find(x => x.showpiece);
  if (!sec || !p){ if (sec) sec.hidden = true; return; }
  sec.hidden = false;
  $('#spView').dataset.view = p.id;
  $('#spView').setAttribute('aria-label', `View ${fullName(p)}`);
  $('#spImg').innerHTML = pic(p);
  $('#spName').textContent = fullName(p);
  $('#spDesc').textContent = p.description;
  const m = (p.size || '').match(/([\d.]+)\s*kg.*?([\d.]+)\s*lb/i);
  $('#spWeight').innerHTML = m ? `${m[1]} kg<small>${m[2]} lb</small>` : esc(p.size);
  $('#spPrice').innerHTML = (p.compareAt ? `<s>${money(p.compareAt)}</s> ` : '') + money(p.price);
  const btn = $('#spAdd');
  if (p.soldOut){ btn.disabled = true; btn.textContent = 'Sold out'; delete btn.dataset.add; }
  else { btn.disabled = false; btn.dataset.add = p.id; btn.textContent = 'Add to cart'; }
}

/* ---------- Quick view ---------- */
function openView(id){
  const p = byId(id); if (!p) return;
  const dlg = $('#qv');
  dlg.innerHTML = `<div class="qv">
    <div class="pic">${pic(p)}</div>
    <div class="info">
      <button class="x" data-close aria-label="Close">&times;</button>
      <span class="brand">${[esc(p.brand), p.type==='pandoro'?'Pandoro':p.type==='panettone'?'Panettone':'', esc(BRAND_NOTES[p.brand] || 'Italia')].filter((x,i,a)=>x && a.indexOf(x)===i).join(' · ')}</span>
      <h2>${esc(p.name)}</h2>
      <span class="size">${esc(p.size)}</span>
      <div class="price">${money(p.price)}${p.compareAt>p.price ? `<s>${money(p.compareAt)}</s>` : ''}</div>
      <p>${esc(p.description)}</p>
      ${p.soldOut ? '<p class="muted"><b>Sold out.</b> Message us below and we\'ll let you know when it\'s back.</p>' : `
      <div class="buy">
        <label class="sr" for="qvQty">Quantity</label>
        <select id="qvQty">${Array.from({length:10},(_,i)=>`<option>${i+1}</option>`).join('')}</select>
        <button class="btn btn-wine" data-add="${esc(p.id)}" data-from-view>Add to cart</button>
      </div>`}
    </div></div>`;
  if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open','');
}
function closeView(){ const d = $('#qv'); if (d.close) d.close(); else d.removeAttribute('open'); }

/* ---------- Cart drawer ---------- */
function totals(){
  const sub = Object.entries(cart).reduce((s,[id,q]) => s + (byId(id)?.price||0)*q, 0);
  // Bundle: once the cart holds enough bundle cakes, each one is priced at bundle price / qty.
  let duoOff = 0; const B = BUNDLE();
  if (B){
    const units = B.ids.reduce((n, id) => n + (cart[id] || 0), 0);
    if (units >= B.qty) duoOff = B.ids.reduce((m, id) => m + (cart[id] || 0) * Math.max(0, (byId(id)?.price || 0) - B.price / B.qty), 0);
  }
  const D = STORE.orderDiscount; const after = sub - duoOff;
  const pctOff = D && after >= D.minSubtotal ? Math.round(after * D.percent) / 100 : 0;
  return {sub, duoOff, pctOff, total: after - pctOff, free: STORE.freeShippingOver || 0};
}
function renderCart(){
  const count = Object.values(cart).reduce((a,b)=>a+b,0);
  $('#cartCount').textContent = count;
  const {sub, duoOff, pctOff, total, free} = totals();
  const D = STORE.orderDiscount;
  const ids = Object.keys(cart);
  $('#lines').innerHTML = ids.length ? ids.map(id => { const p = byId(id); return `
    <div class="line">
      <div class="thumb">${pic(p)}</div>
      <div><b>${esc(fullName(p))}</b><small>${esc(p.size)} · ${money(p.price)}</small>
        <div class="qty"><button data-dec="${esc(id)}" aria-label="One less">−</button><span>${cart[id]}</span><button data-inc="${esc(id)}" aria-label="One more">+</button></div></div>
      <div><div class="lp">${money(p.price*cart[id])}</div><button class="rm" data-rm="${esc(id)}">Remove</button></div>
    </div>`; }).join('') : `<div class="empty" style="margin-top:20px">Your cart is empty.<br><br><a class="btn btn-wine" href="#shop" data-close-cart>Start shopping</a></div>`;
  const meter = [];
  if (D && sub - duoOff < D.minSubtotal) meter.push(sub === 0 ? `Take ${D.percent}% off orders of ${money(D.minSubtotal).replace('.00','')} or more.` : `Add <b>${money(D.minSubtotal - (sub - duoOff))}</b> more to get ${D.percent}% off your order.`);
  else if (D) meter.push(`<b class="it-r">${D.percent}% off unlocked!</b> It comes off at checkout.`);
  if (free){
    const left = Math.max(0, free - sub);
    meter.push(sub === 0 ? `Free shipping on orders over ${money(free).replace('.00','')}.` : left > 0 ? `You're <b>${money(left)}</b> away from free shipping.` : `<b class="it-g">Spedizione gratuita!</b> Your order ships free.`);
    meter.push(`<div class="bar"><i style="width:${Math.min(100, sub/free*100)}%"></i></div>`);
  }
  $('#shipMeter').innerHTML = meter.join('<br>').replace('<br><div', '<div');
  $('#shipMeter').style.display = meter.length ? '' : 'none';
  $('#subtotal').textContent = money(sub);
  $('#bundleRow').hidden = !duoOff; $('#bundleOff').textContent = '−' + money(duoOff);
  $('#pctRow').hidden = !pctOff; $('#pctOff').textContent = '−' + money(pctOff);
  $('#checkout').textContent = duoOff || pctOff ? `Checkout · ${money(total)}` : 'Checkout';
  $('#shipping').textContent = sub === 0 ? '—' : (free && sub >= free) ? 'Free' : 'At checkout';
  $('#checkout').disabled = !ids.length;
}
function add(id, qty = 1){
  const p = byId(id); if (!p || p.soldOut) return;
  cart[id] = Math.min(20, (cart[id]||0) + qty);
  saveCart(); renderCart(); toast(`Aggiunto! ${fullName(p)} is in your cart`);
  const cc = $('#cartCount'); cc.classList.remove('bump'); void cc.offsetWidth; cc.classList.add('bump');
}
function addDuo(){
  const B = BUNDLE(); const opt = duoChoice().find(o => o[0] === duoMix); if (!B || !opt) return;
  for (const [id, q] of Object.entries(opt[3])) cart[id] = Math.min(20, (cart[id] || 0) + q);
  saveCart(); renderCart(); toast(`Aggiunto! ${B.title || 'Bundle'} is in your cart`);
  const cc = $('#cartCount'); cc.classList.remove('bump'); void cc.offsetWidth; cc.classList.add('bump');
}
function setOpen(on){
  $('#drawer').classList.toggle('on', on); $('#scrim').classList.toggle('on', on);
  $('#drawer').setAttribute('aria-hidden', String(!on));
  if (on) $('#closeCart').focus();
}
let toastT;
function toast(msg){ const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(()=>t.classList.remove('on'), 2200); }

/* ---------- Shopify Storefront API ---------- */
async function shopify(query, variables = {}){
  if (!SHOP.domain || !SHOP.storefrontToken) throw new Error('not-configured');
  const r = await fetch(`https://${SHOP.domain}/api/${SHOP.apiVersion || '2026-10'}/graphql.json`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json', 'X-Shopify-Storefront-Access-Token': SHOP.storefrontToken},
    body: JSON.stringify({query, variables})
  });
  const j = await r.json();
  if (!r.ok || j.errors) throw new Error((j.errors && j.errors[0] && j.errors[0].message) || 'Shopify error');
  return j.data;
}
const PRODUCTS_QUERY = `query Products($cursor: String) {
  products(first: 100, after: $cursor, sortKey: BEST_SELLING) {
    pageInfo { hasNextPage endCursor }
    nodes {
      handle title vendor description tags availableForSale
      featuredImage { url(transform: {maxWidth: 900, maxHeight: 1100}) altText }
      variants(first: 1) { nodes { id availableForSale price { amount } compareAtPrice { amount } } }
    }
  }
}`;
async function loadShopifyProducts(){
  const all = []; let cursor = null;
  do {
    const d = await shopify(PRODUCTS_QUERY, {cursor});
    all.push(...d.products.nodes);
    cursor = d.products.pageInfo.hasNextPage ? d.products.pageInfo.endCursor : null;
  } while (cursor);
  return all;
}
// Turn a Shopify title like "Bauli Pandoro Limonce 24.9oz - Best Seller!!!" into brand / name / size / type.
function tidy(sp){
  const title = sp.title.replace(/\s*-\s*best seller!*/i, '').replace(/!+$/,'').trim();
  const brand = KNOWN_BRANDS.find(b => title.toLowerCase().startsWith(b.toLowerCase())) || (sp.vendor && !/belgusto/i.test(sp.vendor) ? sp.vendor : 'Italia');
  const sizeRe = /(\d+(?:\.\d+)?\s?(?:kg|g|oz|lbs?))(?:\s*[-\/]\s*\d+(?:\.\d+)?\s?(?:lbs?|oz|kg|g))?/i;
  const m = title.match(sizeRe);
  let name = title.replace(new RegExp('^' + brand, 'i'), '').replace(sizeRe, '').replace(/\s{2,}/g, ' ').replace(/^[\s\-–]+|[\s\-–]+$/g, '');
  return {brand, name: name || title, size: m ? m[0] : '', type: /pandor/i.test(title) ? 'pandoro' : /panettone/i.test(title) ? 'panettone' : 'other',
          badge: /best\s*seller/i.test(sp.title + ' ' + (sp.tags || []).join(' ')) ? 'Best seller' : ''};
}
// Shopify supplies price, stock, photo and checkout id; products.json may override the wording.
function mergeProducts(shopProducts, local){
  const byHandle = Object.fromEntries(local.map(p => [p.id, p]));
  const order = local.map(p => p.id);
  return shopProducts.map(sp => {
    const v = sp.variants.nodes[0]; if (!v) return null;
    const o = byHandle[sp.handle] || {}; if (o.hidden) return null;
    const auto = tidy(sp);
    const price = Number(v.price.amount), cmp = v.compareAtPrice ? Number(v.compareAtPrice.amount) : null;
    return {
      id: sp.handle, variantId: v.id,
      brand: o.brand || auto.brand, name: o.name || auto.name, size: o.size || auto.size, type: o.type || auto.type,
      badge: o.badge !== undefined && o.badge !== '' ? o.badge : auto.badge,
      showpiece: !!o.showpiece,
      description: o.description || sp.description || '',
      price, compareAt: cmp && cmp > price ? cmp : null,
      soldOut: !(sp.availableForSale && v.availableForSale),
      image: sp.featuredImage ? sp.featuredImage.url : '', imageAlt: sp.featuredImage ? sp.featuredImage.altText : ''
    };
  }).filter(Boolean).sort((a,b) => {
    const ia = order.indexOf(a.id), ib = order.indexOf(b.id);
    return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
  });
}
// If a checkout was finished, Shopify no longer returns that cart, so empty ours.
async function checkPendingCheckout(){
  let pending; try { pending = localStorage.getItem(PENDING_KEY); } catch(e){}
  if (!pending) return;
  try {
    const d = await shopify(`query($id: ID!){ cart(id: $id){ id } }`, {id: pending});
    if (!d.cart){ cart = {}; saveCart(); try { localStorage.removeItem(PENDING_KEY); } catch(e){} renderCart(); }
  } catch(e){}
}

/* ---------- Checkout (Shopify) ---------- */
async function checkout(){
  const btn = $('#checkout'), note = $('#checkoutNote');
  btn.disabled = true; btn.textContent = 'Opening secure checkout…'; note.className = 'note'; note.textContent = '';
  try {
    if (!LIVE) throw new Error('offline');
    const lines = Object.entries(cart).map(([id, qty]) => ({merchandiseId: byId(id).variantId, quantity: qty}));
    const d = await shopify(`mutation($lines: [CartLineInput!]!){
      cartCreate(input: {lines: $lines}){ cart { id checkoutUrl } userErrors { message } }
    }`, {lines});
    const res = d.cartCreate;
    if (res.userErrors && res.userErrors.length) throw new Error(res.userErrors[0].message);
    try { localStorage.setItem(PENDING_KEY, res.cart.id); } catch(e){}
    window.location.href = res.cart.checkoutUrl; return;
  } catch(e){
    note.className = 'note err';
    note.textContent = e.message === 'offline' || e.message === 'not-configured' || /fetch|network/i.test(e.message)
      ? 'Checkout isn\'t available right now. Please try again in a moment.'
      : `Checkout problem: ${e.message}`;
  }
  btn.disabled = false; renderCart();
}

/* ---------- Forms (Netlify Forms) ---------- */
async function sendForm(form){
  const note = form.querySelector('.form-note'); const btn = form.querySelector('button[type=submit]');
  btn.disabled = true; note.textContent = 'Sending…';
  try {
    const r = await fetch('/', {method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'}, body: new URLSearchParams(new FormData(form)).toString()});
    if (!r.ok) throw new Error();
    form.reset();
    note.textContent = form.name === 'newsletter' ? 'Benvenuto! You\'re on the list.' : 'Grazie! We got your message and will reply soon.';
  } catch(e){
    const live = /netlify\.app$|belgustoimports\.com$/.test(location.hostname);
    note.textContent = live ? 'Sorry, that didn\'t go through. Please try again in a moment.' : 'Preview only: this form starts working once the site is live.';
  }
  btn.disabled = false;
}

/* ---------- Store settings ---------- */
function applyStore(){
  const free = STORE.freeShippingOver;
  if (STORE.announcement) $('#announce').textContent = STORE.announcement; else $('#announce').remove();
  if (free) $('#perkShipSub').textContent = `On orders over ${money(free).replace('.00','')}`; else { $('#perkShip').textContent = 'Fast shipping'; $('#perkShipSub').textContent = 'Anywhere in the US'; }
  if (STORE.heroImage){ const h = $('#hero'); h.classList.add('has-img'); h.style.setProperty('--hero-img', `url("${encodeURI(STORE.heroImage)}")`); }
  $('#brandStrip').innerHTML = [...new Set(PRODUCTS.map(p => p.brand))].map(b => `<li>${esc(b)}</li>`).join('');
  $('#faqShip').textContent = (free ? `Shipping is free on orders over ${money(free).replace('.00','')}. ` : '') +
    'Otherwise, shipping is calculated at checkout based on your address, so you only pay for the distance your order travels.';
  const direct = [];
  if (STORE.email) direct.push(`Email: <a href="mailto:${esc(STORE.email)}">${esc(STORE.email)}</a>`);
  if (STORE.phone) direct.push(`Phone: <a href="tel:${esc(STORE.phone.replace(/[^\d+]/g,''))}">${esc(STORE.phone)}</a>`);
  $('#contactDirect').innerHTML = direct.join('<br>');
  const soc = [];
  if (STORE.instagram) soc.push(`<a href="${esc(STORE.instagram)}">Instagram</a>`);
  if (STORE.tiktok) soc.push(`<a href="${esc(STORE.tiktok)}">TikTok</a>`);
  $('#socials').innerHTML = soc.join('');
  $('#year').textContent = new Date().getFullYear();
  const D = STORE.orderDiscount;
  if (D) $('#pctRow span').textContent = `${D.percent}% holiday discount`;
  // Holiday cutoff: count down to the date, then hide the promise once it has passed.
  const cut = STORE.holidayCutoff ? new Date(STORE.holidayCutoff + 'T23:59:59') : null;
  if (cut && Date.now() <= cut){
    const nice = cut.toLocaleDateString('en-US', {month:'short', day:'numeric'});
    const days = Math.floor((new Date(STORE.holidayCutoff + 'T00:00:00') - new Date(new Date().toDateString())) / 864e5);
    $('#cutoff b').textContent = `Order by ${nice}`;
    $('#cutoffLeft').textContent = days > 1 ? `${days} days left` : days === 1 ? '1 day left' : 'Last day today';
    $('#faqCutoff').textContent = `For Christmas, order by ${cut.toLocaleDateString('en-US', {month:'long', day:'numeric'})} for our holiday delivery guarantee.`;
  } else { $('#cutoff').remove(); $('#faqCutoff').remove(); }
  if (STORE.holidayMode !== false){
    document.body.classList.add('holiday');
    $('#gifts').hidden = false;
    $('#heroEyebrow').innerHTML = D ? `<b>${D.percent}% off</b> orders of ${money(D.minSubtotal).replace('.00','')}+ · Buon Natale` : 'Buon Natale · Imported from Italy';
  }
}

/* ---------- Events ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('button, a'); if (!t) return;
  if (t.dataset.brand){ state.brand = t.dataset.brand; chips(); renderGrid(); }
  else if (t.dataset.type){ state.type = t.dataset.type; chips(); renderGrid(); }
  else if (t.dataset.goto){ state.brand = t.dataset.goto; state.type = 'All'; chips(); renderGrid(); $('#shop').scrollIntoView(); }
  else if (t.hasAttribute('data-reset')){ Object.assign(state, {brand:'All', type:'All', inStock:false, guide:null}); $('#inStock').checked = false; chips(); renderGrid(); }
  else if (t.dataset.pick){ Object.assign(state, {type: t.dataset.pick, brand:'All', guide:null}); chips(); renderGrid(); $('#shop').scrollIntoView(); }
  else if (t.dataset.guide){ Object.assign(state, {guide: t.dataset.guide, brand:'All', type:'All'}); chips(); renderGrid(); $('#shop').scrollIntoView(); }
  else if (t.hasAttribute('data-clear-guide')){ state.guide = null; renderGrid(); }
  else if (t.dataset.duo){ duoMix = t.dataset.duo; renderWindow(); $(`[data-duo="${duoMix}"]`)?.focus(); }
  else if (t.hasAttribute('data-add-duo')){ addDuo(); }
  else if (t.dataset.view){ e.preventDefault(); openView(t.dataset.view); }
  else if (t.dataset.add){ const q = t.hasAttribute('data-from-view') ? +$('#qvQty').value : 1; add(t.dataset.add, q); if (t.hasAttribute('data-from-view')){ closeView(); setOpen(true); } }
  else if (t.dataset.inc){ cart[t.dataset.inc] = Math.min(20, cart[t.dataset.inc]+1); saveCart(); renderCart(); }
  else if (t.dataset.dec){ cart[t.dataset.dec]--; if (cart[t.dataset.dec] < 1) delete cart[t.dataset.dec]; saveCart(); renderCart(); }
  else if (t.dataset.rm){ delete cart[t.dataset.rm]; saveCart(); renderCart(); }
  else if (t.hasAttribute('data-close')) closeView();
  else if (t.hasAttribute('data-close-cart')) setOpen(false);
});
$('#openCart').addEventListener('click', () => setOpen(true));
$('#closeCart').addEventListener('click', () => setOpen(false));
$('#scrim').addEventListener('click', () => setOpen(false));
$('#checkout').addEventListener('click', checkout);
$('#sort').addEventListener('change', e => { state.sort = e.target.value; renderGrid(); });
$('#inStock').addEventListener('change', e => { state.inStock = e.target.checked; renderGrid(); });
$('#qv').addEventListener('click', e => { if (e.target.id === 'qv') closeView(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') setOpen(false); });
for (const f of [$('#contactForm'), $('#newsForm')]) f.addEventListener('submit', e => { e.preventDefault(); sendForm(f); });

/* ---------- Header: clear over the hero, solid once you scroll ---------- */
(function header(){
  const hdr = $('#hdr'), btn = $('#menuBtn'), menu = $('#siteMenu');
  const onScroll = () => hdr.classList.toggle('scrolled', scrollY > 40);
  addEventListener('scroll', onScroll, {passive: true}); onScroll();
  const setMenu = open => {
    menu.classList.toggle('on', open); hdr.classList.toggle('menu-open', open);
    btn.setAttribute('aria-expanded', String(open)); btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    menu.setAttribute('aria-hidden', String(!open)); document.body.style.overflow = open ? 'hidden' : '';
  };
  btn.addEventListener('click', () => setMenu(!menu.classList.contains('on')));
  menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('on')) { setMenu(false); btn.focus(); } });
})();

/* ---------- Snow over the hero ---------- */
(function snow(){
  const hero = $('#hero'); if (!hero) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let wind = 0, windTarget = 0, on = true, raf = 0;
  hero.addEventListener('pointermove', e => { const r = hero.getBoundingClientRect(); windTarget = ((e.clientX - r.left) / r.width - .5) * 1.6; });
  hero.addEventListener('pointerleave', () => { windTarget = 0; });
  // layers: [share of flakes, min radius, max radius, speed, alpha, blur]
  const fields = [
    {c: $('#snow'), layers: [[.55, .6, 1.4, .35, .45, 0], [.45, 1.4, 2.6, .7, .75, 0]], density: 3800},
    {c: $('#snowFront'), layers: [[1, 2.6, 4.4, 1.25, .9, 6]], density: 26000}
  ].filter(f => f.c && f.c.getContext);
  for (const f of fields) f.ctx = f.c.getContext('2d');
  function make(f, L, top){
    const [, r0, r1, sp, a, blur] = L;
    return {x: Math.random()*f.w, y: top ? -8 : Math.random()*f.h, r: r0 + Math.random()*(r1-r0), s: sp*(.7 + Math.random()*.6), d: Math.random()*6.3, a, blur, L};
  }
  function size(){
    const dpr = Math.min(2, devicePixelRatio || 1);
    for (const f of fields){
      f.w = f.c.clientWidth; f.h = f.c.clientHeight; f.c.width = f.w*dpr; f.c.height = f.h*dpr; f.ctx.setTransform(dpr,0,0,dpr,0,0);
      const n = Math.min(320, Math.round(f.w*f.h/f.density));
      f.flakes = f.layers.flatMap(L => Array.from({length: Math.round(n*L[0])}, () => make(f, L, false)));
    }
  }
  function draw(){
    wind += (windTarget - wind) * .03;
    for (const f of fields){
      const ctx = f.ctx; ctx.clearRect(0,0,f.w,f.h); ctx.fillStyle = '#fff';
      for (const k of f.flakes){
        k.y += k.s; k.d += .012; k.x += Math.sin(k.d)*.45 + wind*k.s;
        if (k.y > f.h + 8) Object.assign(k, make(f, k.L, true));
        if (k.x > f.w + 8) k.x = -8; else if (k.x < -8) k.x = f.w + 8;
        ctx.globalAlpha = k.a; ctx.shadowBlur = k.blur; ctx.shadowColor = '#fff';
        ctx.beginPath(); ctx.arc(k.x, k.y, k.r, 0, 6.283); ctx.fill();
      }
    }
  }
  function loop(){ draw(); raf = on && !still.matches ? requestAnimationFrame(loop) : 0; }
  size(); draw();
  addEventListener('resize', () => { size(); draw(); });
  new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on && !raf && !still.matches) loop(); }).observe(hero);
  still.addEventListener?.('change', () => { if (!still.matches && !raf) loop(); });
})();

/* ---------- Start ---------- */
(async () => {
  let data;
  try { data = await (await fetch('products.json', {cache:'no-cache'})).json(); }
  catch(e){ $('#grid').innerHTML = '<div class="empty">Products couldn\'t load. Please refresh the page.</div>'; return; }
  STORE = data.store || {}; SHOP = data.shopify || {};
  const local = data.products || [];
  try {
    PRODUCTS = mergeProducts(await loadShopifyProducts(), local);
    LIVE = true;
  } catch(e){
    // Shopify unreachable (or this is a preview): show the backup list from products.json; checkout stays off.
    console.warn('Shopify products not loaded:', e.message);
    PRODUCTS = local.filter(p => !p.hidden);
  }
  applyStore(); loadCart(); cleanCart(); saveCart(); chips(); renderGuide(); renderWindow(); renderShowpiece(); renderGrid(); renderCart();
  if (LIVE) checkPendingCheckout();
  if (location.hash === '#cart') setOpen(true);
})();
}
