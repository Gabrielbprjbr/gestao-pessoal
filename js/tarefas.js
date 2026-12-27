// Módulo Tarefas: a lista do que precisa ser feito, com prazo opcional.
// Os dados ficam no navegador (Supabase, com cópia neste navegador), na chave abaixo.

(function () {
  const CHAVE = 'gestao-pessoal:tarefas:v1';

  const form = document.getElementById('tar-form');
  const campoDescricao = document.getElementById('tar-descricao');
  const campoPrazo = document.getElementById('tar-prazo');
  const mensagemErro = document.getElementById('tar-erro');
  const listaTarefas = document.getElementById('tar-lista');
  const avisoVazio = document.getElementById('tar-vazio');

  // Id da tarefa que espera o segundo clique para ser removida
  let aguardandoRemocao = null;

  // Formato guardado: [ { id, descricao, prazo, concluida } ]
  // prazo é "AAAA-MM-DD", ou "" quando não há prazo
  function novoId() {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function carregar() {
    try {
      const lista = JSON.parse(Armazem.getItem(CHAVE));
      return Array.isArray(lista) ? lista : [];
    } catch (erro) {
      return [];
    }
  }

  function salvar(lista) {
    Armazem.setItem(CHAVE, JSON.stringify(lista));
  }

  function hojeISO() {
    const hoje = new Date();
    const mm = String(hoje.getMonth() + 1).padStart(2, '0');
    const dd = String(hoje.getDate()).padStart(2, '0');
    return `${hoje.getFullYear()}-${mm}-${dd}`;
  }

  function formatarData(iso) {
    const [ano, mes, dia] = iso.split('-');
    return `${dia}/${mes}/${ano}`;
  }

  // Pendentes primeiro, com o prazo mais próximo antes; sem prazo depois; concluídas no fim
  function ordenar(lista) {
    return [...lista].sort((a, b) => {
      if (a.concluida !== b.concluida) return a.concluida ? 1 : -1;
      if (!a.prazo && !b.prazo) return 0;
      if (!a.prazo) return 1;
      if (!b.prazo) return -1;
      return a.prazo.localeCompare(b.prazo);
    });
  }

  function criarLinha(tarefa, hoje) {
    const linha = document.createElement('li');

    const caixa = document.createElement('input');
    caixa.type = 'checkbox';
    caixa.checked = tarefa.concluida;
    caixa.dataset.id = tarefa.id;
    caixa.setAttribute('aria-label', `Concluída: ${tarefa.descricao}`);

    const info = document.createElement('div');
    info.className = 'lancamento-info';

    const titulo = document.createElement('span');
    titulo.textContent = tarefa.descricao;
    if (tarefa.concluida) titulo.className = 'riscado';
    info.append(titulo);

    if (tarefa.prazo) {
      const atrasada = !tarefa.concluida && tarefa.prazo < hoje;
      const prazo = document.createElement('small');
      prazo.textContent = atrasada
        ? `Atrasada: prazo era ${formatarData(tarefa.prazo)}`
        : `Prazo: ${formatarData(tarefa.prazo)}`;
      if (atrasada) prazo.className = 'negativo';
      info.append(prazo);
    }

    const botaoRemover = document.createElement('button');
    botaoRemover.type = 'button';
    botaoRemover.className = 'excluir';
    botaoRemover.dataset.acao = 'remover';
    botaoRemover.dataset.id = tarefa.id;
    if (aguardandoRemocao === tarefa.id) {
      botaoRemover.textContent = 'Confirmar remoção';
      botaoRemover.classList.add('perigo');
    } else {
      botaoRemover.textContent = 'Remover';
    }

    linha.append(caixa, info, botaoRemover);
    return linha;
  }

  function mostrarErro(texto) {
    mensagemErro.textContent = texto;
    mensagemErro.hidden = false;
  }

  function limparErro() {
    mensagemErro.textContent = '';
    mensagemErro.hidden = true;
  }

  function atualizarTela() {
    const tarefas = carregar();
    const hoje = hojeISO();

    const pendentes = tarefas.filter((t) => !t.concluida);
    const atrasadas = pendentes.filter((t) => t.prazo && t.prazo < hoje);
    const concluidas = tarefas.filter((t) => t.concluida);
    document.getElementById('tar-pendentes').textContent = pendentes.length;
    document.getElementById('tar-atrasadas').textContent = atrasadas.length;
    document.getElementById('tar-concluidas').textContent = concluidas.length;

    listaTarefas.replaceChildren(...ordenar(tarefas).map((t) => criarLinha(t, hoje)));
    avisoVazio.hidden = tarefas.length > 0;
  }

  form.addEventListener('submit', (evento) => {
    evento.preventDefault();

    const descricao = campoDescricao.value.trim();
    if (!descricao) {
      mostrarErro('Escreva o que precisa ser feito.');
      return;
    }

    const tarefas = carregar();
    tarefas.push({ id: novoId(), descricao, prazo: campoPrazo.value, concluida: false });
    salvar(tarefas);

    limparErro();
    campoDescricao.value = '';
    campoPrazo.value = '';
    campoDescricao.focus();
    aguardandoRemocao = null;
    atualizarTela();
  });

  // Marcar como feita (ou desfazer)
  listaTarefas.addEventListener('change', (evento) => {
    const caixa = evento.target;
    if (caixa.type !== 'checkbox') return;

    const tarefas = carregar();
    const tarefa = tarefas.find((t) => t.id === caixa.dataset.id);
    if (!tarefa) return;

    tarefa.concluida = caixa.checked;
    salvar(tarefas);
    aguardandoRemocao = null;
    atualizarTela();
  });

  // Remoção em dois cliques: o primeiro pede confirmação, o segundo remove
  listaTarefas.addEventListener('click', (evento) => {
    const botao = evento.target.closest('button[data-acao="remover"]');
    if (!botao) return;

    const id = botao.dataset.id;
    if (aguardandoRemocao !== id) {
      aguardandoRemocao = id;
      atualizarTela();
      return;
    }

    salvar(carregar().filter((t) => t.id !== id));
    aguardandoRemocao = null;
    atualizarTela();
  });

  atualizarTela();
})();
