-- Reads that count themselves are not "changes" (Saturday 2 January 2027).
-- The change limit (120 a minute per person, rule '*') was meant to count changes only: "Reads are not counted;
-- the record and list functions count their own reads" (600 a minute, private.count_read). But those read
-- functions write their read counter and a log line, so they run in a read-write transaction, and every one of
-- them (family_day, home_family, the lists, ...) was also counted as a change. A parent who opened about 20
-- screens in a minute got "Too many requests" on Home without changing anything (GitHub's browser run, parent
-- back-button test). Now a call to a public function whose every version counts its own reads is not counted
-- as a change; it stays under its own read limit. Per-function rules still apply to every call.
create or replace function api_guard.pre_request()
returns void language plpgsql security definer set search_path = ''
as $$
declare v_path text; v_fn text; v_subject text; r record; v_headers json; v_len text; v_reader boolean := false;
begin
  -- Size first: it needs no writes, so it also covers read-only requests.
  begin
    v_headers := nullif(current_setting('request.headers', true), '')::json;
  exception when others then
    v_headers := null;
  end;
  v_len := v_headers ->> 'content-length';
  if v_len is not null and (v_len !~ '^[0-9]{1,12}$' or v_len::bigint > 1048576) then
    perform private.fail('invalid_input', 'That request is too large.');
  end if;
  if v_len is null and lower(coalesce(v_headers ->> 'transfer-encoding', '')) like '%chunked%' then
    perform private.fail('invalid_input', 'Send the request with its size.');
  end if;
  -- Reads (read-only transactions) are not counted here; the record and
  -- list functions count their own reads.
  if current_setting('transaction_read_only', true) = 'on' then return; end if;
  v_path := coalesce(current_setting('request.path', true), '');
  v_subject := coalesce(auth.uid()::text, 'ip:' || coalesce(host(private.request_ip()), 'unknown'));
  if v_path like '/rpc/%' then
    v_fn := substr(v_path, 6);
    select coalesce(bool_and(p.prosrc like '%private.count_read()%'), false) into v_reader
      from pg_catalog.pg_proc p
     where p.pronamespace = 'public'::regnamespace and p.proname = v_fn;
  end if;
  if not v_reader then
    select max_hits, per into r from private.rate_limit_rules where fn = '*';
    if found then perform private.hit_rate_limit('api_writes', v_subject, r.max_hits, r.per); end if;
  end if;
  if v_fn is not null then
    select max_hits, per into r from private.rate_limit_rules where fn = v_fn;
    if found then perform private.hit_rate_limit(left('fn_' || v_fn, 40), v_subject, r.max_hits, r.per); end if;
  end if;
end;
$$;
revoke all on function api_guard.pre_request() from public;
grant execute on function api_guard.pre_request() to anon, authenticated;
