/* Dashboard, POS billing, orders, invoices & receipts. */
(function () {
  const { esc, inr, inr2, num, date, dt, pill, today } = VV;

  /* ================= Dashboard ================= */
  VV.route("dashboard", { title: "Dashboard", perm: ["dashboard.view"], render: async (el) => {
    const d = await VV.get("/admin/dashboard");
    const k = d.kpis, max = Math.max(...d.trend.map((t) => t.sales), 1);
    const vmax = Math.max(...d.vendors.map((v) => v.sold), 1);
    el.innerHTML = `${VV.head("Good " + (new Date().getHours() < 12 ? "morning" : new Date().getHours() < 17 ? "afternoon" : "evening") + ", " + esc(VV.user.name.split(" ")[0]), date(new Date()),
        VV.can("pos.use") ? `<a class="btn primary" href="#/pos">${VV.icon("pos")} New bill</a>` : "")}
      <div class="kpis">
        <div class="card kpi"><div class="k">Today's sales</div><div class="v">${inr(k.today_sales)}</div><div class="s">${k.today_orders} orders</div></div>
        <div class="card kpi"><div class="k">This month</div><div class="v">${inr(k.month_sales)}</div><div class="s">Profit ${inr(k.month_profit)}</div></div>
        <div class="card kpi"><div class="k">Total sales</div><div class="v">${inr(k.total_sales)}</div><div class="s">${num(k.total_orders)} orders</div></div>
        <div class="card kpi ${k.pending_orders ? "alert" : ""}"><div class="k">Pending orders</div><div class="v">${k.pending_orders}</div><div class="s"><a href="#/orders">To pack & ship →</a></div></div>
        <div class="card kpi ${d.alerts.out + d.alerts.low ? "alert" : ""}"><div class="k">Stock alerts</div><div class="v">${d.alerts.out + d.alerts.low}</div><div class="s">${d.alerts.out} out · ${d.alerts.low} low · ${d.alerts.over} over</div></div>
        <div class="card kpi"><div class="k">To collect / to pay</div><div class="v" style="font-size:22px">${inr(k.receivables)} / ${inr(k.payables)}</div><div class="s">Customers / vendors</div></div>
      </div>
      <div class="dash">
        <div class="stack">
          <div class="card"><div class="card-head"><h3>Sales, last 30 days</h3><span class="muted small">${inr(d.trend.reduce((s, t) => s + t.sales, 0))}</span></div>
            <div style="padding:6px 18px 14px"><div class="bars">${d.trend.map((t) => `<i style="height:${(t.sales / max) * 100}%" data-t="${date(t.day)} · ${inr(t.sales)}"></i>`).join("")}</div></div></div>
          <div class="card"><div class="card-head"><h3>Recent orders</h3><a class="small" href="#/orders">All orders →</a></div>
            ${VV.table(d.recent, [{ k: "no", label: "Order", f: (r) => `<b>${esc(r.no)}</b>` }, { k: "customer", label: "Customer" }, { k: "channel", label: "Channel", f: (r) => pill(r.channel) },
              { k: "status", label: "Status", f: (r) => pill(r.status) }, VV.money("total", "Total"), { k: "created_at", label: "When", f: (r) => dt(r.created_at) }],
              { onRow: (r) => VV.openOrder(r.id), empty: "No orders yet." })}</div>
        </div>
        <div class="stack">
          <div class="card"><div class="card-head"><h3>Top sarees (30 days)</h3></div>${d.top.length ? d.top.map((t) => `<div class="list-item"><span>${esc(t.name)}<div class="muted small">${t.pieces} sold</div></span><b>${inr(t.sales)}</b></div>`).join("") : '<div class="empty">No sales yet.</div>'}</div>
          <div class="card"><div class="card-head"><h3>Vendor performance (90 days)</h3><a class="small" href="#/vendors/performance">Details →</a></div>
            ${d.vendors.length ? d.vendors.map((v) => `<div class="list-item" style="display:block"><div class="row between small"><span>${esc(v.name)}</span><b>${inr(v.sold)}</b></div><div class="hbar" style="margin-top:6px"><i style="width:${(v.sold / vmax) * 100}%"></i></div></div>`).join("") : '<div class="empty">No vendor sales yet.</div>'}</div>
          <div class="card"><div class="card-head"><h3>Customers</h3><a class="small" href="#/customers">All →</a></div>
            <div class="list-item"><span>Total customers</span><b>${num(d.customers.total)}</b></div>
            <div class="list-item"><span>New in 30 days</span><b>${num(d.customers.new_30d)}</b></div>
            <div class="list-item"><span>Repeat buyers</span><b>${num(d.customers.repeat)}</b></div>
            <div class="list-item"><span>Approved retailers</span><b>${num(d.customers.retailers)}</b></div>
            ${d.customers.retailer_requests ? `<div class="list-item"><span>Retailer requests</span><a class="btn sm gold" href="#/customers/requests">${d.customers.retailer_requests} to review</a></div>` : ""}</div>
        </div>
      </div>`;
  } });

  /* ================= POS ================= */
  const POS = { cart: [], customer: null, payments: [], discount: 0, coupon: "", location_id: null, gstin: "" };
  VV.route("pos", { title: "POS billing", perm: ["pos.use"], render: async (el) => {
    const all = await VV.lookup("locations");
    const locs = (await VV.locOptions(["shop", "exhibition"])).sort((a, b) => (all.find((l) => l.id === a[0]).type === "shop" ? -1 : 0) - (all.find((l) => l.id === b[0]).type === "shop" ? -1 : 0));
    if (!POS.location_id || !locs.some(([id]) => id === POS.location_id)) POS.location_id = locs[0] && locs[0][0];
    const products = await VV.get("/admin/products?status=published");
    el.innerHTML = `<div class="pos">
      <div>
        <div class="row" style="margin-bottom:12px"><h1 class="grow">Billing</h1>
          <select class="inp" id="posLoc" style="width:auto">${locs.map(([id, n]) => `<option value="${id}" ${id === POS.location_id ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></div>
        <div class="pos-scan" id="posScan"></div>
        <div class="row" style="margin-top:10px"><input class="inp" id="posFilter" placeholder="Filter the grid by name, colour or fabric…" style="max-width:360px"><span class="muted small">Tip: a USB/Bluetooth barcode scanner types straight into the box above.</span></div>
        <div class="pos-grid" id="posGrid"></div>
      </div>
      <div class="card cart" id="posCart"></div></div>`;
    el.querySelector("#posLoc").onchange = (e) => (POS.location_id = Number(e.target.value));
    const scan = VV.productPicker(el.querySelector("#posScan"), addToCart, { placeholder: "Scan barcode or type SKU / name, then Enter" });
    setTimeout(() => scan.focus(), 50);
    const grid = el.querySelector("#posGrid");
    const drawGrid = (f = "") => {
      const s = f.toLowerCase();
      grid.innerHTML = products.filter((p) => !s || [p.name, p.color, p.fabric, p.sku].join(" ").toLowerCase().includes(s)).slice(0, 60).map((p) =>
        `<button class="pos-tile ${p.stock ? "" : "off"}" data-id="${p.id}"><img loading="lazy" alt="" src="${esc(VV.img(p, 300))}"><div>${esc(p.name)}<b>${inr(p.price)}</b><span class="muted small">${p.stock} in stock</span></div></button>`).join("");
      grid.querySelectorAll(".pos-tile").forEach((b) => (b.onclick = () => addToCart(products.find((p) => p.id === Number(b.dataset.id)))));
    };
    el.querySelector("#posFilter").oninput = (e) => drawGrid(e.target.value);
    drawGrid();
    drawCart();
  } });

  function addToCart(p) {
    const line = POS.cart.find((l) => l.product_id === p.id);
    if (line) line.qty++;
    else POS.cart.push({ product_id: p.id, name: p.name, sku: p.sku, mrp: p.mrp, price: p.price, base: p.price, qty: 1, stock: p.stock });
    VV.toast(`Added ${p.name}`);
    drawCart();
  }
  const posTotals = () => {
    const sub = POS.cart.reduce((s, l) => s + l.price * l.qty, 0);
    const total = Math.max(0, Math.round((sub - (POS.discount || 0)) * 100) / 100);
    const paid = POS.payments.reduce((s, p) => s + Number(p.amount || 0), 0);
    return { sub, total, paid, due: Math.round((total - paid) * 100) / 100 };
  };
  function drawCart() {
    const c = document.getElementById("posCart");
    if (!c) return;
    const t = posTotals();
    c.innerHTML = `<div class="card-head"><h3>Bill</h3>${POS.cart.length ? '<button class="btn sm ghost danger" id="posClear">Clear</button>' : ""}</div>
      <div style="padding:12px 16px;border-bottom:1px solid var(--line)" id="posCust">${POS.customer
        ? `<div class="row between"><div><b>${esc(POS.customer.name)}</b> · ${esc(POS.customer.phone)}<div class="muted small">${esc(POS.customer.tier || "")} · ${POS.customer.loyalty_points || 0} pts · store credit ${inr(POS.customer.store_credit)}</div></div><button class="btn sm ghost" id="custX">Change</button></div>`
        : `<div class="row"><input class="inp grow" id="custPhone" placeholder="Customer mobile (optional)" inputmode="numeric" maxlength="10"><button class="btn sm" id="custFind">Find / add</button></div>`}</div>
      <div class="cart-lines">${POS.cart.length ? POS.cart.map((l, i) => `<div class="cart-line"><div><b>${esc(l.name)}</b><div class="muted small">${esc(l.sku)} · MRP ${inr(l.mrp)}</div></div>
        <div class="right"><b>${inr(l.price * l.qty)}</b></div>
        <div class="qty"><button data-q="${i}" data-d="-1" aria-label="Less">−</button><span>${l.qty}</span><button data-q="${i}" data-d="1" aria-label="More">+</button></div>
        <div class="right"><button class="btn sm ghost" data-price="${i}">${l.price !== l.base ? "Price " + inr(l.price) : "Edit price"}</button></div></div>`).join("") : '<div class="empty">Scan a barcode or tap a saree to start a bill.</div>'}</div>
      <div class="cart-tot">
        <div class="row"><span>Subtotal (incl. GST)</span><span>${inr2(t.sub)}</span></div>
        <div class="row"><span>Discount</span><span><input class="inp" id="posDisc" type="number" min="0" step="any" value="${POS.discount || ""}" placeholder="0" style="width:100px;height:30px;text-align:right"></span></div>
        <div class="row"><span>Coupon</span><span><input class="inp" id="posCoupon" value="${esc(POS.coupon)}" placeholder="Code" style="width:110px;height:30px;text-transform:uppercase"></span></div>
        <div class="row"><span>Buyer GSTIN (B2B invoice)</span><span><input class="inp" id="posGstin" value="${esc(POS.gstin)}" placeholder="Optional" style="width:170px;height:30px;text-transform:uppercase"></span></div>
        <div class="row grand"><span>Total</span><span>${inr2(t.total)}</span></div>
        ${POS.coupon ? '<div class="muted small">Coupon is applied when the bill is saved.</div>' : ""}
      </div>
      <div style="padding:0 16px 16px" class="stack">
        <div class="pay-modes">${["cash", "upi", "card", "wallet", "voucher", "store_credit"].map((m) => `<button data-pay="${m}">${{ cash: "Cash", upi: "UPI", card: "Card", wallet: "Wallet", voucher: "Gift voucher", store_credit: "Store credit" }[m]}</button>`).join("")}</div>
        ${POS.payments.length ? `<div class="small">${POS.payments.map((p, i) => `<div class="row between"><span>${esc(p.mode.replace("_", " "))}${p.reference ? " · " + esc(p.reference) : ""}${p.voucher_code ? " · " + esc(p.voucher_code) : ""}</span><span>${inr2(p.amount)} <button class="btn sm ghost" data-rmpay="${i}">×</button></span></div>`).join("")}</div>` : ""}
        <div class="row between"><span class="muted">${t.due > 0 ? "Still to pay" : t.due < 0 ? "Change to return" : "Fully paid"}</span><b style="font-size:18px">${inr2(Math.abs(t.due))}</b></div>
        <button class="btn primary lg" id="posDone" ${!POS.cart.length || t.due > 0.009 ? "disabled" : ""}>Complete sale & print</button>
      </div>`;
    const $ = (s) => c.querySelector(s);
    $("#posClear") && ($("#posClear").onclick = () => { Object.assign(POS, { cart: [], customer: null, payments: [], discount: 0, coupon: "", gstin: "" }); drawCart(); });
    c.querySelectorAll("[data-q]").forEach((b) => (b.onclick = () => { const l = POS.cart[b.dataset.q]; l.qty += Number(b.dataset.d); if (l.qty < 1) POS.cart.splice(b.dataset.q, 1); drawCart(); }));
    c.querySelectorAll("[data-price]").forEach((b) => (b.onclick = () => {
      const l = POS.cart[b.dataset.price];
      VV.formModal({ title: `Price for ${l.name}`, size: "narrow", cols: "", fields: [{ k: "price", label: "Unit price incl. GST", type: "number", req: true, hint: `List price ${inr(l.base)}, MRP ${inr(l.mrp)}` }], data: { price: l.price },
        onSave: (v) => { if (v.price > l.mrp) throw new Error("Price can't be above MRP"); l.price = v.price; drawCart(); } });
    }));
    $("#posDisc").onchange = (e) => { POS.discount = Number(e.target.value) || 0; drawCart(); };
    $("#posCoupon").onchange = (e) => { POS.coupon = e.target.value.trim().toUpperCase(); drawCart(); };
    $("#posGstin").onchange = (e) => { POS.gstin = e.target.value.trim().toUpperCase(); };
    if ($("#custX")) $("#custX").onclick = () => { POS.customer = null; POS.payments = POS.payments.filter((p) => p.mode !== "store_credit"); drawCart(); };
    if ($("#custFind")) {
      const find = async () => {
        const phone = $("#custPhone").value.replace(/\D/g, "");
        if (phone.length !== 10) return VV.toast("Enter a 10-digit mobile number");
        const found = (await VV.get("/admin/customers?q=" + phone)).find((x) => x.phone === phone);
        if (found) { POS.customer = found; return drawCart(); }
        VV.formModal({ title: "New customer", size: "narrow", cols: "", fields: [{ k: "name", label: "Name", req: true }, { k: "phone", label: "Mobile", req: true, value: phone }, { k: "email", label: "Email", type: "email" }],
          onSave: async (v) => { POS.customer = await VV.post("/admin/customers", v); drawCart(); } });
      };
      $("#custFind").onclick = find;
      $("#custPhone").onkeydown = (e) => e.key === "Enter" && find();
    }
    c.querySelectorAll("[data-pay]").forEach((b) => (b.onclick = () => {
      const mode = b.dataset.pay, due = Math.max(posTotals().due, 0);
      if (mode === "store_credit" && !POS.customer) return VV.toast("Add the customer first");
      const fields = [{ k: "amount", label: "Amount", type: "number", req: true, value: mode === "store_credit" ? Math.min(due, POS.customer.store_credit) : due }];
      if (["upi", "card", "wallet"].includes(mode)) fields.push({ k: "reference", label: mode === "card" ? "Card last 4 / approval code" : "Transaction reference", hint: "Optional" });
      if (mode === "voucher") fields.unshift({ k: "voucher_code", label: "Voucher code", req: true });
      VV.formModal({ title: `Pay by ${mode.replace("_", " ")}`, size: "narrow", cols: "", fields, saveLabel: "Add payment", onSave: async (v) => {
        if (!(v.amount > 0)) throw new Error("Enter an amount");
        if (mode === "voucher") { const g = await VV.get("/admin/gift-vouchers/check/" + encodeURIComponent(v.voucher_code)); if (g.balance < v.amount) throw new Error(`Voucher balance is only ${inr(g.balance)}`); }
        POS.payments.push({ mode, ...v });
        drawCart();
      } });
    }));
    c.querySelectorAll("[data-rmpay]").forEach((b) => (b.onclick = () => { POS.payments.splice(b.dataset.rmpay, 1); drawCart(); }));
    $("#posDone").onclick = completeSale;
  }
  async function completeSale() {
    const t = posTotals();
    // cash change: record only what the bill needs
    const pays = POS.payments.map((p) => ({ ...p }));
    let over = Math.round((t.paid - t.total) * 100) / 100;
    for (const p of pays.filter((x) => x.mode === "cash")) { const cut = Math.min(over, p.amount); p.amount -= cut; over -= cut; }
    try {
      const order = await VV.post("/admin/pos/sale", { location_id: POS.location_id, customer_id: POS.customer && POS.customer.id, gstin: POS.gstin || undefined, coupon: POS.coupon || undefined,
        manual_discount: POS.discount || 0, items: POS.cart.map((l) => ({ product_id: l.product_id, qty: l.qty, price: l.price !== l.base ? l.price : undefined })), payments: pays.filter((p) => p.amount > 0) });
      const change = Math.max(0, Math.round((t.paid - order.total) * 100) / 100);
      Object.assign(POS, { cart: [], customer: null, payments: [], discount: 0, coupon: "", gstin: "" });
      VV.modal({ title: "Sale complete", size: "narrow", body: `<div class="stack"><div class="kpi" style="padding:0"><div class="k">${esc(order.no)} · ${esc(order.invoice_no)}</div><div class="v">${inr2(order.total)}</div>
        ${change ? `<div class="callout warn" style="margin-top:8px">Return change: <b>${inr2(change)}</b></div>` : ""}</div></div>`,
        foot: `<button class="btn" id="pA4">GST invoice (A4)</button><button class="btn primary" id="pRcpt">Print receipt</button>`,
        onOpen: (el) => { el.querySelector("#pRcpt").onclick = () => VV.printReceipt(order.invoice_no); el.querySelector("#pA4").onclick = () => VV.printInvoice(order.invoice_no); } });
      VV.printReceipt(order.invoice_no);
      VV.refresh();
    } catch (e) { VV.fail(e); }
  }

  /* ================= Invoices & receipts ================= */
  async function invoiceData(no) { return VV.get("/admin/invoices/" + encodeURIComponent(no)); }
  const words = (n) => {
    const a = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
    const b = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
    const two = (x) => (x < 20 ? a[x] : b[Math.floor(x / 10)] + (x % 10 ? " " + a[x % 10] : ""));
    const three = (x) => (x >= 100 ? a[Math.floor(x / 100)] + " Hundred" + (x % 100 ? " " + two(x % 100) : "") : two(x));
    let r = Math.floor(n), s = "";
    const cr = Math.floor(r / 1e7); r %= 1e7; const lk = Math.floor(r / 1e5); r %= 1e5; const th = Math.floor(r / 1e3); r %= 1e3;
    if (cr) s += three(cr) + " Crore "; if (lk) s += two(lk) + " Lakh "; if (th) s += two(th) + " Thousand "; if (r) s += three(r);
    const p = Math.round((n - Math.floor(n)) * 100);
    return "Rupees " + (s.trim() || "Zero") + (p ? " and " + two(p) + " Paise" : "") + " Only";
  };
  VV.printInvoice = async (no) => {
    try {
      const { invoice: inv, order: o, store, terms, hsn } = await invoiceData(no);
      const intra = inv.igst === 0;
      VV.print(`<div class="invoice">
        <div class="head"><div><h1>${esc(store.name)}</h1><div>${esc(store.legal_name || "")}</div><div>${esc(store.address || "")}</div><div>${esc(store.phone || "")} · ${esc(store.email || "")}</div><div><b>GSTIN: ${esc(store.gstin || "—")}</b></div></div>
          <div style="text-align:right"><h2 style="margin:0">TAX INVOICE</h2><div>Invoice <b>${esc(inv.no)}</b></div><div>Date ${date(inv.invoice_date)}</div><div>Order ${esc(o.no)} (${esc(o.channel)})</div><div>Place of supply: ${esc(inv.place_of_supply)}</div></div></div>
        <div class="parties"><div><b>Bill to</b><div>${esc(o.business_name || o.customer || o.ship_name || "Walk-in customer")}</div><div>${esc(o.customer_phone || o.ship_phone || "")}</div>${o.gstin ? `<div>GSTIN: <b>${esc(o.gstin)}</b></div>` : ""}</div>
          ${o.ship_line1 ? `<div><b>Ship to</b><div>${esc(o.ship_name)}</div><div>${esc(o.ship_line1)} ${esc(o.ship_line2 || "")}</div><div>${esc(o.ship_city)}, ${esc(o.ship_state)} – ${esc(o.ship_pincode)}</div></div>` : "<div></div>"}</div>
        <table><thead><tr><th>#</th><th>Item</th><th>HSN</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Taxable</th><th class="r">GST</th><th class="r">Amount</th></tr></thead>
          <tbody>${o.items.map((it, i) => `<tr><td>${i + 1}</td><td>${esc(it.name)}<br><small>${esc(it.sku)}</small></td><td>${esc(it.hsn_code)}</td><td class="r">${it.qty}</td><td class="r">${inr2(it.price)}</td><td class="r">${inr2(it.total - it.tax)}</td><td class="r">${it.gst_rate}%<br>${inr2(it.tax)}</td><td class="r">${inr2(it.total)}</td></tr>`).join("")}
          ${o.shipping ? `<tr><td></td><td>Delivery charges</td><td>9965</td><td class="r">1</td><td></td><td></td><td class="r">18%</td><td class="r">${inr2(o.shipping)}</td></tr>` : ""}
          ${o.cod_fee ? `<tr><td></td><td>Cash on delivery fee</td><td>9965</td><td class="r">1</td><td></td><td></td><td class="r">18%</td><td class="r">${inr2(o.cod_fee)}</td></tr>` : ""}</tbody></table>
        <table style="width:60%;margin-left:auto"><tbody>
          ${o.discount ? `<tr><td>Discount${o.coupon_code ? " (" + esc(o.coupon_code) + ")" : ""}</td><td class="r">− ${inr2(o.discount)}</td></tr>` : ""}
          <tr><td>Taxable value</td><td class="r">${inr2(inv.taxable)}</td></tr>
          ${intra ? `<tr><td>CGST</td><td class="r">${inr2(inv.cgst)}</td></tr><tr><td>SGST</td><td class="r">${inr2(inv.sgst)}</td></tr>` : `<tr><td>IGST</td><td class="r">${inr2(inv.igst)}</td></tr>`}
          <tr><th>Total</th><th class="r">${inr2(inv.total)}</th></tr><tr><td>Paid</td><td class="r">${inr2(o.paid)}</td></tr></tbody></table>
        <p><b>${words(inv.total)}</b></p>
        <table><thead><tr><th>HSN</th><th class="r">GST rate</th><th class="r">Taxable</th>${intra ? '<th class="r">CGST</th><th class="r">SGST</th>' : '<th class="r">IGST</th>'}</tr></thead>
          <tbody>${hsn.map((x) => `<tr><td>${esc(x.hsn)}</td><td class="r">${x.rate}%</td><td class="r">${inr2(x.taxable)}</td>${intra ? `<td class="r">${inr2(x.tax / 2)}</td><td class="r">${inr2(x.tax / 2)}</td>` : `<td class="r">${inr2(x.tax)}</td>`}</tr>`).join("")}</tbody></table>
        <div class="row between" style="margin-top:18px;align-items:flex-end"><div style="max-width:60%"><small>${esc(terms || "")}</small><div style="margin-top:6px">${VV.barcodeSvg(inv.no, { height: 34 }).replace("<svg", '<svg style="width:210px;height:40px"')}</div></div>
          <div style="text-align:right">For ${esc(store.name)}<br><br><br>Authorised signatory</div></div></div>`);
    } catch (e) { VV.fail(e); }
  };
  VV.printReceipt = async (no) => {
    try {
      const { invoice: inv, order: o, store } = await invoiceData(no);
      VV.print(`<div class="receipt"><div class="c"><b style="font-size:15px">${esc(store.name.toUpperCase())}</b><br>${esc(store.address || "")}<br>${esc(store.phone || "")}<br>GSTIN ${esc(store.gstin || "—")}</div><hr>
        <div>Bill: ${esc(inv.no)}<br>Date: ${dt(o.created_at)}<br>${o.customer ? "Customer: " + esc(o.customer) + "<br>" : ""}Cashier: ${esc(o.created_by_name || "")}</div><hr>
        <table>${o.items.map((it) => `<tr><td colspan="2">${esc(it.name)}</td></tr><tr><td>${it.qty} × ${inr2(it.price)}</td><td style="text-align:right">${inr2(it.total)}</td></tr>`).join("")}</table><hr>
        <table>${o.discount ? `<tr><td>Discount</td><td style="text-align:right">-${inr2(o.discount)}</td></tr>` : ""}
          <tr><td>Taxable</td><td style="text-align:right">${inr2(inv.taxable)}</td></tr>${inv.igst ? `<tr><td>IGST</td><td style="text-align:right">${inr2(inv.igst)}</td></tr>` : `<tr><td>CGST</td><td style="text-align:right">${inr2(inv.cgst)}</td></tr><tr><td>SGST</td><td style="text-align:right">${inr2(inv.sgst)}</td></tr>`}
          <tr><td><b>TOTAL</b></td><td style="text-align:right"><b>${inr2(inv.total)}</b></td></tr>${o.payments.filter((p) => p.amount > 0).map((p) => `<tr><td>${esc(p.mode.toUpperCase())}</td><td style="text-align:right">${inr2(p.amount)}</td></tr>`).join("")}</table><hr>
        <div class="c">Thank you for shopping with us!<br>Exchange within 7 days with tags intact.<div style="margin:6px auto 0;width:60mm">${VV.barcodeSvg(inv.no, { height: 30, text: false })}</div></div></div>`);
    } catch (e) { VV.fail(e); }
  };

  /* ================= Orders ================= */
  VV.route("orders", { title: "Orders", perm: ["orders.read", "sales.read"], render: async (el, [id]) => {
    const st = VV.ordersFilter || (VV.ordersFilter = { channel: "", status: "", q: "" });
    el.innerHTML = `${VV.head("Orders", "Online, POS, exhibition and B2B orders in one place.")}
      <div class="filters"><input class="inp" id="oq" placeholder="Order no, name or mobile" value="${esc(st.q)}">
        <select class="inp" id="oc"><option value="">All channels</option>${["online", "pos", "exhibition", "b2b"].map((c) => `<option ${st.channel === c ? "selected" : ""}>${c}</option>`).join("")}</select>
        <select class="inp" id="os"><option value="">Any status</option>${["new", "confirmed", "packed", "shipped", "delivered", "returned", "cancelled"].map((c) => `<option ${st.status === c ? "selected" : ""}>${c}</option>`).join("")}</select>
        <button class="btn" id="oexp">Export CSV</button></div><div class="card" id="olist"></div>`;
    const cols = [{ k: "no", label: "Order", f: (r) => `<b>${esc(r.no)}</b><div class="muted small">${esc(r.invoice_no || "")}</div>` }, { k: "created_at", label: "Date", f: (r) => dt(r.created_at), raw: (r) => r.created_at },
      { k: "customer", label: "Customer", f: (r) => esc(r.customer || r.ship_name || "Walk-in") }, { k: "channel", label: "Channel", f: (r) => pill(r.channel) }, { k: "location", label: "Location" },
      { k: "pieces", label: "Pcs", cls: "num" }, { k: "status", label: "Status", f: (r) => pill(r.status) }, { k: "payment_status", label: "Payment", f: (r) => pill(r.payment_status) }, VV.money("total", "Total")];
    let rows = [];
    const load = async () => {
      const qs = new URLSearchParams(Object.entries(st).filter(([, v]) => v)).toString();
      rows = await VV.get("/admin/orders?" + qs);
      el.querySelector("#olist").innerHTML = VV.table(rows, cols, { onRow: (r) => VV.openOrder(r.id), empty: "No orders match." });
    };
    let t;
    el.querySelector("#oq").oninput = (e) => { st.q = e.target.value; clearTimeout(t); t = setTimeout(load, 250); };
    el.querySelector("#oc").onchange = (e) => { st.channel = e.target.value; load(); };
    el.querySelector("#os").onchange = (e) => { st.status = e.target.value; load(); };
    el.querySelector("#oexp").onclick = () => VV.csv("orders", rows, cols);
    await load();
    if (id) VV.openOrder(Number(id));
  } });

  VV.openOrder = async (id) => {
    const o = await VV.get("/admin/orders/" + id);
    const next = { new: "confirmed", confirmed: "packed", packed: "shipped", shipped: "delivered" }[o.status];
    const canWrite = VV.can("orders.write");
    const returnable = o.items.some((i) => i.qty > i.returned_qty) && !["cancelled"].includes(o.status);
    VV.modal({ title: `Order ${o.no}`, size: "wide", body: `<div class="grid g3" style="align-items:start">
      <div class="span2 stack">
        <div class="row">${pill(o.channel)} ${pill(o.status)} ${pill(o.payment_status)} <span class="muted small">${dt(o.created_at)} · ${esc(o.location)}${o.created_by_name ? " · by " + esc(o.created_by_name) : ""}</span></div>
        ${VV.table(o.items, [{ k: "name", label: "Item", f: (r) => `${esc(r.name)}<div class="muted small">${esc(r.sku)} · HSN ${esc(r.hsn_code)}</div>` }, { k: "qty", label: "Qty", cls: "num", f: (r) => r.qty + (r.returned_qty ? ` <span class="pill bad">${r.returned_qty} returned</span>` : "") },
          { k: "price", label: "Rate", cls: "num", f: (r) => inr2(r.price) }, { k: "tax", label: "GST", cls: "num", f: (r) => `${r.gst_rate}% · ${inr2(r.tax)}` }, { k: "total", label: "Amount", cls: "num", f: (r) => inr2(r.total) }])}
        <div class="grid g2"><dl class="kv"><dt>Subtotal</dt><dd>${inr2(o.subtotal)}</dd><dt>Discount</dt><dd>${o.discount ? "− " + inr2(o.discount) + (o.coupon_code ? ` (${esc(o.coupon_code)})` : "") : "—"}</dd>
          <dt>Shipping</dt><dd>${inr2(o.shipping)}${o.cod_fee ? " + COD " + inr2(o.cod_fee) : ""}</dd><dt>GST included</dt><dd>${inr2(o.tax)}</dd><dt><b>Total</b></dt><dd><b>${inr2(o.total)}</b></dd><dt>Paid</dt><dd>${inr2(o.paid)}</dd></dl>
          <dl class="kv"><dt>Customer</dt><dd>${esc(o.business_name || o.customer || "Walk-in")}${o.customer_phone ? "<br>" + esc(o.customer_phone) : ""}</dd>${o.gstin ? `<dt>GSTIN</dt><dd>${esc(o.gstin)}</dd>` : ""}
          ${o.ship_line1 ? `<dt>Deliver to</dt><dd>${esc(o.ship_name)}, ${esc(o.ship_phone)}<br>${esc(o.ship_line1)} ${esc(o.ship_line2 || "")}<br>${esc(o.ship_city)}, ${esc(o.ship_state)} – ${esc(o.ship_pincode)}<br>${o.ship_method === "exp" ? "Express" : "Standard"} delivery</dd>` : ""}
          ${o.notes ? `<dt>Notes</dt><dd>${esc(o.notes)}</dd>` : ""}</dl></div>
        ${o.payments.length ? `<h3>Payments</h3>${VV.table(o.payments, [{ k: "received_at", label: "When", f: (r) => dt(r.received_at) }, { k: "mode", label: "Mode", f: (r) => pill(r.mode) }, { k: "reference", label: "Reference" }, { k: "status", label: "Status", f: (r) => pill(r.status) }, { k: "amount", label: "Amount", cls: "num", f: (r) => inr2(r.amount) }])}` : ""}
        ${o.shipments.length ? `<h3>Shipments</h3>${o.shipments.map((s) => `<div class="card pad small"><div class="row between"><b>${esc(s.courier)} ${s.awb ? "· AWB " + esc(s.awb) : ""}</b>${pill(s.status)}</div>${s.tracking_url ? `<a href="${esc(s.tracking_url)}" target="_blank" rel="noopener">Track on courier site →</a>` : ""}
          ${canWrite && s.status !== "delivered" ? `<div class="row" style="margin-top:8px"><select class="inp" data-ev="${s.id}" style="width:auto"><option value="">Update status…</option><option value="in_transit">In transit</option><option value="out_for_delivery">Out for delivery</option><option value="delivered">Delivered</option><option value="rto">Returned to origin</option></select></div>` : ""}</div>`).join("")}` : ""}
        ${o.returns.length ? `<h3>Returns</h3>${VV.table(o.returns, [{ k: "no", label: "Return" }, { k: "condition", label: "Condition", f: (r) => pill(r.condition === "damaged" ? "damaged" : "received", r.condition) }, { k: "refund_mode", label: "Refund" }, { k: "amount", label: "Amount", cls: "num", f: (r) => inr2(r.amount) }])}` : ""}
      </div>
      <div class="stack"><div class="card pad"><h3 style="margin-bottom:10px">Timeline</h3><ul class="timeline">${o.history.map((h) => `<li><b style="text-transform:capitalize">${esc(h.status)}</b> <span class="muted small">${dt(h.created_at)}</span>${h.note ? `<div class="muted small">${esc(h.note)}</div>` : ""}${h.user_name ? `<div class="muted small">${esc(h.user_name)}</div>` : ""}</li>`).join("")}</ul></div>
        <div class="stack">${o.invoice ? `<button class="btn" id="oInv">Print GST invoice</button><button class="btn" id="oRcpt">Print receipt</button>` : ""}
          ${canWrite && next ? `<button class="btn primary" id="oNext">Mark as ${next}</button>` : ""}
          ${canWrite && ["confirmed", "packed", "new"].includes(o.status) && o.channel === "online" ? `<button class="btn" id="oShip">Ship with courier…</button>` : ""}
          ${o.paid < o.total - 0.009 && o.status !== "cancelled" && VV.can("sales.write", "pos.use", "accounts.write") ? `<button class="btn" id="oPay">Record payment</button>` : ""}
          ${returnable && VV.can("sales.write", "orders.write") ? `<button class="btn" id="oRet">Return / exchange…</button>` : ""}
          ${canWrite && ["new", "confirmed", "packed"].includes(o.status) ? `<button class="btn danger" id="oCancel">Cancel order</button>` : ""}</div></div></div>`,
      onOpen: (el, close) => {
        const $ = (s) => el.querySelector(s);
        const reopen = () => { close(); VV.openOrder(id); VV.refresh(); };
        $("#oInv") && ($("#oInv").onclick = () => VV.printInvoice(o.invoice.no));
        $("#oRcpt") && ($("#oRcpt").onclick = () => VV.printReceipt(o.invoice.no));
        $("#oNext") && ($("#oNext").onclick = async () => { try { await VV.put(`/admin/orders/${id}/status`, { status: next }); VV.toast(`Marked ${next}`, "ok"); reopen(); } catch (e) { VV.fail(e); } });
        $("#oCancel") && ($("#oCancel").onclick = async () => {
          if (!(await VV.confirm("Cancel order?", `Stock goes back to ${esc(o.location)}${o.paid ? ` and ${inr2(o.paid)} paid is added to the customer's store credit` : ""}.`, "Cancel order", true))) return;
          try { await VV.put(`/admin/orders/${id}/status`, { status: "cancelled" }); reopen(); } catch (e) { VV.fail(e); }
        });
        el.querySelectorAll("[data-ev]").forEach((s) => (s.onchange = async () => { if (!s.value) return; try { await VV.post(`/admin/shipments/${s.dataset.ev}/events`, { status: s.value }); reopen(); } catch (e) { VV.fail(e); } }));
        $("#oShip") && ($("#oShip").onclick = async () => {
          const couriers = await VV.lookup("couriers");
          VV.formModal({ title: `Ship ${o.no}`, size: "narrow", cols: "", fields: [{ k: "courier", label: "Courier", type: "select", req: true, options: couriers.map((c) => [c.name, c.name]) }, { k: "awb", label: "AWB / tracking number", hint: "The customer gets an SMS/WhatsApp with the tracking link." }],
            onSave: async (v) => { await VV.post(`/admin/orders/${id}/shipments`, v); VV.toast("Shipped", "ok"); setTimeout(reopen); } });
        });
        $("#oPay") && ($("#oPay").onclick = () => VV.formModal({ title: "Record payment", size: "narrow", cols: "", fields: [{ k: "amount", label: "Amount", type: "number", req: true, value: Math.round((o.total - o.paid) * 100) / 100 },
          { k: "mode", label: "Mode", type: "select", req: true, blank: false, options: [["cash", "Cash"], ["upi", "UPI"], ["card", "Card"], ["bank", "Bank transfer"], ["wallet", "Wallet"]] }, { k: "reference", label: "Reference" }],
          onSave: async (v) => { await VV.post("/admin/payments", { ...v, order_id: id }); setTimeout(reopen); } }));
        $("#oRet") && ($("#oRet").onclick = () => returnDialog(o, reopen));
      } });
  };

  function returnDialog(o, done) {
    const items = o.items.filter((i) => i.qty > i.returned_qty);
    VV.modal({ title: `Return against ${o.no}`, body: `<div class="stack">
      ${VV.table(items, [{ k: "name", label: "Item" }, { k: "price", label: "Rate", cls: "num", f: (r) => inr2(r.total / r.qty) }, { k: "q", label: "Return qty", f: (r) => `<input class="inp" type="number" min="0" max="${r.qty - r.returned_qty}" value="0" data-ret="${r.id}" style="width:80px">` }])}
      <div class="grid g2"><label class="f">Condition <select class="inp" id="rCond"><option value="resellable">Good — back on sale</option><option value="damaged">Damaged — move to Damaged goods</option></select></label>
        <label class="f">Refund as <select class="inp" id="rMode"><option value="store_credit">Store credit</option><option value="cash">Cash</option><option value="upi">UPI</option><option value="bank">Bank transfer</option>
          <option value="original">Original payment method</option>${o.channel === "b2b" ? '<option value="adjust_balance">Reduce amount due (credit note)</option>' : ""}</select></label>
        <label class="f span-all">Reason <input class="inp" id="rReason" placeholder="e.g. colour mismatch, zari pulled, exchange for another saree"></label></div>
      <div class="callout">For an exchange: refund to store credit here, then bill the new saree at POS and pay with store credit.</div></div>`,
      foot: `<button class="btn" data-close>Cancel</button><button class="btn primary" id="rSave">Record return</button>`,
      onOpen: (el, close) => {
        el.querySelector("#rSave").onclick = async () => {
          const its = [...el.querySelectorAll("[data-ret]")].map((x) => ({ order_item_id: Number(x.dataset.ret), qty: Number(x.value) })).filter((x) => x.qty > 0);
          if (!its.length) return VV.toast("Enter a quantity to return");
          try {
            const r = await VV.post("/admin/sales/returns", { order_id: o.id, items: its, condition: el.querySelector("#rCond").value, refund_mode: el.querySelector("#rMode").value, reason: el.querySelector("#rReason").value });
            VV.toast(`Return ${r.no} recorded — ${inr2(r.amount)}`, "ok");
            close(); done();
          } catch (e) { VV.fail(e); }
        };
      } });
  }
  VV.returnDialog = returnDialog;
})();
