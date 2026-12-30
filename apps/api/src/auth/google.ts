/** Identitas dari tokeninfo Google. Semua field berasal dari token, bukan dari client. */
export interface GoogleIdentity {
  sub: string;
  email?: string;
  emailVerified: boolean;
  /** Waktu token diterbitkan, detik epoch. */
  iat: number;
}

/** Mengembalikan null bila token tidak bisa dipercaya (ditolak Google atau aud lain). */
export async function verifyGoogleIdToken(idToken: string): Promise<GoogleIdentity | null> {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) return null;
  try {
    const res = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`,
      { signal: AbortSignal.timeout(10_000) },
    );
    if (!res.ok) return null;
    const info = (await res.json()) as {
      aud?: string;
      sub?: string;
      email?: string;
      email_verified?: string;
      iat?: string;
    };
    if (info.aud !== clientId || !info.sub) return null;
    return {
      sub: info.sub,
      email: info.email,
      // Google mengirim teks "true", bukan boolean.
      emailVerified: info.email_verified === 'true',
      iat: Number(info.iat ?? 0),
    };
  } catch {
    return null;
  }
}
