-- ScholarHelm JA - loopholes round (15 December 2026), part 2: ready for
-- the people import.
--
-- No people import exists yet (searched: no function, no Edge Function,
-- no app screen). When one is built it must:
--   1. call private.require_fresh_sign_in() first (5-minute fresh
--      sign-in; staff: a fresh authenticator code), and
--   2. pass every free-text cell through private.refuse_formula_cell(),
--      which refuses a cell starting with = + - @, a tab or a carriage
--      return (spreadsheet formula injection, OWASP "CSV injection").
-- The pgTAP guard `import › every people-import function needs a fresh
-- sign-in and refuses formulas` (test 20) fails if an import function is
-- added without both.

create or replace function private.refuse_formula_cell(p_cell text)
returns text language plpgsql immutable set search_path = ''
as $$
begin
  if p_cell is not null and p_cell ~ '^[\s]*[=+\-@]' or p_cell ~ '^[\t\r]' then
    perform private.fail('invalid_input', 'A cell starts with = + - @ or a tab. Remove it and try again.');
  end if;
  return p_cell;
end;
$$;
revoke all on function private.refuse_formula_cell(text) from public, anon, authenticated;
