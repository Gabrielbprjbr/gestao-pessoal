// Módulo Hábitos: hábitos do dia a dia, marcados dia a dia, com a sequência de dias seguidos.
// Os dados ficam no navegador (Supabase, com cópia neste navegador), na chave abaixo.

(function () {
  const CHAVE = 'gestao-pessoal:habitos:v1';
  const DIAS_MOSTRADOS = 7;
  const LIMITE_SEQUENCIA = 3650; // dez anos: evita laço infinito

  const form = document.getElementById('hab-form');
  const campoNome = document.getElementById('hab-nome');
  const campoDia = document.getElementById('hab-dia');
  const mensagemErro = document.getElementById('hab-erro');
  const listaHabitos = document.getElementById('hab-lista');
  const avisoVazio = document.getElementById('hab-vazio');

  // Id do hábito que espera o segundo clique para ser removido
  let aguardandoRemocao = null;

  // Formato guardado:
  // { lista: [ { id, nome } ], registros: { "AAAA-MM-DD": [ idDoHabito, ... ] } }
  function novoId() {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function carregar() {
    try {
      const dados = JSON.parse(Armazem.getItem(CHAVE)) || {};
      return {
        lista: Array.isArray(dados.lista) ? dados.lista : [],
        registros: dados.registros && typeof dados.registros === 'object' ? dados.registros : {},
      };
    } catch (erro) {
      return { lista: [], registros: {} };
    }
  }

  function salvar(dados) {
    Armazem.setItem(CHAVE, JSON.stringify(dados));
  }

  function hojeISO() {
    const hoje = new Date();
    const mm = String(hoje.getMonth() + 1).padStart(2, '0');
    const dd = String(hoje.getDate()).padStart(2, '0');
    return `${hoje.getFullYear()}-${mm}-${dd}`;
  }

  // Soma dias a uma data "AAAA-MM-DD"
  function somarDias(iso, quantidade) {
    const [ano, mes, dia] = iso.split('-').map(Number);
    const data = new Date(ano, mes - 1, dia + quantidade);
    const mm = String(data.getMonth() + 1).padStart(2, '0');
    const dd = String(data.getDate()).padStart(2, '0');
    return `${data.getFullYear()}-${mm}-${dd}`;
  }

  function formatarDiaCurto(iso) {
    const [, mes, dia] = iso.split('-');
    return `${dia}/${mes}`;
  }

  function feitoNoDia(dados, id, dia) {
    return (dados.registros[dia] || []).includes(id);
  }

  // Dias seguidos terminando no dia escolhido (zero se o hábito não foi feito nesse dia)
  function sequencia(dados, id, dia) {
    let total = 0;
    let cursor = dia;
    while (total < LIMITE_SEQUENCIA && feitoNoDia(dados, id, cursor)) {
      total++;
      cursor = somarDias(cursor, -1);
    }
    return total;
  }

  function textoDias(quantidade) {
    return quantidade === 1 ? '1 dia' : `${quantidade} dias`;
  }

  // Os 7 dias até o dia escolhido, do mais antigo ao mais recente; verde é feito
  function criarSemana(dados, id, dia) {
    const semana = document.createElement('div');
    semana.className = 'semana';
    for (let i = DIAS_MOSTRADOS - 1; i >= 0; i--) {
      const data = somarDias(dia, -i);
      const quadrado = document.createElement('span');
      quadrado.title = formatarDiaCurto(data);
      if (feitoNoDia(dados, id, data)) quadrado.className = 'feito';
      semana.append(quadrado);
    }
    return semana;
  }

  function criarLinha(dados, habito, dia) {
    const linha = document.createElement('li');

    const caixa = document.createElement('input');
    caixa.type = 'checkbox';
    caixa.checked = feitoNoDia(dados, habito.id, dia);
    caixa.dataset.id = habito.id;
    caixa.setAttribute('aria-label', `Feito neste dia: ${habito.nome}`);

    const info = document.createElement('div');
    info.className = 'lancamento-info';
    const nome = document.createElement('span');
    nome.textContent = habito.nome;
    const seq = sequencia(dados, habito.id, dia);
    const detalhe = document.createElement('small');
    if (seq === 0) {
      detalhe.textContent = 'Não feito neste dia';
    } else {
      detalhe.textContent = seq === 1 ? '1 dia seguido até este dia' : `${seq} dias seguidos até este dia`;
    }
    info.append(nome, detalhe);

    const botaoRemover = document.createElement('button');
    botaoRemover.type = 'button';
    botaoRemover.className = 'excluir';
    botaoRemover.dataset.acao = 'remover';
    botaoRemover.dataset.id = habito.id;
    if (aguardandoRemocao === habito.id) {
      botaoRemover.textContent = 'Confirmar remoção';
      botaoRemover.classList.add('perigo');
    } else {
      botaoRemover.textContent = 'Remover';
    }

    linha.append(caixa, info, criarSemana(dados, habito.id, dia), botaoRemover);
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

  function diaEscolhido() {
    return campoDia.value || hojeISO();
  }

  function atualizarTela() {
    const dados = carregar();
    const dia = diaEscolhido();

    const feitos = dados.lista.filter((h) => feitoNoDia(dados, h.id, dia)).length;
    const maior = dados.lista.reduce((max, h) => Math.max(max, sequencia(dados, h.id, dia)), 0);
    document.getElementById('hab-feitos').textContent = `${feitos} de ${dados.lista.length}`;
    document.getElementById('hab-maior').textContent = textoDias(maior);

    listaHabitos.replaceChildren(...dados.lista.map((h) => criarLinha(dados, h, dia)));
    avisoVazio.hidden = dados.lista.length > 0;
  }

  form.addEventListener('submit', (evento) => {
    evento.preventDefault();

    const nome = campoNome.value.trim();
    if (!nome) {
      mostrarErro('Escreva o nome do hábito.');
      return;
    }

    const dados = carregar();
    if (dados.lista.some((h) => h.nome.toLowerCase() === nome.toLowerCase())) {
      mostrarErro('Já existe um hábito com esse nome.');
      return;
    }

    dados.lista.push({ id: novoId(), nome });
    salvar(dados);

    limparErro();
    campoNome.value = '';
    campoNome.focus();
    aguardandoRemocao = null;
    atualizarTela();
  });

  // Marcar ou desmarcar o hábito no dia escolhido
  listaHabitos.addEventListener('change', (evento) => {
    const caixa = evento.target;
    if (caixa.type !== 'checkbox') return;

    const dados = carregar();
    const dia = diaEscolhido();
    const feitos = (dados.registros[dia] || []).filter((id) => id !== caixa.dataset.id);
    if (caixa.checked) feitos.push(caixa.dataset.id);

    if (feitos.length > 0) {
      dados.registros[dia] = feitos;
    } else {
      delete dados.registros[dia];
    }
    salvar(dados);
    aguardandoRemocao = null;
    atualizarTela();
  });

  // Remoção em dois cliques: o primeiro pede confirmação, o segundo remove o hábito e o histórico dele
  listaHabitos.addEventListener('click', (evento) => {
    const botao = evento.target.closest('button[data-acao="remover"]');
    if (!botao) return;

    const id = botao.dataset.id;
    if (aguardandoRemocao !== id) {
      aguardandoRemocao = id;
      atualizarTela();
      return;
    }

    const dados = carregar();
    dados.lista = dados.lista.filter((h) => h.id !== id);
    Object.keys(dados.registros).forEach((dia) => {
      dados.registros[dia] = dados.registros[dia].filter((hid) => hid !== id);
      if (dados.registros[dia].length === 0) delete dados.registros[dia];
    });
    salvar(dados);

    aguardandoRemocao = null;
    atualizarTela();
  });

  campoDia.addEventListener('change', () => {
    if (!campoDia.value) campoDia.value = hojeISO();
    aguardandoRemocao = null;
    atualizarTela();
  });

  campoDia.value = hojeISO();
  atualizarTela();
})();
