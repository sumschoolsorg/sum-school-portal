import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/firebaseAdmin';
import { getServerAISettings, saveServerAISettings } from '@/lib/ai/settingsStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const authResult = await verifyAdminRequest(req, ['super-admin', 'admin']);
  if (!authResult.ok) {
    return NextResponse.json({ success: false, error: authResult.error }, { status: authResult.status });
  }

  const { settings, persistedToCloud } = await getServerAISettings();
  return NextResponse.json({ success: true, settings, persistedToCloud });
}

export async function POST(req: NextRequest) {
  const authResult = await verifyAdminRequest(req, ['super-admin', 'admin']);
  if (!authResult.ok) {
    return NextResponse.json({ success: false, error: authResult.error }, { status: authResult.status });
  }

  try {
    const body = (await req.json()) as unknown;
    const { settings, persistedToCloud } = await saveServerAISettings(body);
    return NextResponse.json({ success: true, settings, persistedToCloud });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Failed to save settings' },
      { status: 500 }
    );
  }
}
