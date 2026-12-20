UPDATE settings SET shop_name = 'Twoclock Watch Store', updated_at = now() WHERE shop_name LIKE 'Two O%Clock Watch Store';
--> statement-breakpoint
UPDATE policy_pages SET
  title = REPLACE(REPLACE(REPLACE(title, 'Two O''Clock', 'Twoclock'), 'Two O’Clock', 'Twoclock'), 'Two O&rsquo;Clock', 'Twoclock'),
  body = REPLACE(REPLACE(REPLACE(body, 'Two O''Clock', 'Twoclock'), 'Two O’Clock', 'Twoclock'), 'Two O&rsquo;Clock', 'Twoclock'),
  updated_at = now()
WHERE title LIKE '%Two O%Clock%' OR body LIKE '%Two O%Clock%';
