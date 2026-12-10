-- Replace the placeholder catalogue with the shop's real pieces, taken from the
-- WhatsApp export of the shop's own posts (26-28 Nov 2026).
--
-- Prices are ONLY the ones the shop actually stated in the chat. A piece the
-- shop posted without a price is inserted with price_cents = NULL, which the
-- site renders as "Ask us for the price" — never a guessed number.
--
-- Images are the shop's own photos from that export, stored under
-- /products/<slug>.jpg. No generated or stock images.

DELETE FROM products;
--> statement-breakpoint

-- ── Priced pieces (price stated in the chat) ─────────────────────────────────
INSERT INTO products (slug, collection, name, subtitle, price_cents, currency, description, image_url, colors, sizes, gender, style, sold_out, featured, sort_order) VALUES
('dr-martens-1461', 'shoe', 'Dr. Martens 1461', 'Leather derby · boxed · all sizes', 19980000, 'MWK',
 'Dr. Martens 1461 three-eye derby, boxed and available in all sizes. On the shop''s Road to December promotion at MK 199,800, down from MK 239,800 — a 16.88% saving.',
 '/products/dr-martens-1461.jpg',
 '[{"name":"Black","hex":"#141414"}]', '["All sizes"]', 'unisex', 'formal', false, true, 1),
('casio-illuminator', 'watch', 'Vintage Casio Illuminator', 'Digital · boxed · silver or gold', 7980000, 'MWK',
 'Vintage Casio Illuminator digital watch, boxed and readily in stock. Choose silver or gold. Available at Lilongwe Glalle Complex Shop #7.',
 '/products/casio-illuminator.jpg',
 '[{"name":"Silver","hex":"#c9ccd1"},{"name":"Gold","hex":"#c8a15a"}]', '["One size"]', 'unisex', 'digital', false, true, 2),
('rolex-daydate-silver', 'watch', 'Rolex Day-Date', 'Silver · diamond markers · fluted bezel', 6980000, 'MWK',
 'Rolex Day-Date in silver with diamond hour markers and a fluted bezel. Road to December promotion: MK 69,800, down from MK 89,800.',
 '/products/rolex-daydate-silver.jpg',
 '[{"name":"Silver / Black","hex":"#2b2f36"}]', '["One size"]', 'men', 'analog', false, true, 3),
('jarritos-dunks', 'shoe', 'Jarritos Dunks', 'Sneaker · size 41–44 Euro', 20980000, 'MWK',
 'Jarritos Dunks, available in sizes 41 to 44 Euro. Available at @theworldofkicks_mw.',
 '/products/jarritos-dunks.jpg',
 '[{"name":"Tan / Green","hex":"#c9b79a"}]', '["41","42","43","44"]', 'unisex', 'sneakers', false, true, 4),
('crocs-classic', 'shoe', 'Crocs Classic', 'Clog · free Jibbitz', 4280000, 'MWK',
 'Top Crocs colourways at MK 42,800, with free Jibbitz charms included.',
 '/products/crocs-classic.jpg',
 '[{"name":"Charcoal","hex":"#3a3d42"}]', '["All sizes"]', 'unisex', 'sneakers', false, true, 5),
('casio-date-display', 'watch', 'Casio Date Display', 'Everyday analog · date window', 5980000, 'MWK',
 'Casio with a date display — the dependable everyday piece. Road to December promotion at MK 59,800.',
 '/products/casio-collection.jpg',
 '[{"name":"Gold / Black","hex":"#c8a15a"},{"name":"Silver / Red","hex":"#b03a3a"},{"name":"Silver / Blue","hex":"#2f5fa8"}]', '["One size"]', 'unisex', 'analog', false, false, 6),
('curren-naviforce', 'watch', 'Curren × Naviforce Watches', 'Chronograph · dial 40–44 mm', 12980000, 'MWK',
 'Curren and Naviforce chronograph watches, dial size 40 mm to 44 mm. Prices range from MK 129,800 to MK 139,800 depending on the model — message us for the one you want.',
 '/products/curren-naviforce.jpg',
 '[{"name":"Silver / Black","hex":"#2b2f36"},{"name":"Black / Rose Gold","hex":"#b08d57"}]', '["40mm","44mm"]', 'men', 'analog', false, true, 7)
ON CONFLICT (slug) DO NOTHING;
--> statement-breakpoint

