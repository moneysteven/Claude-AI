-- ScholarHelm JA - migration v10 (1): extensions and school types.
-- (Kept in its own file: a new enum value can only be used after the
-- transaction that adds it has committed.)
--
-- PostGIS: free on Supabase; used to find a bus stop's parish (R2) and
-- to measure how far a route ends from the school (R7).
-- btree_gist: lets one exclusion rule mix "same driver" with "times
-- overlap" (R5) and "same teacher / same room" with "same period" (D1).
create extension if not exists postgis with schema extensions;
create extension if not exists btree_gist with schema extensions;

-- School types (v10 A5). 'secondary' stays as the older name for a high
-- school; new schools use 'high'.
alter type public.school_type add value if not exists 'prep';
alter type public.school_type add value if not exists 'infant';
alter type public.school_type add value if not exists 'high';
