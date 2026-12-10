-- Registro de aceites: guarda, a cada entrada, o texto exato que a pessoa marcou (uso dos dados e aviso
-- de que as informações são orientativas), com data, versão e canal. O texto fica numa tabela à parte,
-- uma vez só, identificado pelo seu sha256; cada aceite aponta para ele.
-- Os aceites saem junto com a conta (on delete cascade) e entram na exportação dos dados.

create table privado.textos_aceite (
  hash text primary key,
  texto text not null check (char_length(texto) between 1 and 4000),
  criado_em timestamptz not null default now()
);

create table privado.aceites (
  id bigint generated always as identity primary key,
  conta_id uuid not null references privado.contas (id) on delete cascade,
  tipo text not null check (tipo in ('uso_dos_dados', 'aviso_orientativo')),
  versao text not null check (char_length(versao) between 1 and 40),
  texto_hash text not null references privado.textos_aceite (hash),
  canal text not null check (canal in ('site', 'whatsapp')),
  aceito_em timestamptz not null default now()
);
create index on privado.aceites (conta_id, aceito_em desc);

-- Grava os aceites de uma entrada. A conta vem da sessão recém-aberta (site) ou do telefone (WhatsApp).
-- p_aceites: [{"tipo": "...", "versao": "...", "texto": "..."}], no máximo 4 por chamada.
create or replace function public.srv_registrar_aceites(
  p_chave text, p_token_hash text, p_telefone text, p_canal text, p_aceites jsonb
) returns int
language plpgsql security definer set search_path = '' as $$
declare v_conta uuid; v_item jsonb; v_hash text; v_total int := 0;
begin
  perform privado.conferir_servidor(p_chave);
  if p_token_hash is not null then
    v_conta := privado.conta_da_sessao(p_token_hash);
  else
    v_conta := privado.conta_do_telefone(p_telefone);
  end if;
  if v_conta is null then
    raise exception 'conta nao encontrada' using errcode = '28000';
  end if;
  if jsonb_typeof(p_aceites) <> 'array' or jsonb_array_length(p_aceites) > 4 then
    raise exception 'aceites invalidos' using errcode = '22023';
  end if;
  for v_item in select * from jsonb_array_elements(p_aceites) loop
    v_hash := encode(sha256(convert_to(v_item->>'texto', 'UTF8')), 'hex');
    insert into privado.textos_aceite (hash, texto) values (v_hash, v_item->>'texto')
    on conflict (hash) do nothing;
    insert into privado.aceites (conta_id, tipo, versao, texto_hash, canal)
    values (v_conta, v_item->>'tipo', v_item->>'versao', v_hash, p_canal);
    v_total := v_total + 1;
  end loop;
  return v_total;
end $$;

-- Exportação dos dados: igual à anterior, agora com os aceites (data, tipo, versão, canal e texto).
create or replace function public.srv_exportar(p_chave text, p_token_hash text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_conta uuid; v_dados jsonb;
begin
  perform privado.conferir_servidor(p_chave);
  v_conta := privado.conta_da_sessao(p_token_hash);
  select jsonb_build_object(
    'conta', (select to_jsonb(c) from privado.contas c where c.id = v_conta),
    'vendas', coalesce((select jsonb_agg(to_jsonb(v) - 'conta_id') from privado.vendas v where v.conta_id = v_conta), '[]'),
    'notasDeCompra', coalesce((select jsonb_agg(to_jsonb(n) - 'conta_id') from privado.notas_compra n where n.conta_id = v_conta), '[]'),
    'pedidosDeAjuda', coalesce((select jsonb_agg(to_jsonb(p) - 'conta_id') from privado.pedidos_ajuda p where p.conta_id = v_conta), '[]'),
    'acessos', coalesce((select jsonb_agg(jsonb_build_object('acao', r.acao, 'em', r.em) order by r.em desc)
                           from privado.registro_acesso r where r.conta_id = v_conta), '[]'),
    'aceites', coalesce((select jsonb_agg(jsonb_build_object(
                             'tipo', a.tipo, 'versao', a.versao, 'canal', a.canal, 'em', a.aceito_em, 'texto', t.texto)
                             order by a.aceito_em desc)
                           from privado.aceites a join privado.textos_aceite t on t.hash = a.texto_hash
                          where a.conta_id = v_conta), '[]')
  ) into v_dados;
  insert into privado.registro_acesso (conta_id, acao) values (v_conta, 'exportar');
  return v_dados;
end $$;

revoke all on function public.srv_registrar_aceites(text, text, text, text, jsonb) from public, authenticated;
grant execute on function public.srv_registrar_aceites(text, text, text, text, jsonb) to anon;
