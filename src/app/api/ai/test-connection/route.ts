import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/firebaseAdmin';
import { callGemini, callOpenAI, isValidModelId } from '@/lib/ai/multiAiService';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const authResult = await verifyAdminRequest(req, ['super-admin', 'admin']);
    if (!authResult.ok) {
      return NextResponse.json({ success: false, message: authResult.error }, { status: authResult.status });
    }

    const body = (await req.json()) as Record<string, unknown> | null;
    const provider = body?.provider;
    const apiKey = typeof body?.apiKey === 'string' ? body.apiKey.trim() : '';
    const requestedModel = body?.model;

    if ((provider !== 'gemini' && provider !== 'openai') || apiKey.length < 10 || apiKey.length > 256) {
      return NextResponse.json(
        { success: false, message: 'Valid provider and API key are required.' },
        { status: 400 }
      );
    }

    if (requestedModel !== undefined && !isValidModelId(requestedModel)) {
      return NextResponse.json(
        { success: false, message: 'Invalid model identifier.' },
        { status: 400 }
      );
    }

    const testPrompt = 'Respond strictly with the single word: CONNECTED';

    if (provider === 'gemini') {
      const resolvedModel = typeof requestedModel === 'string' ? requestedModel : 'gemini-2.0-flash';
      const { content, latencyMs } = await callGemini(
        testPrompt,
        apiKey,
        resolvedModel,
        'You are an API connection testing agent. Output single word responses.'
      );
      return NextResponse.json({
        success: true,
        message: `Google Gemini connected successfully (${latencyMs}ms)! Model: ${resolvedModel}. Response: ${content.slice(0, 50)}`,
        latencyMs,
      });
    }

    const resolvedModel = typeof requestedModel === 'string' ? requestedModel : 'gpt-4o-mini';
    const { content, latencyMs } = await callOpenAI(
      testPrompt,
      apiKey,
      resolvedModel,
      'You are an API connection testing agent. Output single word responses.'
    );
    return NextResponse.json({
      success: true,
      message: `OpenAI ChatGPT connected successfully (${latencyMs}ms)! Model: ${resolvedModel}. Response: ${content.slice(0, 50)}`,
      latencyMs,
    });
  } catch (err: unknown) {
    console.error('Connection test failed:', err instanceof Error ? err.message : 'Unknown error');
    return NextResponse.json({
      success: false,
      message: err instanceof Error ? err.message : 'Connection test failed. Check key validity.',
    }, { status: 400 });
  }
}
