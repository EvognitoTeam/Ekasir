import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { jwtVerify, type JWTPayload } from 'jose';
import { and, desc, eq, isNull } from 'drizzle-orm';

import { db } from '@/db';
import { posDrafts } from '@/db/schema';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const SECRET_KEY = new TextEncoder().encode(
  process.env.JWT_SECRET || 'rahasia-super-aman-evokasir-2026',
);

type AuthPayload = JWTPayload & {
  userId?: number;
  mitraId?: number;
  branchId?: number | null;
  role?: string;
  slug?: string;
};

type DraftPayload = {
  cart?: unknown[];
  orderType?: unknown;
  customerName?: unknown;
  customerIdentity?: unknown;
  tableId?: unknown;
  tableDisplay?: unknown;
  totalPerson?: unknown;
  paymentMethod?: unknown;
  cashAmount?: unknown;
  selectedCouponCode?: unknown;
  usePoints?: unknown;
};

type DraftBody = {
  id?: unknown;
  title?: unknown;
  branchId?: unknown;
  branch_id?: unknown;
  payload?: DraftPayload;
  subtotal?: unknown;
};

function jsonError(status: number, message: string, code = 'REQUEST_FAILED') {
  return NextResponse.json(
    { success: false, message, error: { code } },
    { status },
  );
}

function normalizeString(value: unknown): string {
  return String(value ?? '').trim();
}

