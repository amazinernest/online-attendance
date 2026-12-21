alter table lecture_register.records add column removed boolean not null default false, add column receipt uuid;
CREATE OR REPLACE FUNCTION lecture_register.handle(payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 token text := current_setting('request.headers',true)::jsonb->>'x-register-token';
 actor text := nullif(payload->>'actor','');
 op text := payload->>'action';
 k uuid;
 custom text:=nullif(lower(trim(payload->>'slug')),'');
 target uuid;
 l lecture_register.lectures%rowtype;
 t bigint;
 proof uuid;
 changed integer;
begin
 if token is not null and exists(select from lecture_accounts.gateway where digest=encode(sha256(convert_to(token,'UTF8')),'hex')) then
 if left(op,5)='auth_' then return lecture_accounts.account(payload); end if;
 if op not in ('ping','student','submit') then
 actor:=lecture_accounts.account(jsonb_build_object('action','auth_session','session',payload->>'actor'))->>'actor';
 if actor is null then return '{"login":true}'; end if;
 end if;
 elsif token is null or not exists(select from lecture_register.gateway where digest=encode(sha256(convert_to(token,'UTF8')),'hex')) then
 raise insufficient_privilege using message='Access denied';
 end if;
 if op='ping' then return '{"ready":true}'::jsonb; end if;
 k := (payload->>'id')::uuid;
 if op in ('student','submit') and custom is not null then
 select lecture into k from lecture_register.links where slug=custom;
 end if;
 if op='student' then
 select * into l from lecture_register.lectures where id=k;
 if not found then return jsonb_build_object('error','Class not found. Check the link with your lecturer.'); end if;
 return jsonb_build_object('row',jsonb_build_object('id',k,'lecturer',(select fullname from lecture_accounts.lecturers where 'lecturer:'||id::text=l.owner),'total',(select count(*) from lecture_register.records where lecture=k and not removed),'receiptRemoved',(select removed from lecture_register.records where lecture=k and receipt::text=payload->>'receipt' limit 1),'title',l.title,'zoom',l.zoom,'start',l.start_ms,'end',l.end_ms,'closed',l.closed));
 elsif op='submit' then
 select * into l from lecture_register.lectures where id=k for share;
 t:=floor(extract(epoch from clock_timestamp())*1000);
 if l.id is null or l.closed or t<l.start_ms or t>=l.end_ms then return jsonb_build_object('error','Attendance is not open.'); end if;
 proof:=gen_random_uuid();
 insert into lecture_register.records(lecture,matric,name,dept,stamp,receipt) values(k,payload->>'matric',payload->>'name',payload->>'dept',t,proof) on conflict do nothing;
 if not found then return jsonb_build_object('error','This matric number has already been registered for this class.'); end if;
 return jsonb_build_object('ok',true,'stamp',t,'receipt',proof);
 end if;
 if actor is null then return jsonb_build_object('login',true); end if;
 if op in ('create','rename','edit') and custom is not null and custom !~ '^[a-z0-9][a-z0-9-]{2,46}[a-z0-9]$' then
 return jsonb_build_object('error','Use 4–48 letters, numbers or hyphens. Start and end with a letter or number.');
 end if;
 if op='create' then
 k:=gen_random_uuid();
 insert into lecture_register.lectures values(k,actor,payload->>'title',payload->>'zoom',(payload->>'start')::bigint,(payload->>'end')::bigint,false);
 elsif op='edit' then
 select * into l from lecture_register.lectures where id=k and owner=actor for update;
 if not found then return jsonb_build_object('error','Class unavailable.'); end if;
 if payload->'original' is distinct from jsonb_build_object('title',l.title,'zoom',l.zoom,'start',l.start_ms,'end',l.end_ms,'closed',l.closed,'slug',(select slug from lecture_register.links where lecture=k and active)) then
 return jsonb_build_object('error','This class changed while you were editing. Refresh the page and try again.');
 end if;
 t:=floor(extract(epoch from clock_timestamp())*1000);
 if (payload->>'start')::bigint<>l.start_ms and (payload->>'start')::bigint<t-60000 then
 return jsonb_build_object('error','Choose a current or future time to reschedule.');
 end if;
 if (payload->>'end')::bigint-(payload->>'start')::bigint not between 60000 and 10800000 then
 return jsonb_build_object('error','Choose an attendance window of 1–180 minutes.');
 end if;
 if (l.closed or l.end_ms<=t) and (payload->>'end')::bigint>t and
 ((payload->>'start')::bigint<>l.start_ms or (payload->>'end')::bigint<>l.end_ms) and not coalesce((payload->>'reopen')::boolean,false) then
 return jsonb_build_object('error','Confirm reopening attendance for the updated schedule.');
 end if;
 if coalesce((payload->>'reopen')::boolean,false) and (payload->>'end')::bigint<=t then
 return jsonb_build_object('error','Set a new time or extend the window before reopening attendance.');
 end if;
 update lecture_register.lectures set title=payload->>'title',zoom=payload->>'zoom',
 start_ms=(payload->>'start')::bigint,end_ms=(payload->>'end')::bigint,
 closed=case when (payload->>'reopen')::boolean is true then false else l.closed end
 where id=k and owner=actor;
 elsif op='rename' then
 perform 1 from lecture_register.lectures where id=k and owner=actor for update;
 if not found then return jsonb_build_object('error','Class unavailable.'); end if;
 end if;
 if op in ('rename','create','edit') then
 update lecture_register.links set active=false where lecture=k and active;
 if custom is not null then
 insert into lecture_register.links(slug,lecture) values(custom,k)
 on conflict(slug) do update set active=true where lecture_register.links.lecture=excluded.lecture returning lecture into target;
 if target is null then raise unique_violation; end if;
 end if;
 if op='create' then return jsonb_build_object('id',k); end if;
 end if;
 if k is null then
 return jsonb_build_object('list',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'zoom',a.zoom,'slug',(select slug from lecture_register.links where lecture=a.id and active),'title',a.title,'start',a.start_ms,'end',a.end_ms,'closed',a.closed,'total',(select count(*) from lecture_register.records where lecture=a.id and not removed)) order by a.start_ms) from lecture_register.lectures a where a.owner=actor),'[]'::jsonb));
 end if;
 if op in ('remove','restore') then
 perform 1 from lecture_register.lectures where id=k and owner=actor for update;
 if not found then return jsonb_build_object('error','Class unavailable.'); end if;
 if jsonb_typeof(payload->'matrics') is distinct from 'array' then return jsonb_build_object('error','Select at least one student.'); end if;
 update lecture_register.records set removed=(op='remove')
 where lecture=k and removed=(op='restore') and matric in (select jsonb_array_elements_text(payload->'matrics'));
 get diagnostics changed = row_count;
 end if;
 if op='close' then update lecture_register.lectures set closed=true where id=k and owner=actor; end if;
 select * into l from lecture_register.lectures where id=k and owner=actor;
 if not found then return jsonb_build_object('error','Class unavailable.'); end if;
 return jsonb_build_object('row',jsonb_build_object('id',k,'slug',(select slug from lecture_register.links where lecture=k and active),'title',l.title,'zoom',l.zoom,'start',l.start_ms,'end',l.end_ms,'closed',l.closed),
 'changed',changed,
 'removed',coalesce((select jsonb_agg(to_jsonb(r)-'lecture'-'receipt'-'removed' order by stamp,matric) from lecture_register.records r where lecture=k and removed and op<>'export'),'[]'::jsonb),
 'records',coalesce((select jsonb_agg(to_jsonb(r)-'lecture'-'receipt'-'removed' order by stamp,matric) from lecture_register.records r where lecture=k and not removed),'[]'::jsonb));
exception when unique_violation then
 return jsonb_build_object('error','This link is already in use. Try adding the date or a course code.');
end
$function$
;