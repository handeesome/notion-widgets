-- Reapply on installations that previously used the six-topic limit. No data is rewritten.
begin;
create or replace function question_private.reset_table_questions() returns trigger language plpgsql set search_path='' as $$
begin
 if new.questions is distinct from old.questions or new.question_meta is distinct from old.question_meta then
 new.table_state := jsonb_build_object('play',coalesce(old.table_state->>'play','single'),'topic','','card',null,'history','[]'::jsonb,'last',null);
 end if;
 return new;
end; $$;
commit;