-- ── Pieces the shop posted WITHOUT a price ───────────────────────────────────
-- price_cents is NULL on purpose. The site shows "Ask us for the price" and the
-- WhatsApp enquiry carries no figure, so nothing is invented.
INSERT INTO products (slug, collection, name, subtitle, price_cents, currency, description, image_url, colors, sizes, gender, style, sold_out, featured, sort_order) VALUES
('boxed-watch-selection', 'watch', 'Boxed Watch Selection', 'Audemars Piguet · Rolex · Curren · Gedi', NULL, 'MWK',
 'A selection of boxed watches including Audemars Piguet, Rolex, Curren, Gedi and Megia pieces. Message us for the model and price you are after.',
 '/products/boxed-watch-selection.jpg',
 '[{"name":"Blue","hex":"#2f5fa8"},{"name":"Gold","hex":"#c8a15a"},{"name":"Silver","hex":"#c9ccd1"}]', '["One size"]', 'unisex', 'analog', false, false, 10),
('rolex-daydate-diamond', 'watch', 'Rolex Day-Date Diamond', 'Silver · diamond dial · fluted bezel', NULL, 'MWK',
 'Rolex Day-Date in silver with a diamond-set dial and fluted bezel, presented in a red gift box.',
 '/products/rolex-daydate-diamond.jpg',
 '[{"name":"Silver","hex":"#c9ccd1"}]', '["One size"]', 'men', 'analog', false, false, 11),
('rolex-datejust-black', 'watch', 'Rolex Datejust Black', 'All-black · jubilee bracelet', NULL, 'MWK',
 'Rolex Datejust in an all-black finish with a fluted bezel and Jubilee-style bracelet.',
 '/products/rolex-datejust-black.jpg',
 '[{"name":"Black","hex":"#15171a"}]', '["One size"]', 'unisex', 'analog', false, false, 12),
('daniel-wellington-gold', 'watch', 'Daniel Wellington Gold', 'Rectangular face · gold bracelet', NULL, 'MWK',
 'Daniel Wellington watches with a rectangular face and gold-tone link bracelet, with branded box and bag.',
 '/products/daniel-wellington-gold.jpg',
 '[{"name":"Gold / Black","hex":"#c8a15a"}]', '["One size"]', 'unisex', 'analog', false, false, 13),
('rolex-land-dweller', 'watch', 'Rolex Land-Dweller', 'Honeycomb dial · fluted bezel', NULL, 'MWK',
 'Rolex Land-Dweller with a black honeycomb dial, Arabic numerals and a fluted bezel.',
 '/products/rolex-land-dweller.jpg',
 '[{"name":"Steel / Black","hex":"#2b2f36"}]', '["One size"]', 'men', 'analog', false, false, 14),
('travis-scott-j1-fragment', 'shoe', 'Travis Scott J1 Low Fragment', 'Sneaker · white / sport royal', NULL, 'MWK',
 'Travis Scott x Air Jordan 1 Low in the Fragment colourway — white tumbled leather, reverse blue Swoosh and sail midsole.',
 '/products/travis-scott-j1-fragment.jpg',
 '[{"name":"White / Blue","hex":"#7d9bb5"}]', '["Ask for sizes"]', 'unisex', 'sneakers', false, false, 15),
('octagonal-black-watch', 'watch', 'Octagonal Black Watch', 'Matte black · integrated bracelet', NULL, 'MWK',
 'Matte black watch with an octagonal bezel, Eastern Arabic numerals and an integrated link bracelet. Supplied boxed with a link-adjustment tool.',
 '/products/octagonal-black-watch.jpg',
 '[{"name":"Black","hex":"#15171a"}]', '["One size"]', 'unisex', 'analog', false, false, 16),
('rolex-daydate-gold', 'watch', 'Rolex Day-Date Gold', 'Gold · diamond markers', NULL, 'MWK',
 'Rolex Day-Date in gold with diamond hour markers, day display and fluted bezel.',
 '/products/rolex-daydate-gold.jpg',
 '[{"name":"Gold","hex":"#c8a15a"}]', '["One size"]', 'men', 'analog', false, false, 17),
('rolex-daydate-silver-diamond', 'watch', 'Rolex Day-Date Silver Diamond', 'Silver · diamond dial', NULL, 'MWK',
 'Rolex Day-Date in silver with a diamond-set dial, day and date windows and a fluted bezel.',
 '/products/rolex-daydate-silver-diamond.jpg',
 '[{"name":"Silver","hex":"#c9ccd1"}]', '["One size"]', 'men', 'analog', false, false, 18),
('rolex-datejust-gold-leather', 'watch', 'Rolex Datejust Gold Leather', 'Gold dial · brown leather strap', NULL, 'MWK',
 'Rolex Datejust with a gold-tone dial, diamond markers and a dark brown leather strap.',
 '/products/rolex-datejust-gold-leather.jpg',
 '[{"name":"Gold / Brown","hex":"#c8a15a"}]', '["One size"]', 'unisex', 'analog', false, false, 19),
