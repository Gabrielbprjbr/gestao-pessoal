// Módulo Finanças: orçamento mensal.
// Cada mês guarda uma lista de lançamentos (receitas e despesas). A sobra é receita menos despesas.
// Lançamento "repete todo mês" (ex.: salário) fica numa lista à parte e aparece em todo mês,
// a partir do mês escolhido, até você parar. Bônus e lançamentos pontuais não repetem.
// Os dados ficam no navegador (Supabase, com cópia neste navegador), na chave abaixo.

(function () {
  const CHAVE = 'gestao-pessoal:financas:v1';
  const CHAVE_REPETIDOS = 'gestao-pessoal:financas-repetidos:v1';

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
  const campoRepetir = document.getElementById('fin-repetir');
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

  // Formato guardado: [ { id, tipo, descricao, valor, desde: "2026-12", ate: null | "2027-06" }, ... ]
  function carregarRepetidos() {
    try {
      const lista = JSON.parse(Armazem.getItem(CHAVE_REPETIDOS));
      return Array.isArray(lista) ? lista : [];
    } catch (erro) {
      return [];
    }
  }

  function salvarRepetidos(lista) {
    Armazem.setItem(CHAVE_REPETIDOS, JSON.stringify(lista));
  }

  function mesDeHoje() {
    const hoje = new Date();
    const mm = String(hoje.getMonth() + 1).padStart(2, '0');
    return `${hoje.getFullYear()}-${mm}`;
  }

  function mesAnterior(mes) {
    const [ano, mm] = mes.split('-').map(Number);
    const data = new Date(ano, mm - 2, 1);
    return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}`;
  }

  // Lançamentos do mês: os pontuais do mês e os repetidos que valem para ele
  function lancamentosDoMes(mes) {
    const pontuais = (carregarDados()[mes] || []).map((l) => ({ ...l, repetido: false }));
    const repetidos = carregarRepetidos()
      .filter((r) => r.desde <= mes && (!r.ate || r.ate >= mes))
      .map((r) => ({ id: r.id, tipo: r.tipo, descricao: r.descricao, valor: r.valor, repetido: true }));
    return [...pontuais, ...repetidos];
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
    tipo.textContent = lancamento.repetido
      ? `${NOMES_TIPO[lancamento.tipo]} · repete todo mês`
      : NOMES_TIPO[lancamento.tipo];
    info.append(descricao, tipo);

    const valor = document.createElement('span');
    valor.className = 'lancamento-valor';
    valor.textContent = formatarReal.format(lancamento.valor);

    const botaoExcluir = document.createElement('button');
    botaoExcluir.type = 'button';
    botaoExcluir.className = 'excluir';
    botaoExcluir.textContent = lancamento.repetido ? 'Parar a partir deste mês' : 'Excluir';
    botaoExcluir.dataset.id = lancamento.id;
    botaoExcluir.dataset.repetido = lancamento.repetido ? 'sim' : 'nao';

    item.append(info, valor, botaoExcluir);
    return item;
  }

  function atualizarTela() {
    const lancamentos = lancamentosDoMes(campoMes.value);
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

    const mes = campoMes.value;
    const novo = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      tipo: campoTipo.value,
      descricao,
      valor: Math.round(valor * 100) / 100,
    };

    if (campoRepetir.checked) {
      const repetidos = carregarRepetidos();
      repetidos.push({ ...novo, desde: mes, ate: null });
      salvarRepetidos(repetidos);
    } else {
      const dados = carregarDados();
      dados[mes] = dados[mes] || [];
      dados[mes].push(novo);
      salvarDados(dados);
    }

    limparErro();
    campoDescricao.value = '';
    campoValor.value = '';
    campoRepetir.checked = false;
    campoDescricao.focus();
    atualizarTela();
  });

  // Exclusão direta, sem caixa de confirmação.
  // Repetido: para a partir do mês atual (o lançamento some daqui em diante, mas os meses anteriores ficam).
  lista.addEventListener('click', (evento) => {
    const botao = evento.target.closest('.excluir');
    if (!botao) return;

    const mes = campoMes.value;

    if (botao.dataset.repetido === 'sim') {
      const repetidos = carregarRepetidos();
      const anterior = mesAnterior(mes);
      const ajustados = repetidos.filter((r) => {
        if (r.id !== botao.dataset.id) return true;
        if (anterior < r.desde) return false; // começou neste mês: some de vez
        r.ate = anterior;
        return true;
      });
      salvarRepetidos(ajustados);
    } else {
      const dados = carregarDados();
      dados[mes] = (dados[mes] || []).filter((l) => l.id !== botao.dataset.id);
      salvarDados(dados);
    }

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
