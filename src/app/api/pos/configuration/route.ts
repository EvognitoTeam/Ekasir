import { NextResponse } from 'next/server';
import { and, desc, eq, isNull, sql } from 'drizzle-orm';

import { db } from '@/db';
import {
  activities,
  branches,
  mitra,
  products,
  settings,
  tableList,
  users,
} from '@/db/schema';
import { requirePosAuth } from '@/lib/auth/posAuth';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function normalize(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

export async function GET(request: Request) {
  try {
    const auth = await requirePosAuth({ roles: ['Owner'] });
    if (!auth.ok) return auth.response;

    const { session } = auth;
    const { searchParams } = new URL(request.url);
    const slug = normalize(searchParams.get('slug'));

    if (!slug || slug !== session.slug) {
      return NextResponse.json(
        { success: false, message: 'Slug mitra tidak sesuai dengan sesi aktif.' },
        { status: 403 },
      );
    }

    const [tenantRows, settingRows, branchRows, staffCountRows, productCountRows, tableCountRows, recentActivities] =
      await Promise.all([
        db
          .select({
            id: mitra.id,
            name: mitra.mitra_name,
            address: mitra.mitra_address,
            welcome: mitra.mitra_welcome,
            banner: mitra.banner,
            bankName: mitra.bank_name,
            bankNumber: mitra.no_rek,
            bankOwner: mitra.nama_rek,
            platformFee: mitra.cashout,
          })
          .from(mitra)
          .where(and(eq(mitra.id, session.mitraId), isNull(mitra.deletedAt)))
          .limit(1),
        db
          .select({
            id: settings.id,
            taxRate: settings.tax_rate,
            serviceRate: settings.service_charge_rate,
            isTaxIncluded: settings.isTaxIncluded,
          })
          .from(settings)
          .where(and(eq(settings.mitraId, session.mitraId), isNull(settings.branch_id)))
          .limit(1),
        db
          .select({
            id: branches.id,
            name: branches.name,
            openingTime: branches.opening_time,
            closingTime: branches.closing_time,
            is24Hours: branches.is_24_hours,
          })
          .from(branches)
          .where(and(eq(branches.mitra_id, session.mitraId), isNull(branches.deletedAt))),
        db
          .select({ count: sql<number>`count(*)` })
          .from(users)
          .where(
            and(
              eq(users.mitra_id, session.mitraId),
              isNull(users.deletedAt),
              sql`${users.role} in ('Owner','Cashier','Kitchen')`,
            ),
          ),
        db
          .select({ count: sql<number>`count(*)` })
          .from(products)
          .where(and(eq(products.mitra_id, session.mitraId), isNull(products.deletedAt))),
        db
          .select({ count: sql<number>`count(*)` })
          .from(tableList)
          .where(and(eq(tableList.mitra_id, session.mitraId), isNull(tableList.deletedAt))),
        db
          .select({
            id: activities.id,
            type: activities.activity_type,
            description: activities.description,
            branchId: activities.branch_id,
            createdAt: activities.createdAt,
            userName: users.name,
          })
          .from(activities)
          .leftJoin(users, eq(activities.user_id, users.id))
          .where(and(eq(activities.mitra_id, session.mitraId), isNull(activities.deletedAt)))
          .orderBy(desc(activities.id))
          .limit(12),
      ]);

    const tenant = tenantRows[0];
    const globalSetting = settingRows[0];

    const configuredOutletHours = branchRows.filter(
      (branch) => branch.is24Hours || Boolean(branch.openingTime && branch.closingTime),
    ).length;
    const missingOutletHours = Math.max(0, branchRows.length - configuredOutletHours);

    const readiness = {
      businessProfile: Boolean(tenant?.name && tenant?.address),
      branding: Boolean(tenant?.banner),
      finance: Boolean(globalSetting),
      settlement: Boolean(tenant?.bankName && tenant?.bankNumber && tenant?.bankOwner),
      outletHours: branchRows.length > 0 && missingOutletHours === 0,
    };

    const warnings: string[] = [];
    if (!tenant?.address) warnings.push('Alamat bisnis mitra belum diisi.');
    if (!tenant?.banner) warnings.push('Logo / branding bisnis mitra belum diunggah.');
    if (!tenant?.bankName || !tenant?.bankNumber || !tenant?.bankOwner) {
      warnings.push('Rekening payout mitra belum lengkap.');
    }
    if (!globalSetting) warnings.push('Konfigurasi pajak dan service mitra belum pernah disimpan.');
    if (branchRows.length === 0) {
      warnings.push('Mitra belum memiliki outlet/cabang.');
    } else if (missingOutletHours > 0) {
      warnings.push(`${missingOutletHours} outlet belum memiliki jam operasional lengkap atau status 24 jam.`);
    }

    return NextResponse.json({
      success: true,
      data: {
        merchant: {
          name: tenant?.name ?? '',
          address: tenant?.address ?? '',
          logo: tenant?.banner ?? '',
        },
        readiness,
        counters: {
          branches: branchRows.length,
          staff: Number(staffCountRows[0]?.count ?? 0),
          products: Number(productCountRows[0]?.count ?? 0),
          tables: Number(tableCountRows[0]?.count ?? 0),
        },
        outletHours: {
          configured: configuredOutletHours,
          missing: missingOutletHours,
          total: branchRows.length,
        },
        warnings,
        recentActivities,
        snapshot: {
          business: {
            name: tenant?.name ?? '',
            address: tenant?.address ?? '',
            welcome: tenant?.welcome ?? '',
            logoConfigured: Boolean(tenant?.banner),
          },
          finance: {
            configured: Boolean(globalSetting),
            taxRate: Number(globalSetting?.taxRate ?? 0),
            serviceRate: Number(globalSetting?.serviceRate ?? 0),
            taxIncluded: globalSetting?.isTaxIncluded ?? null,
            platformFee: Number(tenant?.platformFee ?? 0),
          },
          settlement: {
            bankName: tenant?.bankName ?? '',
            bankNumberMasked: tenant?.bankNumber
              ? `****${String(tenant.bankNumber).slice(-4)}`
              : '',
            bankOwner: tenant?.bankOwner ?? '',
          },
          outlets: branchRows.map((branch) => ({
            id: branch.id,
            name: branch.name,
            operatingHours: branch.is24Hours
              ? '24 hours'
              : branch.openingTime && branch.closingTime
                ? `${branch.openingTime}-${branch.closingTime}`
                : null,
          })),
        },
      },
    });
  } catch (error) {
    console.error('[MERCHANT_CONFIGURATION_STATUS_ERROR]', error);
    return NextResponse.json(
      { success: false, message: 'Gagal memuat status konfigurasi mitra.' },
      { status: 500 },
    );
  }
}
