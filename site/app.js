/* Belgusto Imports storefront.
   Products and store settings live in products.json — edit that file, not this one. */
{
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = n => '$' + Number(n).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const BRAND_NOTES = {'Balocco':'Fossano, Piemonte','Bauli':'Verona, Veneto','Motta':'Milano, Lombardia','Tre Marie':'Milano, Lombardia'};
const CART_KEY = 'belgusto-cart';

let STORE = {}, PRODUCTS = [], cart = {};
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
    <span class="t">${p.type === 'pandoro' ? 'Pandoro' : 'Panettone'}</span>
    <span class="s">${esc(p.size)}</span>
    <span class="o">Prodotto in Italia</span>
  </div></div>`;
}
const pic = p => p.image ? `<img src="${esc(p.image)}" alt="${esc(p.brand + ' ' + p.name)}" loading="lazy" decoding="async" width="600" height="600">` : art(p);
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
  $('#brandCards').innerHTML = brands.slice(1).map(b => `<button data-goto="${esc(b)}"><b>${esc(b)}</b><span>${esc(BRAND_NOTES[b] || 'Imported from Italy')} · ${PRODUCTS.filter(p=>p.brand===b).length} items</span></button>`).join('');
}
function renderGrid(){
  let list = PRODUCTS.map((p,i) => ({...p, i}))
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
  const inStock = PRODUCTS.filter(p=>!p.soldOut).length;
  $('#shopSub').textContent = `${inStock} items in stock${PRODUCTS.length>inStock ? `, ${PRODUCTS.length-inStock} coming back soon` : ''}.`;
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
        <span class="size">${esc(p.size)}</span>
        <div class="price">${money(p.price)}${p.compareAt>p.price ? `<s>${money(p.compareAt)}</s>` : ''}</div>
        ${p.soldOut ? '<button class="btn btn-ghost" disabled>Sold out</button>' : `<button class="btn btn-wine" data-add="${esc(p.id)}">Add to cart</button>`}
      </div>
    </article>`).join('');
}

/* ---------- Gift guide ---------- */
function renderGuide(){
  $('#guideGrid').innerHTML = Object.entries(GUIDES).map(([k,g]) => {
    const items = PRODUCTS.filter(p => !p.soldOut && g.test(p));
    if (!items.length) return '';
    const from = Math.min(...items.map(p => p.price));
    return `<button class="gift ${g.cls}" data-guide="${k}"><span class="gift-it">${esc(g.it)}</span><b>${esc(g.title)}</b><p>${esc(g.text)}</p>
      <span class="meta"><span>${items.length} gift${items.length>1?'s':''} · from ${money(from)}</span><span>Shop these →</span></span></button>`;
  }).join('');
}

/* ---------- Quick view ---------- */
function openView(id){
  const p = byId(id); if (!p) return;
  const dlg = $('#qv');
  dlg.innerHTML = `<div class="qv">
    <div class="pic">${pic(p)}</div>
    <div class="info">
      <button class="x" data-close aria-label="Close">&times;</button>
      <span class="brand">${esc(p.brand)} · ${p.type==='pandoro'?'Pandoro':'Panettone'} · ${esc(BRAND_NOTES[p.brand] || 'Italia')}</span>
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
  const free = STORE.freeShippingOver || 0;
  const ship = sub === 0 ? 0 : (free && sub >= free ? 0 : (STORE.shippingRate || 0));
  return {sub, ship, total: sub + ship, free};
}
function renderCart(){
  const count = Object.values(cart).reduce((a,b)=>a+b,0);
  $('#cartCount').textContent = count;
  const {sub, ship, total, free} = totals();
  const ids = Object.keys(cart);
  $('#lines').innerHTML = ids.length ? ids.map(id => { const p = byId(id); return `
    <div class="line">
      <div class="thumb">${pic(p)}</div>
      <div><b>${esc(fullName(p))}</b><small>${esc(p.size)} · ${money(p.price)}</small>
        <div class="qty"><button data-dec="${esc(id)}" aria-label="One less">−</button><span>${cart[id]}</span><button data-inc="${esc(id)}" aria-label="One more">+</button></div></div>
      <div><div class="lp">${money(p.price*cart[id])}</div><button class="rm" data-rm="${esc(id)}">Remove</button></div>
    </div>`; }).join('') : `<div class="empty" style="margin-top:20px">Your cart is empty.<br><br><a class="btn btn-wine" href="#shop" data-close-cart>Start shopping</a></div>`;
  if (free){
    const left = Math.max(0, free - sub);
    $('#shipMeter').innerHTML = (sub === 0 ? `Free shipping on orders over ${money(free)}.` : left > 0 ? `You're <b>${money(left)}</b> away from free shipping.` : `<b class="it-g">Spedizione gratuita!</b> Your order ships free.`) +
      `<div class="bar"><i style="width:${Math.min(100, sub/free*100)}%"></i></div>`;
  } else $('#shipMeter').style.display = 'none';
  $('#subtotal').textContent = money(sub);
  $('#shipping').textContent = sub === 0 ? '—' : ship === 0 ? 'Free' : money(ship);
  $('#total').textContent = money(total);
  $('#checkout').disabled = !ids.length;
}
function add(id, qty = 1){
  const p = byId(id); if (!p || p.soldOut) return;
  cart[id] = Math.min(20, (cart[id]||0) + qty);
  saveCart(); renderCart(); toast(`Aggiunto! ${fullName(p)} is in your cart`);
}
function setOpen(on){
  $('#drawer').classList.toggle('on', on); $('#scrim').classList.toggle('on', on);
  $('#drawer').setAttribute('aria-hidden', String(!on));
  if (on) $('#closeCart').focus();
}
let toastT;
function toast(msg){ const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(()=>t.classList.remove('on'), 2200); }

