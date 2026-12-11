import { getFirebaseAdminDb } from '@/lib/firebaseAdmin';
import { defaultSchoolSettings, defaultWebsiteSettings } from '@/lib/defaultData';
import type { SchoolSettings, WebsiteSettings } from '@/types';

const SITE_ORIGIN = 'https://www.sumschools.org';

type FirestoreRestValue = {
  stringValue?: string;
  booleanValue?: boolean;
  integerValue?: string;
  doubleValue?: number;
  nullValue?: null;
  mapValue?: { fields?: Record<string, FirestoreRestValue> };
};

function decodeFirestoreValue(val: FirestoreRestValue | undefined): unknown {
  if (!val) return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return val.doubleValue;
  if ('nullValue' in val) return null;
  if (val.mapValue?.fields) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields)) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

async function fetchPublicFirestoreDoc<T>(collectionName: string, docId = 'default'): Promise<Partial<T> | null> {
  const adminDb = getFirebaseAdminDb();
  if (adminDb) {
    try {
      const snap = await adminDb.collection(collectionName).doc(docId).get();
      if (snap.exists) {
        return snap.data() as Partial<T>;
      }
    } catch {
      // Fall through cleanly to public REST endpoint or defaults
    }
  }

  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || process.env.FIREBASE_ADMIN_PROJECT_ID;
  if (!projectId) return null;

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/databases/(default)/documents/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}`;

    const res = await fetch(url, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(2500),
    });

    if (!res.ok) return null;
    const json = (await res.json()) as { fields?: Record<string, FirestoreRestValue> };
    if (!json.fields) return null;

    const result: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(json.fields)) {
      result[k] = decodeFirestoreValue(v);
    }
    return result as Partial<T>;
  } catch {
    return null;
  }
}

export function toAbsoluteSiteUrl(pathOrUrl: string | undefined, fallback = `${SITE_ORIGIN}/images/og-image.jpg`): string {
  const value = pathOrUrl?.trim();
  if (!value) return fallback;
  if (/^https?:\/\//i.test(value)) return value;
  return `${SITE_ORIGIN}${value.startsWith('/') ? '' : '/'}${value}`;
}

export async function getServerWebsiteAndSchoolSettings(): Promise<{
  website: WebsiteSettings;
  school: SchoolSettings;
}> {
  const [liveWebsite, liveSchool] = await Promise.all([
    fetchPublicFirestoreDoc<WebsiteSettings>('websiteSettings', 'default'),
    fetchPublicFirestoreDoc<SchoolSettings>('schoolSettings', 'default'),
  ]);

  const website: WebsiteSettings = {
    ...defaultWebsiteSettings,
    ...(liveWebsite || {}),
  };

  const school: SchoolSettings = {
    ...defaultSchoolSettings,
    ...(liveSchool || {}),
    socialMedia: {
      ...defaultSchoolSettings.socialMedia,
      ...(liveSchool?.socialMedia || {}),
    },
  };

  return { website, school };
}
