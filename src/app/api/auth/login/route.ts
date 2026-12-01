import {
  NextResponse,
} from 'next/server';

import bcrypt
  from 'bcryptjs';

import {
  and,
  eq,
  isNull,
} from 'drizzle-orm';

import {
  db,
} from '@/db';

import {
  mitra,
  users,
} from '@/db/schema';

import {
  generateUniqueMemberId,
} from '@/lib/member/memberId';

import {
  createKaloSessionToken,
  setKaloSessionCookie,
} from '@/lib/auth/session';

export async function POST(
  request: Request,
) {
  try {
    const body =
      await request.json();

    const email =
      String(
        body?.email ?? '',
      )
        .trim()
        .toLowerCase();

    const password =
      String(
        body?.password ?? '',
      );

    const slug =
      body?.slug
        ? String(
            body.slug,
          ).trim()
        : '';

    const expectedUserIdRaw =
      Number(
        body?.expectedUserId,
      );

    const expectedUserId =
      Number.isInteger(
        expectedUserIdRaw,
      ) &&
      expectedUserIdRaw > 0
        ? expectedUserIdRaw
        : null;

    if (
      !email ||
      !password
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            'Email dan kata sandi wajib diisi.',
        },
        {
          status: 400,
        },
      );
    }

    const userConditions = [
      eq(
        users.email,
        email,
      ),
      isNull(
        users.deletedAt,
      ),
    ];

    if (
      expectedUserId !==
      null
    ) {
      userConditions.push(
        eq(
          users.id,
          expectedUserId,
        ),
      );
    }

    const foundUsers =
      await db
        .select()
        .from(
          users,
        )
        .where(
          and(
            ...userConditions,
          ),
        )
        .limit(
          1,
        );

    if (
      foundUsers.length ===
      0
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            'Akun tidak terdaftar. Silakan periksa kembali email Anda.',
        },
        {
          status: 401,
        },
      );
    }

    const user =
      foundUsers[0];

    const isPasswordValid =
      await bcrypt.compare(
        password,
        user.password,
      );

    if (
      !isPasswordValid
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            'Password salah.',
        },
        {
          status: 401,
        },
      );
    }

    const foundMitra =
      await db
        .select()
        .from(
          mitra,
        )
        .where(
          eq(
            mitra.id,
            user.mitra_id,
          ),
        )
        .limit(
          1,
        );

    if (
      foundMitra.length ===
      0
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            'Toko/Mitra tidak ditemukan untuk akun ini.',
        },
        {
          status: 404,
        },
      );
    }

    const currentMitra =
      foundMitra[0];

    let memberId =
      user.memberId;

    if (
      !memberId
    ) {
      memberId =
        await generateUniqueMemberId(
          db,
          currentMitra.mitra_name,
        );

      await db
        .update(
          users,
        )
        .set({
          memberId,
          updatedAt:
            new Date(),
        })
        .where(
          eq(
            users.id,
            user.id,
          ),
        );
    }

    if (
      slug &&
      currentMitra.mitra_slug !==
        slug &&
      user.role !==
        'User'
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            'Akun Anda tidak terdaftar sebagai staf di toko ini.',
        },
        {
          status: 403,
        },
      );
    }

    const token =
      await createKaloSessionToken(
        {
          userId:
            Number(
              user.id,
            ),
          mitraId:
            Number(
              user.mitra_id,
            ),
          slug:
            currentMitra.mitra_slug,
          role:
            user.role,
          name:
            user.name,
          email:
            user.email,
          memberId,
          branchId:
            user.branch_id ??
            null,
        },
      );

    const response =
      NextResponse.json(
        {
          success: true,
          message:
            'Login berhasil.',
          user: {
            id:
              user.id,
            name:
              user.name,
            email:
              user.email,
            phone:
              user.phone,
            role:
              user.role,
            mitra_id:
              user.mitra_id,
            mitraName:
              currentMitra.mitra_name,
            memberId,
            branchId:
              user.branch_id ??
              null,
            branch_id:
              user.branch_id ??
              null,
            slug:
              currentMitra.mitra_slug,
          },
        },
      );

    response.cookies.delete(
      'ekasir_session',
    );

    return setKaloSessionCookie(
      response,
      token,
    );
  } catch (
    error
  ) {
    console.error(
      '[KALOO_LOGIN_ERROR]',
      error,
    );

    return NextResponse.json(
      {
        success: false,
        message:
          'Terjadi kesalahan pada server.',
      },
      {
        status: 500,
      },
    );
  }
}
