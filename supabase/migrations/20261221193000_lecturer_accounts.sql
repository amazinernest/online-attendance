create schema lecture_accounts;
revoke all on schema lecture_accounts from public,anon,authenticated;
create table lecture_accounts.gateway(digest text primary key);
create table lecture_accounts.lecturers(
 id uuid primary key default gen_random_uuid(), email text unique not null, fullname text not null,
 passhash text not null, recovery text not null, created_at timestamptz default now());
create table lecture_accounts.sessions(
 digest text primary key, lecturer uuid not null references lecture_accounts.lecturers(id) on delete cascade,
 expires timestamptz not null default now()+interval '14 days');
create index by_lecturer on lecture_accounts.sessions(lecturer);
create table lecture_accounts.limits(bucket text primary key, hits int not null, expires timestamptz not null);
alter table lecture_accounts.gateway enable row level security;
alter table lecture_accounts.lecturers enable row level security;
alter table lecture_accounts.sessions enable row level security;
alter table lecture_accounts.limits enable row level security;
revoke all on all tables in schema lecture_accounts from public,anon,authenticated;
create function lecture_accounts.account(p jsonb) returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 op text:=p->>'action'; mail text:=p->>'email'; sid text:=p->>'session';
 u lecture_accounts.lecturers%rowtype; n integer; bucketid text;
begin
 if op='auth_limit' then
 delete from lecture_accounts.limits where expires<now();
 delete from lecture_accounts.sessions where expires<now();
 foreach bucketid in array array[p->>'ip', p->>'mail'] loop
 insert into lecture_accounts.limits values(bucketid,1,now()+interval '10 minutes')
 on conflict(bucket) do update set hits=lecture_accounts.limits.hits+1 returning hits into n;
 if n>(case when bucketid=p->>'ip' then 60 else 12 end) then return '{"blocked":true}'; end if;
 end loop;
 return '{"ok":true}';
 elsif op='auth_lookup' then
 return jsonb_build_object('hash',(select passhash from lecture_accounts.lecturers where email=mail));
 elsif op='auth_register' then
 insert into lecture_accounts.lecturers(email,fullname,passhash,recovery)
 values(mail,p->>'fullname',p->>'hash',p->>'recovery') on conflict do nothing returning * into u;
 elsif op='auth_login' then
 select * into u from lecture_accounts.lecturers where email=mail and passhash=p->>'hash' for update;
 elsif op='auth_recover' then
 update lecture_accounts.lecturers set passhash=p->>'hash',recovery=p->>'recovery'
 where email=mail and recovery=p->>'previous' returning * into u;
 delete from lecture_accounts.sessions where lecturer=u.id;
 elsif op='auth_logout' then
 delete from lecture_accounts.sessions where digest=sid;
 return '{"ok":true}';
 elsif op='auth_session' then
 select l.* into u from lecture_accounts.lecturers l join lecture_accounts.sessions s on s.lecturer=l.id where s.digest=sid and s.expires>now();
 if u.id is null then return '{"login":true}'; end if;
 return jsonb_build_object('actor','lecturer:'||u.id::text,'name',u.fullname);
 else return '{"ok":false}';
 end if;
 if u.id is null then return '{"ok":false}'; end if;
 insert into lecture_accounts.sessions(digest,lecturer) values(sid,u.id);
 return '{"ok":true}';
end $$;
revoke all on function lecture_accounts.account(jsonb) from public,anon,authenticated;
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
$function$
;
