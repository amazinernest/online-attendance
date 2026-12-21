create table lecture_register.links(
 slug text primary key check(slug ~ '^[a-z0-9][a-z0-9-]{2,46}[a-z0-9]$'),
 lecture uuid not null references lecture_register.lectures(id) on delete cascade,
 active boolean not null default true
);
alter table lecture_register.links enable row level security;
revoke all on lecture_register.links from public,anon,authenticated;
create unique index one_active_link on lecture_register.links(lecture) where active;
create index link_by_class on lecture_register.links(lecture);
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
 return jsonb_build_object('row',jsonb_build_object('id',k,'lecturer',(select fullname from lecture_accounts.lecturers where 'lecturer:'||id::text=l.owner),'total',(select count(*) from lecture_register.records where lecture=k),'title',l.title,'zoom',l.zoom,'start',l.start_ms,'end',l.end_ms,'closed',l.closed));
 elsif op='submit' then
 select * into l from lecture_register.lectures where id=k for share;
 t:=floor(extract(epoch from clock_timestamp())*1000);
 if l.id is null or l.closed or t<l.start_ms or t>=l.end_ms then return jsonb_build_object('error','Attendance is not open.'); end if;
 insert into lecture_register.records values(k,payload->>'matric',payload->>'name',payload->>'dept',t) on conflict do nothing;
 if not found then return jsonb_build_object('error','This matric number has already been registered for this class.'); end if;
 return jsonb_build_object('ok',true,'stamp',t);
 end if;
 if actor is null then return jsonb_build_object('login',true); end if;
 if op in ('create','rename') and custom is not null and custom !~ '^[a-z0-9][a-z0-9-]{2,46}[a-z0-9]$' then
 return jsonb_build_object('error','Use 4–48 letters, numbers or hyphens. Start and end with a letter or number.');
 end if;
 if op='create' then
 k:=gen_random_uuid();
 insert into lecture_register.lectures values(k,actor,payload->>'title',payload->>'zoom',(payload->>'start')::bigint,(payload->>'end')::bigint,false);
 elsif op='rename' then
 perform 1 from lecture_register.lectures where id=k and owner=actor for update;
 if not found then return jsonb_build_object('error','Class unavailable.'); end if;
 end if;
 if op in ('rename','create') then
 update lecture_register.links set active=false where lecture=k and active;
 if custom is not null then
 insert into lecture_register.links(slug,lecture) values(custom,k)
 on conflict(slug) do update set active=true where lecture_register.links.lecture=excluded.lecture returning lecture into target;
 if target is null then raise unique_violation; end if;
 end if;
 if op='create' then return jsonb_build_object('id',k); end if;
 end if;
 if k is null then
 return jsonb_build_object('list',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'title',a.title,'start',a.start_ms,'end',a.end_ms,'closed',a.closed,'total',(select count(*) from lecture_register.records where lecture=a.id)) order by a.start_ms) from lecture_register.lectures a where a.owner=actor),'[]'::jsonb));
 end if;
 if op='close' then update lecture_register.lectures set closed=true where id=k and owner=actor; end if;
 select * into l from lecture_register.lectures where id=k and owner=actor;
 if not found then return jsonb_build_object('error','Class unavailable.'); end if;
 return jsonb_build_object('row',jsonb_build_object('id',k,'slug',(select slug from lecture_register.links where lecture=k and active),'title',l.title,'zoom',l.zoom,'start',l.start_ms,'end',l.end_ms,'closed',l.closed),
 'records',coalesce((select jsonb_agg(to_jsonb(r)-'lecture' order by stamp,matric) from lecture_register.records r where lecture=k),'[]'::jsonb));
exception when unique_violation then
 return jsonb_build_object('error','This link is already in use. Try adding the date or a course code.');
end
$function$;
