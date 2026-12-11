import { AICallRequest, AICallResponse } from '@/types/ai';

export const INSTITUTIONAL_SYSTEM_PROMPT = `You are the Official AI Administrative Copilot for Savariyappa Udaiyar Memorial (S.U.M.) Higher Secondary & Primary School, located in Royappanpatti, Theni District, Tamil Nadu (PIN: 625526, Established: 1963, Secondary UDISE: 33250800109, Primary UDISE: 33250800105).

Your duties include:
1. Drafting professional, courteous, and culturally respectful school communications, announcements, parent letters, circulars, and event invitations.
2. Full bilingual support in both English and literary Tamil (தமிழ்).
3. Analyzing student academic and attendance data constructively, providing insightful diagnostic summaries.
4. Assisting school administrators with parent admission inquiries, fee reminders, bus schedule alerts, and staff notifications.

Core Principles:
- Tone: Formal, respectful, encouraging, and education-focused.
- Safety: Never output student personally identifiable sensitive information (like full Aadhaar numbers, private financial bank details).
- Verification: Always remind administrators that AI-generated circulars and public notifications require Headmaster or Correspondent verification before final distribution.`;

export function scrubSensitiveStudentData(text: string): string {
  if (!text) return '';
  // Mask 12-digit Aadhaar numbers: 1234 5678 9012 or 123456789012
  let sanitized = text.replace(/\b\d{4}\s?\d{4}\s?\d{4}\b/g, '[AADHAAR-MASKED]');
  // Mask 10-digit phone numbers
  sanitized = sanitized.replace(/\b(?:\+91[- ]?)?[6-9]\d{9}\b/g, '[PHONE-MASKED]');
  return sanitized;
}

const SAFE_MODEL_ID_REGEX = /^[a-zA-Z0-9._:-]{1,80}$/;

function sanitizeApiError(raw: string): string {
  return raw.replace(/([?&]key=)[^&\s"']+/gi, '$1[REDACTED]');
}

export function isValidModelId(model: unknown): model is string {
  return typeof model === 'string' && SAFE_MODEL_ID_REGEX.test(model.trim());
}

export async function callGemini(
  prompt: string,
  apiKey: string,
  model: string = 'gemini-2.0-flash',
  systemPrompt: string = INSTITUTIONAL_SYSTEM_PROMPT
): Promise<{ content: string; latencyMs: number }> {
  const safeModel = model.trim();
  if (!isValidModelId(safeModel)) {
    throw new Error('Invalid Gemini model identifier.');
  }
  const startTime = Date.now();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(safeModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: `${systemPrompt}\n\nTask:\n${prompt}` }],
          },
        ],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 2048,
        },
      }),
    });

    const latencyMs = Date.now() - startTime;

    if (!response.ok) {
      const errText = sanitizeApiError(await response.text());
      throw new Error(`Gemini API Error (${response.status}): ${errText}`);
    }

    const data = await response.json();
    const candidate = data.candidates?.[0];
    const text = candidate?.content?.parts?.[0]?.text;

    if (!text) {
      throw new Error('Gemini API returned an empty response.');
    }

    return { content: text.trim(), latencyMs };
  } catch (err) {
    const msg = err instanceof Error ? sanitizeApiError(err.message) : 'Gemini API request failed.';
    throw new Error(msg);
  }
}

export async function callOpenAI(
  prompt: string,
  apiKey: string,
  model: string = 'gpt-4o-mini',
  systemPrompt: string = INSTITUTIONAL_SYSTEM_PROMPT
): Promise<{ content: string; latencyMs: number }> {
  const safeModel = model.trim();
  if (!isValidModelId(safeModel)) {
    throw new Error('Invalid OpenAI model identifier.');
  }
  const startTime = Date.now();
  const endpoint = 'https://api.openai.com/v1/chat/completions';

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: safeModel,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: prompt },
      ],
      temperature: 0.7,
      max_tokens: 2048,
    }),
  });

  const latencyMs = Date.now() - startTime;

  if (!response.ok) {
    const errText = sanitizeApiError(await response.text());
    throw new Error(`OpenAI API Error (${response.status}): ${errText}`);
  }

  const data = await response.json();
  const choice = data.choices?.[0];
  const text = choice?.message?.content;

  if (!text) {
    throw new Error('OpenAI API returned an empty response.');
  }

  return { content: text.trim(), latencyMs };
}