function toPositiveInteger(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function toMoney(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : 0;
}

function normalizeRole(value: unknown): string {
  return normalizeString(value).toLowerCase();
}

function generateDraftCode(): string {
  return `DRF-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;
}

function sanitizePayload(payload: DraftPayload | undefined): DraftPayload {
  const cart = Array.isArray(payload?.cart) ? payload!.cart.slice(0, 100) : [];

  return {
    cart,
    orderType:
      normalizeString(payload?.orderType).toLowerCase() === 'takeaway'
        ? 'takeaway'
        : 'dine-in',
    customerName: normalizeString(payload?.customerName).slice(0, 255),
    customerIdentity: normalizeString(payload?.customerIdentity).slice(0, 255),
    tableId: normalizeString(payload?.tableId).slice(0, 100),
    tableDisplay: normalizeString(payload?.tableDisplay).slice(0, 100),
    totalPerson: Math.min(999, Math.max(1, toPositiveInteger(payload?.totalPerson) ?? 1)),
    paymentMethod:
      normalizeString(payload?.paymentMethod).toLowerCase() === 'qris'
        ? 'qris'
        : 'cash',
    cashAmount: normalizeString(payload?.cashAmount).replace(/[^0-9]/g, '').slice(0, 20),
    selectedCouponCode: normalizeString(payload?.selectedCouponCode)
      .toUpperCase()
      .slice(0, 100),
    usePoints: Boolean(payload?.usePoints),
  };
}

async function getAuthPayload(): Promise<AuthPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get('kaloopos')?.value;
  if (!token) return null;

  try {
    const verified = await jwtVerify(token, SECRET_KEY);
    return verified.payload as AuthPayload;
  } catch {
    return null;
  }
}

async function getScope() {
  const auth = await getAuthPayload();
  if (!auth) return null;

  const role = normalizeRole(auth.role);
  if (role !== 'cashier' && role !== 'owner') return null;

  const mitraId = toPositiveInteger(auth.mitraId);
  const cashierId = toPositiveInteger(auth.userId);
  if (!mitraId || !cashierId) return null;

  return {
    auth,
    role,
    mitraId,
    cashierId,
    authBranchId: toPositiveInteger(auth.branchId),
  };
}

export async function GET() {
  try {
    const scope = await getScope();
    if (!scope) return jsonError(401, 'Sesi kasir tidak valid.', 'UNAUTHORIZED');

    const conditions = [
      eq(posDrafts.mitraId, scope.mitraId),
      eq(posDrafts.cashierId, scope.cashierId),
      isNull(posDrafts.deletedAt),
    ];

    if (scope.authBranchId) {
      conditions.push(eq(posDrafts.branchId, scope.authBranchId));
    }

    const rows = await db
      .select()
      .from(posDrafts)
      .where(and(...conditions))
      .orderBy(desc(posDrafts.updatedAt))
      .limit(100);

    return NextResponse.json({
      success: true,
      data: rows.map((row) => ({
        id: Number(row.id),
        draftCode: row.draftCode,
        title: row.title,
        branchId: row.branchId ? Number(row.branchId) : null,
        itemCount: Number(row.itemCount || 0),
        subtotal: Number(row.subtotal || 0),
        payload: row.payload ?? {},
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      })),
    });
  } catch (error) {
    console.error('[POS_DRAFTS_GET_ERROR]', error);
    return jsonError(500, 'Gagal memuat draft transaksi.', 'DRAFT_LIST_FAILED');
  }
}

export async function POST(request: Request) {
  try {
    const scope = await getScope();
    if (!scope) return jsonError(401, 'Sesi kasir tidak valid.', 'UNAUTHORIZED');

    const body = (await request.json()) as DraftBody;
    const payload = sanitizePayload(body.payload);
    const cart = Array.isArray(payload.cart) ? payload.cart : [];

    if (cart.length === 0) {
      return jsonError(400, 'Draft tidak dapat disimpan tanpa item.', 'EMPTY_DRAFT');
    }

    const requestedBranchId = toPositiveInteger(body.branchId ?? body.branch_id);
    const branchId = scope.authBranchId ?? requestedBranchId;
    const title =
      normalizeString(body.title).slice(0, 100) ||
      `Draft ${new Date().toLocaleString('id-ID')}`;
    const now = new Date();

    const itemCount = cart.reduce<number>(
      (total, raw) => {
        if (!raw || typeof raw !== 'object') {
          return total;
        }

        const quantity = Number(
          (raw as { quantity?: unknown }).quantity ?? 0,
        );

        if (!Number.isFinite(quantity)) {
          return total;
        }

        return total + Math.max(
          0,
          Math.floor(quantity),
        );
      },
      0,
    );

    const [insertResult] = await db
      .insert(posDrafts)
      .values({
        draftCode: generateDraftCode(),
        mitraId: scope.mitraId,
        branchId,
        cashierId: scope.cashierId,
        title,
        payload,
        itemCount,
        subtotal: String(
          toMoney(body.subtotal),
        ),
        createdAt: now,
        updatedAt: now,
      });

    return NextResponse.json({
      success: true,
      message: 'Draft transaksi berhasil disimpan.',
      data: { id: Number(insertResult.insertId) },
    });
  } catch (error) {
    console.error('[POS_DRAFTS_POST_ERROR]', error);
    return jsonError(500, 'Gagal menyimpan draft transaksi.', 'DRAFT_CREATE_FAILED');
  }
}

export async function PATCH(request: Request) {
  try {
    const scope = await getScope();
    if (!scope) return jsonError(401, 'Sesi kasir tidak valid.', 'UNAUTHORIZED');

    const body = (await request.json()) as DraftBody;
    const id = toPositiveInteger(body.id);
    if (!id) return jsonError(400, 'ID draft tidak valid.', 'INVALID_DRAFT_ID');

    const payload = sanitizePayload(body.payload);
    const cart = Array.isArray(payload.cart) ? payload.cart : [];
    if (cart.length === 0) {
      return jsonError(400, 'Draft tidak dapat disimpan tanpa item.', 'EMPTY_DRAFT');
    }

    const title = normalizeString(body.title).slice(0, 100);
    if (!title) return jsonError(400, 'Nama draft wajib diisi.', 'DRAFT_TITLE_REQUIRED');

    const conditions = [
      eq(posDrafts.id, id),
      eq(posDrafts.mitraId, scope.mitraId),
      eq(posDrafts.cashierId, scope.cashierId),
      isNull(posDrafts.deletedAt),
    ];
    if (scope.authBranchId) conditions.push(eq(posDrafts.branchId, scope.authBranchId));

    await db
      .update(posDrafts)
      .set({
        title,
        payload,
        itemCount: cart.reduce<number>(
          (total, raw) => {
            if (!raw || typeof raw !== 'object') {
              return total;
            }

            const quantity = Number(
              (raw as { quantity?: unknown }).quantity ?? 0,
            );

            if (!Number.isFinite(quantity)) {
              return total;
            }

            return (
              total +
              Math.max(
                0,
                Math.floor(quantity),
              )
            );
          },
          0,
        ),
        subtotal: String(toMoney(body.subtotal)),
        updatedAt: new Date(),
      })
      .where(and(...conditions));

    return NextResponse.json({
      success: true,
      message: 'Draft transaksi berhasil diperbarui.',
    });
  } catch (error) {
    console.error('[POS_DRAFTS_PATCH_ERROR]', error);
    return jsonError(500, 'Gagal memperbarui draft transaksi.', 'DRAFT_UPDATE_FAILED');
  }
}

export async function DELETE(request: Request) {
  try {
    const scope = await getScope();
    if (!scope) return jsonError(401, 'Sesi kasir tidak valid.', 'UNAUTHORIZED');

    const { searchParams } = new URL(request.url);
    const id = toPositiveInteger(searchParams.get('id'));
    if (!id) return jsonError(400, 'ID draft tidak valid.', 'INVALID_DRAFT_ID');

    const conditions = [
      eq(posDrafts.id, id),
      eq(posDrafts.mitraId, scope.mitraId),
      eq(posDrafts.cashierId, scope.cashierId),
      isNull(posDrafts.deletedAt),
    ];
    if (scope.authBranchId) conditions.push(eq(posDrafts.branchId, scope.authBranchId));

    await db
      .update(posDrafts)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(and(...conditions));

    return NextResponse.json({ success: true, message: 'Draft dihapus.' });
  } catch (error) {
    console.error('[POS_DRAFTS_DELETE_ERROR]', error);
    return jsonError(500, 'Gagal menghapus draft transaksi.', 'DRAFT_DELETE_FAILED');
  }
}
