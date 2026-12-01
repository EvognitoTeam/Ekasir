#!/usr/bin/env bash
set -e
rm -f src/lib/payments/xendit.ts
rm -f src/app/api/xendit/webhook/route.ts
rm -f src/app/api/pos/xendit-test/route.ts
rm -f 'src/app/[mitraSlug]/admin/settings/xendit-test/page.tsx'
# remove now-empty dirs when possible
rmdir src/app/api/xendit/webhook 2>/dev/null || true
rmdir src/app/api/xendit 2>/dev/null || true
rmdir src/app/api/pos/xendit-test 2>/dev/null || true
rmdir 'src/app/[mitraSlug]/admin/settings/xendit-test' 2>/dev/null || true
rmdir src/lib/payments 2>/dev/null || true
echo 'Xendit-only files removed.'
