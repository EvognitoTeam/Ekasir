import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  SignJWT,
  jwtVerify,
  type JWTPayload,
} from 'jose';

export const KALOO_AUTH_COOKIE = 'kaloopos';
export const KALOO_SESSION_MAX_AGE = 60 * 60 * 24 * 7;

const SECRET_KEY = new TextEncoder().encode(
  process.env.JWT_SECRET ||
    'rahasia-super-aman-kaloopos-2026',
);

export type KaloSessionPayload = JWTPayload & {
  userId: number;
  mitraId: number;
  slug: string;
  role: string;
  name: string;
  email: string;
  memberId?: string | null;
  branchId?: number | null;
};

export async function createKaloSessionToken(
  payload: Omit<
    KaloSessionPayload,
    keyof JWTPayload
  >,
) {
  return new SignJWT(payload)
    .setProtectedHeader({
      alg: 'HS256',
    })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(SECRET_KEY);
}

export function setKaloSessionCookie(
  response: NextResponse,
  token: string,
) {
  response.cookies.set(
    KALOO_AUTH_COOKIE,
    token,
    {
      httpOnly: true,
      secure:
        process.env.NODE_ENV ===
        'production',
      sameSite: 'lax',
      maxAge:
        KALOO_SESSION_MAX_AGE,
      path: '/',
    },
  );

  return response;
}

export function clearKaloSessionCookie(
  response: NextResponse,
) {
  response.cookies.set(
    KALOO_AUTH_COOKIE,
    '',
    {
      httpOnly: true,
      secure:
        process.env.NODE_ENV ===
        'production',
      sameSite: 'lax',
      expires:
        new Date(0),
      path: '/',
    },
  );

  return response;
}

export async function readKaloSession():
Promise<KaloSessionPayload | null> {
  const cookieStore =
    await cookies();

  const token =
    cookieStore.get(
      KALOO_AUTH_COOKIE,
    )?.value;

  if (!token) {
    return null;
  }

  try {
    const {
      payload,
    } =
      await jwtVerify(
        token,
        SECRET_KEY,
      );

    return payload as
      KaloSessionPayload;
  } catch {
    return null;
  }
}
