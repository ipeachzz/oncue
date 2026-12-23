import type { SupabaseClient } from '@supabase/supabase-js';

export type ProfileRegistrationInput = {
  userId: string;
  username: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  lineId: string;
  passwordHint?: string;
};

export async function upsertProfileDetails(
  supabase: SupabaseClient,
  input: ProfileRegistrationInput
) {
  const payload: Record<string, string> = {
    id: input.userId,
    username: input.username.trim(),
    first_name: input.firstName.trim(),
    last_name: input.lastName.trim(),
    phone: input.phone.trim(),
    email: input.email.trim(),
    line_id: input.lineId.trim(),
  };

  if (input.passwordHint !== undefined) {
    payload.password_hint = input.passwordHint;
  }

  return supabase.from('profiles').upsert(payload, { onConflict: 'id' });
}
