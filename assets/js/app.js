/* Vastra Villa — shared shell: loader, header + mega menus, smooth scroll, page transitions,
   bag / wishlist / account store, quick view, search, product cards, reveals. */
(function () {
  const P = window.VV_PRODUCTS, CATS = window.VV_CATEGORIES, IMG = window.VV_IMG;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const inr = (n) => "₹" + Math.round(n).toLocaleString("en-IN");
  const byId = (id) => P.find((p) => p.id === Number(id));
  const catBy = (slug) => CATS.find((c) => c.slug === slug);
  const off = (p) => Math.round((1 - p.price / p.mrp) * 100);
  const photo = (p, w = 900) => p.img || IMG(p.photo, w);
  const FREE_SHIP = 2999;

  /* ---------------- live server (PostgreSQL back office) ----------------
     When the site is served by the Vastra Villa server, /api answers and prices, stock, checkout,
     sign-in and tracking are live. On a static host (no /api) everything below quietly stays off
     and the site works from data.js and this browser, as before. */
  const api = {
    on: sessionStorage.getItem("vv2_api") === "1",
    token: () => localStorage.getItem("vv2_ctoken"),
    setToken(t) { t ? localStorage.setItem("vv2_ctoken", t) : localStorage.removeItem("vv2_ctoken"); },
    async call(method, path, body) {
      const r = await fetch("/api" + path, { method, headers: { "Content-Type": "application/json", ...(api.token() ? { Authorization: "Bearer " + api.token() } : {}) }, body: body ? JSON.stringify(body) : undefined });
      const d = await r.json().catch(() => ({}));
      if (r.status === 401 && api.token()) api.setToken(null);
      if (!r.ok) throw new Error(d.error || "Something went wrong — please try again.");
      return d;
    },
    get: (p) => api.call("GET", p), post: (p, b) => api.call("POST", p, b || {}), put: (p, b) => api.call("PUT", p, b || {}), del: (p) => api.call("DELETE", p)
  };
  /** Merge the server catalogue into P: live price & stock for known sarees, plus new (e.g. seller) sarees. */
  function applyCatalog(d) {
    if (!d || !Array.isArray(d.products)) return;
    const seen = new Set();
    d.products.forEach((s) => {
      let p = P.find((x) => x.code === s.sku);
      if (!p) {
        const c = CATS.find((x) => x.slug === s.cat) || CATS[0];
        p = { id: 10000 + s.pid, name: s.name, cat: c.slug, category: c.name, fabric: s.fabric || "Silk", technique: s.technique || "Handloom", zari: s.zari || "No Zari",
          occasion: s.occasion || "Festive", color: s.color || "Multi", photo: s.photo || c.photo, focus: s.focus || "50% 50%", base: s.base || "#481B2B", accent: s.accent || "#C3A16B",
          motif: s.motif || "butta", tex: s.tex || "gold", tags: s.tags || [], origin: s.origin || c.region, code: s.sku, blurb: s.blurb || c.line };
        P.push(p);
      }
      const img = (s.media || []).find((m) => m.kind !== "video");
      Object.assign(p, { pid: s.pid, price: s.price, mrp: s.mrp, stock: s.stock, wholesale: s.wholesale }, img && !s.photo ? { img: img.url } : {});
      seen.add(p.code);
    });
    P.forEach((p) => { if (!seen.has(p.code)) p.stock = 0; }); // no longer sold online
  }
  if (api.on) { try { applyCatalog(JSON.parse(localStorage.getItem("vv2_catalog"))); } catch (e) { /* no cached catalogue yet */ } }
  const liveReady = (async () => {
    if (!/^https?:$/.test(location.protocol) || sessionStorage.getItem("vv2_api") === "0") return false;
    try {
      const r = await fetch("/api/catalog", { headers: api.token() ? { Authorization: "Bearer " + api.token() } : {} });
      if (!r.ok || !(r.headers.get("content-type") || "").includes("json")) throw 0;
      const d = await r.json();
      localStorage.setItem("vv2_catalog", JSON.stringify(d));
      sessionStorage.setItem("vv2_api", "1"); api.on = true;
      applyCatalog(d);
      document.dispatchEvent(new CustomEvent("vv:change", { detail: "catalog" }));
      return true;
    } catch (e) { sessionStorage.setItem("vv2_api", "0"); api.on = false; return false; }
  })();

  /* ---------------- store ---------------- */
  const ls = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem("vv2_" + k)); return v ?? d; } catch (e) { return d; } },
    set(k, v) { localStorage.setItem("vv2_" + k, JSON.stringify(v)); document.dispatchEvent(new CustomEvent("vv:change", { detail: k })); }
  };
  const bag = {
    lines: () => ls.get("bag", []).map((l) => ({ ...l, p: byId(l.id) })).filter((l) => l.p),
    count: () => bag.lines().reduce((s, l) => s + l.qty, 0),
    total: () => bag.lines().reduce((s, l) => s + l.qty * l.p.price, 0),
    mrpTotal: () => bag.lines().reduce((s, l) => s + l.qty * l.p.mrp, 0),
    qtyOf: (id) => (ls.get("bag", []).find((l) => l.id === Number(id)) || {}).qty || 0,
    add(id, qty = 1, silent) {
      id = Number(id); const p = byId(id);
      if (!p || p.stock < 1) { toast("Sorry — this saree is sold out."); return false; }
      const b = ls.get("bag", []), line = b.find((l) => l.id === id);
      const now = line ? line.qty : 0, next = Math.min(p.stock, now + qty);
      if (next === now) { toast(`Only ${p.stock} piece${p.stock > 1 ? "s" : ""} available — all are in your bag.`); return false; }
      if (line) line.qty = next; else b.push({ id, qty: next });
      ls.set("bag", b);
      if (!silent) { toast(`${p.name} added to your bag`, "View bag", () => openBag()); }
      return true;
    },
    setQty(id, q) {
      id = Number(id); const p = byId(id); const b = ls.get("bag", []); const line = b.find((l) => l.id === id);
      if (!line) return; line.qty = Math.max(1, Math.min(p.stock, q)); ls.set("bag", b);
    },
    remove(id) { ls.set("bag", ls.get("bag", []).filter((l) => l.id !== Number(id))); },
    clear() { ls.set("bag", []); }
  };
  const wish = {
    ids: () => ls.get("wish", []),
    has: (id) => ls.get("wish", []).includes(Number(id)),
    toggle(id) {
      id = Number(id); const w = ls.get("wish", []), on = !w.includes(id);
      ls.set("wish", on ? [...w, id] : w.filter((x) => x !== id));
      wish.push();
      toast(on ? "Saved to your wishlist" : "Removed from your wishlist", on ? "View" : null, () => (location.href = "wishlist.html"));
    },
    /** signed in on the live server: keep the wishlist in the customer's account */
    push() { if (api.on && api.token()) api.put("/me/wishlist", { skus: wish.ids().map(byId).filter(Boolean).map((p) => p.code) }).catch(() => {}); },
    async pull() {
      if (!api.on || !api.token()) return;
      const skus = await api.get("/me/wishlist").catch(() => null); if (!skus) return;
      const ids = skus.map((c) => (P.find((p) => p.code === c) || {}).id).filter(Boolean);
      const merged = [...new Set([...ids, ...wish.ids()])];
      ls.set("wish", merged); if (merged.length > ids.length) wish.push();
    }
  };
  const user = {
    get: () => ls.get("user", null),
    set: (u) => ls.set("user", u),
    logout() { api.setToken(null); localStorage.removeItem("vv2_user"); document.dispatchEvent(new CustomEvent("vv:change", { detail: "user" })); }
  };
  const orders = { all: () => ls.get("orders", []), add(o) { ls.set("orders", [o, ...orders.all()]); }, find: (no) => orders.all().find((o) => o.no.toUpperCase() === String(no).trim().toUpperCase()) };

  const avail = (p) => p.stock < 1 ? { cls: "out", txt: "Sold out" } : p.stock <= 2 ? { cls: "low", txt: `Only ${p.stock} left` } : { cls: "", txt: "In stock · ships in 48 hrs" };

  /* ---------------- icons ---------------- */
  const I = {
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg>',
    user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20.5c1.3-3.8 4.2-5.7 7.5-5.7s6.2 1.9 7.5 5.7"/></svg>',
    heart: '<svg viewBox="0 0 24 24"><path d="M12 20.2s-7.4-4.6-9-9.3C1.9 7.6 4 4.6 7.2 4.6c2 0 3.6 1.1 4.8 2.8 1.2-1.7 2.8-2.8 4.8-2.8 3.2 0 5.3 3 4.2 6.3-1.6 4.7-9 9.3-9 9.3z"/></svg>',
    bag: '<svg viewBox="0 0 24 24"><path d="M5 8.5h14l-1.1 12H6.1z"/><path d="M9 8.5V7a3 3 0 0 1 6 0v1.5"/></svg>',
    menu: '<svg viewBox="0 0 24 24"><path d="M3 8h18M3 16h12"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg>',
    arrow: '<svg viewBox="0 0 24 24"><path d="M4 12h16m-6-6 6 6-6 6"/></svg>',
    left: '<svg viewBox="0 0 24 24"><path d="M20 12H4m6-6-6 6 6 6"/></svg>'
  };
  const mark = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 3.5c5.5 5.6 12.3 8.5 20 8.5v6.5C44 32 35.4 41.4 24 44.5 12.6 41.4 4 32 4 18.5V12c7.7 0 14.5-2.9 20-8.5z" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M14 17.5l5.4 14.5L24 21l4.6 11L34 17.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="24" cy="12.5" r="1.6" fill="currentColor"/></svg>`;
  const logo = `<a href="index.html" class="logo" aria-label="Vastra Villa — home">${mark}<span class="logo-t"><b>Vastra Villa</b><small>Sarees · Est. 2024</small></span></a>`;

  /* ---------------- product card ---------------- */
  function card(p, extra = "") {
    const a = avail(p), sale = p.mrp > p.price;
    const flag = p.stock < 1 ? '<span class="flag">Sold out</span>' : p.tags.includes("new") ? '<span class="flag">New</span>' : sale ? `<span class="flag sale">${off(p)}% off</span>` : "";
    return `<article class="pc ${p.stock < 1 ? "soldout" : ""}" data-pid="${p.id}">
      ${extra}
      <a class="media" href="product.html?id=${p.id}" aria-label="${p.name}">
        <img class="main" src="${photo(p, 700)}" alt="${p.name}" loading="lazy" style="object-position:${p.focus.split(" ")[0]} 20%">
        <div class="art alt">${SareeArt.svg(p, "full")}</div>
        ${flag}
      </a>
      <button class="wish ${wish.has(p.id) ? "on" : ""}" data-wish="${p.id}" aria-label="Save ${p.name} to wishlist">${I.heart}</button>
      <div class="acts">
        <button data-qv="${p.id}">Quick view</button>
        <button data-add="${p.id}" ${p.stock < 1 ? "disabled" : ""}>${p.stock < 1 ? "Sold out" : "Add to bag"}</button>
      </div>
      <div class="body">
        <span class="cat-n">${p.category}</span>
        <h3><a href="product.html?id=${p.id}">${p.name}</a></h3>
        <div class="price">${inr(p.price)}${sale ? `<s>${inr(p.mrp)}</s><span class="off">${off(p)}% OFF</span>` : ""}</div>
        <span class="avail ${a.cls}">${a.txt}</span>
      </div>
    </article>`;
  }

  /* ---------------- header / footer ---------------- */
  const collections = [
    { name: "The Kanchi Heirloom", href: "shop.html?cat=kanchipuram&zari=Pure%20Zari" },
    { name: "Bridal Trousseau", href: "shop.html?occasion=Wedding" },
    { name: "The Festive Edit", href: "shop.html?occasion=Festive" },
    { name: "Handloom Stories", href: "shop.html?technique=Handloom&technique=Jamdani&technique=Single%20Ikat&technique=Double%20Ikat" },
    { name: "New Arrivals", href: "shop.html?sort=new&tag=new" },
    { name: "Under ₹10,000", href: "shop.html?max=10000" }
  ];

  function renderHeader() {
    const host = $("#site-header"); if (!host) return;
    const pick = [P[0], P[5], P[11]];
    host.outerHTML = `
    <div class="announce" id="announce">
      <a href="shop.html?tag=new" class="on">New season · The Kanchi Heirloom collection has arrived</a>
      <a href="index.html#exhibitions">Meet us in Hyderabad · 10–14 January</a>
      <a href="shop.html">Complimentary shipping across India above ${inr(FREE_SHIP)}</a>
    </div>
    <header class="header" id="header">
      <div class="wrap header-in">
        <nav class="nav nav-l" aria-label="Primary">
          <button class="ib only-m" data-open="menu" aria-label="Open menu">${I.menu}</button>
          <div class="ni"><a href="shop.html?tag=new&sort=new">New Arrivals</a></div>
          <div class="ni has-mega"><a href="shop.html">Shop by Category</a>
            <div class="mega"><div class="wrap mega-in">
              <div><h6>Saree Types</h6><div class="mega-links" id="megaCatLinks">${CATS.map((c, i) => `<a href="shop.html?cat=${c.slug}" data-prev="${i}" class="${i ? "" : "hot"}">${c.name}</a>`).join("")}</div></div>
              <div><h6>Shop by Occasion</h6><div class="mega-links">${window.VV_OCCASIONS.map((o) => `<a href="shop.html?occasion=${o.name}">${o.label || o.name}</a>`).join("")}<a href="shop.html">All Sarees</a></div></div>
              <div class="mega-preview">
                <div class="im">${CATS.map((c, i) => `<img src="${IMG(c.photo, 600)}" alt="" class="${i ? "" : "on"}" loading="lazy">`).join("")}</div>
                <div><span class="eyebrow">From the looms of</span><p id="megaCatLine">${CATS[0].region} — ${CATS[0].line}</p><a class="link" href="shop.html">Shop all sarees ${I.arrow}</a></div>
              </div>
            </div></div>
          </div>
          <div class="ni has-mega ht"><a href="shop.html?occasion=Wedding">Collections</a>
            <div class="mega"><div class="wrap mega-in">
              <div><h6>Collections</h6><div class="mega-links">${collections.map((c) => `<a href="${c.href}">${c.name}</a>`).join("")}</div></div>
              <div><h6>By Zari</h6><div class="mega-links"><a href="shop.html?zari=Pure%20Zari">Pure Zari</a><a href="shop.html?zari=Tested%20Zari">Tested Zari</a><a href="shop.html?zari=Silver%20Zari">Silver Zari</a><a href="shop.html?zari=No%20Zari">Without Zari</a></div></div>
              <div class="mega-cards">${pick.map((p) => `<a class="mega-card" href="product.html?id=${p.id}"><div class="im"><img src="${photo(p, 500)}" alt="${p.name}" loading="lazy"></div><span>${p.name}</span><small>${inr(p.price)}</small></a>`).join("")}</div>
            </div></div>
          </div>
        </nav>
        ${logo}
        <nav class="nav nav-r" aria-label="Secondary">
          <div class="ni"><a href="shop.html?occasion=Wedding">Wedding</a></div>
          <div class="ni"><a href="shop.html?occasion=Festive">Festive</a></div>
          <div class="ni ht"><a href="index.html#story">Our Story</a></div>
          <button class="ib" data-open="search" aria-label="Search">${I.search}</button>
          <a class="ib hm" href="account.html" aria-label="Account">${I.user}</a>
          <a class="ib hm" href="wishlist.html" aria-label="Wishlist">${I.heart}<span class="badge-n" data-n="wish"></span></a>
          <button class="ib" data-open="bag" aria-label="Shopping bag">${I.bag}<span class="badge-n" data-n="bag"></span></button>
        </nav>
      </div>
    </header>

    <div class="scrim" data-close></div>
    <aside class="drawer d-bag" aria-label="Shopping bag"><div class="d-head"><h3>Your Bag</h3><button class="ib" data-close aria-label="Close">${I.close}</button></div><div class="d-body" id="bagBody"></div><div class="d-foot" id="bagFoot"></div></aside>
    <aside class="drawer d-menu" aria-label="Menu"><div class="d-head">${logo}<button class="ib" data-close aria-label="Close">${I.close}</button></div>
      <div class="d-body menu-list">
        <a href="shop.html?tag=new&sort=new">New Arrivals</a>
        <details><summary>Shop by Category</summary>${CATS.map((c) => `<a href="shop.html?cat=${c.slug}">${c.name}</a>`).join("")}</details>
        <details><summary>Collections</summary>${collections.map((c) => `<a href="${c.href}">${c.name}</a>`).join("")}</details>
        <a href="shop.html?occasion=Wedding">Wedding</a><a href="shop.html?occasion=Festive">Festive</a><a href="index.html#story">Our Story</a>
        <div class="subs"><a class="sub" href="account.html">My Account</a><a class="sub" href="wishlist.html">Wishlist</a><a class="sub" href="account.html#orders">Order History</a><a class="sub" href="track.html">Track Order</a></div>
      </div>
    </aside>
    <div class="search" id="search" role="dialog" aria-label="Search">
      <button class="ib search-close" data-close aria-label="Close search">${I.close}</button>
      <div class="wrap">
        <div class="search-bar">${I.search}<input id="q" type="search" placeholder="Search sarees, weaves, colours…" autocomplete="off"></div>
        <div class="search-pop">Popular ${["Kanchipuram", "Banarasi", "Wedding", "Organza", "Pure Zari", "Cotton"].map((s) => `<button data-q="${s}">${s}</button>`).join("")}</div>
        <div class="search-res" id="qres"></div>
      </div>
    </div>
    <div class="qv" id="qv" role="dialog" aria-modal="true" aria-label="Quick view"></div>
    <div class="toast" id="toast" role="status" aria-live="polite"></div>
    <div class="curtain" id="curtain"></div>`;
  }

  function renderFooter() {
    const host = $("#site-footer"); if (!host) return;
    host.outerHTML = `
    <section class="news">
      <div class="wrap-narrow">
        <span class="eyebrow c">The Villa Letters</span>
        <h2 class="h2">First to see <em>every new weave</em></h2>
        <p>Private previews of new collections, exhibition invitations and stories from the looms — never more than twice a month.</p>
        <form id="newsForm"><input type="email" required placeholder="Your email address" aria-label="Email address"><button>Subscribe</button></form>
      </div>
    </section>
    <footer class="footer">
      <div class="wrap ft-grid">
        <div>${logo}<p>Handpicked silk and handloom sarees from the weaving clusters of India — chosen with care, authenticated piece by piece, and delivered across the country.</p>
          <div class="socials"><a href="#" aria-label="Instagram"><svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r="1.1" class="fill"/></svg></a><a href="#" aria-label="Facebook"><svg viewBox="0 0 24 24"><path class="fill" d="M13.6 21v-7.4h2.5l.4-3h-2.9V8.8c0-.9.3-1.5 1.5-1.5h1.5V4.6c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.3H8.2v3h2.5V21z"/></svg></a><a href="#" aria-label="YouTube"><svg viewBox="0 0 24 24"><rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path class="fill" d="M10.2 9.3v5.4l4.6-2.7z"/></svg></a><a href="#" aria-label="Pinterest"><svg viewBox="0 0 24 24"><path class="fill" d="M12.3 3C7.4 3 4.9 6.5 4.9 9.4c0 1.8.7 3.4 2.1 3.9.2.1.5 0 .5-.3l.2-.8c.1-.3 0-.4-.2-.7-.4-.5-.7-1.2-.7-2.1 0-2.7 2-5.1 5.3-5.1 2.9 0 4.4 1.8 4.4 4.1 0 3.1-1.4 5.7-3.4 5.7-1.1 0-2-.9-1.7-2.1.3-1.4.9-2.9.9-3.9 0-.9-.5-1.6-1.5-1.6-1.2 0-2.1 1.2-2.1 2.8 0 1 .3 1.7.3 1.7l-1.4 5.9c-.4 1.7-.1 3.9 0 4.1 0 .1.2.2.3.1.1-.2 1.4-1.8 1.9-3.4l.7-2.9c.4.7 1.5 1.4 2.7 1.4 3.6 0 6-3.3 6-7.6C19.2 6.1 16.4 3 12.3 3z"/></svg></a></div></div>
        <div><h6>Shop</h6>${CATS.slice(0, 6).map((c) => `<a href="shop.html?cat=${c.slug}">${c.short}</a>`).join("")}<a href="shop.html">All Sarees</a></div>
        <div><h6>Collections</h6>${collections.map((c) => `<a href="${c.href}">${c.name}</a>`).join("")}</div>
        <div><h6>Customer Care</h6><a href="account.html">My Account</a><a href="account.html#orders">Order History</a><a href="track.html">Track Your Order</a><a href="#">Shipping & Delivery</a><a href="#">Returns & Exchanges</a><a href="#">Saree Care Guide</a></div>
        <div><h6>Visit the Villa</h6><address>Vastra Villa Saree House<br>[Store address]<br>[City, State – PIN]<br>Mon – Sat · 10:30 am – 8:30 pm</address><a href="index.html#exhibitions">Upcoming exhibitions</a><a href="index.html#wholesale">Retailers & wholesale</a></div>
      </div>
      <div class="ft-big" aria-hidden="true">Vastra Villa</div>
      <div class="wrap ft-bot"><span>© ${new Date().getFullYear()} Vastra Villa. All rights reserved.</span><span>UPI · Cards · Net Banking · Cash on Delivery</span><span><a href="#">Privacy</a> · <a href="#">Terms</a></span></div>
    </footer>
    <a class="whatsapp" href="https://wa.me/910000000000?text=Hello%20Vastra%20Villa" target="_blank" rel="noopener" aria-label="Chat on WhatsApp"><svg viewBox="0 0 32 32"><path fill="#fff" d="M16 3a13 13 0 0 0-11.2 19.6L3 29l6.6-1.7A13 13 0 1 0 16 3zm0 23.6a10.6 10.6 0 0 1-5.4-1.5l-.4-.2-3.9 1 1-3.8-.2-.4A10.6 10.6 0 1 1 16 26.6zm5.8-7.9c-.3-.2-1.9-.9-2.2-1s-.5-.2-.7.2-.8 1-1 1.2-.4.2-.7 0a8.7 8.7 0 0 1-4.3-3.8c-.3-.6.3-.5.9-1.6.1-.2 0-.4 0-.5l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6a1.2 1.2 0 0 0-.9.4 3.6 3.6 0 0 0-1.1 2.7 6.3 6.3 0 0 0 1.3 3.3 14.4 14.4 0 0 0 5.5 4.9c2 .9 2.8.9 3.9.8a3.2 3.2 0 0 0 2.1-1.5 2.6 2.6 0 0 0 .2-1.5c-.1-.1-.3-.2-.6-.4z"/></svg></a>`;
  }

  /* ---------------- bag drawer ---------------- */
  function renderBag() {
    $$("[data-n=bag]").forEach((e) => (e.textContent = bag.count() || ""));
    $$("[data-n=wish]").forEach((e) => (e.textContent = wish.ids().length || ""));
    $$("[data-wish]").forEach((b) => b.classList.toggle("on", wish.has(b.dataset.wish)));
    const body = $("#bagBody"), foot = $("#bagFoot"); if (!body) return;
    const lines = bag.lines();
    if (!lines.length) {
      body.innerHTML = `<div class="empty"><div class="arch-mini"><img src="${IMG(CATS[0].photo, 300)}" alt=""></div><h4>Your bag is empty</h4><p>Begin with a weave that speaks to you.</p><a class="btn btn-wine" href="shop.html">Explore sarees</a></div>`;
      foot.innerHTML = ""; return;
    }
    const tot = bag.total(), left = FREE_SHIP - tot;
    body.innerHTML = `<div class="ship-bar">${left > 0 ? `You are <b>${inr(left)}</b> away from complimentary shipping` : "You have unlocked <b>complimentary shipping</b>"}<i style="--w:${Math.min(100, (tot / FREE_SHIP) * 100)}%"></i></div>` +
      lines.map(({ p, qty }) => `<div class="line-item">
        <a class="im" href="product.html?id=${p.id}"><img src="${photo(p, 300)}" alt=""></a>
        <div><span class="meta">${p.category}</span><h4>${p.name}</h4><span class="meta mono">${p.code}</span><br>
          <div class="qty"><button data-qty="${p.id}" data-d="-1" aria-label="Decrease">−</button><input value="${qty}" readonly aria-label="Quantity"><button data-qty="${p.id}" data-d="1" aria-label="Increase">+</button></div></div>
        <div class="pr"><b>${inr(p.price * qty)}</b><button class="txt-btn" data-rm="${p.id}">Remove</button></div></div>`).join("");
    foot.innerHTML = `<div class="row"><span>Subtotal (${bag.count()} item${bag.count() > 1 ? "s" : ""})</span><b>${inr(tot)}</b></div><p class="small muted" style="margin:4px 0 0">Inclusive of GST. Shipping calculated at checkout.</p>
      <div class="btns"><a class="btn btn-line" href="cart.html">View bag</a><a class="btn btn-wine" href="checkout.html">Checkout</a></div>`;
  }

  /* ---------------- quick view ---------------- */
  function quickView(id) {
    const p = byId(id), a = avail(p), q = $("#qv");
    q.innerHTML = `<button class="ib qv-close" data-close aria-label="Close">${I.close}</button>
      <div class="im"><img src="${photo(p, 900)}" alt="${p.name}"></div>
      <div class="info"><span class="cat-n eyebrow">${p.category}</span><h3>${p.name}</h3>
        <div class="price">${inr(p.price)}${p.mrp > p.price ? `<s>${inr(p.mrp)}</s><span class="off">${off(p)}% OFF</span>` : ""}</div>
        <span class="avail ${a.cls}">${a.txt}</span>
        <p class="desc">${p.blurb}</p>
        <table class="kv" style="margin-bottom:26px"><tr><td>Fabric</td><td>${p.fabric}</td></tr><tr><td>Weave</td><td>${p.technique}</td></tr><tr><td>Zari</td><td>${p.zari}</td></tr><tr><td>Blouse piece</td><td>Included · 0.8 m</td></tr></table>
        <div class="buy"><div class="qty"><button data-qvq="-1" aria-label="Decrease">−</button><input id="qvQty" value="1" readonly aria-label="Quantity"><button data-qvq="1" aria-label="Increase">+</button></div>
          <button class="btn btn-wine" id="qvAdd" ${p.stock < 1 ? "disabled" : ""}>${p.stock < 1 ? "Sold out" : "Add to bag"}</button>
          <button class="wish-btn ${wish.has(p.id) ? "on" : ""}" data-wish="${p.id}" aria-label="Wishlist">${I.heart}</button></div>
        <a class="link" href="product.html?id=${p.id}">View full details ${I.arrow}</a></div>`;
    q.dataset.id = p.id;
    open("qv");
  }

  /* ---------------- search ---------------- */
  function runSearch(v) {
    const out = $("#qres"); v = v.trim().toLowerCase();
    if (!v) { out.innerHTML = ""; return; }
    const hits = P.filter((p) => [p.name, p.category, p.fabric, p.technique, p.zari, p.occasion, p.color, p.origin].join(" ").toLowerCase().includes(v));
    out.innerHTML = hits.length ? hits.slice(0, 12).map((p) => `<a href="product.html?id=${p.id}"><div class="im"><img src="${photo(p, 400)}" alt="" loading="lazy"></div><b>${p.name}</b><small>${p.category} · ${inr(p.price)}</small></a>`).join("") +
      `<div style="grid-column:1/-1"><a class="link" href="shop.html?q=${encodeURIComponent(v)}">View all ${hits.length} results ${I.arrow}</a></div>`
      : `<p class="muted" style="grid-column:1/-1">Nothing matches “${v}”. Try a weave such as Kanchipuram, or a colour such as red.</p>`;
  }

  /* ---------------- overlays ---------------- */
  let lenis = null;
  const states = ["show-bag", "show-menu", "show-search", "show-qv", "show-filters"];
  function closeAll() { document.body.classList.remove(...states); lenis && lenis.start(); }
  function open(name) { closeAll(); document.body.classList.add("show-" + name); lenis && lenis.stop(); if (name === "search") setTimeout(() => $("#q").focus(), 100); }
  function openBag() { renderBag(); open("bag"); }

  let tt;
  function toast(msg, action, fn) {
    const t = $("#toast"); if (!t) return;
    t.innerHTML = `<span>${msg}</span>${action ? `<a href="#" id="toastA">${action}</a>` : ""}`;
    if (action) $("#toastA").onclick = (e) => { e.preventDefault(); fn && fn(); t.classList.remove("on"); };
    t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), 3400);
  }

  /* ---------------- reveals ---------------- */
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { (e.target._mask || e.target).classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
  function reveal(root = document) {
    $$(".lines:not([data-ln])", root).forEach((el) => {
      el.dataset.ln = 1;
      el.innerHTML = el.innerHTML.split(/<br\s*\/?>/i).map((l, i) => `<span class="ln"><span style="--i:${i}">${l.trim()}</span></span>`).join("");
    });
    $$(".rv:not(.in), .lines:not(.in)", root).forEach((el) => io.observe(el));
    // a fully clipped element never registers as intersecting, so watch its parent instead
    $$(".mask:not(.in)", root).forEach((el) => { el.parentElement._mask = el; io.observe(el.parentElement); });
  }

  /* ---------------- header behaviour ---------------- */
  function headerBehaviour() {
    const h = $("#header"); if (!h) return;
    const hasHero = document.body.classList.contains("has-hero");
    let lastY = 0;
    const darks = () => $$("[data-dark]");
    function update() {
      const y = window.scrollY;
      if (hasHero) h.classList.toggle("stuck", y > 38);
      const mid = (hasHero && y <= 38 ? 38 : 0) + h.offsetHeight / 2;
      const onDark = darks().some((s) => { const r = s.getBoundingClientRect(); return r.top <= mid && r.bottom >= mid; });
      h.classList.toggle("on-dark", onDark && !h.classList.contains("menu-open"));
      const goingDown = y > lastY && y > 700;
      if (!document.body.className.match(/show-/)) h.classList.toggle("hide", goingDown && !h.classList.contains("menu-open"));
      lastY = y;
    }
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
    // mega menus
    $$(".has-mega", h).forEach((ni) => {
      let t;
      ni.addEventListener("mouseenter", () => { clearTimeout(t); t = setTimeout(() => { ni.classList.add("open"); h.classList.add("menu-open"); h.classList.remove("on-dark"); }, 90); });
      ni.addEventListener("mouseleave", () => { clearTimeout(t); ni.classList.remove("open"); if (!$(".has-mega.open", h)) { h.classList.remove("menu-open"); update(); } });
    });
    const lines = $$("#megaCatLinks a"), imgs = $$(".mega-preview img");
    lines.forEach((a) => a.addEventListener("mouseenter", () => {
      const i = Number(a.dataset.prev);
      lines.forEach((x) => x.classList.toggle("hot", x === a));
      imgs.forEach((im, k) => im.classList.toggle("on", k === i));
      $("#megaCatLine").textContent = `${CATS[i].region} — ${CATS[i].line}`;
    }));
    const msgs = $$("#announce a"); let mi = 0;
    setInterval(() => { msgs[mi].classList.remove("on"); mi = (mi + 1) % msgs.length; msgs[mi].classList.add("on"); }, 4800);
  }

  /* ---------------- loader & transitions ---------------- */
  function loader(done) {
    const first = !sessionStorage.getItem("vv_seen");
    if (!first) { requestAnimationFrame(() => { document.documentElement.classList.add("loaded"); done(); }); return; }
    sessionStorage.setItem("vv_seen", 1);
    const el = document.createElement("div");
    el.className = "loader";
    el.innerHTML = `<div class="loader-inner">${mark.replace("<svg", '<svg style="width:74px;height:74px"')}<div class="lname">Vastra Villa</div><div class="lbar"><i></i></div><div class="lcount">000</div></div>`;
    document.body.appendChild(el);
    const bar = $(".lbar i", el), cnt = $(".lcount", el);
    let p = 0, finished = false;
    const loaded = new Promise((r) => (document.readyState === "complete" ? r() : window.addEventListener("load", r)));
    const tick = setInterval(() => {
      p = Math.min(p + Math.random() * 9 + 2, finished ? 100 : 92);
      bar.style.transform = `scaleX(${p / 100})`; cnt.textContent = String(Math.round(p)).padStart(3, "0");
      if (p >= 100) { clearInterval(tick); setTimeout(() => { el.classList.add("out"); document.documentElement.classList.add("loaded"); done(); setTimeout(() => el.remove(), 1200); }, 250); }
    }, 60);
    Promise.race([loaded, new Promise((r) => setTimeout(r, 3500))]).then(() => setTimeout(() => (finished = true), 900));
  }
  function transitions() {
    document.addEventListener("click", (e) => {
      const a = e.target.closest("a[href]");
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || a.target || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search && url.hash) {
        const t = document.getElementById(url.hash.slice(1));
        if (t) { e.preventDefault(); closeAll(); lenis ? lenis.scrollTo(t, { offset: -40 }) : t.scrollIntoView({ behavior: "smooth" }); }
        return;
      }
      e.preventDefault();
      $("#curtain").classList.add("in");
      setTimeout(() => (location.href = url.href), 520);
    });
    window.addEventListener("pageshow", () => { const c = $("#curtain"); c && c.classList.remove("in"); });
  }

  /* ---------------- smooth scroll ---------------- */
  function smooth() {
    if (!window.Lenis || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    lenis = new Lenis({ lerp: 0.085, smoothWheel: true });
    if (window.gsap && window.ScrollTrigger) {
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add((t) => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
    if (location.hash) setTimeout(() => { const t = document.getElementById(location.hash.slice(1)); t && lenis.scrollTo(t, { immediate: true, offset: -40 }); }, 300);
  }

  function whenVV3D(fn) { if (window.VV3D) fn(window.VV3D); else window.addEventListener("vv3d-ready", () => fn(window.VV3D), { once: true }); }

  /* ---------------- boot ---------------- */
  document.addEventListener("DOMContentLoaded", () => {
    renderHeader(); renderFooter(); renderBag();
    if (window.gsap && window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);
    smooth(); headerBehaviour(); transitions();

    document.addEventListener("click", (e) => {
      const t = e.target;
      const op = t.closest("[data-open]"); if (op) { op.dataset.open === "bag" ? openBag() : open(op.dataset.open); return; }
      if (t.closest("[data-close]")) { closeAll(); return; }
      const w = t.closest("[data-wish]"); if (w) { e.preventDefault(); wish.toggle(w.dataset.wish); return; }
      const qv = t.closest("[data-qv]"); if (qv) { quickView(qv.dataset.qv); return; }
      const ad = t.closest("[data-add]"); if (ad) { bag.add(ad.dataset.add); return; }
      const q = t.closest("[data-qty]"); if (q) { bag.setQty(q.dataset.qty, bag.qtyOf(q.dataset.qty) + Number(q.dataset.d)); return; }
      const rm = t.closest("[data-rm]"); if (rm) { bag.remove(rm.dataset.rm); return; }
      const sq = t.closest("[data-q]"); if (sq) { $("#q").value = sq.dataset.q; runSearch(sq.dataset.q); return; }
      const qq = t.closest("[data-qvq]"); if (qq) { const p = byId($("#qv").dataset.id), i = $("#qvQty"); i.value = Math.max(1, Math.min(p.stock || 1, Number(i.value) + Number(qq.dataset.qvq))); return; }
      if (t.closest("#qvAdd")) { if (bag.add($("#qv").dataset.id, Number($("#qvQty").value), true)) { closeAll(); setTimeout(openBag, 350); } }
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeAll(); });
    $("#q").addEventListener("input", (e) => runSearch(e.target.value));
    $("#newsForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = e.target.querySelector("input").value.trim();
      if (api.on) { try { await api.post("/newsletter", { email }); } catch (err) { return toast(err.message); } }
      e.target.reset(); toast("Thank you — you're on the list for The Villa Letters.");
    });
    document.addEventListener("vv:change", renderBag);
    loader(() => { reveal(); document.dispatchEvent(new Event("vv:ready")); });
  });

  liveReady.then((on) => on && wish.pull());
  window.VV = { P, CATS, IMG, $, $$, inr, byId, catBy, off, photo, avail, bag, wish, user, orders, card, toast, reveal, open, closeAll, openBag, whenVV3D, I, FREE_SHIP, api, liveReady, get lenis() { return lenis; } };
})();
