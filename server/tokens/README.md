# The token shop's server

Keeps every player's Ryder Tokens and what they bought, and checks Gumroad's codes. Until it runs and `SERVER` in `js/ryder.js` is set, the shop doesn't show in the game.

1. **Gumroad**: a product for each pack (200, 550, 1,200 and 2,600 RYD), each with a *License key* block on its content page. The block shows the `product_id`.
2. **Database**: `npx wrangler d1 create rearbound-tokens`, then put its id in `wrangler.toml` and run `npx wrangler d1 execute rearbound-tokens --remote --file schema.sql`.
3. **Products**: put the ids into `PRODUCTS` in `wrangler.toml`, each with what it gives.
4. **Start it**: `npx wrangler deploy`, in this folder.
5. **Tokens by themselves**: in Gumroad, Settings > Advanced, set the *Ping* endpoint to the address it says with `/paid` at the end. Without it the player types in the code from his receipt.
6. **Open the shop**: in `js/ryder.js` set `SERVER` to the address it says, and each pack's `link` to its Gumroad page.
7. **Say so**: update `privacy.html` and `support.html` (what is kept, Gumroad, how to delete it, refunds), and the store page.
8. **Try it** with one real purchase of the smallest pack, then refund that: within a day the tokens go again.

- Balances are the sum of the `ledger` table. Nothing in it is changed or removed, except when a player deletes himself.
- A code works once. Refunds and disputes are looked for every hour, up to 200 days after a sale. A balance can go below zero by that; then nothing can be bought until it is made up.
- A player is a random recovery code, kept only as a hash. Lost codes can't be looked up. No names, emails or addresses are kept.
- Tests: `node tests/tokens.test.js`.