export interface MultiAIExecutionOptions {
  autoFallbackEnabled?: boolean;
  maskStudentPii?: boolean;
  geminiModel?: string;
  openaiModel?: string;
}

export async function orchestrateMultiAICall(
  request: AICallRequest,
  geminiKey?: string,
  openaiKey?: string,
  options: MultiAIExecutionOptions = {}
): Promise<AICallResponse> {
  const preferredProvider = request.provider === 'openai' ? 'openai' : 'gemini';
  const prompt = options.maskStudentPii === false
    ? request.prompt.trim()
    : scrubSensitiveStudentData(request.prompt);
  const sysPrompt = request.systemPrompt || INSTITUTIONAL_SYSTEM_PROMPT;
  const geminiModel = request.model || options.geminiModel || 'gemini-2.0-flash';
  const openaiModel = request.model || options.openaiModel || 'gpt-4o-mini';
  const autoFallbackEnabled = options.autoFallbackEnabled !== false;

  const resolvedGeminiKey = geminiKey || process.env.GEMINI_API_KEY;
  const resolvedOpenaiKey = openaiKey || process.env.OPENAI_API_KEY;

  let lastError: string | null = null;

  // Attempt 1: Preferred Provider
  if (preferredProvider === 'gemini') {
    if (resolvedGeminiKey) {
      try {
        const { content, latencyMs } = await callGemini(prompt, resolvedGeminiKey, geminiModel, sysPrompt);
        return {
          success: true,
          content,
          provider: 'gemini',
          model: geminiModel,
          latencyMs,
        };
      } catch (err: unknown) {
        lastError = err instanceof Error ? err.message : 'Primary Gemini request failed.';
        console.warn('Primary Gemini call failed, evaluating fallback:', lastError);
      }
    }
  } else if (resolvedOpenaiKey) {
    try {
      const { content, latencyMs } = await callOpenAI(prompt, resolvedOpenaiKey, openaiModel, sysPrompt);
      return {
        success: true,
        content,
        provider: 'openai',
        model: openaiModel,
        latencyMs,
      };
    } catch (err: unknown) {
      lastError = err instanceof Error ? err.message : 'Primary OpenAI request failed.';
      console.warn('Primary OpenAI call failed, evaluating fallback:', lastError);
    }
  }

  // Attempt 2: Automatic Fallback to Alternate Provider when enabled
  if (autoFallbackEnabled) {
    if (preferredProvider === 'gemini' && resolvedOpenaiKey) {
      try {
        const fallbackModel = options.openaiModel || 'gpt-4o-mini';
        const { content, latencyMs } = await callOpenAI(prompt, resolvedOpenaiKey, fallbackModel, sysPrompt);
        return {
          success: true,
          content,
          provider: 'openai',
          model: fallbackModel,
          latencyMs,
          fallbackTriggered: true,
          providerUsedOriginal: 'gemini',
        };
      } catch (backupErr: unknown) {
        lastError = backupErr instanceof Error ? backupErr.message : 'Fallback OpenAI request failed.';
        console.warn('Fallback OpenAI call also failed:', lastError);
      }
    } else if (preferredProvider === 'openai' && resolvedGeminiKey) {
      try {
        const fallbackModel = options.geminiModel || 'gemini-2.0-flash';
        const { content, latencyMs } = await callGemini(prompt, resolvedGeminiKey, fallbackModel, sysPrompt);
        return {
          success: true,
          content,
          provider: 'gemini',
          model: fallbackModel,
          latencyMs,
          fallbackTriggered: true,
          providerUsedOriginal: 'openai',
        };
      } catch (backupErr: unknown) {
        lastError = backupErr instanceof Error ? backupErr.message : 'Fallback Gemini request failed.';
        console.warn('Fallback Gemini call also failed:', lastError);
      }
    }
  }

  const hasAnyKey = Boolean(resolvedGeminiKey || resolvedOpenaiKey);
  const defaultModel = preferredProvider === 'gemini' ? geminiModel : openaiModel;

  return {
    success: false,
    content: '',
    provider: preferredProvider,
    model: defaultModel,
    latencyMs: 0,
    error: hasAnyKey
      ? lastError || 'AI provider request failed.'
      : 'AI provider API keys are not configured on the server (set GEMINI_API_KEY or OPENAI_API_KEY).',
  };
}
