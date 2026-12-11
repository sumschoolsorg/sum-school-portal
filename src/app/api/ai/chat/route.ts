import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/firebaseAdmin';
import { isValidModelId, orchestrateMultiAICall } from '@/lib/ai/multiAiService';
import { getServerAISettings } from '@/lib/ai/settingsStore';
import { AICallRequest } from '@/types/ai';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_PROMPT_LENGTH = 12000;

export async function POST(req: NextRequest) {
  try {
    const authResult = await verifyAdminRequest(req, ['super-admin', 'admin', 'content-manager']);
    if (!authResult.ok) {
      return NextResponse.json({ success: false, error: authResult.error }, { status: authResult.status });
    }

    const body = (await req.json()) as Partial<AICallRequest> | null;

    if (!body || typeof body.prompt !== 'string' || !body.prompt.trim()) {
      return NextResponse.json(
        { success: false, error: 'Please provide a valid prompt string.' },
        { status: 400 }
      );
    }

    if (body.prompt.trim().length > MAX_PROMPT_LENGTH) {
      return NextResponse.json(
        { success: false, error: `Prompt exceeds maximum allowed length of ${MAX_PROMPT_LENGTH} characters.` },
        { status: 400 }
      );
    }

    if (body.provider !== undefined && body.provider !== 'gemini' && body.provider !== 'openai') {
      return NextResponse.json(
        { success: false, error: 'Unsupported AI provider.' },
        { status: 400 }
      );
    }

    if (body.model !== undefined && !isValidModelId(body.model)) {
      return NextResponse.json(
        { success: false, error: 'Invalid AI model identifier.' },
        { status: 400 }
      );
    }

    const { settings } = await getServerAISettings();
    const requestPayload: AICallRequest = {
      prompt: body.prompt.trim(),
      provider: body.provider || (settings.defaultProvider === 'openai' ? 'openai' : 'gemini'),
      model: body.model,
      category: body.category,
      language: body.language === 'ta' ? 'ta' : 'en',
      systemPrompt: typeof body.systemPrompt === 'string' ? body.systemPrompt.slice(0, 4000) : undefined,
    };

    const response = await orchestrateMultiAICall(requestPayload, undefined, undefined, {
      autoFallbackEnabled: settings.autoFallbackEnabled,
      maskStudentPii: settings.maskStudentPii,
      geminiModel: settings.providers.gemini.selectedModel,
      openaiModel: settings.providers.openai.selectedModel,
    });

    if (!response.success) {
      const statusCode = response.error?.includes('not configured') ? 503 : 502;
      return NextResponse.json(response, { status: statusCode });
    }

    return NextResponse.json(response);
  } catch (err: unknown) {
    console.error('Error in /api/ai/chat:', err);
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : 'Internal AI service error',
      },
      { status: 500 }
    );
  }
}
