/* Aurévia Hair Growth — connection settings shared by the shop (index.html) and the owner dashboard (owner/).
   Fill these in after running setup.sql in Supabase (Project Settings → API).
   Only the PUBLIC anon key goes here. Never paste the service_role key or any other secret. */
window.AUREVIA_CONFIG = {
  SUPABASE_URL: '',        // e.g. 'https://abcdefghijklm.supabase.co'
  SUPABASE_ANON_KEY: '',   // the "anon public" key

  // PREVIEW = true turns on a clickable demo with sample data. Nothing is saved or sent.
  // Leave it false on the live site. (Adding ?preview=1 to the address also turns it on for that visit.)
  PREVIEW: false
};
