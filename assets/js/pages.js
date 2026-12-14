/* Vastra Villa — wishlist, cart, account and order-tracking pages.
   On the live server, account (mobile OTP sign-in) and tracking read real orders from /api;
   on a static host they fall back to the browser-only demo. */
document.addEventListener("DOMContentLoaded", () => {
  const { P, IMG, CATS, $, $$, inr, byId, photo, bag, wish, user, orders, card, toast, reveal, I, FREE_SHIP, api } = VV;
  const page = document.body.dataset.page;
  const empty = (h, p, href = "shop.html", cta = "Explore sarees") => `<div class="empty" style="grid-column:1/-1;padding:40px 0 120px"><div class="arch-mini"><img src="${IMG(CATS[1].photo, 300)}" alt=""></div><h4>${h}</h4><p>${p}</p><a class="btn btn-wine" href="${href}">${cta}</a></div>`;
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmtDate = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

  /* order progress is simulated from the order's age until a real order API exists */
  const STAGES = ["Order placed", "Confirmed", "Packed & barcode-sealed", "Shipped", "Out for delivery", "Delivered"];
  const stageOf = (o) => o.demoStage ?? Math.min(2, 1 + Math.floor((Date.now() - new Date(o.date)) / 864e5));

  /* ---------- wishlist ---------- */
  if (page === "wishlist") {
    const draw = () => {
      const items = wish.ids().map(byId).filter(Boolean);
      $("#wl").innerHTML = items.length ? items.map((p) => card(p)).join("") : empty("Your wishlist is empty", "Tap the heart on any saree to save it here.");
    };
    draw(); document.addEventListener("vv:change", (e) => e.detail === "wish" && draw());
  }

  /* ---------- cart ---------- */
  if (page === "cart") {
    const root = $("#cartRoot");
    const draw = () => {
      const lines = bag.lines();
      if (!lines.length) { root.innerHTML = empty("Your bag is empty", "Begin with a weave that speaks to you."); return; }
      const sub = bag.total(), mrp = bag.mrpTotal(), ship = sub >= FREE_SHIP ? 0 : 149;
      root.innerHTML = `<div class="cart">
        <div>${lines.map(({ p, qty }) => `<div class="line-item">
          <a class="im" href="product.html?id=${p.id}"><img src="${photo(p, 400)}" alt="${p.name}"></a>
          <div><span class="meta">${p.category} · ${p.fabric}</span><h4><a href="product.html?id=${p.id}">${p.name}</a></h4><span class="meta mono">${p.code}</span><br>
            <div class="qty"><button data-qty="${p.id}" data-d="-1" aria-label="Decrease">−</button><input value="${qty}" readonly aria-label="Quantity"><button data-qty="${p.id}" data-d="1" aria-label="Increase">+</button></div>
            <div class="actions"><button class="txt-btn" data-move="${p.id}">Move to wishlist</button><button class="txt-btn" data-rm="${p.id}">Remove</button></div></div>
          <div class="pr"><b>${inr(p.price * qty)}</b>${p.mrp > p.price ? `<s class="muted small">${inr(p.mrp * qty)}</s>` : ""}</div></div>`).join("")}
          <a class="link" href="shop.html" style="margin-top:26px">${I.left} Continue shopping</a></div>
        <aside class="summary"><h3>Order summary</h3>
          <div class="srow"><span>Bag total (MRP)</span><span>${inr(mrp)}</span></div>
          ${mrp > sub ? `<div class="srow"><span>Discount on MRP</span><span style="color:var(--forest)">− ${inr(mrp - sub)}</span></div>` : ""}
          <div class="srow"><span>Shipping</span><span>${ship ? inr(ship) : "Free"}</span></div>
          <div class="srow tot"><span>Total</span><span>${inr(sub + ship)}</span></div>
          <p class="small muted">Inclusive of GST. Apply coupons at checkout.</p>
          <a class="btn btn-wine btn-block" href="checkout.html" style="margin-top:18px">Proceed to checkout</a>
          <div class="trust-mini"><span>Secure payments</span><span>COD available</span><span>7-day exchange</span></div></aside></div>`;
    };
    draw();
    document.addEventListener("vv:change", (e) => e.detail === "bag" && draw());
    root.addEventListener("click", (e) => { const m = e.target.closest("[data-move]"); if (m) { if (!wish.has(m.dataset.move)) wish.toggle(m.dataset.move); bag.remove(m.dataset.move); } });
  }

  /* ---------- account ---------- */
  if (page === "account") {
    const root = $("#acctRoot");
    const q = new URLSearchParams(location.search);
    const drawAuth = (mode = q.get("retailer") ? "register" : "login") => {
      root.innerHTML = `<section class="auth">
        <div class="auth-img"><img src="${IMG(window.VV_LOOKBOOK[0], 1200)}" alt=""><blockquote>“A saree is never just worn. It is remembered.”</blockquote></div>
        <div class="auth-form">
          <div class="tabs"><button data-mode="login" class="${mode === "login" ? "on" : ""}">Sign in</button><button data-mode="register" class="${mode === "register" ? "on" : ""}">Create account</button></div>
          <form id="authForm" novalidate><div class="fields">
            ${mode === "register" ? `<div class="fld"><input id="aName" placeholder=" " required autocomplete="name"><label for="aName">Full name</label><div class="err">Please enter your name.</div></div>` : ""}
            <div class="fld tel"><span class="pre">+91</span><input id="aPh" placeholder=" " inputmode="numeric" maxlength="10" required autocomplete="tel-national"><label for="aPh" style="left:50px">Mobile number</label><div class="err">Enter a valid 10-digit Indian mobile number.</div></div>
            ${mode === "register" ? `<div class="fld"><input id="aEm" type="email" placeholder=" " autocomplete="email"><label for="aEm">Email (optional)</label></div>
            <label class="chkline"><input type="checkbox" id="aRet" ${q.get("retailer") ? "checked" : ""}> I am a retailer / boutique (trade account)</label>
            <div class="fld" id="gstWrap" style="${q.get("retailer") ? "" : "display:none"}"><input id="aGst" placeholder=" " maxlength="15" style="text-transform:uppercase"><label for="aGst">Business name & GSTIN</label></div>` : ""}
          </div>
          <button class="btn btn-wine btn-block" style="margin-top:22px">${mode === "login" ? "Send OTP & sign in" : "Create account"}</button>
          <p class="small muted" style="margin-top:16px">Demo only — no OTP is sent and nothing leaves your browser. Sign-in with OTP is connected in the backend phase.</p></form>
        </div></section>`;
      $$(".tabs button", root).forEach((b) => (b.onclick = () => drawAuth(b.dataset.mode)));
      const ret = $("#aRet"); if (ret) ret.onchange = () => ($("#gstWrap").style.display = ret.checked ? "" : "none");
      $("#authForm").onsubmit = (e) => {
        e.preventDefault();
        const ph = $("#aPh").value.trim(), nm = $("#aName");
        let ok = true;
        $("#aPh").closest(".fld").classList.toggle("bad", !/^[6-9]\d{9}$/.test(ph)); if (!/^[6-9]\d{9}$/.test(ph)) ok = false;
        if (nm) { nm.closest(".fld").classList.toggle("bad", !nm.value.trim()); if (!nm.value.trim()) ok = false; }
        if (!ok) return;
        const prev = user.get() || {};
        user.set({ ...prev, phone: ph, name: nm ? nm.value.trim() : prev.name || "Guest", email: $("#aEm") ? $("#aEm").value.trim() : prev.email || "", retailer: ret ? ret.checked : !!prev.retailer, since: prev.since || new Date().toISOString() });
        toast("Welcome to Vastra Villa"); drawAcct();
      };
    };
    const orderHtml = (o) => `<div class="order"><div class="order-h"><div><b>${o.no}</b><span>Placed ${fmtDate(o.date)} · ${o.items.reduce((s, i) => s + i.qty, 0)} item(s)</span></div><span class="status">${STAGES[stageOf(o)]}</span></div>
      <div class="order-items">${o.items.map((i) => { const p = byId(i.id); return p ? `<a class="im" href="product.html?id=${p.id}"><img src="${photo(p, 200)}" alt="${p.name}"></a>` : ""; }).join("")}</div>
      <div class="order-f"><b>${inr(o.total)}</b><a class="link" href="track.html?no=${o.no}&ph=${o.addr.phone}">Track order ${I.arrow}</a></div></div>`;
    const drawAcct = (tab = location.hash.slice(1) || "overview") => {
      const u = user.get(), os = orders.all().filter((o) => o.addr.phone === u.phone);
      const addrs = [...new Map(os.map((o) => [o.addr.line1 + o.addr.pin, o.addr])).values()];
      const panels = {
        overview: `<h2>Namaste, <em>${esc(u.name.split(" ")[0])}</em></h2>
          <div class="cards3"><div class="stat"><b>${os.length}</b><span>Orders</span></div><div class="stat"><b>${wish.ids().length}</b><span>Wishlist</span></div><div class="stat"><b>${bag.count()}</b><span>In your bag</span></div></div>
          ${u.retailer ? `<div class="addr" style="margin-bottom:30px"><b>Trade account — pending review</b><br>Our wholesale team will call you on +91 ${esc(u.phone)} to verify your GSTIN and set up retailer pricing, credit terms and part-payment options.</div>` : ""}
          <h3 style="font-size:28px;margin-bottom:16px">Recent orders</h3>${os.slice(0, 2).map(orderHtml).join("") || `<p class="muted">No orders yet. <a class="txt-btn" href="shop.html">Start shopping</a></p>`}`,
        orders: `<h2>Order <em>history</em></h2>${os.map(orderHtml).join("") || `<p class="muted">You have not placed any orders yet.</p>`}`,
        addresses: `<h2>Saved <em>addresses</em></h2><div class="cards3" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr))">${addrs.map((a) => `<div class="addr"><b>${esc(a.name)}</b><br>${esc(a.line1)}<br>${a.line2 ? esc(a.line2) + "<br>" : ""}${esc(a.city)}, ${esc(a.state)} – ${esc(a.pin)}<br>+91 ${esc(a.phone)}</div>`).join("") || `<p class="muted">Addresses you use at checkout are saved here.</p>`}</div>`,
        profile: `<h2>Profile</h2><table class="kv" style="max-width:520px"><tr><td>Name</td><td>${esc(u.name)}</td></tr><tr><td>Mobile</td><td>+91 ${esc(u.phone)}</td></tr><tr><td>Email</td><td>${esc(u.email) || "—"}</td></tr><tr><td>Account type</td><td>${u.retailer ? "Retailer (trade)" : "Customer"}</td></tr><tr><td>Member since</td><td>${fmtDate(u.since)}</td></tr></table>`
      };
      if (!panels[tab]) tab = "overview";
      root.innerHTML = `<section class="ph" style="padding-bottom:40px"><span class="crumbs"><a href="index.html">Home</a> / Account</span><h1>My <em>Account</em></h1></section>
        <div class="wrap acct"><nav class="acct-nav">${[["overview", "Overview"], ["orders", "Order history"], ["addresses", "Addresses"], ["profile", "Profile"]].map(([k, t]) => `<button data-tab="${k}" class="${k === tab ? "on" : ""}">${t}</button>`).join("")}<a href="wishlist.html">Wishlist</a><a href="track.html">Track an order</a><button id="logout">Sign out</button></nav>
        <div class="acct-panel">${panels[tab]}</div></div>`;
      $$("[data-tab]", root).forEach((b) => (b.onclick = () => { history.replaceState(null, "", "#" + b.dataset.tab); drawAcct(b.dataset.tab); }));
      $("#logout").onclick = () => { user.logout(); drawAuth(); toast("You have been signed out"); };
    };
    VV.liveReady.then((on) => (on ? liveAccount(root, q) : user.get() ? drawAcct() : drawAuth()));
  }

  /* ---------- order tracking ---------- */
  if (page === "track") {
    const q = new URLSearchParams(location.search);
    if (q.get("no")) $("#tNo").value = q.get("no");
    if (q.get("ph")) $("#tPh").value = q.get("ph");
    // a sample order so the tracking page can be demonstrated without placing one
    const demo = { no: "VV-DEMO-1001", date: new Date(Date.now() - 3 * 864e5).toISOString(), demoStage: 3, items: [{ id: 1, qty: 1 }, { id: 6, qty: 1 }], total: 55300, addr: { name: "Demo Customer", phone: "9876543210", city: "Hyderabad", state: "Telangana", pin: "500034" }, ship: "Standard" };
    const show = () => {
      const no = $("#tNo").value.trim(), ph = $("#tPh").value.trim();
      const o = no.toUpperCase() === demo.no ? demo : orders.find(no);
      if (!o || o.addr.phone !== ph) { $("#tl").innerHTML = `<div class="none"><h3>We couldn't find that order</h3><p class="muted">Check the order number and the mobile number used at checkout. Try the demo order <b>${demo.no}</b> with <b>${demo.addr.phone}</b>.</p></div>`; return; }
      const s = stageOf(o), d0 = new Date(o.date);
      const when = (k) => { const d = new Date(d0); d.setDate(d.getDate() + [0, 0, 1, 1, 3, 4][k]); return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }); };
      $("#tl").innerHTML = `<div class="timeline"><div class="tl-head"><div><b>${o.no}</b><span>${o.items.length} saree(s) · ${inr(o.total)} · to ${esc(o.addr.city)} – ${esc(o.addr.pin)}</span></div><div style="text-align:right"><span>Estimated delivery</span><b>${when(5)}</b></div></div>
        <ul class="tl">${STAGES.map((t, k) => `<li class="${k < s ? "done" : k === s ? "now" : ""}"><b>${t}</b><span>${k <= s ? when(k) : "Expected " + when(k)}${k === 3 && k <= s ? " · Courier AWB will appear here once connected" : ""}</span></li>`).join("")}</ul></div>`;
    };
    const run = () => (api.on ? liveTrack($("#tNo").value.trim(), $("#tPh").value.trim()) : show());
    $("#trackForm").onsubmit = (e) => { e.preventDefault(); run(); };
    if (q.get("no")) VV.liveReady.then(run);
  }

  /* ================= live (server) versions ================= */
  const stageLive = (o) => {
    const sh = (o.shipments || [])[0];
    return { new: 0, confirmed: 1, packed: 2, shipped: sh && /out/i.test(sh.status || "") ? 4 : 3, delivered: 5 }[o.status] ?? 0;
  };
  const STATUS_TXT = { new: "Order placed", confirmed: "Confirmed", packed: "Packed", shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled", returned: "Returned" };
  const itemImg = (i) => { const p = P.find((x) => x.code === i.sku); return p ? photo(p, 200) : i.photo ? IMG(i.photo, 200) : IMG(CATS[0].photo, 200); };

  async function liveTrack(no, ph) {
    const tl = $("#tl");
    if (!no || !/^[6-9]\d{9}$/.test(ph)) { tl.innerHTML = `<div class="none"><h3>Enter your order number and mobile number</h3><p class="muted">Use the 10-digit mobile number you gave at checkout.</p></div>`; return; }
    tl.innerHTML = `<p class="muted">Looking up your order…</p>`;
    let o;
    try { o = await api.post("/track", { no, phone: ph }); }
    catch (err) { tl.innerHTML = `<div class="none"><h3>We couldn't find that order</h3><p class="muted">${esc(err.message)}. Check the order number and the mobile number used at checkout.</p></div>`; return; }
    const at = (st) => (o.history.find((h) => h.status === st) || {}).created_at;
    const fmt = (d) => new Date(d).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
    const sh = o.shipments[0];
    const head = `<div class="tl-head"><div><b>${esc(o.no)}</b><span>${o.items.reduce((a, i) => a + i.qty, 0)} saree(s) · ${inr(o.total)} · to ${esc(o.ship_city || "")} – ${esc(o.ship_pincode || "")}</span></div>
      <div style="text-align:right"><span>Payment</span><b>${o.payment_status === "paid" ? "Paid" : o.payment_method === "cod" ? "Cash on delivery" : "Pending"}</b></div></div>`;
    if (["cancelled", "returned"].includes(o.status)) { tl.innerHTML = `<div class="timeline">${head}<p style="margin-top:20px"><b>${STATUS_TXT[o.status]}</b> · ${fmt(at(o.status) || o.created_at)}. Any amount you paid has been credited back as described in our message to you.</p></div>`; return; }
    const s = stageLive(o), keys = ["new", "confirmed", "packed", "shipped", "", "delivered"];
    tl.innerHTML = `<div class="timeline">${head}
      <ul class="tl">${STAGES.map((t, k) => { const d = k === 0 ? o.created_at : at(keys[k]); return `<li class="${k < s ? "done" : k === s ? "now" : ""}"><b>${t}</b><span>${k <= s && d ? fmt(d) : k <= s ? "" : "Pending"}${k === 3 && sh ? ` · ${esc(sh.courier || "")} ${sh.awb ? "AWB " + esc(sh.awb) : ""} ${sh.tracking_url ? `<a class="txt-btn" href="${esc(sh.tracking_url)}" target="_blank" rel="noopener">Courier tracking</a>` : ""}` : ""}</span></li>`; }).join("")}</ul>
      <div class="order-items" style="margin-top:22px">${o.items.map((i) => `<span class="im"><img src="${itemImg(i)}" alt="${esc(i.name)}"></span>`).join("")}</div></div>`;
  }

  function liveAccount(root, q) {
    const signIn = (mode = q.get("retailer") ? "register" : "login", keep = {}) => {
      root.innerHTML = `<section class="auth">
        <div class="auth-img"><img src="${IMG(window.VV_LOOKBOOK[0], 1200)}" alt=""><blockquote>“A saree is never just worn. It is remembered.”</blockquote></div>
        <div class="auth-form">
          <div class="tabs"><button data-mode="login" class="${mode === "login" ? "on" : ""}">Sign in</button><button data-mode="register" class="${mode === "register" ? "on" : ""}">Create account</button></div>
          <form id="authForm" novalidate>${keep.msg ? `<p class="small" style="color:var(--forest)">${esc(keep.msg)}</p>` : ""}<div class="fields">
            ${mode === "register" ? `<div class="fld"><input id="aName" placeholder=" " required autocomplete="name"><label for="aName">Full name</label><div class="err">Please enter your name.</div></div>` : ""}
            <div class="fld tel"><span class="pre">+91</span><input id="aPh" placeholder=" " inputmode="numeric" maxlength="10" required autocomplete="tel-national" value="${esc(keep.phone || "")}"><label for="aPh" style="left:50px">Mobile number</label><div class="err">Enter a valid 10-digit Indian mobile number.</div></div>
            ${mode === "register" ? `<div class="fld"><input id="aEm" type="email" placeholder=" " autocomplete="email"><label for="aEm">Email (optional)</label></div>
            <div class="fld"><input id="aRef" placeholder=" " maxlength="12" style="text-transform:uppercase"><label for="aRef">Referral code (optional)</label></div>
            <label class="chkline"><input type="checkbox" id="aRet" ${q.get("retailer") ? "checked" : ""}> I am a retailer / boutique (trade account)</label>
            <div class="fields" id="gstWrap" style="${q.get("retailer") ? "" : "display:none"}"><div class="fld"><input id="aBiz" placeholder=" "><label for="aBiz">Business name</label></div><div class="fld"><input id="aGst" placeholder=" " maxlength="15" style="text-transform:uppercase"><label for="aGst">GSTIN</label><div class="err">Enter a valid 15-character GSTIN.</div></div></div>` : ""}
            <div class="fld" id="otpWrap" style="${keep.code ? "" : "display:none"}"><input id="aOtp" placeholder=" " inputmode="numeric" maxlength="6" autocomplete="one-time-code" value="${esc(keep.code || "")}"><label for="aOtp">6-digit code sent to your mobile</label><div class="err">Enter the 6-digit code.</div></div>
          </div>
          <p class="small muted" id="otpHint" style="margin-top:12px"></p>
          <button class="btn btn-wine btn-block" id="aBtn" style="margin-top:14px">${keep.code ? (mode === "login" ? "Sign in" : "Create account") : "Send OTP"}</button></form>
        </div></section>`;
      $$(".tabs button", root).forEach((b) => (b.onclick = () => signIn(b.dataset.mode, { phone: $("#aPh").value.trim() })));
      const ret = $("#aRet"); if (ret) ret.onchange = () => ($("#gstWrap").style.display = ret.checked ? "" : "none");
      let sent = !!keep.code;
      $("#authForm").onsubmit = async (e) => {
        e.preventDefault();
        const ph = $("#aPh").value.trim(), nm = $("#aName"), btn = $("#aBtn");
        const bad = (el, b) => { el.closest(".fld").classList.toggle("bad", b); return b; };
        if (bad($("#aPh"), !/^[6-9]\d{9}$/.test(ph)) | (nm ? bad(nm, !nm.value.trim()) : 0)) return;
        if (ret && ret.checked && $("#aGst").value.trim() && bad($("#aGst"), !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test($("#aGst").value.trim().toUpperCase()))) return;
        btn.disabled = true;
        try {
          if (!sent) {
            const r = await api.post("/auth/otp", { phone: ph });
            sent = true; $("#otpWrap").style.display = ""; $("#aOtp").focus();
            $("#otpHint").textContent = r.dev_code ? `Test mode (no SMS provider connected): your code is ${r.dev_code}` : "We've sent a 6-digit code by SMS. It expires in 10 minutes.";
            btn.textContent = mode === "login" ? "Sign in" : "Create account";
            return;
          }
          const code = $("#aOtp").value.trim();
          if (bad($("#aOtp"), !/^\d{6}$/.test(code))) return;
          const body = { phone: ph, code };
          if (nm) Object.assign(body, { name: nm.value.trim(), email: $("#aEm").value.trim() || undefined, referral: $("#aRef").value.trim() || undefined,
            retailer: !!(ret && ret.checked), business_name: ret && ret.checked ? $("#aBiz").value.trim() : undefined, gstin: ret && ret.checked ? $("#aGst").value.trim().toUpperCase() || undefined : undefined });
          const r = await api.post("/auth/verify", body);
          if (r.need_profile) return signIn("register", { phone: ph, code, msg: "Welcome! This number is new to us — tell us your name to create your account." });
          api.setToken(r.token);
          const c = r.customer;
          user.set({ name: c.name, phone: c.phone, email: c.email || "", retailer: c.b2b_status !== "none", since: c.created_at });
          await wish.pull();
          toast(r.created ? "Welcome to Vastra Villa" : `Welcome back, ${c.name.split(" ")[0]}`);
          account();
        } catch (err) { toast(err.message); } finally { btn.disabled = false; }
      };
    };

    const orderCard = (o, phone) => `<div class="order"><div class="order-h"><div><b>${esc(o.no)}</b><span>Placed ${fmtDate(o.created_at)} · ${o.items.reduce((s, i) => s + i.qty, 0)} item(s)${o.channel !== "online" ? " · in store" : ""}</span></div><span class="status">${STATUS_TXT[o.status] || o.status}</span></div>
      <div class="order-items">${o.items.map((i) => { const p = P.find((x) => x.code === i.sku); return `<${p ? `a href="product.html?id=${p.id}"` : "span"} class="im"><img src="${itemImg(i)}" alt="${esc(i.name)}"></${p ? "a" : "span"}>`; }).join("")}</div>
      <div class="order-f"><b>${inr(o.total)}</b>${o.channel === "online" ? `<a class="link" href="track.html?no=${encodeURIComponent(o.no)}&ph=${phone}">Track order ${I.arrow}</a>` : `<span class="muted small">Invoice ${esc(o.invoice_no || "")}</span>`}</div></div>`;

    const account = async (tab = location.hash.slice(1) || "overview") => {
      if (!api.token()) return signIn();
      root.innerHTML = `<section class="ph" style="padding-bottom:40px"><h1>My <em>Account</em></h1><p class="muted">Loading…</p></section>`;
      let me, os;
      try { [me, os] = await Promise.all([api.get("/me"), api.get("/me/orders")]); }
      catch (err) { if (!api.token()) { user.logout(); return signIn(); } root.innerHTML = `<section class="ph"><h1>My <em>Account</em></h1><p>${esc(err.message)}</p></section>`; return; }
      const trade = { pending: `<b>Trade account — pending review</b><br>Our wholesale team will call you on +91 ${esc(me.phone)} to verify your GSTIN and set up retailer pricing and credit terms.`,
        approved: `<b>Trade account — approved</b><br>Wholesale prices are shown across the store while you are signed in.`, rejected: `<b>Trade account</b><br>We couldn't approve a trade account this time — please call us to discuss.` }[me.b2b_status];
      const panels = {
        overview: `<h2>Namaste, <em>${esc(me.name.split(" ")[0])}</em></h2>
          <div class="cards3"><div class="stat"><b>${os.length}</b><span>Orders</span></div><div class="stat"><b>${me.loyalty_points}</b><span>Villa points · ${esc(me.tier || "Member")}</span></div><div class="stat"><b>${inr(me.store_credit)}</b><span>Store credit</span></div></div>
          ${trade ? `<div class="addr" style="margin-bottom:30px">${trade}</div>` : ""}
          <div class="addr" style="margin-bottom:30px"><b>Invite a friend</b><br>Share your code <b class="mono">${esc(me.referral_code || "")}</b> — you both get 100 Villa points when they create an account.</div>
          <h3 style="font-size:28px;margin-bottom:16px">Recent orders</h3>${os.slice(0, 2).map((o) => orderCard(o, me.phone)).join("") || `<p class="muted">No orders yet. <a class="txt-btn" href="shop.html">Start shopping</a></p>`}`,
        orders: `<h2>Order <em>history</em></h2>${os.map((o) => orderCard(o, me.phone)).join("") || `<p class="muted">You have not placed any orders yet.</p>`}`,
        points: `<h2>Villa <em>points</em></h2><p>You have <b>${me.loyalty_points}</b> points. Points are added when an order is delivered and can be redeemed at our stores and exhibitions.</p>
          <table class="kv" style="max-width:620px">${me.points.map((x) => `<tr><td>${fmtDate(x.created_at)}</td><td>${esc(x.reason)}${x.ref ? ` · ${esc(x.ref)}` : ""}</td><td style="text-align:right">${x.points > 0 ? "+" : ""}${x.points}</td></tr>`).join("") || `<tr><td class="muted">No points yet.</td></tr>`}</table>`,
        addresses: `<h2>Saved <em>addresses</em></h2><div class="cards3" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr))">${me.addresses.map((a) => `<div class="addr"><b>${esc(a.name)}</b>${a.is_default ? ' <span class="muted small">· default</span>' : ""}<br>${esc(a.line1)}<br>${a.line2 ? esc(a.line2) + "<br>" : ""}${esc(a.city)}, ${esc(a.state)} – ${esc(a.pincode)}<br>+91 ${esc(a.phone)}<br><button class="txt-btn" data-deladdr="${a.id}">Remove</button></div>`).join("") || `<p class="muted">Addresses you use at checkout are saved here.</p>`}</div>`,
        profile: `<h2>Profile</h2><form id="profForm" style="max-width:520px"><div class="fields">
            <div class="fld"><input id="pName" placeholder=" " value="${esc(me.name)}" required><label for="pName">Full name</label><div class="err">Please enter your name.</div></div>
            <div class="fld"><input id="pEm" type="email" placeholder=" " value="${esc(me.email || "")}"><label for="pEm">Email</label></div>
            <div class="fld"><input id="pGst" placeholder=" " maxlength="15" style="text-transform:uppercase" value="${esc(me.gstin || "")}"><label for="pGst">GSTIN (for business invoices)</label><div class="err">Enter a valid 15-character GSTIN.</div></div>
          </div><p class="small muted" style="margin-top:12px">Mobile +91 ${esc(me.phone)} · member since ${fmtDate(me.created_at)}</p>
          ${me.b2b_status === "none" ? `<label class="chkline"><input type="checkbox" id="pTrade"> Request a trade (retailer / boutique) account</label>` : ""}
          <button class="btn btn-wine" style="margin-top:18px">Save profile</button></form>`
      };
      if (!panels[tab]) tab = "overview";
      root.innerHTML = `<section class="ph" style="padding-bottom:40px"><span class="crumbs"><a href="index.html">Home</a> / Account</span><h1>My <em>Account</em></h1></section>
        <div class="wrap acct"><nav class="acct-nav">${[["overview", "Overview"], ["orders", "Order history"], ["points", "Villa points"], ["addresses", "Addresses"], ["profile", "Profile"]].map(([k, t]) => `<button data-tab="${k}" class="${k === tab ? "on" : ""}">${t}</button>`).join("")}<a href="wishlist.html">Wishlist</a><a href="track.html">Track an order</a><button id="logout">Sign out</button></nav>
        <div class="acct-panel">${panels[tab]}</div></div>`;
      $$("[data-tab]", root).forEach((b) => (b.onclick = () => { history.replaceState(null, "", "#" + b.dataset.tab); account(b.dataset.tab); }));
      $("#logout").onclick = () => { user.logout(); signIn(); toast("You have been signed out"); };
      $$("[data-deladdr]", root).forEach((b) => (b.onclick = async () => { try { await api.del("/me/addresses/" + b.dataset.deladdr); account("addresses"); } catch (err) { toast(err.message); } }));
      const pf = $("#profForm");
      if (pf) pf.onsubmit = async (e) => {
        e.preventDefault();
        const name = $("#pName").value.trim(), gst = $("#pGst").value.trim().toUpperCase();
        $("#pName").closest(".fld").classList.toggle("bad", !name);
        const gBad = !!gst && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gst); $("#pGst").closest(".fld").classList.toggle("bad", gBad);
        if (!name || gBad) return;
        try {
          const c = await api.put("/me", { name, email: $("#pEm").value.trim() || null, gstin: gst || null, request_retailer: $("#pTrade") ? $("#pTrade").checked : false });
          user.set({ ...(user.get() || {}), name: c.name, email: c.email || "", retailer: c.b2b_status !== "none" });
          toast("Profile saved"); account("profile");
        } catch (err) { toast(err.message); }
      };
    };
    api.token() ? account() : signIn();
  }
});
