# KALOO POS 16.11.26.34 — Midtrans Rollback

Apply after Xendit patches 16.11.26.31–33.

## What this restores
- Customer checkout QRIS -> Midtrans `/v2/charge`
- Cashier/POS QRIS -> Midtrans
- Mobile POS QRIS -> Midtrans
- Midtrans webhook restored
- QRIS status polling restored to Midtrans
- Order tracking/reversal semantics restored to Midtrans

## Xendit cleanup
After copying the patch files into the project root, run:

```bash
bash REMOVE_XENDIT_FILES.sh
```

Or delete these manually:
- `src/lib/payments/xendit.ts`
- `src/app/api/xendit/webhook/route.ts`
- `src/app/api/pos/xendit-test/route.ts`
- `src/app/[mitraSlug]/admin/settings/xendit-test/page.tsx`

## Environment
Required for Midtrans:

```env
MIDTRANS_SERVER_KEY=SB-Mid-server-xxxxxxxx
MIDTRANS_IS_PRODUCTION=false
MIDTRANS_QRIS_EXPIRY_MINUTES=15
```

Set `MIDTRANS_IS_PRODUCTION=true` only when using the production Midtrans server key/account.

Xendit environment variables may be removed/commented out while migration is postponed.

## Webhook
Point Midtrans notification/webhook to:

`https://YOUR_DOMAIN/api/midtrans/webhook`

## Database
No migration is required for this rollback.

## Recommended check
```bash
npm run typecheck
npm run build
```
