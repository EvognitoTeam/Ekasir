import crypto from 'crypto';
import path from 'path';
import { mkdir, writeFile } from 'fs/promises';

import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import sharp from 'sharp';

const SECRET_KEY = new TextEncoder().encode(
  process.env.JWT_SECRET || 'rahasia-super-aman-evokasir-2026',
);

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function authorized() {
  const token = (await cookies()).get('kaloopos')?.value;
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, SECRET_KEY);
    return Boolean(payload.mitraId && payload.role !== 'User');
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  try {
    if (!(await authorized())) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get('file');
    const kind = String(formData.get('kind') ?? 'thumbnail');

    if (!(file instanceof File)) {
      return NextResponse.json({ success: false, message: 'File gambar wajib dipilih.' }, { status: 400 });
    }

    if (!file.type.startsWith('image/')) {
      return NextResponse.json({ success: false, message: 'File harus berupa gambar.' }, { status: 400 });
    }

    if (file.size > 8 * 1024 * 1024) {
      return NextResponse.json({ success: false, message: 'Ukuran gambar maksimal 8 MB.' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const isBanner = kind === 'banner';
    const width = isBanner ? 1800 : 900;
    const height = isBanner ? 700 : 900;
    const output = await sharp(buffer)
      .rotate()
      .resize(width, height, { fit: 'cover', withoutEnlargement: true })
      .webp({ quality: 86 })
      .toBuffer();

    const directory = path.join(process.cwd(), 'public', 'uploads', 'promos');
    await mkdir(directory, { recursive: true });

    const fileName = `${Date.now()}-${crypto.randomBytes(5).toString('hex')}.webp`;
    await writeFile(path.join(directory, fileName), output);

    return NextResponse.json({
      success: true,
      data: { url: `/uploads/promos/${fileName}` },
    });
  } catch (error) {
    console.error('[PROMO_MEDIA_UPLOAD_ERROR]', error);
    return NextResponse.json({ success: false, message: 'Gagal mengunggah media promo.' }, { status: 500 });
  }
}
