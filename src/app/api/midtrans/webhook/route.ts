import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Midtrans is temporarily disabled. KALOO POS currently uses Xendit for QRIS.
 * Keep this route so an old Midtrans callback URL cannot mutate live orders.
 */
export async function POST() {
  return NextResponse.json(
    {
      success: false,
      disabled: true,
      message: 'Midtrans dinonaktifkan sementara. Gunakan webhook Xendit.',
      webhook: '/api/xendit/webhook',
    },
    { status: 410 },
  );
}
