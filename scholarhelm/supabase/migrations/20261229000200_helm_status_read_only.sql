-- ScholarHelm JA - @Helm: asking whether the button shows is a read (29 December 2026).
-- helm_status only reads, but it was left volatile, so every screen opened counted towards the
-- 120-a-minute limit for changes (api_writes) and a parent opening screens quickly was told
-- "Too many requests". Stable functions run in a read-only transaction, which that limit does
-- not count (the read limit still applies).
alter function public.helm_status(uuid, public.member_role) stable;
