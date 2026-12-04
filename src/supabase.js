import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  'https://adkljqadhghboezfazxz.supabase.co',
  'sb_publishable_cEo9AM4ZL0T21rG-Fn1RlA_u2nW5vj6',
);

export async function requireMember() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    location.replace('/login');
    return null;
  }
  if (user.app_metadata?.gfii_approved !== true) {
    location.replace('/not-approved.html');
    return null;
  }
  return user;
}
