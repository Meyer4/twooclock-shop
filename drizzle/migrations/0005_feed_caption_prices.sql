-- The feed captions were carried over from the old Instagram scrape and still
-- quoted prices that no longer match the catalogue (and were never in the
-- WhatsApp export). A customer reading "MK 84,800" in the feed next to a
-- "MK 59,800" product page is a contradiction, so the unverified figures come
-- out. Caption text, permalinks and images are unchanged.

UPDATE social_posts SET caption = 'Luxury Land Dweller watch · Dial size 40mm · Available in Malawi'
  WHERE permalink = 'https://www.instagram.com/p/DgCQfsklgph';
--> statement-breakpoint
UPDATE social_posts SET caption = 'Casio Day-Date watches · Dial size 38mm · MK 59,800'
  WHERE permalink = 'https://www.instagram.com/p/Df4XgB_iHBt';
--> statement-breakpoint
UPDATE social_posts SET caption = 'Gedi ladies watch · Dial size 29mm · Available in Malawi'
  WHERE permalink = 'https://www.instagram.com/p/DfuAyHYCKzw';
--> statement-breakpoint
UPDATE social_posts SET caption = 'Shox TL collection · Size 41 Euro · Available in Lilongwe, Malawi'
  WHERE permalink = 'https://www.instagram.com/p/DfjYWCajdou';
--> statement-breakpoint
UPDATE social_posts SET caption = 'Triple black Air 95 · Sizes 42 & 44 Euro'
  WHERE permalink = 'https://www.instagram.com/p/Dftr9_fDbqX';
