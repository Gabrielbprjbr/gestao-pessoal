// Simulador de renda passiva: quanto o patrimônio rende por mês e quando a meta é atingida.
// Conta igual à da planilha de referência: todo mês entra o aporte e, depois, o patrimônio
// rende a taxa do mês. Renda passiva por mês = patrimônio × taxa (1% de R$ 1.000.000 = R$ 10.000).
// As premissas ficam no navegador (Supabase, com cópia neste navegador). O patrimônio inicial vem do módulo Patrimônio.

(function () {
  const CHAVE_PREMISSAS = 'gestao-pessoal:simulador:v1';
  const CHAVE_PATRIMONIO = 'gestao-pessoal:patrimonio:v1';
  const MESES_MAXIMOS = 600; // 50 anos, limite da projeção

  // Valores da planilha: aporte de R$ 5.000, 1% ao mês e R$ 10.000 de renda passiva
  const PADROES = { aporte: 5000, taxaPercentual: 1, meta: 10000 };

  const formatarReal = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

  const campoPatrimonio = document.getElementById('sim-patrimonio');
  const campoAporte = document.getElementById('sim-aporte');
  const campoTaxa = document.getElementById('sim-taxa');
  const campoMeta = document.getElementById('sim-meta');
  const mensagemErro = document.getElementById('sim-erro');
  const textoOrigem = document.getElementById('sim-origem');
  const corpoTabela = document.getElementById('sim-corpo');

  // Depois que o patrimônio é digitado, ele não é trocado pelo valor do módulo Patrimônio
  let patrimonioDigitado = false;

  function mesDeHoje() {
    const hoje = new Date();
    const mm = String(hoje.getMonth() + 1).padStart(2, '0');
    return `${hoje.getFullYear()}-${mm}`;
  }

  // Soma meses a uma data "AAAA-MM"
  function somarMeses(mes, quantidade) {
    const [ano, mm] = mes.split('-').map(Number);
    const total = ano * 12 + (mm - 1) + quantidade;
    return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
  }

  function nomeDoMes(mes) {
    const [ano, mm] = mes.split('-').map(Number);
    return new Date(ano, mm - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  }

  // "8 anos e 2 meses", "1 ano", "5 meses"
  function formatarPrazo(meses) {
    const anos = Math.floor(meses / 12);
    const resto = meses % 12;
    const partes = [];
    if (anos) partes.push(anos === 1 ? '1 ano' : `${anos} anos`);
    if (resto) partes.push(resto === 1 ? '1 mês' : `${resto} meses`);
    return partes.join(' e ');
  }

  function criarCelula(texto) {
    const celula = document.createElement('td');
    celula.textContent = texto;
    return celula;
  }

  // Patrimônio do último mês com saldos no módulo Patrimônio (zero se não houver)
  function ultimoPatrimonio() {
    try {
      const dados = JSON.parse(Armazem.getItem(CHAVE_PATRIMONIO)) || {};
      const ativos = Array.isArray(dados.ativos) ? dados.ativos : [];
      const saldos = dados.saldos || {};
      const meses = Object.keys(saldos)
        .filter((m) => ativos.some((a) => (saldos[m] || {})[a.id] !== undefined))
        .sort();
      if (meses.length === 0) return { valor: 0, mes: null };

      const ultimo = meses[meses.length - 1];
      // Só os ativos líquidos entram na renda passiva (previdência e FGTS ficam de fora)
      const centavos = ativos.filter((a) => !['previdencia', 'fgts'].includes(a.tipo)).reduce(
        (soma, a) => soma + Math.round(((saldos[ultimo] || {})[a.id] || 0) * 100),
        0
      );
      return { valor: centavos / 100, mes: ultimo };
    } catch (erro) {
      return { valor: 0, mes: null };
    }
  }

  function carregarPremissas() {
    let salvo = {};
    try {
      salvo = JSON.parse(Armazem.getItem(CHAVE_PREMISSAS)) || {};
    } catch (erro) {
      salvo = {};
    }
    campoAporte.value = Formato.paraCampo(typeof salvo.aporte === 'number' ? salvo.aporte : PADROES.aporte);
    campoTaxa.value = typeof salvo.taxaPercentual === 'number' ? salvo.taxaPercentual : PADROES.taxaPercentual;
    campoMeta.value = Formato.paraCampo(typeof salvo.meta === 'number' ? salvo.meta : PADROES.meta);
  }

  function salvarPremissas(premissas) {
    Armazem.setItem(CHAVE_PREMISSAS, JSON.stringify(premissas));
  }

  // Patrimônio inicial: o do módulo Patrimônio, a menos que tenha sido digitado outro valor
  function preencherPatrimonio() {
    if (patrimonioDigitado) {
      textoOrigem.textContent = 'Valor digitado por você. Ao recarregar a página, volta o valor do módulo Patrimônio.';
      return;
    }

    const ultimo = ultimoPatrimonio();
    campoPatrimonio.value = Formato.paraCampo(ultimo.valor);
    textoOrigem.textContent = ultimo.mes
      ? `Vindo do módulo Patrimônio (último mês com saldos: ${nomeDoMes(ultimo.mes)}). Se quiser, digite outro valor.`
      : 'O módulo Patrimônio ainda não tem saldos. Digite o patrimônio atual, se quiser.';
  }

  // Lê os campos. Patrimônio e aporte vazios valem zero; rendimento e renda desejada são obrigatórios
  function lerCampos() {
    // Valores em reais (formato brasileiro) e percentual (número simples)
    const lerValor = (campo, vazio) => {
      const valor = Formato.lerCampo(campo.value);
      return valor === null ? vazio : valor;
    };
    const lerNumero = (campo, vazio) => (campo.value.trim() === '' ? vazio : Number(campo.value));

    const patrimonio = lerValor(campoPatrimonio, 0);
    const aporte = lerValor(campoAporte, 0);
    const taxaPercentual = lerNumero(campoTaxa, NaN);
    const meta = lerValor(campoMeta, NaN);

    if (!(patrimonio >= 0)) return { erro: 'O patrimônio não pode ser negativo.' };
    if (!(aporte >= 0)) return { erro: 'O aporte não pode ser negativo.' };
    if (!(taxaPercentual >= 0 && taxaPercentual < 100)) {
      return { erro: 'Informe um rendimento mensal entre 0% e 100%.' };
    }
    if (!(meta > 0)) return { erro: 'Informe a renda passiva desejada, maior que zero.' };

    return { valores: { patrimonio, aporte, taxaPercentual, meta } };
  }

  // Projeta mês a mês, começando no mês seguinte ao atual
  function projetar({ patrimonio, aporte, taxa, meta }, mesAtual) {
    const rendaAtual = patrimonio * taxa;
    let mesesAteMeta = rendaAtual >= meta ? 0 : null;
    let saldo = patrimonio;

    const linhas = [{ mes: mesAtual, patrimonio, renda: rendaAtual, agora: true, destaque: mesesAteMeta === 0 }];

    for (let m = 1; mesesAteMeta === null && m <= MESES_MAXIMOS; m++) {
      saldo = (saldo + aporte) * (1 + taxa);
      const renda = saldo * taxa;
      const mes = somarMeses(mesAtual, m);
      const atingiu = renda >= meta;

      if (atingiu) mesesAteMeta = m;
      // A tabela mostra cada dezembro e também o mês em que a meta é atingida
      if (atingiu || mes.endsWith('-12')) {
        linhas.push({ mes, patrimonio: saldo, renda, agora: false, destaque: atingiu });
      }
    }

    return {
      rendaAtual,
      necessario: taxa > 0 ? meta / taxa : null,
      mesesAteMeta,
      linhas,
    };
  }

  function atualizar() {
    const lido = lerCampos();
    if (lido.erro) {
      mensagemErro.textContent = lido.erro;
      mensagemErro.hidden = false;
      return;
    }
    mensagemErro.textContent = '';
    mensagemErro.hidden = true;

    const { patrimonio, aporte, taxaPercentual, meta } = lido.valores;
    salvarPremissas({ aporte, taxaPercentual, meta });

    const mesAtual = mesDeHoje();
    const projecao = projetar({ patrimonio, aporte, taxa: taxaPercentual / 100, meta }, mesAtual);

    // Indicadores do topo
    document.getElementById('sim-renda-atual').textContent = formatarReal.format(projecao.rendaAtual);
    document.getElementById('sim-necessario').textContent =
      projecao.necessario === null ? '—' : formatarReal.format(projecao.necessario);

    const destinoData = document.getElementById('sim-data');
    const prazo = document.getElementById('sim-prazo');
    if (projecao.mesesAteMeta === null) {
      destinoData.textContent = 'Não atingida';
      prazo.textContent = 'Aumente o aporte ou o rendimento. A projeção vai até 50 anos.';
    } else if (projecao.mesesAteMeta === 0) {
      destinoData.textContent = 'Já atingida';
      prazo.textContent = 'Com o patrimônio atual.';
    } else {
      destinoData.textContent = nomeDoMes(somarMeses(mesAtual, projecao.mesesAteMeta));
      prazo.textContent = `em ${formatarPrazo(projecao.mesesAteMeta)}`;
    }

    // Tabela da projeção
    const linhas = projecao.linhas.map((l) => {
      const linha = document.createElement('tr');
      const rotulo = l.agora ? `Agora (${nomeDoMes(l.mes)})` : nomeDoMes(l.mes);
      linha.append(
        criarCelula(rotulo),
        criarCelula(formatarReal.format(l.patrimonio)),
        criarCelula(formatarReal.format(l.renda))
      );
      if (l.destaque) linha.className = 'meta-atingida';
      return linha;
    });
    corpoTabela.replaceChildren(...linhas);
  }

  [campoAporte, campoTaxa, campoMeta].forEach((campo) => campo.addEventListener('input', atualizar));

  campoPatrimonio.addEventListener('input', () => {
    patrimonioDigitado = true;
    preencherPatrimonio();
    atualizar();
  });

  // Ao abrir o simulador, o patrimônio do módulo Patrimônio é atualizado (se não foi digitado)
  window.addEventListener('hashchange', () => {
    if (window.location.hash === '#simulador') {
      preencherPatrimonio();
      atualizar();
    }
  });

  carregarPremissas();
  preencherPatrimonio();
  atualizar();
})();
