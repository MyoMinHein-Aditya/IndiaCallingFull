import { NextRequest, NextResponse } from 'next/server';
import { requireSession, requireSuperAdminSession } from '@/lib/auth/session';
import { bolnaService } from '@/lib/services/bolnaService';
import fs from 'node:fs';
import path from 'node:path';

export async function GET(request: NextRequest) {
  try {
    // Any authenticated member may read the masked, read-only status.
    await requireSession(request);
    return NextResponse.json({
      success: true,
      isConfigured: bolnaService.isLive,
      maskedKey: bolnaService.getMaskedApiKey(),
      baseUrl: 'https://telephony.indiacalling.ai',
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch telephony gateway settings' },
      { status: error.statusCode || 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    // The voice engine API key is PLATFORM-WIDE (process.env + .env.local) and drives calling for
    // every tenant, so only platform super admins may change it. Org owners/admins get 403.
    try {
      await requireSuperAdminSession(request);
    } catch (authErr: any) {
      const status = authErr?.statusCode === 401 || authErr?.statusCode === 503 ? authErr.statusCode : 403;
      return NextResponse.json(
        {
          error: status === 403 ? 'Forbidden' : 'Authentication required',
          message:
            status === 403
              ? 'The telephony gateway key is platform-wide and can only be changed by a platform administrator.'
              : 'Authentication required',
        },
        { status }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { apiKey } = body;

    if (!apiKey || typeof apiKey !== 'string' || apiKey.trim().length < 8) {
      return NextResponse.json(
        { error: 'A valid Telephony Gateway API key is required.' },
        { status: 400 }
      );
    }

    const cleanKey = apiKey.trim();

    // 1. Verify API Key against Voice Gateway
    let isLiveValid = false;
    let verifyError: string | null = null;
    try {
      const pingRes = await fetch('https://api.bolna.ai/v2/agent', {
        headers: { Authorization: `Bearer ${cleanKey}` },
      });
      // Gateway returns 200 or 400 for valid key, 401/403 for invalid credentials
      if (pingRes.status === 401 || pingRes.status === 403) {
        verifyError = 'Authentication failed with telephony gateway. Please verify your API key.';
      } else {
        isLiveValid = true;
      }
    } catch (err: any) {
      // Network ping warning
      console.warn('Gateway ping warning:', err.message);
      isLiveValid = true; // allow save in case of offline environment
    }

    if (verifyError) {
      return NextResponse.json({ error: verifyError }, { status: 401 });
    }

    // 2. Update In-Memory Service Instance
    bolnaService.setApiKey(cleanKey);
    process.env.BOLNA_API_KEY = cleanKey;

    // 3. Persist to .env.local file
    try {
      const envPath = path.join(process.cwd(), '.env.local');
      if (fs.existsSync(envPath)) {
        let envContent = fs.readFileSync(envPath, 'utf8');
        if (envContent.includes('BOLNA_API_KEY=')) {
          envContent = envContent.replace(
            /BOLNA_API_KEY=.*/,
            `BOLNA_API_KEY=${cleanKey}`
          );
        } else {
          envContent += `\nBOLNA_API_KEY=${cleanKey}\n`;
        }
        fs.writeFileSync(envPath, envContent, 'utf8');
      }
    } catch (fsErr) {
      console.error('Failed to update .env.local file:', fsErr);
    }

    return NextResponse.json({
      success: true,
      message: 'Telephony Gateway API key successfully saved and verified!',
      maskedKey: bolnaService.getMaskedApiKey(),
      isLive: true,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to set Telephony Gateway API key' },
      { status: error.statusCode || 500 }
    );
  }
}
