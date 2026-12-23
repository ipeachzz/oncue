import type { SupabaseClient } from '@supabase/supabase-js';

export type ProfileRegistrationInput = {
  userId: string;
  username: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  lineId: string;
};

export async function upsertProfileDetails(
  supabase: SupabaseClient,
  input: ProfileRegistrationInput
) {
  const fullName = `${input.firstName.trim()} ${input.lastName.trim()}`.trim();

  return supabase.from('profiles').upsert(
    {
      id: input.userId,
      username: input.username.trim(),
      display_name: fullName || input.username.trim(),
      first_name: input.firstName.trim(),
      last_name: input.lastName.trim(),
      phone: input.phone.trim(),
      email: input.email.trim(),
      line_id: input.lineId.trim(),
    },
    { onConflict: 'id' }
  );
}
