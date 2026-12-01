import {
  NextResponse,
} from 'next/server';

import {
  readKaloSession,
} from '@/lib/auth/session';

export async function GET() {
  const session =
    await readKaloSession();

  if (
    !session
  ) {
    return NextResponse.json(
      {
        authenticated: false,
        user: null,
      },
      {
        status: 200,
        headers: {
          'Cache-Control':
            'no-store',
        },
      },
    );
  }

  return NextResponse.json(
    {
      authenticated: true,
      user: {
        id:
          session.userId,
        name:
          session.name,
        email:
          session.email,
        role:
          session.role,
        slug:
          session.slug,
        mitraId:
          session.mitraId,
        memberId:
          session.memberId ??
          null,
        branchId:
          session.branchId ??
          null,
      },
    },
    {
      headers: {
        'Cache-Control':
          'no-store',
      },
    },
  );
}
