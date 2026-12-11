import { defaultMultiAISettings } from '@/lib/ai/defaultAiSettings';
import { getFirebaseAdminDb } from '@/lib/firebaseAdmin';
import type { AIProviderId, MultiAISettings } from '@/types/ai';

const AI_SETTINGS_DOC_PATH = 'aiSettings';
const AI_SETTINGS_DOC_ID = 'default';

let memorySettings: MultiAISettings = structuredClone(defaultMultiAISettings);

function withLiveEnvStatus(base: MultiAISettings): MultiAISettings {
  const hasGemini = Boolean(process.env.GEMINI_API_KEY);
  const hasOpenai = Boolean(process.env.OPENAI_API_KEY);

  return {
    ...base,
    providers: {
      ...base.providers,
      gemini: {
        ...base.providers.gemini,
        hasKeyConfigured: hasGemini,
        status: hasGemini ? 'active' : 'not_configured',
      },
      openai: {
        ...base.providers.openai,
        hasKeyConfigured: hasOpenai,
        status: hasOpenai ? 'active' : 'not_configured',
      },
      claude: {
        ...defaultMultiAISettings.providers.claude,
        ...base.providers?.claude,
        hasKeyConfigured: false,
        status: 'coming_soon',
      },
      perplexity: {
        ...defaultMultiAISettings.providers.perplexity,
        ...base.providers?.perplexity,
        hasKeyConfigured: false,
        status: 'coming_soon',
      },
    },
  };
}

function sanitizeIncomingSettings(
  current: MultiAISettings,
  incoming: unknown
): MultiAISettings {
  if (!incoming || typeof incoming !== 'object') {
    return withLiveEnvStatus(current);
  }

  const body = incoming as Record<string, unknown>;
  const activeProviderIds: readonly AIProviderId[] = ['gemini', 'openai'];

  const nextDefaultProvider: AIProviderId =
    typeof body.defaultProvider === 'string' &&
    activeProviderIds.includes(body.defaultProvider as AIProviderId)
      ? (body.defaultProvider as AIProviderId)
      : current.defaultProvider;

  const nextFallbackProvider: AIProviderId =
    typeof body.fallbackProvider === 'string' &&
    activeProviderIds.includes(body.fallbackProvider as AIProviderId)
      ? (body.fallbackProvider as AIProviderId)
      : current.fallbackProvider;

  const nextSystemTone =
    body.systemTone === 'formal' || body.systemTone === 'academic' || body.systemTone === 'friendly'
      ? body.systemTone
      : current.systemTone;

  const parsedQuota =
    typeof body.dailyTokenQuota === 'number' && Number.isFinite(body.dailyTokenQuota)
      ? Math.min(10000000, Math.max(1000, Math.round(body.dailyTokenQuota)))
      : current.dailyTokenQuota;

  const nextProviders = { ...current.providers };
  const incomingProviders =
    body.providers && typeof body.providers === 'object'
      ? (body.providers as Record<string, unknown>)
      : null;

  if (incomingProviders) {
    for (const id of ['gemini', 'openai'] as const) {
      const candidate = incomingProviders[id];
      if (!candidate || typeof candidate !== 'object') continue;
      const candidateObj = candidate as Record<string, unknown>;
      const validModels = defaultMultiAISettings.providers[id].availableModels;
      const selectedModel =
        typeof candidateObj.selectedModel === 'string' &&
        validModels.some((m) => m.id === candidateObj.selectedModel)
          ? candidateObj.selectedModel
          : nextProviders[id].selectedModel;

      nextProviders[id] = {
        ...nextProviders[id],
        isEnabled:
          typeof candidateObj.isEnabled === 'boolean'
            ? candidateObj.isEnabled
            : nextProviders[id].isEnabled,
        selectedModel,
        latencyMs:
          typeof candidateObj.latencyMs === 'number' && Number.isFinite(candidateObj.latencyMs)
            ? candidateObj.latencyMs
            : nextProviders[id].latencyMs,
      };
    }
  }

  return withLiveEnvStatus({
    ...current,
    defaultProvider: nextDefaultProvider,
    fallbackProvider: nextFallbackProvider,
    autoFallbackEnabled:
      typeof body.autoFallbackEnabled === 'boolean'
        ? body.autoFallbackEnabled
        : current.autoFallbackEnabled,
    dailyTokenQuota: parsedQuota,
    requireAdminApprovalForBroadcasts:
      typeof body.requireAdminApprovalForBroadcasts === 'boolean'
        ? body.requireAdminApprovalForBroadcasts
        : current.requireAdminApprovalForBroadcasts,
    maskStudentPii:
      typeof body.maskStudentPii === 'boolean'
        ? body.maskStudentPii
        : current.maskStudentPii,
    systemTone: nextSystemTone,
    providers: nextProviders,
    updatedAt: new Date().toISOString(),
  });
}

export async function getServerAISettings(): Promise<{
  settings: MultiAISettings;
  persistedToCloud: boolean;
}> {
  const adminDb = getFirebaseAdminDb();
  if (adminDb) {
    try {
      const snap = await adminDb.collection(AI_SETTINGS_DOC_PATH).doc(AI_SETTINGS_DOC_ID).get();
      if (snap.exists) {
        const merged = sanitizeIncomingSettings(memorySettings, snap.data());
        memorySettings = merged;
        return { settings: merged, persistedToCloud: true };
      }
      const live = withLiveEnvStatus(memorySettings);
      return { settings: live, persistedToCloud: true };
    } catch (err) {
      console.warn('Unable to read AI settings from Admin Firestore:', err);
    }
  }

  return {
    settings: withLiveEnvStatus(memorySettings),
    persistedToCloud: false,
  };
}

export async function saveServerAISettings(incoming: unknown): Promise<{
  settings: MultiAISettings;
  persistedToCloud: boolean;
}> {
  const current = (await getServerAISettings()).settings;
  const sanitized = sanitizeIncomingSettings(current, incoming);
  memorySettings = sanitized;

  const adminDb = getFirebaseAdminDb();
  if (adminDb) {
    try {
      await adminDb
        .collection(AI_SETTINGS_DOC_PATH)
        .doc(AI_SETTINGS_DOC_ID)
        .set(sanitized, { merge: true });
      return { settings: sanitized, persistedToCloud: true };
    } catch (err) {
      console.warn('Unable to persist AI settings to Admin Firestore:', err);
    }
  }

  return { settings: sanitized, persistedToCloud: false };
}
