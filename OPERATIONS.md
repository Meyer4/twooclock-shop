# Two O'Clock Watch Store — Operations Guide

## Environment variables

| Variable | Required | What it does |
| --- | --- | --- |
| `DATABASE_URL` | yes | PostgreSQL connection string. |
| `JWT_SECRET` | yes | Long random string that signs admin sessions. |
| `OWNER_EMAIL`, `OWNER_SETUP_PASSWORD` | yes | Owner credentials for the `/registry` page, where admin accounts are created and revoked. |
| `SITE_URL` | recommended | The public address, e.g. `https://www.yourshop.mw`. Used for the sitemap, canonical links and share previews. |
| `ALLOWED_ORIGINS` | if behind a proxy | Comma-separated public URLs allowed to send admin changes. Set this if saving in the admin shows "request origin not allowed". |
| `FRAME_ANCESTORS` | optional | Sites allowed to embed this site. Default: only itself. |
| `JOB_SIGNING_SECRET` | optional | Enables the scheduled-job endpoint. Leave empty to keep it switched off. |

## First deployment

1. Set the variables above.
2. Run `pnpm db:migrate`. This creates every table and adds the starter policy pages.
3. Open `/registry`, unlock it with the owner credentials, and create the shop's admin account. Create a **second** admin account for a backup person so the shop is never locked out.
4. Sign in at `/login`, open **Shop details** and fill in phone numbers, address, payment numbers and delivery information.
5. Open **Pages & reviews** and read every policy page. They start as general wording; edit them to match how the shop really works.
6. Add products, then use **Manage** on each to set stock counts, sizes and extra photos.

## Backups

The database holds the catalogue, orders and admin accounts.

- If the database is hosted (Neon, Supabase, etc.), switch on the provider's automatic backups or point-in-time recovery, and test a restore once.
- For a database you run yourself, schedule `scripts/backup-db.sh` every day. Example cron entry (daily at 02:00):

  ```
  0 2 * * * DATABASE_URL="postgres://..." BACKUP_DIR=/var/backups/twooclock /path/to/scripts/backup-db.sh
  ```

  Copy the backup folder somewhere off the server regularly. A backup that lives only on the machine it protects is not a backup.
- Restore with `scripts/restore-db.sh <file>`. Practise it on a test database before you ever need it.

## Uptime monitoring

`GET /api/health` returns `200` when the site and database are working and `503` when the database is unreachable. Add it to a free monitor such as UptimeRobot with an alert to the owner's phone or email, checking every 5 minutes.

## Google visibility

The site already publishes `/sitemap.xml`, `/robots.txt`, share previews for every product and local-business data. The owner still needs to do these by hand:

1. Set `SITE_URL`, deploy, then open `https://<site>/sitemap.xml` to confirm it lists the products.
2. Add the site to Google Search Console and submit the sitemap.
3. Claim the shop on Google Business Profile (business.google.com): same name, address and phone as in **Shop details**, add opening hours and photos, and link the website.
4. Keep the name, address and phone identical everywhere (site, Google, Instagram, Facebook).

## Photos

The site shows photos exactly as supplied. Before adding one, shrink it to about 1200 px on the longest side and save it as WebP or a medium-quality JPEG. Phones on mobile data load the page much faster.

## Orders and stock

- A customer's cart is saved as an order and then sent on WhatsApp. Find it under **Orders**.
- Moving an order to **Confirmed** (or Paid, Collected, Delivered) takes its items off the stock counts. **Cancelled** or **New** puts them back.
- A product with counted stock is marked sold out automatically at zero.

## Before going live

- [ ] `pnpm test`, `pnpm typecheck` and `pnpm build` all pass.
- [ ] Migrations applied to the live database.
- [ ] HTTPS and the domain work; `SITE_URL` is set.
- [ ] Admin sign-in, saving a product and changing an order status all work on the live site.
- [ ] Send a test order from a phone and confirm the WhatsApp message arrives correctly.
- [ ] Every policy page has been read and corrected by the owner.
- [ ] Backups are scheduled and one restore has been tested.
- [ ] The uptime monitor is on.
