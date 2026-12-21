create schema lecture_register;
revoke all on schema lecture_register from public, anon, authenticated;
create table lecture_register.lectures (
 id uuid primary key,
 owner text not null,
 title text not null check (char_length(title) between 1 and 140),
 zoom text not null default '',
 start_ms bigint not null,
 end_ms bigint not null,
 closed boolean not null default false,
 check (end_ms > start_ms)
);
create index lecture_owner_start on lecture_register.lectures(owner, start_ms);
create table lecture_register.records (
 lecture uuid not null references lecture_register.lectures(id),
 matric text not null check(matric=upper(btrim(matric))),
 name text not null,
 dept text not null,
 stamp bigint not null,
 primary key(lecture,matric)
);
alter table lecture_register.lectures enable row level security;
alter table lecture_register.records enable row level security;
revoke all on all tables in schema lecture_register from public, anon, authenticated;

create table lecture_register.gateway (singleton boolean primary key check(singleton), digest text not null);
alter table lecture_register.gateway enable row level security;
revoke all on lecture_register.gateway from public,anon,authenticated;

create function lecture_register.handle(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 token text := current_setting('request.headers',true)::jsonb->>'x-register-token';
 actor text := nullif(payload->>'actor','');
 op text := payload->>'action';
 k uuid;
 l lecture_register.lectures%rowtype;
 t bigint;
begin
 if token is null or not exists(select from lecture_register.gateway where digest=encode(sha256(convert_to(token,'UTF8')),'hex')) then
 raise insufficient_privilege using message='Access denied';
 end if;
 if op='ping' then return '{"ready":true}'::jsonb; end if;
 k := (payload->>'id')::uuid;
 if op='student' then
 select * into l from lecture_register.lectures where id=k;
 if not found then return jsonb_build_object('error','Class not found. Check the link with your lecturer.'); end if;
 return jsonb_build_object('row',jsonb_build_object('title',l.title,'zoom',l.zoom,'start',l.start_ms,'end',l.end_ms,'closed',l.closed));
 elsif op='submit' then
 select * into l from lecture_register.lectures where id=k for share;
 t:=floor(extract(epoch from clock_timestamp())*1000);
 if l.id is null or l.closed or t<l.start_ms or t>=l.end_ms then return jsonb_build_object('error','Attendance is not open.'); end if;
 insert into lecture_register.records values(k,payload->>'matric',payload->>'name',payload->>'dept',t) on conflict do nothing;
 if not found then return jsonb_build_object('error','This matric number has already been registered for this class.'); end if;
 return jsonb_build_object('ok',true);
 end if;
 if actor is null then return jsonb_build_object('login',true); end if;
 if op='create' then
 k:=gen_random_uuid();
 insert into lecture_register.lectures values(k,actor,payload->>'title',payload->>'zoom',(payload->>'start')::bigint,(payload->>'end')::bigint,false);
 return jsonb_build_object('id',k);
 end if;
 if k is null then
 return jsonb_build_object('list',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'title',a.title,'start',a.start_ms,'end',a.end_ms,'closed',a.closed,'total',(select count(*) from lecture_register.records where lecture=a.id)) order by a.start_ms) from lecture_register.lectures a where a.owner=actor),'[]'::jsonb));
 end if;
 if op='close' then update lecture_register.lectures set closed=true where id=k and owner=actor; end if;
 select * into l from lecture_register.lectures where id=k and owner=actor;
 if not found then return jsonb_build_object('error','Class unavailable.'); end if;
 return jsonb_build_object('row',jsonb_build_object('id',k,'title',l.title,'zoom',l.zoom,'start',l.start_ms,'end',l.end_ms,'closed',l.closed),
 'records',coalesce((select jsonb_agg(to_jsonb(r)-'lecture' order by stamp,matric) from lecture_register.records r where lecture=k),'[]'::jsonb));
end
$$;
revoke all on function lecture_register.handle(jsonb) from public,anon,authenticated;
grant usage on schema lecture_register to anon;
grant execute on function lecture_register.handle(jsonb) to anon;
create function public.register_api(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select lecture_register.handle(payload)
$$;
revoke all on function public.register_api(jsonb) from public,anon,authenticated;
grant execute on function public.register_api(jsonb) to anon;
notify pgrst,'reload schema';
