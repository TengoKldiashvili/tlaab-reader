import { NextRequest, NextResponse } from 'next/server';
import { requireCurrentAuthor } from '@/lib/auth';
import { detectImageExtension } from '@/lib/image-signature';

export async function POST(request: NextRequest) {
  // 1. Enforce Same-Origin Protection
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  if (origin) {
    try {
      const originUrl = new URL(origin);
      if (originUrl.host !== host) {
        return NextResponse.json({ error: 'CSRF Error: Same-origin check failed' }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ error: 'CSRF Error: Invalid request origin' }, { status: 403 });
    }
  }

  // 2. Enforce Authentication with DB Validation
  try {
    await requireCurrentAuthor();
  } catch (err) {
    const errorObj = err as Error;
    return NextResponse.json({ error: errorObj.message || 'უნებართვო მოქმედება' }, { status: 401 });
  }

  // 3. Block local filesystem write in production (also blocks on Cloudflare Workers where fs is unavailable)
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json(
      { error: 'ფაილების ლოკალურ დისკზე ატვირთვა შეზღუდულია პროდაქშენ გარემოში.' },
      { status: 403 }
    );
  }

  // 4. Local dev only — dynamically import Node.js fs/path APIs
  //    These are NOT bundled into the Cloudflare Worker because the production
  //    branch returns early before this code is reached, and dynamic imports
  //    are only resolved at runtime (not statically analyzed by the bundler).
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('fs/promises') as typeof import('fs/promises');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const path = require('path') as typeof import('path');

    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'ფაილი არ არის ატვირთული' }, { status: 400 });
    }

    // 5. Validate File Size (< 5MB)
    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'ფაილის ზომა არ უნდა აღემატებოდეს 5MB-ს' },
        { status: 400 }
      );
    }

    if (file.size === 0) {
      return NextResponse.json({ error: 'ცარიელი ფაილის ატვირთვა შეუძლებელია' }, { status: 400 });
    }

    // Convert file to bytes to inspect magic bytes. Client compression is never trusted here.
    const arrayBuffer = await file.arrayBuffer();
    const fileBytes = new Uint8Array(arrayBuffer);

    // 6. Detect file type strictly from magic bytes / signatures
    const detectedExt = detectImageExtension(fileBytes);

    if (!detectedExt) {
      return NextResponse.json(
        { error: 'არასწორი ფაილის ფორმატი. ნებადართულია მხოლოდ JPG, PNG და WEBP სურათები.' },
        { status: 400 }
      );
    }

    // 7. Save locally for dev environment
    const uploadsDirectory = path.join(process.cwd(), 'public', 'uploads');
    await fs.mkdir(uploadsDirectory, { recursive: true });

    const secureFilename = `${crypto.randomUUID()}${detectedExt}`;
    const destinationPath = path.join(uploadsDirectory, secureFilename);
    await fs.writeFile(destinationPath, fileBytes);

    return NextResponse.json({ success: true, url: `/uploads/${secureFilename}` });
  } catch (error) {
    console.error('❌ Upload API Error:', error);
    return NextResponse.json(
      { error: 'ფაილის ატვირთვა ვერ მოხერხდა სერვერის შეცდომის გამო' },
      { status: 500 }
    );
  }
}
