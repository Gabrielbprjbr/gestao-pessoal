// Armazém: guarda os dados de cada pessoa no Supabase e mantém uma cópia na memória.
// Os módulos usam Armazem.getItem e Armazem.setItem, com a mesma forma do localStorage,
// então as telas não mudam. Cada gravação vai para o banco em segundo plano, uma por vez.

(function () {
  // Chaves usadas pelos módulos (mesmas do localStorage antigo)
  const CHAVES = [
    'gestao-pessoal:financas:v1',
    'gestao-pessoal:financas-repetidos:v1',
    'gestao-pessoal:patrimonio:v1',
    'gestao-pessoal:simulador:v1',
    'gestao-pessoal:simulador-marco:v1',
    'gestao-pessoal:tarefas:v1',
    'gestao-pessoal:habitos:v1',
    'gestao-pessoal:metas:v1',
  ];
  const TABELA = 'dados_usuario';

  const copia = new Map();
  let cliente = null;
  let usuarioId = null;
  let pronto = false;
  let fila = Promise.resolve();
  let ultimoErro = null;

  function getItem(chave) {
    return copia.has(chave) ? copia.get(chave) : null;
  }

  function setItem(chave, valor) {
    const texto = String(valor);
    copia.set(chave, texto);
    if (pronto) enfileirar(chave, texto);
  }

  function gravar(chave, valor) {
    return cliente
      .from(TABELA)
      .upsert(
        { usuario_id: usuarioId, chave: chave, valor: valor, atualizado_em: new Date().toISOString() },
        { onConflict: 'usuario_id,chave' }
      )
      .then(({ error }) => {
        if (error) throw error;
      });
  }

  function enfileirar(chave, valor) {
    fila = fila
      .then(() => gravar(chave, valor))
      .then(() => {
        ultimoErro = null;
      })
      .catch((erro) => {
        ultimoErro = erro;
        console.error('Não foi possível salvar', chave, erro);
      });
  }

  // Entra com a conta: baixa os dados. Se a conta ainda não tiver um módulo
  // e este navegador tiver dados antigos dele, esses dados sobem para a conta.
  async function iniciar(cli, usuario) {
    cliente = cli;
    usuarioId = usuario.id;

    const { data, error } = await cliente
      .from(TABELA)
      .select('chave, valor')
      .eq('usuario_id', usuarioId);
    if (error) throw error;

    const nuvem = new Map(data.map((linha) => [linha.chave, linha.valor]));

    for (const chave of CHAVES) {
      if (nuvem.has(chave)) {
        copia.set(chave, nuvem.get(chave));
      } else {
        const local = window.localStorage.getItem(chave);
        if (local !== null) {
          copia.set(chave, local);
          await gravar(chave, local);
        }
      }
    }

    pronto = true;
  }

  function estado() {
    return { erro: ultimoErro };
  }

  window.Armazem = { iniciar, getItem, setItem, estado };
})();
