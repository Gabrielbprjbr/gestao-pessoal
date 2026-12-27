// Módulo Finanças: orçamento mensal.
// Cada lançamento tem data (dia que entra a receita ou sai a despesa) e pode ser marcado como efetivada.
// O lançamento fica no mês da sua data. A sobra é receita menos despesas.
// Lançamento "repete todo mês" (ex.: salário) fica numa lista à parte, cai no mesmo dia do mês
// em todo mês a partir do mês escolhido, até você parar.
// Os dados ficam no navegador (Supabase, com cópia neste navegador), na chave abaixo.

(function () {
  const CHAVE = 'gestao-pessoal:financas:v1';
  const CHAVE_REPETIDOS = 'gestao-pessoal:financas-repetidos:v1';

  const NOMES_TIPO = {
    receita: 'Receita',
    essencial: 'Despesa essencial',
    'nao-essencial': 'Despesa não essencial',
    investimento: 'Investimento',
  };

  const formatarReal = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

  const campoMes = document.getElementById('fin-mes');
  const form = document.getElementById('fin-form');
  const campoTipo = document.getElementById('fin-tipo');
  const campoDescricao = document.getElementById('fin-descricao');
  const campoData = document.getElementById('fin-data');
  const campoValor = document.getElementById('fin-valor');
  const campoRepetir = document.getElementById('fin-repetir');
  const mensagemErro = document.getElementById('fin-erro');
  const lista = document.getElementById('fin-lista');
  const avisoVazio = document.getElementById('fin-vazio');

  // Formato guardado: { "2026-12": [ { id, tipo, descricao, valor, data, efetivada }, ... ], ... }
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

  // Formato guardado: [ { id, tipo, descricao, valor, dia, desde: "2026-12", ate: null | "2027-06", efetivadas: ["2026-12"] } ]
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

  function hojeISO() {
    const hoje = new Date();
    const dd = String(hoje.getDate()).padStart(2, '0');
    return `${mesDeHoje()}-${dd}`;
  }

  function mesAnterior(mes) {
    const [ano, mm] = mes.split('-').map(Number);
    const data = new Date(ano, mm - 2, 1);
    return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}`;
  }

  // Quantos dias tem o mês (ex.: "2027-02" -> 28)
  function diasNoMes(mes) {
    const [ano, mm] = mes.split('-').map(Number);
    return new Date(ano, mm, 0).getDate();
  }

  // "2026-12-05" -> "05/12"
  function formatarData(iso) {
    const [, mes, dia] = iso.split('-');
    return `${dia}/${mes}`;
  }

  // Lançamentos do mês, em ordem de data. Os pontuais do mês e os repetidos que valem para ele.
  function lancamentosDoMes(mes) {
    const pontuais = (carregarDados()[mes] || []).map((l) => ({
      ...l,
      repetido: false,
      efetivada: !!l.efetivada,
    }));

    const repetidos = carregarRepetidos()
      .filter((r) => r.desde <= mes && (!r.ate || r.ate >= mes))
      .map((r) => ({
        id: r.id,
        tipo: r.tipo,
        descricao: r.descricao,
        valor: r.valor,
        repetido: true,
        data: `${mes}-${String(Math.min(r.dia || 1, diasNoMes(mes))).padStart(2, '0')}`,
        efetivada: (r.efetivadas || []).includes(mes),
      }));

    return [...pontuais, ...repetidos].sort((a, b) =>
      (a.data || `${mes}-99`).localeCompare(b.data || `${mes}-99`)
    );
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
    const detalhe = document.createElement('small');
    const partes = [lancamento.data ? formatarData(lancamento.data) : 'sem data', NOMES_TIPO[lancamento.tipo]];
    if (lancamento.repetido) partes.push('repete todo mês');
    detalhe.textContent = partes.join(' · ');
    info.append(descricao, detalhe);

    const valor = document.createElement('span');
    valor.className = 'lancamento-valor';
    valor.textContent = formatarReal.format(lancamento.valor);

    const rotuloEfetivada = document.createElement('label');
    rotuloEfetivada.className = 'marcador';
    const caixaEfetivada = document.createElement('input');
    caixaEfetivada.type = 'checkbox';
    caixaEfetivada.checked = lancamento.efetivada;
    caixaEfetivada.dataset.acao = 'efetivar';
    caixaEfetivada.dataset.id = lancamento.id;
    caixaEfetivada.dataset.repetido = lancamento.repetido ? 'sim' : 'nao';
    rotuloEfetivada.append(caixaEfetivada, ' Efetivada');

    const botaoExcluir = document.createElement('button');
    botaoExcluir.type = 'button';
    botaoExcluir.className = 'excluir';
    botaoExcluir.textContent = lancamento.repetido ? 'Parar a partir deste mês' : 'Excluir';
    botaoExcluir.dataset.id = lancamento.id;
    botaoExcluir.dataset.repetido = lancamento.repetido ? 'sim' : 'nao';

    item.append(info, valor, rotuloEfetivada, botaoExcluir);
    return item;
  }

  function atualizarTela() {
    const lancamentos = lancamentosDoMes(campoMes.value);
    const receitas = somarTipo(lancamentos, 'receita');
    const essenciais = somarTipo(lancamentos, 'essencial');
    const naoEssenciais = somarTipo(lancamentos, 'nao-essencial');
    const investimentos = somarTipo(lancamentos, 'investimento');
    const sobra = Math.round((receitas - essenciais - naoEssenciais - investimentos) * 100) / 100;

    document.getElementById('fin-receitas').textContent = formatarReal.format(receitas);
    document.getElementById('fin-essenciais').textContent = formatarReal.format(essenciais);
    document.getElementById('fin-nao-essenciais').textContent = formatarReal.format(naoEssenciais);
    document.getElementById('fin-investimentos').textContent = formatarReal.format(investimentos);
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
    const data = campoData.value;

    if (!descricao) {
      mostrarErro('Escreva uma descrição para o lançamento.');
      return;
    }
    if (valor === null || !(valor > 0)) {
      mostrarErro('Informe um valor maior que zero.');
      return;
    }
    if (!data) {
      mostrarErro('Escolha a data do lançamento.');
      return;
    }

    // O lançamento vai para o mês da sua data
    const mes = data.slice(0, 7);
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const valorArredondado = Math.round(valor * 100) / 100;

    if (campoRepetir.checked) {
      const repetidos = carregarRepetidos();
      repetidos.push({
        id,
        tipo: campoTipo.value,
        descricao,
        valor: valorArredondado,
        dia: Number(data.slice(8, 10)),
        desde: mes,
        ate: null,
        efetivadas: [],
      });
      salvarRepetidos(repetidos);
    } else {
      const dados = carregarDados();
      dados[mes] = dados[mes] || [];
      dados[mes].push({
        id,
        tipo: campoTipo.value,
        descricao,
        valor: valorArredondado,
        data,
        efetivada: false,
      });
      salvarDados(dados);
    }

    limparErro();
    campoDescricao.value = '';
    campoValor.value = '';
    campoRepetir.checked = false;
    campoMes.value = mes;
    campoData.value = data;
    campoDescricao.focus();
    atualizarTela();
  });

  // Marcar ou desmarcar como efetivada. Repetido: vale só para o mês que está na tela.
  lista.addEventListener('change', (evento) => {
    const caixa = evento.target;
    if (caixa.dataset.acao !== 'efetivar') return;

    const mes = campoMes.value;

    if (caixa.dataset.repetido === 'sim') {
      const repetidos = carregarRepetidos();
      const r = repetidos.find((x) => x.id === caixa.dataset.id);
      if (r) {
        const meses = (r.efetivadas || []).filter((m) => m !== mes);
        if (caixa.checked) meses.push(mes);
        r.efetivadas = meses;
      }
      salvarRepetidos(repetidos);
    } else {
      const dados = carregarDados();
      (dados[mes] || []).forEach((l) => {
        if (l.id === caixa.dataset.id) l.efetivada = caixa.checked;
      });
      salvarDados(dados);
    }

    atualizarTela();
  });

  // Exclusão direta, sem caixa de confirmação.
  // Repetido: para a partir do mês atual (meses anteriores ficam como estavam).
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
    if (!campoData.value.startsWith(campoMes.value)) campoData.value = `${campoMes.value}-01`;
    limparErro();
    atualizarTela();
  });

  campoMes.value = mesDeHoje();
  campoData.value = hojeISO();
  atualizarTela();
})();
