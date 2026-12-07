-- Rodar DEPOIS de criar os 2 usuários em Authentication > Users > Add user.
-- Troque os e-mails e nomes antes de executar.

insert into public.members (user_id, display_name, role)
select id, 'Nickolas', 'owner' from auth.users where email = 'EMAIL_DO_NICKOLAS'
on conflict (user_id) do update set display_name = excluded.display_name, role = excluded.role;

insert into public.members (user_id, display_name, role)
select id, 'NOME_DELA', 'partner' from auth.users where email = 'EMAIL_DELA'
on conflict (user_id) do update set display_name = excluded.display_name, role = excluded.role;

-- Conferir:
select m.display_name, m.role, u.email from public.members m join auth.users u on u.id = m.user_id;
