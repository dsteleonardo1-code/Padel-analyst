export function rankConfirmed(
  userId: string,
  users: Array<{ id: string; created_at?: string; email_confirmed_at?: string | null }>,
): { index: number; founder: boolean } | null;

export function onRequest(context: {
  request: Request;
  env?: { SUPABASE_URL?: string; SUPABASE_SECRET_KEY?: string };
}): Promise<Response>;
