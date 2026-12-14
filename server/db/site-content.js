// Starting content for the couture storefront. Only fills what is missing, so edits made in the admin are never overwritten.
// Photography is Unsplash demonstration imagery (see couture/assets/README.md); replace it before launch.
module.exports = async (c) => {
  const cats = Object.fromEntries((await c.query("SELECT slug, id FROM categories")).rows.map((r) => [r.slug, r.id]));
  if (!Object.keys(cats).length) return; // nothing seeded yet: seed.js calls this again
  if (!(await c.query("SELECT 1 FROM collections LIMIT 1")).rowCount) {
    const C = [
      ["kanchipuram-silk", "Kanchipuram Silk", "Temple borders and korvai weaves in pure mulberry silk.", "1679006831648-7c9ea12e5807", "kanchipuram"],
      ["banarasi-heritage", "Banarasi Heritage", "Brocade from Varanasi, each motif worked in by hand.", "1618901185975-d59f7091bcfe", "banarasi"],
      ["organza-dreams", "Organza Dreams", "Sheer, luminous and light as morning mist.", "1609748340041-f5d61e061ebc", "organza"],
      ["paithani-elegance", "Paithani Elegance", "Tapestry-woven pallus from Paithan and Yeola.", "1610030469983-98e550d6193c", "paithani"],
      ["pochampally-ikat", "Pochampally Ikat", "Geometry tied and dyed into the thread before it meets the loom.", "1610189012906-4c0aa9b9781e", "pochampally"],
      ["contemporary-sarees", "Contemporary Sarees", "Modern drapes, prints and embellishment.", "1692992193981-d3d92fabd9cb", "designer"]
    ];
    for (const [i, [slug, title, d, image, cat]] of C.entries())
      await c.query("INSERT INTO collections(slug, title, description, image, category_id, sort) VALUES ($1,$2,$3,$4,$5,$6)", [slug, title, d, image, cats[cat] || null, i]);
  }
  const col = Object.fromEntries((await c.query("SELECT slug, id FROM collections")).rows.map((r) => [r.slug, r.id]));
  if (!(await c.query("SELECT 1 FROM lookbook_entries LIMIT 1")).rowCount) {
    const L = [
      ["After the Ceremony", "The last guest has left and the silk still holds the light. Deep reds, worn slowly.", "1677691256999-45d69a11b197", "50% 25%", "full", "banarasi-heritage"],
      ["Garden, Seven O'Clock", "Morning through the trees, and a drape that moves the way the leaves do.", "1769275061721-bb6439d24ebc", "50% 45%", "right", "contemporary-sarees"],
      ["The Temple Step", "Crimson against carved sandstone. Two kinds of patience, side by side.", "1618901185975-d59f7091bcfe", "55% 50%", "full", "banarasi-heritage"],
      ["Marigold Hour", "Green silk, a low sun, flowers in the hair. Nothing else is needed.", "1770838447151-05a876cdee3d", "50% 30%", "left", "kanchipuram-silk"],
      ["Violet, in Profile", "A Kanchipuram violet that turns gold as she turns.", "1641699862936-be9f49b1c38d", "45% 25%", "right", "kanchipuram-silk"]
    ];
    for (const [i, [t, b, im, f, lay, s]] of L.entries())
      await c.query("INSERT INTO lookbook_entries(title, body, image, focus, layout, collection_id, sort) VALUES ($1,$2,$3,$4,$5,$6,$7)", [t, b, im, f, lay, col[s] || null, i]);
  }
  const blocks = {
    hero: { headline: "The Art of Being Timeless.", text: "Discover the beauty of Indian craftsmanship through a new expression of luxury.", cta: "Discover the Collection", cta_link: "/collections", cta2: "Explore Our Story", cta2_link: "/our-story",
      image: "1618901185975-d59f7091bcfe", focus: "62% 50%", focus_mobile: "56% 50%" },
    story: { headline: "Chosen at the loom.", text: "From the temple towns of the south to the ghats of Varanasi, we travel to the looms ourselves, choosing each saree by hand for its silk, its zari and its soul, so that what reaches you is worthy of being handed down.", image: "1714245145426-c8565109aa34" }
  };
  for (const [k, v] of Object.entries(blocks)) await c.query("INSERT INTO site_content(key, value) VALUES ($1,$2) ON CONFLICT (key) DO NOTHING", [k, v]);
  // demonstration sarees only (meta.legacy_id): place them in the finer occasions the new site offers
  await c.query(`UPDATE products p SET occasions = CASE
      WHEN p.occasion = 'Wedding' AND p.color = 'Red' THEN '{Wedding,Bridal}'::text[] WHEN p.occasion = 'Wedding' THEN '{Wedding,Reception}'::text[]
      WHEN p.occasion = 'Party' THEN '{Party,Reception}'::text[] WHEN p.occasion = 'Traditional' THEN '{Traditional,Festive}'::text[] ELSE ARRAY[p.occasion] END
    WHERE p.occasions = '{}' AND p.occasion IS NOT NULL AND p.meta ? 'legacy_id'`);
  // and, once each, mark where the fabric, border and pallu are visible in the demonstration photographs (per cent across, per cent down)
  const marks = {
    "1705164454907-a04fe248f675": { fabric: [60, 52], border: [54, 62], pallu: [66, 84] },
    "1609748340041-f5d61e061ebc": { fabric: [62, 44], border: [49, 58], pallu: [66, 76] },
    "1610030469983-98e550d6193c": { fabric: [42, 52], border: [57, 60], pallu: [67, 80] },
    "1610189012906-4c0aa9b9781e": { fabric: [55, 60], border: [36, 82], pallu: [72, 87] },
    "1610030469668-8e9f641aaf27": { fabric: [62, 34], border: [47, 54] }
  };
  for (const [photo, inspect] of Object.entries(marks))
    await c.query(`UPDATE products SET meta = meta || jsonb_build_object('inspect', COALESCE(meta->'inspect', $2::jsonb), 'inspect_seeded', true)
      WHERE meta ? 'legacy_id' AND meta->>'photo' LIKE '%' || $1 || '%' AND NOT meta ? 'inspect_seeded'`, [photo, JSON.stringify(inspect)]);
};
