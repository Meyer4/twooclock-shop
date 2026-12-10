-- Starter policy pages. Owner-editable in the admin portal; existing pages are never overwritten.
--> statement-breakpoint
INSERT INTO "policy_pages" ("slug", "title", "body") VALUES ('delivery', $t$Delivery & Pickup$t$, $b$## Collect from the shop
You can collect your order at our shop in Lilongwe. Message us on WhatsApp first so we can confirm the piece is in stock and have it ready for you.

## Delivery
We can arrange delivery. The cost and the time it takes depend on where you are, and we confirm both with you on WhatsApp before you pay.

## How an order works
- Add pieces to your cart and send the order to us on WhatsApp.
- We confirm the stock, the price and whether you will collect or want delivery.
- You pay using the method we agree with you. Our payment details are shown on the cart page.
- We prepare your order for collection or delivery.

## Questions
Message us on WhatsApp and we will help.$b$) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "policy_pages" ("slug", "title", "body") VALUES ('returns', $t$Returns & Refunds$t$, $b$## Before you buy
Check the size, colour and details with us on WhatsApp. We are happy to send more photos or measurements.

## If something is wrong
If your item is faulty or is not what we agreed, message us on WhatsApp as soon as you notice. Send your order number and a photo. We will work out a fair solution with you.

## Change of mind
We sell from small stock, so returns for a change of mind are agreed case by case. If this matters to you, ask us before you buy.$b$) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "policy_pages" ("slug", "title", "body") VALUES ('warranty', $t$Warranty$t$, $b$## Watches
Warranty depends on the watch. We tell you what, if anything, is covered before you buy, and we confirm it when we confirm your order.

## What a warranty does not cover
Damage from drops or knocks, water damage beyond what the watch is rated for, and repairs or opening of the watch by anyone other than us.

## Making a claim
Message us on WhatsApp with your order number and a photo of the problem.$b$) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "policy_pages" ("slug", "title", "body") VALUES ('privacy', $t$Privacy Policy$t$, $b$## What we collect
When you send an order we ask for your name and phone number, and your address if you want delivery. You can also add a note. Giving this information is your choice, but we may not be able to prepare or deliver your order without it.

## How we use it
We use it only to prepare your order and to contact you about it. We do not sell your information.

## Where it is kept
Your order details are stored in the shop's order records and are visible only to the shop's administrators. Your cart is kept in your own browser until you send or clear it.

## WhatsApp
Orders are finished on WhatsApp, which has its own privacy policy.

## Visits to this site
We count how many times each product page is viewed. We do not store anything that identifies you for this.

## Your choices
To see, correct or delete your order details, message us on WhatsApp.$b$) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "policy_pages" ("slug", "title", "body") VALUES ('terms', $t$Terms & Conditions$t$, $b$## Prices and stock
Prices are in Malawi Kwacha (MK). Stock changes quickly, so an item shown on this site may already have been sold. An order is not final until we confirm it with you.

## Orders
Sending a cart on this site is a request to buy, not a completed sale. We confirm the stock, the price and how you will receive the item, and you pay using the method we agree.

## Photos and descriptions
We try to show each piece accurately. Colours can look different on different screens.

## Use of this site
Please do not misuse this site or try to disrupt it.

## Changes
We may update these terms and our prices from time to time.$b$) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "policy_pages" ("slug", "title", "body") VALUES ('authenticity', $t$Authenticity$t$, $b$## We tell you what each piece is
Every piece we sell is described honestly. Where a piece is original, refurbished, or an alternative design, we say so in the listing or when you ask.

## Ask before you buy
If you want to know the origin or condition of a piece, message us on WhatsApp and we will answer plainly.$b$) ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "policy_pages" ("slug", "title", "body") VALUES ('about', $t$About Us$t$, $b$## Two O'Clock Watch Store
We are a shop in Lilongwe selling watches, sneakers and accessories. Pieces are chosen by hand and priced openly.

## Visit or message us
Come and see the pieces in person at the shop, or message us on WhatsApp and we will help you choose.$b$) ON CONFLICT ("slug") DO NOTHING;