/* ---------- Checkout (Stripe via Netlify function) ---------- */
async function checkout(){
  const btn = $('#checkout'), note = $('#checkoutNote');
  btn.disabled = true; btn.textContent = 'Opening secure checkout…'; note.className = 'note'; note.textContent = '';
  try {
    const r = await fetch('/.netlify/functions/checkout', {method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({items: Object.entries(cart).map(([id,qty]) => ({id, qty}))})});
    const data = await r.json().catch(() => ({}));
    if (r.ok && data.url) { window.location.href = data.url; return; }
    throw new Error(data.error || 'not-connected');
  } catch(e){
    note.className = 'note err';
    note.textContent = e.message && e.message !== 'not-connected' && !/fetch|JSON|network/i.test(e.message)
      ? e.message
      : 'Checkout isn\'t connected yet. It turns on once the site is live on Netlify with your Stripe key.';
  }
  btn.disabled = false; btn.textContent = 'Checkout';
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
  if (free) $('#perkShipSub').textContent = `On orders over ${money(free).replace('.00','')}`; else { $('#perkShip').textContent = 'Flat-rate shipping'; $('#perkShipSub').textContent = `${money(STORE.shippingRate||0)} anywhere in the US`; }
  if (STORE.heroImage){ const h = $('#hero'); h.classList.add('has-img'); h.style.setProperty('--hero-img', `url("${encodeURI(STORE.heroImage)}")`); }
  $('#brandStrip').innerHTML = [...new Set(PRODUCTS.map(p => p.brand))].map(b => `<li>${esc(b)}</li>`).join('');
  $('#faqShip').textContent = free
    ? `Shipping is free on orders over ${money(free).replace('.00','')}. Smaller orders ship at a flat ${money(STORE.shippingRate||0)}, shown in your cart before checkout.`
    : `Shipping is a flat ${money(STORE.shippingRate||0)}, shown in your cart before checkout.`;
  const direct = [];
  if (STORE.email) direct.push(`Email: <a href="mailto:${esc(STORE.email)}">${esc(STORE.email)}</a>`);
  if (STORE.phone) direct.push(`Phone: <a href="tel:${esc(STORE.phone.replace(/[^\d+]/g,''))}">${esc(STORE.phone)}</a>`);
  $('#contactDirect').innerHTML = direct.join('<br>');
  const soc = [];
  if (STORE.instagram) soc.push(`<a href="${esc(STORE.instagram)}">Instagram</a>`);
  if (STORE.tiktok) soc.push(`<a href="${esc(STORE.tiktok)}">TikTok</a>`);
  $('#socials').innerHTML = soc.join('');
  $('#year').textContent = new Date().getFullYear();
  if (STORE.holidayMode !== false){
    document.body.classList.add('holiday');
    $('#gifts').hidden = false;
    $('#heroEyebrow').textContent = `Buon Natale · Dall'Italia con amore`;
  }
}

/* ---------- Events ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('button, a'); if (!t) return;
  if (t.dataset.brand){ state.brand = t.dataset.brand; chips(); renderGrid(); }
  else if (t.dataset.type){ state.type = t.dataset.type; chips(); renderGrid(); }
  else if (t.dataset.goto){ state.brand = t.dataset.goto; state.type = 'All'; chips(); renderGrid(); $('#shop').scrollIntoView(); }
  else if (t.hasAttribute('data-reset')){ Object.assign(state, {brand:'All', type:'All', inStock:false, guide:null}); $('#inStock').checked = false; chips(); renderGrid(); }
  else if (t.dataset.guide){ Object.assign(state, {guide: t.dataset.guide, brand:'All', type:'All'}); chips(); renderGrid(); $('#shop').scrollIntoView(); }
  else if (t.hasAttribute('data-clear-guide')){ state.guide = null; renderGrid(); }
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

/* ---------- Start ---------- */
fetch('products.json', {cache:'no-cache'})
  .then(r => r.json())
  .then(data => {
    STORE = data.store || {}; PRODUCTS = data.products || [];
    applyStore(); loadCart(); cleanCart(); saveCart(); chips(); renderGuide(); renderGrid(); renderCart();
    if (location.hash === '#cart') setOpen(true);
  })
  .catch(() => { $('#grid').innerHTML = '<div class="empty">Products couldn\'t load. Please refresh the page.</div>'; });
}
