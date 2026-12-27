-- Tabela de dados da gestão pessoal, uma linha por módulo e por pessoa.
-- Rode este arquivo inteiro no SQL Editor do projeto gestao-pessoal (conta pessoal).
-- Cada pessoa só lê e grava as próprias linhas (RLS).

create table if not exists public.dados_usuario (
  usuario_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  chave text not null,
  valor text not null,
  atualizado_em timestamptz not null default now(),
  primary key (usuario_id, chave)
);

alter table public.dados_usuario enable row level security;

-- Desliga o acesso de quem não entrou (anon): só usuários autenticados podem usar a tabela
revoke all on public.dados_usuario from anon;
grant select, insert, update, delete on public.dados_usuario to authenticated;

create policy "dono le os proprios dados"
  on public.dados_usuario for select
  to authenticated
  using (auth.uid() = usuario_id);

create policy "dono cria os proprios dados"
  on public.dados_usuario for insert
  to authenticated
  with check (auth.uid() = usuario_id);

create policy "dono altera os proprios dados"
  on public.dados_usuario for update
  to authenticated
  using (auth.uid() = usuario_id)
  with check (auth.uid() = usuario_id);

create policy "dono apaga os proprios dados"
  on public.dados_usuario for delete
  to authenticated
  using (auth.uid() = usuario_id);
