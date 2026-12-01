import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { jwtVerify, type JWTPayload } from 'jose';
import {
  and,
  asc,
  eq,
  inArray,
  isNull,
  ne,
} from 'drizzle-orm';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';

import { db } from '@/db';
import { branches, mitra, users } from '@/db/schema';
import { generateUniqueMemberId } from '@/lib/member/memberId';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET && process.env.NODE_ENV === 'production') {
  throw new Error('JWT_SECRET wajib dikonfigurasi di production.');
}

const SECRET_KEY = new TextEncoder().encode(
  JWT_SECRET ?? 'rahasia-super-aman-evokasir-2026',
);

const STAFF_ROLES = ['Owner', 'Cashier', 'Kitchen'] as const;
type StaffRole = (typeof STAFF_ROLES)[number];

type AuthPayload = JWTPayload & {
  userId?: number | string;
  mitraId?: number | string;
  branchId?: number | string | null;
  role?: string;
  slug?: string;
};

type CreateStaffBody = {
  name?: unknown;
  email?: unknown;
  role?: unknown;
  branchId?: unknown;
  branch_id?: unknown;
};

type UpdateStaffBody = CreateStaffBody & {
  id?: unknown;
  action?: unknown;
};

function jsonError(
  status: number,
  message: string,
  code = 'REQUEST_FAILED',
  details: unknown = null,
) {
  return NextResponse.json(
    { success: false, message, error: { code, details } },
    { status },
  );
}

function normalizeString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeRole(value: unknown): string {
  return normalizeString(value).toLowerCase();
}

function toPositiveInteger(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function normalizeStaffRole(value: unknown): StaffRole | null {
  const role = normalizeRole(value);
  if (role === 'owner') return 'Owner';
  if (role === 'cashier') return 'Cashier';
  if (role === 'kitchen') return 'Kitchen';
  return null;
}

function isAuthorizedStaffManager(payload: AuthPayload | null): boolean {
  if (!payload) return false;
  return ['owner', 'admin'].includes(normalizeRole(payload.role));
}

async function getAuthPayload(): Promise<AuthPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get('kaloopos')?.value;
  if (!token) return null;

  try {
    const verified = await jwtVerify(token, SECRET_KEY);
    return verified.payload as AuthPayload;
  } catch (error) {
    console.error('[STAFF_AUTH_VERIFY_ERROR]', error);
    return null;
  }
}

async function getPrimaryAdminId(mitraId: number): Promise<number | null> {
  const [primaryAdmin] = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.mitra_id, mitraId),
        eq(users.role, 'Owner'),
        isNull(users.branch_id),
        isNull(users.deletedAt),
      ),
    )
    .orderBy(asc(users.createdAt), asc(users.id))
    .limit(1);

  return primaryAdmin?.id ?? null;
}

async function getTargetStaff(staffId: number, mitraId: number) {
  const [staff] = await db
    .select({
      id: users.id,
      mitraId: users.mitra_id,
      branchId: users.branch_id,
      role: users.role,
      name: users.name,
      email: users.email,
      token: users.token,
      createdAt: users.createdAt,
      loginAt: users.login_at,
      isLogin: users.is_login,
    })
    .from(users)
    .where(
      and(
        eq(users.id, staffId),
        eq(users.mitra_id, mitraId),
        isNull(users.deletedAt),
      ),
    )
    .limit(1);

  return staff ?? null;
}

async function ensureBranchBelongsToMitra(branchId: number, mitraId: number) {
  const [branch] = await db
    .select({ id: branches.id, name: branches.name })
    .from(branches)
    .where(
      and(
        eq(branches.id, branchId),
        eq(branches.mitra_id, mitraId),
        isNull(branches.deletedAt),
      ),
    )
    .limit(1);

  return branch ?? null;
}

function parseRequestedBranch(body: Pick<UpdateStaffBody, 'branchId' | 'branch_id'>) {
  const raw = body.branchId ?? body.branch_id;
  const explicitlyAllBranches = raw === null || raw === '' || raw === undefined;
  const branchId = explicitlyAllBranches ? null : toPositiveInteger(raw);
  return { raw, explicitlyAllBranches, branchId };
}

