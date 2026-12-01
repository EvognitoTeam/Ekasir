import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import { and, eq, isNull, ne } from 'drizzle-orm';

import { db } from '@/db';
import { activities, users } from '@/db/schema';
import { requirePosAuth } from '@/lib/auth/posAuth';
import { getWIBDate } from '@/utils/formatters';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

export async function PUT(request: Request) {
  try {
    const auth = await requirePosAuth({ roles: ['Owner'] });
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const body = await request.json().catch(() => ({}));
    const name = text(body?.name);
    const email = text(body?.email).toLowerCase();
    const currentPassword = text(body?.currentPassword);
    const newPassword = text(body?.newPassword);

    if (name.length < 2 || name.length > 120) {
      return NextResponse.json(
        { success: false, message: 'Nama harus 2 sampai 120 karakter.' },
        { status: 422 },
      );
    }

    if (!EMAIL_RE.test(email) || email.length > 255) {
      return NextResponse.json(
        { success: false, message: 'Alamat email tidak valid.' },
        { status: 422 },
      );
    }

    if (newPassword && newPassword.length < 8) {
      return NextResponse.json(
        { success: false, message: 'Password baru minimal 8 karakter.' },
        { status: 422 },
      );
    }

    const [account] = await db
      .select({
        id: users.id,
        password: users.password,
        name: users.name,
        email: users.email,
      })
      .from(users)
      .where(
        and(
          eq(users.id, session.userId),
          eq(users.mitra_id, session.mitraId),
          isNull(users.deletedAt),
        ),
      )
      .limit(1);

    if (!account) {
      return NextResponse.json(
        { success: false, message: 'Akun Owner tidak ditemukan.' },
        { status: 404 },
      );
    }

    const [emailOwner] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.email, email), ne(users.id, session.userId), isNull(users.deletedAt)))
      .limit(1);

    if (emailOwner) {
      return NextResponse.json(
        { success: false, message: 'Email sudah digunakan akun lain.' },
        { status: 409 },
      );
    }

    const emailChanged = email !== account.email.toLowerCase();
    const needsPasswordCheck = Boolean(newPassword) || emailChanged;

    if (needsPasswordCheck) {
      if (!currentPassword) {
        return NextResponse.json(
          { success: false, message: 'Masukkan password saat ini untuk mengubah email atau password.' },
          { status: 422 },
        );
      }
      const valid = await bcrypt.compare(currentPassword, account.password);
      if (!valid) {
        return NextResponse.json(
          { success: false, message: 'Password saat ini salah.' },
          { status: 422 },
        );
      }
    }

    let nextPassword: string | undefined;
    if (newPassword) {
      nextPassword = await bcrypt.hash(newPassword, 10);
    }

    const now = getWIBDate();
    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ name, email, ...(nextPassword ? { password: nextPassword } : {}), updatedAt: now })
        .where(eq(users.id, session.userId));

      await tx.insert(activities).values({
        user_id: session.userId,
        mitra_id: session.mitraId,
        branch_id: session.branchId,
        activity_type: nextPassword ? 'account_security_updated' : 'account_profile_updated',
        description: nextPassword
          ? `Owner ${name} memperbarui profil dan password akun.`
          : `Owner ${name} memperbarui profil akun.`,
        createdAt: now,
        updatedAt: now,
      });
    });

    return NextResponse.json({
      success: true,
      message: nextPassword
        ? 'Profil dan password berhasil diperbarui.'
        : 'Profil akun berhasil diperbarui.',
      data: { name, email, role: 'Owner' },
    });
  } catch (error) {
    console.error('[ACCOUNT_SETTINGS_UPDATE_ERROR]', error);
    return NextResponse.json(
      { success: false, message: 'Gagal memperbarui akun.' },
      { status: 500 },
    );
  }
}