('watch-collection', 'watch', 'Watch Collection', 'Mixed boxed watches', NULL, 'MWK',
 'A mixed selection of boxed watches — steel, gold-tone and two-tone pieces. Message us for the model you want.',
 '/products/watch-collection.jpg',
 '[{"name":"Silver","hex":"#c9ccd1"},{"name":"Gold","hex":"#c8a15a"},{"name":"Black","hex":"#15171a"}]', '["One size"]', 'unisex', 'analog', false, false, 20),
('crocs-grey', 'shoe', 'Crocs — Grey', 'Clog · dark grey & light grey', NULL, 'MWK',
 'Crocs clogs in dark grey and light grey, brand new with tags.',
 '/products/crocs-grey.jpg',
 '[{"name":"Dark Grey","hex":"#3a3d42"},{"name":"Light Grey","hex":"#9aa0a6"}]', '["All sizes"]', 'unisex', 'sneakers', false, false, 21),
('crocs-army-brown', 'shoe', 'Crocs — Army Green & Brown', 'Clog · two colourways', NULL, 'MWK',
 'Crocs clogs in army green and brown, brand new in original packaging.',
 '/products/crocs-army-brown.jpg',
 '[{"name":"Army Green","hex":"#5c6350"},{"name":"Brown","hex":"#8a6a55"}]', '["All sizes"]', 'unisex', 'sneakers', false, false, 22),
('crocs-blue', 'shoe', 'Crocs — Light Blue & Navy', 'Clog · two colourways', NULL, 'MWK',
 'Crocs clogs in light blue and navy blue, brand new in original packaging.',
 '/products/crocs-blue.jpg',
 '[{"name":"Light Blue","hex":"#8fb8d9"},{"name":"Navy","hex":"#1f2f4a"}]', '["All sizes"]', 'unisex', 'sneakers', false, false, 23),
('nike-p6000', 'shoe', 'Nike P-6000', 'Sneaker · white & navy', NULL, 'MWK',
 'Nike P-6000 in white/silver and navy/black. Message us for the colourway and size you want.',
 '/products/nike-p6000.jpg',
 '[{"name":"White / Silver","hex":"#e8e6e1"},{"name":"Navy / Black","hex":"#1f2f4a"}]', '["Ask for sizes"]', 'unisex', 'sneakers', false, false, 24),
('nike-sb-dunk-pineapple', 'shoe', 'Nike SB Dunk — Pineapple', 'Sneaker · Fruity Pack', NULL, 'MWK',
 'Nike SB Dunk Low from the Fruity Pack in the Pineapple colourway, with original Nike SB box.',
 '/products/nike-sb-dunk-pineapple.jpg',
 '[{"name":"Beige / Green","hex":"#c9b79a"}]', '["Ask for sizes"]', 'unisex', 'sneakers', false, false, 25),
('nike-sb-dunk-money', 'shoe', 'Nike SB Dunk — Big Money Savings', 'Sneaker · hemp & green', NULL, 'MWK',
 'Nike SB Dunk Low in the Big Money Savings colourway — tan hemp upper, green Swoosh and white leather panels.',
 '/products/nike-sb-dunk-money.jpg',
 '[{"name":"Tan / Green","hex":"#c9b79a"}]', '["Ask for sizes"]', 'unisex', 'sneakers', false, false, 26)
ON CONFLICT (slug) DO NOTHING;
--> statement-breakpoint

-- ── Feed: repoint the tiles at the real photos ───────────────────────────────
-- The old rows pointed at product images that no longer exist. Same posts, same
-- captions and permalinks; only the image path changes.
UPDATE social_posts SET image_url = '/products/rolex-land-dweller.jpg' WHERE image_url = '/products/land-dweller.jpg';
--> statement-breakpoint
UPDATE social_posts SET image_url = '/products/casio-collection.jpg' WHERE image_url = '/products/casio-daydate.jpg';
--> statement-breakpoint
UPDATE social_posts SET image_url = '/products/boxed-watch-selection.jpg' WHERE image_url = '/products/ladies-gift-set.jpg';
--> statement-breakpoint
UPDATE social_posts SET image_url = '/products/travis-scott-j1-fragment.jpg' WHERE image_url = '/products/j1-scott-military-blue.jpg';
--> statement-breakpoint
UPDATE social_posts SET image_url = '/products/watch-collection.jpg' WHERE image_url = '/products/de-santos.jpg';