export async function GET(): Promise<Response> {
  try {
    const payload = await getAuthPayload();
    if (!isAuthorizedStaffManager(payload)) {
      return jsonError(401, 'Anda tidak memiliki akses ke manajemen karyawan.', 'UNAUTHORIZED');
    }

    const mitraId = toPositiveInteger(payload?.mitraId);
    if (!mitraId) {
      return jsonError(401, 'Data mitra pada sesi tidak valid.', 'INVALID_MITRA_SESSION');
    }

    const requesterBranchId = toPositiveInteger(payload?.branchId);
    const primaryAdminId = await getPrimaryAdminId(mitraId);

    const conditions = [
      eq(users.mitra_id, mitraId),
      isNull(users.deletedAt),
      inArray(users.role, [...STAFF_ROLES]),
    ];

    if (requesterBranchId !== null) {
      conditions.push(eq(users.branch_id, requesterBranchId));
    }

    const staffRows = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        token: users.token,
        role: users.role,
        memberId: users.memberId,
        branchId: users.branch_id,
        branchName: branches.name,
        branchSlug: branches.branch_slug,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
        isLogin: users.is_login,
        loginAt: users.login_at,
      })
      .from(users)
      .leftJoin(
        branches,
        and(
          eq(users.branch_id, branches.id),
          eq(branches.mitra_id, mitraId),
          isNull(branches.deletedAt),
        ),
      )
      .where(and(...conditions))
      .orderBy(asc(users.createdAt), asc(users.id));

    const data = staffRows.map((staff) => ({
      ...staff,
      branch_id: staff.branchId ?? null,
      branch_name: staff.branchName ?? null,
      branch_slug: staff.branchSlug ?? null,
      member_id: staff.memberId ?? null,
      is_login: staff.isLogin,
      login_at: staff.loginAt,
      created_at: staff.createdAt,
      updated_at: staff.updatedAt,
      isPrimaryAdmin: staff.id === primaryAdminId,
      is_primary_admin: staff.id === primaryAdminId,
      canChangeBranch: staff.id !== primaryAdminId,
      canDelete: staff.id !== primaryAdminId,
      canResetCredential: staff.id !== primaryAdminId,
    }));

    return NextResponse.json({
      success: true,
      data,
      meta: {
        requesterBranchId,
        requester_branch_id: requesterBranchId,
        isCentralAdmin: requesterBranchId === null,
        is_central_admin: requesterBranchId === null,
      },
    });
  } catch (error) {
    console.error('[GET_STAFF_ERROR]', error);
    return jsonError(
      500,
      'Gagal mengambil data karyawan.',
      'INTERNAL_SERVER_ERROR',
      process.env.NODE_ENV === 'development'
        ? { message: error instanceof Error ? error.message : String(error) }
        : null,
    );
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const payload = await getAuthPayload();
    if (!isAuthorizedStaffManager(payload)) {
      return jsonError(401, 'Anda tidak memiliki akses untuk menambahkan karyawan.', 'UNAUTHORIZED');
    }

    const mitraId = toPositiveInteger(payload?.mitraId);
    const requesterBranchId = toPositiveInteger(payload?.branchId);
    if (!mitraId) {
      return jsonError(401, 'Data mitra pada sesi tidak valid.', 'INVALID_MITRA_SESSION');
    }

    let body: CreateStaffBody;
    try {
      body = (await request.json()) as CreateStaffBody;
    } catch {
      return jsonError(400, 'Request body harus berupa JSON yang valid.', 'INVALID_JSON');
    }

    const name = normalizeString(body.name);
    const email = normalizeString(body.email).toLowerCase();
    const role = normalizeStaffRole(body.role);
    const requestedBranchId = toPositiveInteger(body.branchId ?? body.branch_id);

    if (!name || !email) {
      return jsonError(400, 'Nama dan email wajib diisi.', 'VALIDATION_ERROR');
    }
    if (!role) {
      return jsonError(400, 'Role tidak valid.', 'INVALID_ROLE', { allowedRoles: STAFF_ROLES });
    }
    if (requesterBranchId !== null && role === 'Owner') {
      return jsonError(403, 'Admin cabang tidak dapat membuat akun Owner.', 'ROLE_ACCESS_DENIED');
    }
    if (
      requesterBranchId !== null &&
      requestedBranchId !== null &&
      requestedBranchId !== requesterBranchId
    ) {
      return jsonError(403, 'Anda hanya dapat membuat staf untuk cabang Anda sendiri.', 'BRANCH_ACCESS_DENIED');
    }

    const finalBranchId = requesterBranchId !== null ? requesterBranchId : requestedBranchId;
    if (finalBranchId !== null) {
      const branch = await ensureBranchBelongsToMitra(finalBranchId, mitraId);
      if (!branch) return jsonError(400, 'Cabang tidak valid.', 'INVALID_BRANCH_ID');
    }

    const [existingEmail] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.email, email), isNull(users.deletedAt)))
      .limit(1);

    if (existingEmail) {
      return jsonError(409, 'Email sudah digunakan oleh akun lain.', 'EMAIL_ALREADY_EXISTS');
    }

    const [currentMitra] = await db
      .select({ id: mitra.id, name: mitra.mitra_name })
      .from(mitra)
      .where(eq(mitra.id, mitraId))
      .limit(1);

    if (!currentMitra) return jsonError(404, 'Mitra tidak ditemukan.', 'MITRA_NOT_FOUND');

    const generatedToken = crypto.randomUUID();
    const rawPassword = String(crypto.randomInt(100000, 1000000));
    const hashedPassword = await bcrypt.hash(rawPassword, 10);
    const memberId = await generateUniqueMemberId(db, currentMitra.name);
    const now = new Date();

    await db.insert(users).values({
      mitra_id: mitraId,
      branch_id: finalBranchId,
      name,
      email,
      password: hashedPassword,
      memberId,
      role,
      token: generatedToken,
      is_login: false,
      createdAt: now,
      updatedAt: now,
    });

    const [created] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.email, email), eq(users.mitra_id, mitraId), isNull(users.deletedAt)))
      .limit(1);

    return NextResponse.json(
      {
        success: true,
        message: 'Karyawan berhasil ditambahkan.',
        data: {
          id: created?.id,
          name,
          email,
          role,
          token: generatedToken,
          memberId,
          member_id: memberId,
          branchId: finalBranchId,
          branch_id: finalBranchId,
          defaultPassword: rawPassword,
          isLogin: false,
          is_login: false,
          createdAt: now,
          created_at: now,
          isPrimaryAdmin: false,
          is_primary_admin: false,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    console.error('[POST_STAFF_ERROR]', error);
    return jsonError(
      500,
      'Gagal membuat staf. Pastikan email belum digunakan.',
      'INTERNAL_SERVER_ERROR',
      process.env.NODE_ENV === 'development'
        ? { message: error instanceof Error ? error.message : String(error) }
        : null,
    );
  }
}

export async function PATCH(request: Request): Promise<Response> {
  try {
    const payload = await getAuthPayload();
    if (!isAuthorizedStaffManager(payload)) {
      return jsonError(401, 'Anda tidak memiliki akses untuk mengubah karyawan.', 'UNAUTHORIZED');
    }

    const mitraId = toPositiveInteger(payload?.mitraId);
    const requesterBranchId = toPositiveInteger(payload?.branchId);
    if (!mitraId) {
      return jsonError(401, 'Data mitra pada sesi tidak valid.', 'INVALID_MITRA_SESSION');
    }

    let body: UpdateStaffBody;
    try {
      body = (await request.json()) as UpdateStaffBody;
    } catch {
      return jsonError(400, 'Request body harus berupa JSON yang valid.', 'INVALID_JSON');
    }

    const staffId = toPositiveInteger(body.id);
    const action = normalizeString(body.action) || 'update-staff';
    if (!staffId) return jsonError(400, 'ID karyawan wajib diisi.', 'STAFF_ID_REQUIRED');

    const targetStaff = await getTargetStaff(staffId, mitraId);
    if (!targetStaff) return jsonError(404, 'Karyawan tidak ditemukan.', 'STAFF_NOT_FOUND');

    if (requesterBranchId !== null && targetStaff.branchId !== requesterBranchId) {
      return jsonError(403, 'Anda tidak dapat mengubah staf dari cabang lain.', 'TARGET_BRANCH_ACCESS_DENIED');
    }

    const primaryAdminId = await getPrimaryAdminId(mitraId);
    const isPrimary = staffId === primaryAdminId;

    if (action === 'reset-credential') {
      if (isPrimary) {
        return jsonError(403, 'Credential admin utama tidak dapat di-reset dari halaman staf.', 'PRIMARY_ADMIN_PROTECTED');
      }

      const rawPassword = String(crypto.randomInt(100000, 1000000));
      const token = crypto.randomUUID();
      const hashedPassword = await bcrypt.hash(rawPassword, 10);

      await db
        .update(users)
        .set({
          password: hashedPassword,
          token,
          is_login: false,
          updatedAt: new Date(),
        })
        .where(and(eq(users.id, staffId), eq(users.mitra_id, mitraId), isNull(users.deletedAt)));

      return NextResponse.json({
        success: true,
        message: 'Credential staf berhasil dibuat ulang. QR lama sudah tidak berlaku.',
        data: {
          id: staffId,
          token,
          defaultPassword: rawPassword,
          isLogin: false,
          is_login: false,
        },
      });
    }

    if (action === 'update-branch') {
      if (isPrimary) {
        return jsonError(403, 'Cabang admin utama tidak dapat diubah.', 'PRIMARY_ADMIN_PROTECTED');
      }

      const { raw, explicitlyAllBranches, branchId } = parseRequestedBranch(body);
      if (!explicitlyAllBranches && branchId === null) {
        return jsonError(400, 'ID cabang tidak valid.', 'INVALID_BRANCH_ID', { value: raw });
      }
      if (requesterBranchId !== null && branchId !== requesterBranchId) {
        return jsonError(403, 'Anda hanya dapat menetapkan staf ke cabang Anda sendiri.', 'BRANCH_ACCESS_DENIED');
      }
      if (branchId !== null) {
        const branch = await ensureBranchBelongsToMitra(branchId, mitraId);
        if (!branch) return jsonError(400, 'Cabang tidak valid.', 'INVALID_BRANCH_ID');
      }

      await db
        .update(users)
        .set({ branch_id: branchId, updatedAt: new Date() })
        .where(and(eq(users.id, staffId), eq(users.mitra_id, mitraId), isNull(users.deletedAt)));

      return NextResponse.json({
        success: true,
        message: branchId ? 'Cabang karyawan berhasil diperbarui.' : 'Karyawan berhasil diberi akses semua cabang.',
        data: { id: staffId, branchId, branch_id: branchId },
      });
    }

    if (action !== 'update-staff') {
      return jsonError(400, 'Action tidak didukung.', 'INVALID_ACTION', {
        supportedActions: ['update-staff', 'update-branch', 'reset-credential'],
      });
    }

    const name = normalizeString(body.name);
    const email = normalizeString(body.email).toLowerCase();
    const requestedRole = normalizeStaffRole(body.role);
    const { raw, explicitlyAllBranches, branchId: requestedBranchId } = parseRequestedBranch(body);

    if (!name || !email) return jsonError(400, 'Nama dan email wajib diisi.', 'VALIDATION_ERROR');
    if (!requestedRole) return jsonError(400, 'Role tidak valid.', 'INVALID_ROLE', { allowedRoles: STAFF_ROLES });
    if (!explicitlyAllBranches && requestedBranchId === null) {
      return jsonError(400, 'ID cabang tidak valid.', 'INVALID_BRANCH_ID', { value: raw });
    }

    let finalRole: StaffRole = requestedRole;
    let finalBranchId: number | null = requestedBranchId;

    if (isPrimary) {
      finalRole = 'Owner';
      finalBranchId = null;
    } else if (requesterBranchId !== null) {
      if (requestedRole === 'Owner') {
        return jsonError(403, 'Admin cabang tidak dapat memberikan role Owner.', 'ROLE_ACCESS_DENIED');
      }
      if (requestedBranchId !== requesterBranchId) {
        return jsonError(403, 'Anda hanya dapat menetapkan staf ke cabang Anda sendiri.', 'BRANCH_ACCESS_DENIED');
      }
      finalBranchId = requesterBranchId;
    }

    if (finalBranchId !== null) {
      const branch = await ensureBranchBelongsToMitra(finalBranchId, mitraId);
      if (!branch) return jsonError(400, 'Cabang tidak valid.', 'INVALID_BRANCH_ID');
    }

    const [existingEmail] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.email, email), ne(users.id, staffId), isNull(users.deletedAt)))
      .limit(1);

    if (existingEmail) {
      return jsonError(409, 'Email sudah digunakan oleh akun lain.', 'EMAIL_ALREADY_EXISTS');
    }

    await db
      .update(users)
      .set({
        name,
        email,
        role: finalRole,
        branch_id: finalBranchId,
        updatedAt: new Date(),
      })
      .where(and(eq(users.id, staffId), eq(users.mitra_id, mitraId), isNull(users.deletedAt)));

    return NextResponse.json({
      success: true,
      message: 'Data staf berhasil diperbarui.',
      data: {
        id: staffId,
        name,
        email,
        role: finalRole,
        branchId: finalBranchId,
        branch_id: finalBranchId,
      },
    });
  } catch (error) {
    console.error('[PATCH_STAFF_ERROR]', error);
    return jsonError(
      500,
      'Gagal memperbarui data staf.',
      'INTERNAL_SERVER_ERROR',
      process.env.NODE_ENV === 'development'
        ? { message: error instanceof Error ? error.message : String(error) }
        : null,
    );
  }
}

