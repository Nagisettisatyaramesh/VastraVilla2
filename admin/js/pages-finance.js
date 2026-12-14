/* Accounts (P&L, balance sheet, trial balance, ledgers, cash book, expenses, bank reconciliation), GST, reports. */
(function () {
  const { esc, inr, inr2, num, date, dt, pill, today, daysAgo } = VV;
  const fyStart = () => { const d = new Date(); const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1; return `${y}-04-01`; };
  const monthStart = () => today().slice(0, 8) + "01";

  /** Renders a date-range bar; calls load(from,to) now and on change. */
  function rangeBar(box, from, to, load, extra = "") {
    box.innerHTML = `<div class="filters" style="align-items:flex-end">${VV.rangeInputs(from, to)}
      <div class="row"><button class="btn sm" data-r="month">This month</button><button class="btn sm" data-r="fy">This FY</button><button class="btn sm" data-r="30">Last 30 days</button></div>${extra}</div><div class="rb-out"></div>`;
    const go = () => load(box.querySelector("#rFrom").value, box.querySelector("#rTo").value, box.querySelector(".rb-out"));
    box.querySelector("#rFrom").onchange = go;
    box.querySelector("#rTo").onchange = go;
    box.querySelectorAll("[data-r]").forEach((b) => (b.onclick = () => {
      box.querySelector("#rFrom").value = b.dataset.r === "month" ? monthStart() : b.dataset.r === "fy" ? fyStart() : daysAgo(30);
      box.querySelector("#rTo").value = today();
      go();
    }));
    go();
    return go;
  }
  const line = (label, v, strong, indent) => `<div class="list-item" style="${indent ? "padding-left:34px" : ""}"><span>${strong ? `<b>${label}</b>` : label}</span><span class="num">${strong ? `<b>${inr2(v)}</b>` : inr2(v)}</span></div>`;

  /* ================= Accounts ================= */
  VV.route("accounts", { title: "Accounts", perm: ["accounts.read"], render: async (el, [tab = "pnl"]) => {
    const w = VV.can("accounts.write");
    el.innerHTML = `${VV.head("Accounts", "Books are kept automatically from every sale, purchase, payment and return.", tab === "expenses" && w ? '<button class="btn primary" id="eNew">+ Expense</button>' : "")}
      ${VV.tabs([["pnl", "Profit & loss"], ["balance", "Balance sheet"], ["trial", "Trial balance"], ["ledger", "Ledger"], ["cashbook", "Cash book"], ["expenses", "Expenses"], ["bank", "Bank reconciliation"]], tab, "accounts")}<div id="abox"></div>`;
    const box = el.querySelector("#abox");
    if (tab === "pnl") rangeBar(box, fyStart(), today(), async (f, t, out) => {
      const p = await VV.get(`/admin/accounts/pnl?from=${f}&to=${t}`);
      out.innerHTML = `<div class="grid g2" style="align-items:start"><div class="card"><div class="card-head"><h3>Profit & loss</h3><span class="muted small">${date(f)} – ${date(t)}</span></div>
        ${line("Sales (excl. GST)", p.sales)}${line("Less: returns", -p.returns, false, true)}${line("Net sales", p.net_sales, true)}${line("Less: cost of goods sold", -p.cogs, false, true)}${line("Gross profit", p.gross_profit, true)}
        ${p.commission ? line("Marketplace commission", p.commission) : ""}${line("Less: operating expenses", -p.operating_expenses, false, true)}${p.stock_adjustment ? line("Less: stock adjustments / shrinkage", -p.stock_adjustment, false, true) : ""}${p.loyalty_cost ? line("Less: loyalty & credit given", -p.loyalty_cost, false, true) : ""}
        <div class="list-item" style="background:var(--ivory)"><b>Net profit</b><b class="num" style="font-size:18px;color:${p.net_profit < 0 ? "var(--bad)" : "var(--ok)"}">${inr2(p.net_profit)}</b></div></div>
        <div class="card"><div class="card-head"><h3>Expenses by category</h3></div>${p.expenses.length ? p.expenses.map((e) => line(esc(e.category), e.amount)).join("") : '<div class="empty">No expenses recorded.</div>'}
          <div class="list-item"><span class="muted small">Gross margin</span><b>${p.net_sales ? Math.round((p.gross_profit / p.net_sales) * 100) : 0}%</b></div></div></div>`;
    });
    if (tab === "balance") {
      const b = await VV.get("/admin/accounts/balance-sheet");
      const col = (title, rows, total) => `<div class="card"><div class="card-head"><h3>${title}</h3></div>${rows.map((r) => line(esc(r.name), r.amount)).join("") || '<div class="empty">—</div>'}${total != null ? `<div class="list-item" style="background:var(--ivory)"><b>Total</b><b class="num">${inr2(total)}</b></div>` : ""}</div>`;
      box.innerHTML = `<p class="muted">As on ${date(b.to)}. ${Math.abs(b.total_assets - b.total_liabilities_equity) < 0.05 ? pill("ok", "balanced") : pill("bad", "not balanced")}</p>
        <div class="grid g2" style="align-items:start">${col("Assets", b.assets, b.total_assets)}<div class="stack">${col("Liabilities", b.liabilities)}${col("Owner's equity", b.equity)}<div class="card"><div class="list-item" style="background:var(--ivory)"><b>Total liabilities & equity</b><b class="num">${inr2(b.total_liabilities_equity)}</b></div></div></div></div>`;
    }
    if (tab === "trial") {
      const rows = await VV.get("/admin/accounts/trial-balance");
      box.innerHTML = `<div class="card">${VV.table(rows, [{ k: "name", label: "Account", f: (r) => `<a href="#/accounts/ledger" data-acc="${esc(r.account)}">${esc(r.name)}</a>` }, { k: "type", label: "Type", f: (r) => pill(r.type) }, { k: "debit", label: "Debit", cls: "num", sum: true, f: (r) => inr2(r.debit) },
        { k: "credit", label: "Credit", cls: "num", sum: true, f: (r) => inr2(r.credit) }, { k: "balance", label: "Balance", cls: "num", f: (r) => `${inr2(Math.abs(r.balance))} ${r.balance >= 0 ? "Dr" : "Cr"}` }])}</div>`;
      box.querySelectorAll("[data-acc]").forEach((a) => (a.onclick = () => (VV.ledgerAccount = a.dataset.acc)));
    }
    if (tab === "ledger") {
      const chart = await VV.get("/admin/accounts/chart");
      const acc = VV.ledgerAccount || "cash";
      rangeBar(box, monthStart(), today(), async (f, t, out) => {
        const a = box.querySelector("#lAcc").value;
        const d = await VV.get(`/admin/accounts/ledger?account=${a}&from=${f}&to=${t}`);
        out.innerHTML = `<div class="card">${VV.table(d.rows, [{ k: "entry_date", label: "Date", f: (r) => date(r.entry_date) }, { k: "narration", label: "Particulars" }, { k: "ref_id", label: "Ref", f: (r) => `<span class="muted small">${esc(r.ref_type)}</span> ${esc(r.ref_id)}` },
          { k: "debit", label: "Debit", cls: "num", f: (r) => (r.debit ? inr2(r.debit) : "") }, { k: "credit", label: "Credit", cls: "num", f: (r) => (r.credit ? inr2(r.credit) : "") }, { k: "balance", label: "Balance", cls: "num", f: (r) => inr2(r.balance) }],
          { empty: "No entries in this period.", foot: `<tfoot><tr><td colspan="5">Opening ${inr2(d.opening)} → closing</td><td class="num">${inr2(d.closing)}</td></tr></tfoot>` })}</div>`;
      }, `<label class="f">Account <select class="inp" id="lAcc">${Object.entries(chart).map(([k, [n]]) => `<option value="${k}" ${k === acc ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>`);
      box.querySelector("#lAcc").onchange = () => box.querySelector("#rFrom").onchange();
    }
    if (tab === "cashbook") rangeBar(box, monthStart(), today(), async (f, t, out) => {
      const d = await VV.get(`/admin/accounts/cashbook?from=${f}&to=${t}`);
      out.innerHTML = `<div class="kpis"><div class="card kpi"><div class="k">Opening cash</div><div class="v">${inr2(d.opening)}</div></div><div class="card kpi"><div class="k">Cash in</div><div class="v">${inr2(d.rows.reduce((s, r) => s + r.debit, 0))}</div></div>
        <div class="card kpi"><div class="k">Cash out</div><div class="v">${inr2(d.rows.reduce((s, r) => s + r.credit, 0))}</div></div><div class="card kpi"><div class="k">Closing cash</div><div class="v">${inr2(d.closing)}</div></div></div>
        <div class="card">${VV.table(d.rows, [{ k: "entry_date", label: "Date", f: (r) => date(r.entry_date) }, { k: "narration", label: "Particulars" }, { k: "ref_id", label: "Ref" }, { k: "debit", label: "In", cls: "num", f: (r) => (r.debit ? inr2(r.debit) : "") },
          { k: "credit", label: "Out", cls: "num", f: (r) => (r.credit ? inr2(r.credit) : "") }, { k: "balance", label: "Balance", cls: "num", f: (r) => inr2(r.balance) }], { empty: "No cash entries in this period." })}</div>`;
    });
    if (tab === "expenses") {
      rangeBar(box, monthStart(), today(), async (f, t, out) => {
        const rows = await VV.get(`/admin/accounts/expenses?from=${f}&to=${t}`);
        out.innerHTML = `<div class="card">${VV.table(rows, [{ k: "spent_on", label: "Date", f: (r) => date(r.spent_on) }, { k: "category", label: "Category" }, { k: "note", label: "Note" }, { k: "mode", label: "Paid by", f: (r) => pill(r.mode) }, { k: "user_name", label: "By" },
          { k: "amount", label: "Amount", cls: "num", sum: true, f: (r) => inr2(r.amount) }], { empty: "No expenses in this period." })}</div>`;
      });
      el.querySelector("#eNew") && (el.querySelector("#eNew").onclick = () => VV.formModal({ title: "Record expense", size: "narrow", cols: "", fields: [{ k: "spent_on", label: "Date", type: "date", value: today() },
        { k: "category", label: "Category", type: "select", req: true, options: ["Rent", "Salaries", "Electricity", "Internet & phone", "Packing material", "Courier charges", "Marketing", "Exhibition stall", "Travel", "Repairs", "Bank charges", "Professional fees", "Other"].map((x) => [x, x]) },
        { k: "amount", label: "Amount", type: "number", req: true }, { k: "mode", label: "Paid by", type: "select", blank: false, options: [["cash", "Cash"], ["bank", "Bank"], ["upi", "UPI"], ["card", "Card"]] }, { k: "note", label: "Note" }],
        onSave: async (v) => { await VV.post("/admin/accounts/expenses", v); VV.refresh(); } }));
    }
    if (tab === "bank") {
      const d = await VV.get("/admin/accounts/bank-reconciliation");
      box.innerHTML = `<div class="grid g2" style="align-items:start"><div class="card pad stack"><h3>Import bank statement</h3><p class="muted small" style="margin:0">Paste rows as <span class="mono">date,description,amount</span> (YYYY-MM-DD, money in positive, money out negative). Lines are matched to UPI, card and bank entries by amount within 3 days.</p>
        <textarea class="inp mono" id="bCsv" rows="6" placeholder="2026-12-01,UPI/CR/ANITHA,4500&#10;2026-12-02,NEFT TO WEAVERS,-20000"></textarea>${VV.can("accounts.write") ? '<button class="btn primary" id="bImp">Import & match</button>' : ""}</div>
        <div class="card"><div class="card-head"><h3>Bank entries not yet on a statement</h3><span class="muted small">${d.unmatched_ledger.length}</span></div>${VV.table(d.unmatched_ledger.slice(0, 50), [{ k: "entry_date", label: "Date", f: (r) => date(r.entry_date) }, { k: "narration", label: "Particulars" }, { k: "amt", label: "Amount", cls: "num", f: (r) => inr2(r.debit - r.credit) }], { empty: "Everything is reconciled." })}</div></div>
        <div class="card" style="margin-top:16px"><div class="card-head"><h3>Statement lines</h3><span class="muted small">${d.lines.filter((l) => l.matched).length} of ${d.lines.length} matched</span></div>
        ${VV.table(d.lines, [{ k: "stmt_date", label: "Date", f: (r) => date(r.stmt_date) }, { k: "description", label: "Statement" }, { k: "amount", label: "Amount", cls: "num", f: (r) => inr2(r.amount) }, { k: "matched", label: "Status", f: (r) => (r.matched ? pill("ok", "matched") : pill("pending", "unmatched")) },
          { k: "ledger_narration", label: "Matched to", f: (r) => (r.matched ? `${esc(r.ledger_narration)} <span class="muted small">${date(r.ledger_date)}</span>` : VV.can("accounts.write") ? `<select class="inp" data-m="${r.id}" style="height:30px"><option value="">Match manually…</option>${d.unmatched_ledger.map((u) => `<option value="${u.id}">${date(u.entry_date)} · ${inr2(u.debit - u.credit)} · ${esc(u.narration).slice(0, 40)}</option>`).join("")}</select>` : "") }],
          { empty: "No statement imported yet." })}</div>`;
      box.querySelector("#bImp") && (box.querySelector("#bImp").onclick = async () => { try { const r = await VV.post("/admin/accounts/bank-reconciliation/import", { csv: box.querySelector("#bCsv").value }); VV.toast(`Imported ${r.imported}, matched ${r.matched}`, "ok"); VV.refresh(); } catch (e) { VV.fail(e); } });
      box.querySelectorAll("[data-m]").forEach((s) => (s.onchange = async () => { await VV.post(`/admin/accounts/bank-reconciliation/${s.dataset.m}/match`, { ledger_id: Number(s.value) || null }); VV.refresh(); }));
    }
  } });

  /* ================= GST ================= */
  VV.route("gst", { title: "GST", perm: ["accounts.read"], render: async (el, [tab = "summary"]) => {
    el.innerHTML = `${VV.head("GST", "Output tax from invoices, input credit from purchase bills, and GSTR-1 data for your accountant.")}
      ${VV.tabs([["summary", "Summary (3B)"], ["gstr1", "GSTR-1 sales"], ["purchases", "Purchase register"]], tab, "gst")}<div id="gbox"></div>`;
    const box = el.querySelector("#gbox");
    const first = monthStart();
    if (tab === "summary") rangeBar(box, first, today(), async (f, t, out) => {
      const g = await VV.get(`/admin/gst/summary?from=${f}&to=${t}`);
      out.innerHTML = `<div class="kpis"><div class="card kpi"><div class="k">Taxable sales</div><div class="v">${inr(g.outward.taxable)}</div><div class="s">${g.outward.invoices} invoices</div></div>
        <div class="card kpi"><div class="k">Output GST</div><div class="v">${inr2(g.output_tax)}</div><div class="s">CGST ${inr(g.outward.cgst)} · SGST ${inr(g.outward.sgst)} · IGST ${inr(g.outward.igst)}</div></div>
        <div class="card kpi"><div class="k">Input credit</div><div class="v">${inr2(g.input.tax)}</div><div class="s">${g.input.bills} purchase bills</div></div>
        <div class="card kpi ${g.net_payable > 0 ? "alert" : ""}"><div class="k">Net GST payable</div><div class="v">${inr2(g.net_payable)}</div><div class="s">${g.net_payable < 0 ? "Credit carried forward" : "Pay by the 20th"}</div></div></div>
        <div class="card pad"><dl class="kv"><dt>Returns (credit notes)</dt><dd>${inr2(g.returns.amount)} · GST reversed ${inr2(g.returns.tax)}</dd><dt>Period</dt><dd>${date(f)} – ${date(t)}</dd></dl>
        <p class="muted small" style="margin-bottom:0">Figures are computed from your invoices and bills; please have your accountant verify before filing.</p></div>`;
    });
    if (tab === "gstr1") rangeBar(box, first, today(), async (f, t, out) => {
      const g = await VV.get(`/admin/gst/gstr1?from=${f}&to=${t}`);
      const cols = [{ k: "no", label: "Invoice" }, { k: "invoice_date", label: "Date", f: (r) => date(r.invoice_date) }, { k: "party", label: "Party" }, { k: "gstin", label: "GSTIN", f: (r) => `<span class="mono">${esc(r.gstin || "")}</span>` }, { k: "place_of_supply", label: "Place of supply" },
        { k: "taxable", label: "Taxable", cls: "num", sum: true, f: (r) => inr2(r.taxable) }, { k: "cgst", label: "CGST", cls: "num", sum: true, f: (r) => inr2(r.cgst) }, { k: "sgst", label: "SGST", cls: "num", sum: true, f: (r) => inr2(r.sgst) }, { k: "igst", label: "IGST", cls: "num", sum: true, f: (r) => inr2(r.igst) }, { k: "total", label: "Total", cls: "num", sum: true, f: (r) => inr2(r.total) }];
      out.innerHTML = `<div class="card" style="margin-bottom:16px"><div class="card-head"><h3>B2B invoices (with buyer GSTIN)</h3><button class="btn sm" id="x1">CSV</button></div>${VV.table(g.b2b, cols, { empty: "No B2B invoices." })}</div>
        <div class="card" style="margin-bottom:16px"><div class="card-head"><h3>B2C invoices</h3><button class="btn sm" id="x2">CSV</button></div>${VV.table(g.b2c, cols.filter((c) => c.k !== "gstin"), { empty: "No B2C invoices." })}</div>
        <div class="card"><div class="card-head"><h3>HSN summary</h3><button class="btn sm" id="x3">CSV</button></div>${VV.table(g.hsn, [{ k: "hsn_code", label: "HSN" }, { k: "gst_rate", label: "Rate", f: (r) => r.gst_rate + "%" }, { k: "qty", label: "Qty", cls: "num", sum: true, money: false }, { k: "taxable", label: "Taxable", cls: "num", sum: true, f: (r) => inr2(r.taxable) }, { k: "tax", label: "Tax", cls: "num", sum: true, f: (r) => inr2(r.tax) }])}</div>`;
      out.querySelector("#x1").onclick = () => VV.csv("gstr1-b2b", g.b2b, cols);
      out.querySelector("#x2").onclick = () => VV.csv("gstr1-b2c", g.b2c, cols);
      out.querySelector("#x3").onclick = () => VV.csv("gstr1-hsn", g.hsn, [{ k: "hsn_code", label: "HSN" }, { k: "gst_rate", label: "Rate" }, { k: "qty", label: "Qty" }, { k: "taxable", label: "Taxable" }, { k: "tax", label: "Tax" }]);
    });
    if (tab === "purchases") rangeBar(box, first, today(), async (f, t, out) => {
      const rows = await VV.get(`/admin/gst/purchases?from=${f}&to=${t}`);
      const cols = [{ k: "no", label: "Bill" }, { k: "vendor_bill_no", label: "Vendor bill" }, { k: "bill_date", label: "Date", f: (r) => date(r.bill_date) }, { k: "vendor", label: "Vendor" }, { k: "gstin", label: "GSTIN", f: (r) => `<span class="mono">${esc(r.gstin || "—")}</span>` },
        { k: "taxable", label: "Taxable", cls: "num", sum: true, f: (r) => inr2(r.taxable) }, { k: "tax", label: "GST", cls: "num", sum: true, f: (r) => inr2(r.tax) }, { k: "total", label: "Total", cls: "num", sum: true, f: (r) => inr2(r.total) }];
      out.innerHTML = `<div class="card"><div class="card-head"><h3>Purchase register (input credit)</h3><button class="btn sm" id="xp">CSV</button></div>${VV.table(rows, cols, { empty: "No purchase bills in this period." })}</div>`;
      out.querySelector("#xp").onclick = () => VV.csv("gst-purchases", rows, cols);
    });
  } });

  /* ================= Reports ================= */
  const barList = (rows, label, value, fmt = inr) => { const max = Math.max(...rows.map((r) => r[value]), 1); return rows.length ? rows.map((r) => `<div class="list-item" style="display:block"><div class="row between small"><span>${esc(r[label])}</span><b>${fmt(r[value])}</b></div><div class="hbar" style="margin-top:6px"><i style="width:${(r[value] / max) * 100}%"></i></div></div>`).join("") : '<div class="empty">No data.</div>'; };
  VV.route("reports", { title: "Reports", perm: ["reports.view"], render: async (el, [tab = "sales"]) => {
    el.innerHTML = `${VV.head("Reports")}${VV.tabs([["sales", "Sales"], ["purchases", "Purchases"], ["inventory", "Inventory"], ["vendors", "Vendors"], ["customers", "Customers"]], tab, "reports")}<div id="rbox"></div>`;
    const box = el.querySelector("#rbox");
    if (tab === "sales") rangeBar(box, daysAgo(30), today(), async (f, t, out) => {
      const by = box.querySelector("#rBy").value;
      const r = await VV.get(`/admin/reports/sales?from=${f}&to=${t}&by=${by}`);
      const max = Math.max(...r.series.map((s) => s.sales), 1);
      out.innerHTML = `<div class="kpis"><div class="card kpi"><div class="k">Sales</div><div class="v">${inr(r.series.reduce((s, x) => s + x.sales, 0))}</div></div><div class="card kpi"><div class="k">Orders</div><div class="v">${num(r.series.reduce((s, x) => s + x.orders, 0))}</div></div>
        <div class="card kpi"><div class="k">Pieces</div><div class="v">${num(r.series.reduce((s, x) => s + (x.pieces || 0), 0))}</div></div><div class="card kpi"><div class="k">GST collected</div><div class="v">${inr(r.series.reduce((s, x) => s + x.tax, 0))}</div></div></div>
        <div class="card" style="margin-bottom:16px"><div class="card-head"><h3>Sales by ${by}</h3><button class="btn sm" id="xs">CSV</button></div><div style="padding:6px 18px"><div class="bars">${r.series.map((s) => `<i style="height:${(s.sales / max) * 100}%" data-t="${s.period} · ${inr(s.sales)}"></i>`).join("")}</div></div>
          ${VV.table(r.series, [{ k: "period", label: "Period", f: (x) => date(x.period) }, { k: "orders", label: "Orders", cls: "num", sum: true, money: false }, { k: "pieces", label: "Pieces", cls: "num", sum: true, money: false }, { k: "tax", label: "GST", cls: "num", sum: true, f: (x) => inr(x.tax) }, { k: "sales", label: "Sales", cls: "num", sum: true, f: (x) => inr(x.sales) }])}</div>
        <div class="grid g2"><div class="card"><div class="card-head"><h3>By branch / location</h3></div>${barList(r.by_location, "name", "sales")}</div><div class="card"><div class="card-head"><h3>By channel</h3></div>${barList(r.by_channel, "channel", "sales")}</div>
          <div class="card"><div class="card-head"><h3>By category</h3></div>${barList(r.by_category, "name", "sales")}</div><div class="card"><div class="card-head"><h3>By payment mode</h3></div>${barList(r.by_payment, "mode", "amount")}</div>
          <div class="card span-all"><div class="card-head"><h3>By staff</h3></div>${barList(r.by_staff, "name", "sales")}</div></div>`;
      out.querySelector("#xs").onclick = () => VV.csv("sales", r.series, [{ k: "period", label: "Period" }, { k: "orders", label: "Orders" }, { k: "pieces", label: "Pieces" }, { k: "tax", label: "GST" }, { k: "sales", label: "Sales" }]);
    }, `<label class="f">Group by <select class="inp" id="rBy"><option value="day">Day</option><option value="week">Week</option><option value="month">Month</option><option value="year">Year</option></select></label>`);
    if (tab === "sales") box.querySelector("#rBy").onchange = () => box.querySelector("#rFrom").onchange();
    if (tab === "purchases") rangeBar(box, daysAgo(90), today(), async (f, t, out) => {
      const r = await VV.get(`/admin/reports/purchases?from=${f}&to=${t}`);
      out.innerHTML = `<div class="grid g2" style="align-items:start"><div class="card"><div class="card-head"><h3>Vendor-wise purchases</h3></div>${VV.table(r.by_vendor, [{ k: "name", label: "Vendor" }, { k: "bills", label: "Bills", cls: "num" }, VV.money("total", "Total"), VV.money("due", "Due")])}</div>
        <div class="card"><div class="card-head"><h3>Item-wise purchases</h3></div>${VV.table(r.by_item, [{ k: "name", label: "Item", f: (x) => `${esc(x.name)}<div class="muted small">${esc(x.sku)}</div>` }, { k: "qty", label: "Qty", cls: "num" }, { k: "damaged", label: "Damaged", cls: "num" }, VV.money("value", "Value")])}</div></div>
        <div class="card" style="margin-top:16px"><div class="card-head"><h3>Purchase register</h3></div>${VV.table(r.register, [{ k: "no", label: "Bill" }, { k: "vendor_bill_no", label: "Vendor bill" }, { k: "bill_date", label: "Date", f: (x) => date(x.bill_date) }, { k: "vendor", label: "Vendor" }, VV.money("subtotal", "Taxable"), VV.money("tax", "GST"), VV.money("total", "Total"), { k: "status", label: "Status", f: (x) => pill(x.status) }])}</div>`;
    });
    if (tab === "inventory") {
      const r = await VV.get("/admin/reports/inventory");
      box.innerHTML = `<div class="card" style="margin-bottom:16px"><div class="card-head"><h3>Stock summary</h3></div>${VV.table(r.summary, [{ k: "location", label: "Location" }, { k: "type", label: "Type", f: (x) => pill(x.type) }, { k: "products", label: "Products", cls: "num" }, { k: "pieces", label: "Pieces", cls: "num", sum: true, money: false }, { k: "cost_value", label: "Value at cost", cls: "num", sum: true, f: (x) => inr(x.cost_value) }, { k: "retail_value", label: "Value at price", cls: "num", sum: true, f: (x) => inr(x.retail_value) }])}</div>
        <div class="grid g2" style="align-items:start"><div class="card"><div class="card-head"><h3>Fast moving (30 days)</h3></div>${VV.table(r.fast_moving, [{ k: "name", label: "Saree", f: (x) => `${esc(x.name)}<div class="muted small">${esc(x.sku)}</div>` }, { k: "sold", label: "Sold", cls: "num" }, { k: "in_stock", label: "In stock", cls: "num" }], { empty: "No sales in 30 days." })}</div>
          <div class="card"><div class="card-head"><h3>Dead stock (no sale in 90 days)</h3></div>${VV.table(r.dead_stock, [{ k: "name", label: "Saree", f: (x) => `${esc(x.name)}<div class="muted small">${esc(x.sku)}</div>` }, { k: "qty", label: "Qty", cls: "num" }, VV.money("value", "Value"), { k: "last_sold", label: "Last sold", f: (x) => date(x.last_sold) }], { empty: "No dead stock." })}</div></div>`;
    }
    if (tab === "vendors") {
      const rows = await VV.get("/admin/vendors/performance");
      const pays = await VV.get("/admin/purchases/payments");
      box.innerHTML = `<div class="card" style="margin-bottom:16px"><div class="card-head"><h3>Vendor performance (12 months)</h3></div>${VV.table(rows, [{ k: "name", label: "Vendor" }, VV.money("purchased", "Purchased"), { k: "orders", label: "POs", cls: "num" }, { k: "on_time", label: "On time", cls: "num", f: (x) => (x.orders ? Math.round((x.on_time / x.orders) * 100) + "%" : "—") }, { k: "damaged_qty", label: "Damaged pcs", cls: "num" }, VV.money("sold_value", "Sold"), VV.money("outstanding", "We owe")])}</div>
        <div class="card"><div class="card-head"><h3>Vendor payments</h3></div>${VV.table(pays, [{ k: "paid_on", label: "Date", f: (x) => date(x.paid_on) }, { k: "vendor", label: "Vendor" }, { k: "mode", label: "Mode" }, { k: "reference", label: "Reference" }, { k: "amount", label: "Amount", cls: "num", sum: true, f: (x) => inr2(x.amount) }])}</div>`;
    }
    if (tab === "customers") rangeBar(box, daysAgo(365), today(), async (f, t, out) => {
      const r = await VV.get(`/admin/reports/customers?from=${f}&to=${t}`);
      out.innerHTML = `<div class="grid g2" style="align-items:start"><div class="card"><div class="card-head"><h3>Top customers</h3></div>${VV.table(r.top, [{ k: "name", label: "Customer", f: (x) => `${esc(x.name)}<div class="muted small">${esc(x.phone)} · ${esc(x.tier)}</div>` }, { k: "orders", label: "Orders", cls: "num" }, VV.money("spent", "Spent"), { k: "last_order", label: "Last", f: (x) => date(x.last_order) }])}</div>
        <div class="card"><div class="card-head"><h3>Repeat customers</h3><span class="muted small">${r.repeat.length}</span></div>${VV.table(r.repeat, [{ k: "name", label: "Customer", f: (x) => `${esc(x.name)}<div class="muted small">${esc(x.phone)}</div>` }, { k: "orders", label: "Orders", cls: "num" }, VV.money("spent", "Spent")], { empty: "No repeat customers yet." })}</div>
        <div class="card"><div class="card-head"><h3>New customers per month</h3></div>${barList(r.new_per_month, "month", "customers", num)}</div><div class="card"><div class="card-head"><h3>Membership tiers</h3></div>${barList(r.tiers, "tier", "customers", num)}</div></div>`;
    });
  } });
})();
