# Photography

Two kinds of picture, never mixed:

| Folder | Contents | Where it may appear |
|---|---|---|
| `campaign/desktop`, `campaign/mobile` | Mood images, including AI-made ones | Hero, lookbook, collections, story |
| `products` | Photographs of the actual saree on sale | Product pages, listings, bag |

**Never use an AI image as a product photograph.** The customer must receive the saree they saw.
Nothing here is published by itself: upload through the back office (**Website content**, or **Products**).
The site currently shows Unsplash demonstration photographs.

## Sizes
| Use | Desktop | Mobile |
|---|---|---|
| Hero | 2880 x 1620 (16:9), subject right of centre, left 40% quiet | 1080 x 1920 (9:16), face in the top third |
| Lookbook, full | 2880 x 1620 | 1080 x 1350 |
| Collection | 1600 x 2000 (4:5) | same file |
| Product | 2000 x 2667 (3:4), plus pallu, border, fabric | same files |

The hero uses one file with separate desktop and mobile focus points, set in **Website content**.
Name files `subject-orientation-version`, for example `hero-desktop-01.jpg`. Save as JPG or WebP under 1 MB.

## Campaign prompts (Nano Banana)
`GEMINI_API_KEY=... node scripts/campaign.mjs` runs every prompt below in both shapes and saves the results in `campaign/desktop` and `campaign/mobile` for review (`--list` previews them for free).
The script reads this file, so edit the prompts here. By hand: run each prompt twice, adding the desktop or the mobile line.

- **Desktop:** `Landscape 16:9, subject in the right third, calm empty space on the left for a headline.`
- **Mobile:** `Portrait 9:16, face in the upper third, lower half calm enough for a headline.`
- **Add to every prompt:** `Photorealistic fashion editorial, natural skin texture, correct hands, saree draped accurately in nivi style with visible pleats and pallu, true woven texture. No text, no logo, no watermark, no lens flare, no extra jewellery floating, no glitter.`

1. **Hero campaign.** An Indian woman in her thirties in a deep burgundy silk saree with a wide antique-gold zari border, seated on a weathered sandstone ledge, looking away from camera. Late afternoon side light, long soft shadows. Medium format, 80mm, f/4. Palette of burgundy, ivory stone and muted gold.
2. **Paithani.** A deep peacock-blue Paithani silk saree, the gold pallu with woven peacocks and lotuses spread over the model's forearm and facing the camera. Courtyard of an old Maharashtrian wada, carved teak pillars, soft open shade. 85mm, f/4, the pallu in perfect focus.
3. **Emerald Kanchipuram.** Emerald Kanchipuram silk with a contrasting maroon korvai border and temple motifs. Model standing between dark carved granite temple pillars, jasmine in her hair. Cool shade with a blade of sunlight across the border. 85mm, f/4.
4. **Banarasi wedding.** A bride in a crimson Banarasi brocade saree with dense kadhwa floral zari, seated on a low carved wooden bench in a dim haveli room lit by one window. Quiet expression, fine gold jewellery, no crowd. 85mm, f/2.8.
5. **Organza contemporary.** A pale muted-rose organza saree with a fine silver edge, worn with a sleek charcoal blouse. Translucent pallu backlit by a tall window in a minimal concrete interior. Modern, architectural posture. 50mm, f/4.
6. **Pochampally.** An indigo and ivory Pochampally double-ikat saree, feathered geometric edges clearly visible. Model walking past a lime-washed wall, hard midday sun and a crisp shadow. 35mm, f/8.
7. **Fabric close-up.** Macro of burgundy mulberry silk falling in three deep folds. Warp and weft visible, two-tone shot colour shifting from wine to rose at the crest. Raking side light, black background. 100mm macro, f/8.
8. **Bridal.** A South Indian bride in an ivory and gold Kanchipuram tissue silk saree with a deep red border, adjusting her pallu at a mirror before the ceremony, temple jewellery, jasmine in a long plait. Window light only, quiet and private. 85mm, f/2.8.
9. **Artisan weaving.** The hands of an older Indian weaver passing a wooden shuttle through a silk warp on a pit loom, half-woven burgundy and gold border in front. Window light, dust in the air, documentary and dignified, face out of frame. 35mm, f/2.8.
10. **Contemporary.** A charcoal and dusty-rose handloom saree worn over a crisp white shirt, model walking through a scalloped sandstone arcade receding into shade. Early morning light, calm symmetry, confident stride. 35mm, f/5.6.

Image 9 illustrates a craft. Do not caption an AI picture as one of your own weavers.

## 3D models
Scan or model the **actual saree**. Upload a `.glb` under 25 MB, ideally under 5 MB: up to 100,000 triangles, 2048 px textures, real-world scale in metres, centred on the origin.