export async function DELETE(request: Request): Promise<Response> {
  try {
    const payload = await getAuthPayload();
    if (!isAuthorizedStaffManager(payload)) {
      return jsonError(401, 'Anda tidak memiliki akses untuk menghapus karyawan.', 'UNAUTHORIZED');
    }

    const mitraId = toPositiveInteger(payload?.mitraId);
    const requesterBranchId = toPositiveInteger(payload?.branchId);
    if (!mitraId) {
      return jsonError(401, 'Data mitra pada sesi tidak valid.', 'INVALID_MITRA_SESSION');
    }

    const { searchParams } = new URL(request.url);
    const staffId = toPositiveInteger(searchParams.get('id'));
    if (!staffId) return jsonError(400, 'ID karyawan wajib diisi.', 'STAFF_ID_REQUIRED');

    const targetStaff = await getTargetStaff(staffId, mitraId);
    if (!targetStaff) return jsonError(404, 'Karyawan tidak ditemukan.', 'STAFF_NOT_FOUND');

    const primaryAdminId = await getPrimaryAdminId(mitraId);
    if (staffId === primaryAdminId) {
      return jsonError(403, 'Admin utama tidak dapat dihapus.', 'PRIMARY_ADMIN_PROTECTED');
    }

    if (requesterBranchId !== null && targetStaff.branchId !== requesterBranchId) {
      return jsonError(403, 'Anda tidak dapat menghapus staf dari cabang lain.', 'TARGET_BRANCH_ACCESS_DENIED');
    }

    const now = new Date();
    await db
      .update(users)
      .set({
        deletedAt: now,
        updatedAt: now,
        is_login: false,
        token: null,
      })
      .where(and(eq(users.id, staffId), eq(users.mitra_id, mitraId), isNull(users.deletedAt)));

    return NextResponse.json({ success: true, message: 'Akses staf berhasil dicabut.' });
  } catch (error) {
    console.error('[DELETE_STAFF_ERROR]', error);
    return jsonError(
      500,
      'Gagal menghapus karyawan.',
      'INTERNAL_SERVER_ERROR',
      process.env.NODE_ENV === 'development'
        ? { message: error instanceof Error ? error.message : String(error) }
        : null,
    );
  }
}
