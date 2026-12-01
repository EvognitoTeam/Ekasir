import {
  NextResponse,
} from 'next/server';

import {
  clearKaloSessionCookie,
} from '@/lib/auth/session';

export async function POST() {
  const response =
    NextResponse.json(
      {
        success: true,
        message:
          'Logout berhasil.',
      },
    );

  return clearKaloSessionCookie(
    response,
  );
}
