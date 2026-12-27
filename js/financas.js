// Módulo Finanças: orçamento mensal.
// Cada mês guarda uma lista de lançamentos (receitas e despesas). A sobra é receita menos despesas.
// Os dados ficam no navegador (Supabase, com cópia neste navegador), na chave abaixo.

(function () {
  const CHAVE = 'gestao-pessoal:financas:v1';

  const NOMES_TIPO = {
    receita: 'Receita',
    essencial: 'Despesa essencial',
    'nao-essencial': 'Despesa não essencial',
  };

  const formatarReal = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

  const campoMes = document.getElementById('fin-mes');
  const form = document.getElementById('fin-form');
  const campoTipo = document.getElementById('fin-tipo');
  const campoDescricao = document.getElementById('fin-descricao');
  const campoValor = document.getElementById('fin-valor');
  const mensagemErro = document.getElementById('fin-erro');
  const lista = document.getElementById('fin-lista');
  const avisoVazio = document.getElementById('fin-vazio');

  // Formato guardado: { "2026-12": [ { id, tipo, descricao, valor }, ... ], ... }
  function carregarDados() {
    try {
      return JSON.parse(Armazem.getItem(CHAVE)) || {};
    } catch (erro) {
      return {};
    }
  }

  function salvarDados(dados) {
    Armazem.setItem(CHAVE, JSON.stringify(dados));
  }

  function mesDeHoje() {
    const hoje = new Date();
    const mm = String(hoje.getMonth() + 1).padStart(2, '0');
    return `${hoje.getFullYear()}-${mm}`;
  }

  function lancamentosDoMes() {
    return carregarDados()[campoMes.value] || [];
  }

  // Soma em centavos para evitar erros de arredondamento
  function somarTipo(lancamentos, tipo) {
    const total = lancamentos
      .filter((l) => l.tipo === tipo)
      .reduce((acumulado, l) => acumulado + Math.round(l.valor * 100), 0);
    return total / 100;
  }

  function criarItem(lancamento) {
    const item = document.createElement('li');

    const info = document.createElement('div');
    info.className = 'lancamento-info';
    const descricao = document.createElement('strong');
    descricao.textContent = lancamento.descricao;
    const tipo = document.createElement('small');
    tipo.textContent = NOMES_TIPO[lancamento.tipo];
    info.append(descricao, tipo);

    const valor = document.createElement('span');
    valor.className = 'lancamento-valor';
    valor.textContent = formatarReal.format(lancamento.valor);

    const botaoExcluir = document.createElement('button');
    botaoExcluir.type = 'button';
    botaoExcluir.className = 'excluir';
    botaoExcluir.textContent = 'Excluir';
    botaoExcluir.dataset.id = lancamento.id;

    item.append(info, valor, botaoExcluir);
    return item;
  }

  function atualizarTela() {
    const lancamentos = lancamentosDoMes();
    const receitas = somarTipo(lancamentos, 'receita');
    const essenciais = somarTipo(lancamentos, 'essencial');
    const naoEssenciais = somarTipo(lancamentos, 'nao-essencial');
    const sobra = Math.round((receitas - essenciais - naoEssenciais) * 100) / 100;

    document.getElementById('fin-receitas').textContent = formatarReal.format(receitas);
    document.getElementById('fin-essenciais').textContent = formatarReal.format(essenciais);
    document.getElementById('fin-nao-essenciais').textContent = formatarReal.format(naoEssenciais);
    document.getElementById('fin-sobra').textContent = formatarReal.format(sobra);

    const textoPercentual = document.getElementById('fin-percentual');
    if (receitas > 0) {
      const percentual = (sobra / receitas) * 100;
      textoPercentual.textContent = `${percentual.toFixed(1).replace('.', ',')}% da receita`;
    } else {
      textoPercentual.textContent = 'Sem receita lançada neste mês';
    }

    lista.replaceChildren(...lancamentos.map(criarItem));
    avisoVazio.hidden = lancamentos.length > 0;
  }

  function mostrarErro(texto) {
    mensagemErro.textContent = texto;
    mensagemErro.hidden = false;
  }

  function limparErro() {
    mensagemErro.textContent = '';
    mensagemErro.hidden = true;
  }

  // Formulário próprio (sem o aviso nativo do navegador)
  form.addEventListener('submit', (evento) => {
    evento.preventDefault();

    const descricao = campoDescricao.value.trim();
    const valor = Formato.lerCampo(campoValor.value);

    if (!descricao) {
      mostrarErro('Escreva uma descrição para o lançamento.');
      return;
    }
    if (valor === null || !(valor > 0)) {
      mostrarErro('Informe um valor maior que zero.');
      return;
    }

    const dados = carregarDados();
    const mes = campoMes.value;
    dados[mes] = dados[mes] || [];
    dados[mes].push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      tipo: campoTipo.value,
      descricao,
      valor: Math.round(valor * 100) / 100,
    });
    salvarDados(dados);

    limparErro();
    campoDescricao.value = '';
    campoValor.value = '';
    campoDescricao.focus();
    atualizarTela();
  });

  // Exclusão direta, sem caixa de confirmação
  lista.addEventListener('click', (evento) => {
    const botao = evento.target.closest('.excluir');
    if (!botao) return;

    const dados = carregarDados();
    const mes = campoMes.value;
    dados[mes] = (dados[mes] || []).filter((l) => l.id !== botao.dataset.id);
    salvarDados(dados);
    atualizarTela();
  });

  campoMes.addEventListener('change', () => {
    if (!campoMes.value) campoMes.value = mesDeHoje();
    limparErro();
    atualizarTela();
  });

  campoMes.value = mesDeHoje();
  atualizarTela();
})();
