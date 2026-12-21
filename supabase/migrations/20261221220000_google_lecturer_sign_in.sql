alter table lecture_accounts.lecturers add column google_subject text unique;
create table lecture_accounts.google_nonces (
 nonce text primary key,
 expires timestamptz not null default now()+interval '1 hour'
);
alter table lecture_accounts.google_nonces enable row level security;
revoke all on lecture_accounts.google_nonces from public,anon,authenticated;
CREATE OR REPLACE FUNCTION lecture_accounts.account(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
 elsif op='auth_google' then
 if nullif(p->>'subject','') is null or nullif(p->>'nonce','') is null or nullif(mail,'') is null then return '{"ok":false}'; end if;
 delete from lecture_accounts.google_nonces where expires<now();
 insert into lecture_accounts.google_nonces(nonce) values(p->>'nonce') on conflict do nothing;
 if not found then return '{"ok":false}'; end if;
 select * into u from lecture_accounts.lecturers where google_subject=p->>'subject' for update;
 if not found then
 select * into u from lecture_accounts.lecturers where email=mail for update;
 if found then
 if u.google_subject is not null or u.passhash is distinct from p->>'hash' then return '{"ok":false}'; end if;
 update lecture_accounts.lecturers set google_subject=p->>'subject' where id=u.id;
 else
 insert into lecture_accounts.lecturers(email,fullname,passhash,recovery,google_subject)
 values(mail,p->>'fullname','google-only','disabled',p->>'subject') on conflict do nothing returning * into u;
 end if;
 end if;
 elsif op='auth_google_check' then
 if exists(select from lecture_accounts.lecturers where google_subject=p->>'subject') then return '{"known":true}'; end if;
 return jsonb_build_object('hash',(select passhash from lecture_accounts.lecturers where email=mail));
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
end $function$
;