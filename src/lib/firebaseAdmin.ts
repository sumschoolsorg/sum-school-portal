import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

export type VerifiedAdminRole = 'super-admin' | 'admin' | 'content-manager';

const VALID_ADMIN_ROLES: readonly VerifiedAdminRole[] = [
  'super-admin',
  'admin',
  'content-manager',
];
const PRIMARY_SUPER_ADMIN_EMAIL = 'admin@sumschools.org';

export type AdminVerificationResult =
  | {
      ok: true;
      uid: string;
      email: string | null;
      role: VerifiedAdminRole;
    }
  | {
      ok: false;
      status: 401 | 403 | 503;
      error: string;
    };

function isValidAdminRole(value: unknown): value is VerifiedAdminRole {
  return typeof value === 'string' && VALID_ADMIN_ROLES.includes(value as VerifiedAdminRole);
}

function serviceAccountFromEnv() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!raw) return undefined;
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object') throw new Error('Invalid Firebase service account configuration');
  const account = parsed as Record<string, unknown>;
  if (typeof account.project_id !== 'string' || typeof account.client_email !== 'string' || typeof account.private_key !== 'string') {
    throw new Error('Firebase service account must include project_id, client_email, and private_key');
  }
  return cert({
    projectId: account.project_id,
    clientEmail: account.client_email,
    privateKey: account.private_key.replace(/\\n/g, '\n'),
  });
}

export function getFirebaseAdminApp(): App | null {
  const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const credential = serviceAccountFromEnv();
  if (!projectId || (!credential && !process.env.GOOGLE_APPLICATION_CREDENTIALS)) return null;
  const existing = getApps().find((app) => app.name === 'server-admin');
  return existing || initializeApp({ projectId, ...(credential ? { credential } : {}) }, 'server-admin');
}

export function getFirebaseAdminDb() {
  const app = getFirebaseAdminApp();
  return app ? getFirestore(app) : null;
}

function resolveRoleFallback(claimRole: unknown, email: string | null): VerifiedAdminRole | null {
  if (isValidAdminRole(claimRole)) return claimRole;
  if (email && email.toLowerCase() === PRIMARY_SUPER_ADMIN_EMAIL) return 'super-admin';
  return null;
}

async function verifyTokenViaIdentityToolkit(
  idToken: string,
  allowedRoles: VerifiedAdminRole[]
): Promise<AdminVerificationResult> {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!apiKey || !projectId) {
    return {
      ok: false,
      status: 503,
      error: 'Authentication verification service is not configured.',
    };
  }

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        cache: 'no-store',
      }
    );

    if (!lookupRes.ok) {
      return { ok: false, status: 401, error: 'Invalid or expired authentication token.' };
    }

    const lookupData = (await lookupRes.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        disabled?: boolean;
        customAttributes?: string;
      }>;
    };

    const account = lookupData.users?.[0];
    if (!account?.localId) {
      return { ok: false, status: 401, error: 'Invalid authentication token.' };
    }
    if (account.disabled) {
      return { ok: false, status: 403, error: 'Administrator account is disabled.' };
    }

    let claimRole: unknown = null;
    if (account.customAttributes) {
      try {
        const claims = JSON.parse(account.customAttributes) as Record<string, unknown>;
        claimRole = claims.role;
      } catch {
        claimRole = null;
      }
    }

    const email = typeof account.email === 'string' ? account.email : null;
    const firestoreUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/databases/(default)/documents/adminUsers/${encodeURIComponent(account.localId)}`;

    const roleRes = await fetch(firestoreUrl, {
      headers: { Authorization: `Bearer ${idToken}` },
      cache: 'no-store',
    });

    let role: VerifiedAdminRole | null = null;
    if (roleRes.ok) {
      const docJson = (await roleRes.json()) as {
        fields?: {
          status?: { stringValue?: string };
          role?: { stringValue?: string };
        };
      };
      const statusVal = docJson.fields?.status?.stringValue;
      const roleVal = docJson.fields?.role?.stringValue;
      if (statusVal !== 'active' || !isValidAdminRole(roleVal)) {
        return { ok: false, status: 403, error: 'Administrator account is inactive or unauthorized.' };
      }
      role = roleVal;
    } else if (roleRes.status === 404) {
      role = resolveRoleFallback(claimRole, email);
    } else {
      return { ok: false, status: 503, error: 'Unable to verify administrator role.' };
    }

    if (!role || !allowedRoles.includes(role)) {
      return { ok: false, status: 403, error: 'Insufficient administrator permissions.' };
    }

    return { ok: true, uid: account.localId, email, role };
  } catch (err) {
    console.error('Firebase REST token verification failed:', err);
    return { ok: false, status: 503, error: 'Unable to verify authentication token.' };
  }
}

export async function verifyAdminRequest(
  req: Request,
  allowedRoles: VerifiedAdminRole[] = ['super-admin', 'admin', 'content-manager']
): Promise<AdminVerificationResult> {
  const authHeader = req.headers.get('authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return { ok: false, status: 401, error: 'Missing Bearer authentication token.' };
  }

  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 8192) {
    return { ok: false, status: 401, error: 'Invalid Bearer authentication token.' };
  }

  const adminApp = getFirebaseAdminApp();
  if (!adminApp) {
    return verifyTokenViaIdentityToolkit(idToken, allowedRoles);
  }

  try {
    const decoded = await getAuth(adminApp).verifyIdToken(idToken, true);
    const email = typeof decoded.email === 'string' ? decoded.email : null;
    let role: VerifiedAdminRole | null = null;

    const adminUserSnap = await getFirestore(adminApp).collection('adminUsers').doc(decoded.uid).get();
    if (adminUserSnap.exists) {
      const data = adminUserSnap.data();
      if (data?.status !== 'active' || !isValidAdminRole(data?.role)) {
        return { ok: false, status: 403, error: 'Administrator account is inactive or unauthorized.' };
      }
      role = data.role;
    } else {
      role = resolveRoleFallback(decoded.role, email);
    }

    if (!role || !allowedRoles.includes(role)) {
      return { ok: false, status: 403, error: 'Insufficient administrator permissions.' };
    }

    return { ok: true, uid: decoded.uid, email, role };
  } catch (err) {
    console.warn('Admin SDK token verification failed:', err);
    return { ok: false, status: 401, error: 'Invalid or expired authentication token.' };
  }
}
