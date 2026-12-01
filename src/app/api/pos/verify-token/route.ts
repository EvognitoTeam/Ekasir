import {
  NextResponse,
} from 'next/server';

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
  createKaloSessionToken,
  setKaloSessionCookie,
} from '@/lib/auth/session';

export const dynamic =
  'force-dynamic';

function toPositiveInteger(
  value: unknown,
): number | null {
  const parsed =
    Number(value);

  return Number.isInteger(
    parsed,
  ) &&
    parsed > 0
    ? parsed
    : null;
}

export async function POST(
  request: Request,
) {
  try {
    const body =
      await request.json();

    const token =
      String(
        body?.token ?? '',
      ).trim();

    const requestedSlug =
      String(
        body?.slug ?? '',
      ).trim();

    const expectedUserId =
      toPositiveInteger(
        body?.expectedUserId,
      );

    if (!token) {
      return NextResponse.json(
        {
          success: false,
          message:
            'QR Login tidak terbaca.',
        },
        {
          status: 400,
        },
      );
    }

    /*
     * Token QR staf bersifat unik dan sudah dibuat saat akun staf dibuat.
     * Login global tidak membutuhkan slug karena mitra dapat diketahui
     * langsung dari user pemilik token.
     */
    const conditions = [
      eq(
        users.token,
        token,
      ),
      isNull(
        users.deletedAt,
      ),
    ];

    if (
      expectedUserId !==
      null
    ) {
      conditions.push(
        eq(
          users.id,
          expectedUserId,
        ),
      );
    }

    const foundUser =
      await db
        .select({
          id:
            users.id,
          name:
            users.name,
          email:
            users.email,
          role:
            users.role,
          mitraId:
            users.mitra_id,
          branchId:
            users.branch_id,
          memberId:
            users.memberId,
          mitraSlug:
            mitra.mitra_slug,
          mitraName:
            mitra.mitra_name,
        })
        .from(
          users,
        )
        .innerJoin(
          mitra,
          eq(
            users.mitra_id,
            mitra.id,
          ),
        )
        .where(
          and(
            ...conditions,
          ),
        )
        .limit(
          1,
        );

    if (
      foundUser.length ===
      0
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            expectedUserId
              ? 'QR ini bukan milik akun yang sedang dipilih atau QR sudah tidak aktif.'
              : 'QR Code tidak dikenali atau sudah tidak aktif.',
        },
        {
          status: 401,
        },
      );
    }

    const user =
      foundUser[0];

    /*
     * Ketika endpoint dipakai dari halaman cashier/kitchen tenant,
     * pertahankan validasi tenant lama.
     *
     * Pada /login global requestedSlug kosong sehingga QR dapat
     * menentukan sendiri toko/mitra dari pemilik token.
     */
    if (
      requestedSlug &&
      user.mitraSlug !==
        requestedSlug
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            'QR staf ini tidak terdaftar pada toko yang sedang dibuka.',
        },
        {
          status: 403,
        },
      );
    }

    const normalizedRole =
      String(
        user.role ?? '',
      ).toLowerCase();

    if (
      ![
        'owner',
        'cashier',
        'kitchen',
      ].includes(
        normalizedRole,
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            'QR akun ini tidak memiliki akses operasional KALOO POS.',
        },
        {
          status: 403,
        },
      );
    }

    await db
      .update(
        users,
      )
      .set({
        is_login:
          true,
        login_at:
          new Date(),
        updatedAt:
          new Date(),
      })
      .where(
        eq(
          users.id,
          user.id,
        ),
      );

    const sessionToken =
      await createKaloSessionToken(
        {
          userId:
            Number(
              user.id,
            ),
          mitraId:
            Number(
              user.mitraId,
            ),
          branchId:
            user.branchId ??
            null,
          slug:
            user.mitraSlug,
          role:
            user.role,
          name:
            user.name,
          email:
            user.email,
          memberId:
            user.memberId ??
            null,
        },
      );

    const response =
      NextResponse.json(
        {
          success:
            true,
          message:
            'QR Login berhasil.',
          user: {
            id:
              user.id,
            name:
              user.name,
            email:
              user.email,
            role:
              user.role,
            slug:
              user.mitraSlug,
            mitraName:
              user.mitraName,
            mitraId:
              user.mitraId,
            mitra_id:
              user.mitraId,
            branchId:
              user.branchId ??
              null,
            branch_id:
              user.branchId ??
              null,
            memberId:
              user.memberId ??
              null,
          },

          /*
           * data dipertahankan untuk kompatibilitas CashierProvider
           * dan Kitchen page yang sudah memakai endpoint ini.
           */
          data: {
            id:
              user.id,
            name:
              user.name,
            email:
              user.email,
            role:
              normalizedRole,
            slug:
              user.mitraSlug,
            mitraName:
              user.mitraName,
            branchId:
              user.branchId ??
              null,
            branch_id:
              user.branchId ??
              null,
            memberId:
              user.memberId ??
              null,
            member_id:
              user.memberId ??
              null,
          },
        },
      );

    /*
     * Bersihkan cookie legacy jika masih tertinggal di browser.
     */
    response.cookies.delete(
      'ekasir_session',
    );

    return setKaloSessionCookie(
      response,
      sessionToken,
    );
  } catch (
    error
  ) {
    console.error(
      '[VERIFY_STAFF_QR_ERROR]',
      error,
    );

    return NextResponse.json(
      {
        success: false,
        message:
          'Terjadi kesalahan saat memverifikasi QR Login.',
      },
      {
        status: 500,
      },
    );
  }
}
