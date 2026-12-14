/* Website: homepage content, collections, categories, lookbook, reviews, refunds, payments & integrations; plus the product "Website & 3D" panel. */
(function () {
  const { esc, inr, date, pill } = VV;
  const img = (x, w = 300) => (!x ? "" : /^(https?:|\/)/.test(x) ? x : `https://images.unsplash.com/photo-${x}?w=${w}&q=60&auto=format&fit=crop`);

  /** Image field: shows the current picture, uploads a file, or takes an address. The value lives in a hidden input so VV.read works. */
  const imageField = (k, label, value) => `<div class="f span-all" data-image="${k}">${esc(label)}<div class="row" style="align-items:flex-start;margin-top:4px">
    <img alt="" src="${esc(img(value))}" style="width:96px;height:120px;object-fit:cover;border-radius:6px;background:var(--ivory-2)" ${value ? "" : "hidden"}>
    <div class="stack grow"><input class="inp" name="${k}" aria-label="${esc(label)} address" value="${esc(value || "")}" placeholder="Upload a file, or paste an image address"><input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Upload ${esc(label)}"></div></div></div>`;
  const wireImages = (root) => root.querySelectorAll("[data-image]").forEach((w) => {
    const text = w.querySelector(".inp"), file = w.querySelector("[type=file]"), pic = w.querySelector("img");
    const show = () => { pic.hidden = !text.value; pic.src = img(text.value); };
    text.onchange = show;
    file.onchange = async () => {
      if (!file.files[0]) return;
      const fd = new FormData();
      fd.append("file", file.files[0]);
      try { text.value = (await VV.api("/admin/site/upload", { method: "POST", body: fd })).url; show(); VV.toast("Image uploaded. Remember to save.", "ok"); } catch (e) { VV.fail(e); }
    };
  });
  /** Modal form with one image field in front. */
  const formWithImage = ({ title, fields, data = {}, imageKey, imageLabel, onSave }) => {
    VV.modal({ title, size: "wide", body: `<form class="grid g2" id="wf">${imageField(imageKey, imageLabel, data[imageKey])}${VV.fields(fields, data)}</form>`,
      foot: `<button class="btn" data-close>Cancel</button><button class="btn primary" id="wfSave">Save</button>`,
      onOpen: (el, close) => {
        wireImages(el);
        const go = async (e) => { e && e.preventDefault(); try { await onSave(VV.read(el, [{ k: imageKey }, ...fields])); close(); VV.refresh(); } catch (err) { VV.fail(err); } };
        el.querySelector("#wfSave").onclick = go;
        el.querySelector("#wf").onsubmit = go;
      } });
  };

  const TABS = [["home", "Homepage"], ["collections", "Collections"], ["categories", "Categories"], ["lookbook", "Lookbook"], ["reviews", "Reviews"]];
  VV.route("website", { title: "Website", perm: ["site.write", "products.write"], render: async (el, [tab = "home"]) => {
    const site = VV.can("site.write"), tabs = TABS.filter(([k]) => (k === "categories" ? VV.can("products.write") : site));
    if (!tabs.some(([k]) => k === tab)) tab = tabs[0][0];
    const add = { collections: "+ Collection", categories: "+ Category", lookbook: "+ Lookbook story" }[tab];
    el.innerHTML = `${VV.head("Website", "What shoppers see on the storefront. Changes appear within a minute.", add ? `<button class="btn primary" id="wNew">${add}</button>` : "")}${VV.tabs(tabs, tab, "website")}<div id="wbox"></div>`;
    const box = el.querySelector("#wbox"), neu = el.querySelector("#wNew");

    if (tab === "home") {
      const c = await VV.get("/admin/site/content");
      const BLOCKS = [
        ["hero", "Hero", [["headline", "Headline", 2], ["text", "Supporting text", 2, "textarea"], ["cta", "Main button"], ["cta_link", "Main button link"], ["cta2", "Second link"], ["cta2_link", "Second link address"], ["focus", "Photo focus, desktop", 1, "", "Horizontal and vertical percent, e.g. 62% 50%"], ["focus_mobile", "Photo focus, mobile", 1, "", "e.g. 56% 50%"]], true],
        ["announcement", "Announcement bar", [["text", "Text", 2, "", "Leave empty to show the free-shipping threshold"], ["link", "Link", 2]]],
        ["story", "Brand story", [["headline", "Headline", 2], ["text", "Text", 2, "textarea"]], true],
        ["policies", "Returns policy", [["returns", "Shown on the shipping and returns page", 2, "textarea", "State your return window and conditions. Until this is filled in, the page asks customers to contact you."]]],
        ["social", "Social links", [["instagram", "Instagram"], ["facebook", "Facebook"], ["youtube", "YouTube"], ["pinterest", "Pinterest"], ["whatsapp", "WhatsApp", 1, "", "e.g. https://wa.me/91…"]]]
      ];
      const defs = Object.fromEntries(BLOCKS.map(([k, , f]) => [k, f.map(([n, label, span = 1, type, hint]) => ({ k: n, label, span: span === 2, type, hint }))]));
      box.innerHTML = `<div class="stack">${BLOCKS.map(([k, t, , image]) => `<form class="card pad stack" data-block="${k}"><h3>${t}</h3><div class="grid g2">${image ? imageField("image", "Photograph", c[k].image) : ""}${VV.fields(defs[k], c[k]).replace(/id="f_/g, `id="f_${k}_`)}</div><button class="btn primary">Save ${t.toLowerCase()}</button></form>`).join("")}</div>`;
      wireImages(box);
      box.querySelectorAll("[data-block]").forEach((f) => (f.onsubmit = async (e) => {
        e.preventDefault();
        const k = f.dataset.block;
        try { await VV.put("/admin/site/content/" + k, VV.read(f, [...(f.querySelector("[data-image]") ? [{ k: "image" }] : []), ...defs[k]])); VV.toast("Saved", "ok"); } catch (err) { VV.fail(err); }
      }));
    }

    if (tab === "collections") {
      const [rows, cats] = await Promise.all([VV.get("/admin/site/collections"), VV.lookup("categories")]);
      const F = [{ k: "title", label: "Title", req: true }, { k: "slug", label: "Web address", hint: "Leave empty to create it from the title" }, { k: "description", label: "Description", type: "textarea", span: true },
        { k: "category_id", label: "Include a whole category", type: "select", numeric: true, options: cats.map((x) => [x.id, x.name]), hint: "Sarees can also be chosen one by one" }, { k: "sort", label: "Order", type: "number", value: 0 },
        { k: "featured", label: "Show on the homepage", type: "check", value: true }, { k: "active", label: "Visible on the website", type: "check", value: true }];
      const edit = (r) => formWithImage({ title: r ? r.title : "New collection", fields: F, data: r || {}, imageKey: "image", imageLabel: "Photograph", onSave: (v) => { if (!v.slug) delete v.slug; v.sort = v.sort || 0; return r ? VV.put("/admin/site/collections/" + r.id, v) : VV.post("/admin/site/collections", v); } });
      neu.onclick = () => edit();
      box.innerHTML = `<div class="card">${VV.table(rows, [{ k: "i", label: "", f: (r) => `<img class="thumb" alt="" src="${esc(img(r.image, 120))}">` }, { k: "title", label: "Collection", f: (r) => `<b>${esc(r.title)}</b><div class="muted small">/collections/${esc(r.slug)}</div>` },
        { k: "featured", label: "Homepage", f: (r) => (r.featured ? "Yes" : "No") }, { k: "active", label: "Status", f: (r) => pill(r.active ? "published" : "draft", r.active ? "visible" : "hidden") }, { k: "sort", label: "Order", cls: "num" },
        { k: "a", label: "", f: (r) => `<button class="btn sm" data-pick="${r.id}">Choose sarees</button> <button class="btn sm ghost danger" data-del="${r.id}">Delete</button>` }], { onRow: edit })}</div>`;
      box.querySelectorAll("[data-pick]").forEach((b) => (b.onclick = () => choose(rows.find((r) => r.id === Number(b.dataset.pick)), cats)));
      box.querySelectorAll("[data-del]").forEach((b) => (b.onclick = async () => { const r = rows.find((x) => x.id === Number(b.dataset.del)); if (await VV.confirm("Delete collection", `Delete <b>${esc(r.title)}</b>? The sarees themselves are kept.`, "Delete", true)) { try { await VV.del("/admin/site/collections/" + r.id); VV.refresh(); } catch (e) { VV.fail(e); } } }));
    }

    if (tab === "categories") {
      const rows = await VV.lookup("categories", true), name = (id) => (rows.find((r) => r.id === id) || {}).name;
      const F = [{ k: "name", label: "Name", req: true }, { k: "slug", label: "Web address", req: true, hint: "Lower-case letters, numbers and dashes" }, { k: "parent_id", label: "Parent category", type: "select", numeric: true, options: rows.filter((r) => !r.parent_id).map((r) => [r.id, r.name]) }, { k: "region", label: "Region" }, { k: "description", label: "Description", type: "textarea", span: true }, { k: "sort", label: "Order", type: "number", value: 0 }];
      const edit = (r) => formWithImage({ title: r ? r.name : "New category", fields: F, data: r || {}, imageKey: "photo", imageLabel: "Photograph", onSave: async (v) => { v.sort = v.sort || 0; if (r && v.parent_id === r.id) throw new Error("A category can't be its own parent"); await (r ? VV.put("/admin/categories/" + r.id, v) : VV.post("/admin/categories", v)); VV.cache.categories = null; } });
      neu.onclick = () => edit();
      box.innerHTML = `<div class="card">${VV.table(rows, [{ k: "name", label: "Category", f: (r) => `<b>${esc(r.name)}</b><div class="muted small">${esc(r.slug)}</div>` }, { k: "parent_id", label: "Parent", f: (r) => esc(name(r.parent_id) || "—") }, { k: "region", label: "Region" }, { k: "sort", label: "Order", cls: "num" }], { onRow: edit })}</div>`;
    }

    if (tab === "lookbook") {
      const [rows, cols] = await Promise.all([VV.get("/admin/site/lookbook"), VV.get("/admin/site/collections")]);
      const F = [{ k: "title", label: "Title", req: true }, { k: "layout", label: "Layout", type: "select", blank: false, options: [["full", "Full screen"], ["left", "Photograph left"], ["right", "Photograph right"]] }, { k: "body", label: "Text", type: "textarea", span: true },
        { k: "collection_id", label: "Links to collection", type: "select", numeric: true, options: cols.map((x) => [x.id, x.title]) }, { k: "focus", label: "Photo focus", hint: "e.g. 50% 30%" }, { k: "sort", label: "Order", type: "number", value: 0 }, { k: "active", label: "Visible on the website", type: "check", value: true }];
      const edit = (r) => formWithImage({ title: r ? r.title : "New lookbook story", fields: F, data: r || {}, imageKey: "image", imageLabel: "Photograph", onSave: (v) => { v.sort = v.sort || 0; return r ? VV.put("/admin/site/lookbook/" + r.id, v) : VV.post("/admin/site/lookbook", v); } });
      neu.onclick = () => edit();
      box.innerHTML = `<div class="card">${VV.table(rows, [{ k: "i", label: "", f: (r) => `<img class="thumb" alt="" src="${esc(img(r.image, 120))}">` }, { k: "title", label: "Story", f: (r) => `<b>${esc(r.title)}</b><div class="muted small">${esc((r.body || "").slice(0, 90))}</div>` }, { k: "layout", label: "Layout" },
        { k: "active", label: "Status", f: (r) => pill(r.active ? "published" : "draft", r.active ? "visible" : "hidden") }, { k: "sort", label: "Order", cls: "num" }, { k: "a", label: "", f: (r) => `<button class="btn sm ghost danger" data-del="${r.id}">Delete</button>` }], { onRow: edit })}</div>`;
      box.querySelectorAll("[data-del]").forEach((b) => (b.onclick = async () => { if (await VV.confirm("Delete story", "Remove this story from the lookbook?", "Delete", true)) { try { await VV.del("/admin/site/lookbook/" + b.dataset.del); VV.refresh(); } catch (e) { VV.fail(e); } } }));
    }

    if (tab === "reviews") {
      const rows = await VV.get("/admin/site/reviews");
      box.innerHTML = `<div class="card">${VV.table(rows, [{ k: "product", label: "Saree", f: (r) => `<b>${esc(r.product)}</b><div class="muted small">${esc(r.customer)} · ${esc(r.order_no)} · ${date(r.created_at)}</div>` }, { k: "rating", label: "Rating", f: (r) => r.rating + " / 5" },
        { k: "body", label: "Review", f: (r) => `${r.title ? `<b>${esc(r.title)}</b><br>` : ""}${esc(r.body)}` }, { k: "status", label: "Status", f: (r) => pill(r.status) },
        { k: "a", label: "", f: (r) => `${r.status !== "approved" ? `<button class="btn sm primary" data-r="${r.id}" data-s="approved">Approve</button>` : ""} ${r.status !== "rejected" ? `<button class="btn sm ghost danger" data-r="${r.id}" data-s="rejected">Reject</button>` : ""}` }], { empty: "No reviews yet. Customers can write one after delivery." })}</div>`;
      box.querySelectorAll("[data-r]").forEach((b) => (b.onclick = async () => { try { await VV.put("/admin/site/reviews/" + b.dataset.r, { status: b.dataset.s }); VV.refresh(); } catch (e) { VV.fail(e); } }));
    }
  } });

  async function choose(col, cats) {
    const [all, ids] = await Promise.all([VV.get("/admin/products"), VV.get(`/admin/site/collections/${col.id}/products`)]);
    const on = new Set(ids), auto = (p) => col.category_id && (p.category_id === col.category_id || p.subcategory_id === col.category_id);
    VV.modal({ title: `Sarees in ${col.title}`, size: "wide", body: `${col.category_id ? `<p class="muted" style="margin-top:0">Everything in ${esc((cats.find((c) => c.id === col.category_id) || {}).name)} is included automatically. Tick others to add them.</p>` : ""}<input class="inp" id="cf" placeholder="Filter by name, colour or SKU"><div id="cl" class="stack" style="margin-top:12px;max-height:52vh;overflow:auto"></div>`,
      foot: `<button class="btn" data-close>Cancel</button><button class="btn primary" id="cs">Save</button>`,
      onOpen: (el, close) => {
        const draw = () => { const q = el.querySelector("#cf").value.toLowerCase(); el.querySelector("#cl").innerHTML = all.filter((p) => `${p.name} ${p.color} ${p.sku}`.toLowerCase().includes(q)).map((p) => `<label class="chk" style="margin-top:8px"><input type="checkbox" value="${p.id}" ${auto(p) || on.has(p.id) ? "checked" : ""} ${auto(p) ? "disabled" : ""}> <img class="thumb" alt="" loading="lazy" src="${esc(VV.img(p, 90))}"> ${esc(p.name)} <span class="muted small">${esc(p.sku)} · ${inr(p.price)}</span></label>`).join("") || '<p class="muted">No sarees match.</p>'; };
        draw();
        el.querySelector("#cf").oninput = draw;
        el.querySelector("#cl").onchange = (e) => (e.target.checked ? on.add(Number(e.target.value)) : on.delete(Number(e.target.value)));
        el.querySelector("#cs").onclick = async () => { try { await VV.put(`/admin/site/collections/${col.id}/products`, { product_ids: [...on] }); close(); VV.toast("Collection updated", "ok"); } catch (e) { VV.fail(e); } };
      } });
  }

  /* ---------- refunds ---------- */
  VV.route("refunds", { title: "Refunds", perm: ["orders.write", "accounts.read"], render: async (el) => {
    const rows = await VV.get("/admin/refunds");
    el.innerHTML = `${VV.head("Refunds", "Money owed to customers for cancelled, paid online orders.")}<div class="card" id="rb"></div>`;
    el.querySelector("#rb").innerHTML = VV.table(rows, [{ k: "order_no", label: "Order", f: (r) => `<a href="#/orders/${esc(r.order_no)}">${esc(r.order_no)}</a><div class="muted small">${esc(r.ship_name || "")} · ${esc(r.ship_phone || "")}</div>` }, VV.money("amount", "Amount"), { k: "reason", label: "Reason" }, { k: "created_at", label: "Since", f: (r) => date(r.created_at) },
      { k: "status", label: "Status", f: (r) => pill(r.status === "processed" ? "paid" : "pending", r.status) + (r.reference ? `<div class="muted small mono">${esc(r.reference)}</div>` : "") }, { k: "a", label: "", f: (r) => (r.status === "pending" && VV.can("orders.write") ? `<button class="btn sm primary" data-ref="${r.id}">Refund</button>` : "") }], { empty: "No refunds are waiting." });
    el.querySelectorAll("[data-ref]").forEach((b) => (b.onclick = () => {
      const r = rows.find((x) => x.id === Number(b.dataset.ref));
      VV.formModal({ title: `Refund ${inr(r.amount)} for ${r.order_no}`, size: "narrow", cols: "", saveLabel: "Record refund", fields: [{ k: "reference", label: "Bank or UPI reference", hint: r.gateway_payment ? `Leave empty to refund ${r.gateway_payment} through Razorpay now` : "Send the money first, then enter its reference" }],
        onSave: async (v) => { const x = await VV.post(`/admin/refunds/${r.id}/process`, v); VV.toast("Refund recorded: " + x.reference, "ok"); VV.refresh(); } });
    }));
  } });

  /* ---------- payments & integrations (keys stay in server/.env; this only shows whether they are present) ---------- */
  VV.route("integrations", { title: "Payments & integrations", perm: ["settings.manage"], render: async (el) => {
    const { items, mode } = await VV.get("/admin/site/integrations");
    el.innerHTML = `${VV.head("Payments & integrations", "Keys are kept in the server's environment file and are never shown here.")}
      ${mode !== "production" ? '<div class="card pad" style="margin-bottom:16px"><b>Development mode.</b> Online payments can be simulated and sign-in codes are shown on screen. Set NODE_ENV=production before opening to customers.</div>' : ""}
      <div class="card">${VV.table(items, [{ k: "name", label: "Service", f: (r) => `<b>${esc(r.name)}</b><div class="muted small">${esc(r.purpose)}</div>` }, { k: "keys", label: "Settings needed", f: (r) => r.keys.map((k) => `<span class="mono">${esc(k)}</span>`).join("<br>") }, { k: "ready", label: "Status", f: (r) => pill(r.ready ? "ok" : r.ready === null ? "info" : "pending", r.ready ? "connected" : r.ready === null ? "key saved, sender not built" : "not set up") }])}</div>
      <p class="muted">Shipping zones and charges are under <a href="#/delivery">Delivery</a>. Cash on delivery limits are in <a href="#/settings">Settings</a>.</p>`;
  } });

  /* ---------- product: 3D model and inspection points ---------- */
  VV.productWebsitePanel = (p) => {
    const marks = (p.meta && p.meta.inspect) || {};
    return `<h3>3D model</h3><div class="row">${p.model_url ? `<span class="pill ok">3D model on file</span><button class="btn sm ghost danger" id="glbRm">Remove</button>` : '<span class="muted small">None. The website shows photography with a magnifier instead.</span>'}</div>
      <div class="row"><input type="file" id="glbFile" accept=".glb,model/gltf-binary" aria-label="3D model file"><button class="btn" id="glbUp">Upload .glb</button><span class="hint">A scan of this exact saree, up to 25 MB</span></div>
      <h3>Look-closer points</h3><p class="muted small" style="margin:0">Choose a part, then click it on the first photograph. Shoppers get a button that zooms there.</p>
      <div class="row" id="inspBtns">${["fabric", "border", "pallu"].map((k, i) => `<label class="chk"><input type="radio" name="insp" value="${k}" ${i ? "" : "checked"}> ${k} <span class="muted small" data-mark="${k}">${marks[k] ? marks[k].join("%, ") + "%" : "not set"}</span></label>`).join("")}<button class="btn sm" id="inspClear">Clear</button></div>
      <div style="position:relative;width:min(300px,100%);cursor:crosshair"><img id="inspImg" alt="Click to mark a point" src="${esc(VV.img(p, 600).replace("&fit=crop", ""))}" style="width:100%;display:block"><div id="inspDots"></div></div>`;
  };
  VV.wireProductWebsite = (el, p, again) => {
    const $ = (s) => el.querySelector(s), marks = { ...((p.meta && p.meta.inspect) || {}) };
    const dots = () => ($("#inspDots").innerHTML = Object.entries(marks).map(([k, [x, y]]) => `<span class="pill info" style="position:absolute;left:${x}%;top:${y}%;transform:translate(-50%,-50%);pointer-events:none">${k}</span>`).join(""));
    const save = async () => { try { await VV.put("/admin/products/" + p.id, { meta: { ...(p.meta || {}), inspect: Object.keys(marks).length ? marks : undefined } }); p.meta = { ...(p.meta || {}), inspect: marks }; dots(); el.querySelectorAll("[data-mark]").forEach((s) => (s.textContent = marks[s.dataset.mark] ? marks[s.dataset.mark].join("%, ") + "%" : "not set")); VV.toast("Points saved", "ok"); } catch (e) { VV.fail(e); } };
    dots();
    $("#inspImg").onclick = (e) => { const r = e.target.getBoundingClientRect(); marks[$("[name=insp]:checked").value] = [Math.round(((e.clientX - r.left) / r.width) * 100), Math.round(((e.clientY - r.top) / r.height) * 100)]; save(); };
    $("#inspClear").onclick = () => { delete marks[$("[name=insp]:checked").value]; save(); };
    $("#glbUp").onclick = async () => { const f = $("#glbFile").files[0]; if (!f) return VV.toast("Choose a .glb file first"); const fd = new FormData(); fd.append("file", f); try { await VV.api(`/admin/products/${p.id}/model`, { method: "POST", body: fd }); VV.toast("3D model uploaded", "ok"); again(); } catch (e) { VV.fail(e); } };
    $("#glbRm") && ($("#glbRm").onclick = async () => { if (await VV.confirm("Remove 3D model", "The website will go back to photography for this saree.", "Remove", true)) { await VV.del(`/admin/products/${p.id}/model`); VV.refresh(); } });
  };
})();
