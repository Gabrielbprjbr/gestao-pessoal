// Módulo Patrimônio: saldo de cada ativo em cada mês, o total do patrimônio e a evolução.
// Os ativos ficam numa lista. O saldo de cada um é registrado por mês.
// Os dados ficam no navegador (Supabase, com cópia neste navegador), na chave abaixo.

(function () {
  const CHAVE = 'gestao-pessoal:patrimonio:v1';

  const TIPOS = {
    'renda-variavel': 'Renda variável',
    'renda-fixa': 'Renda fixa',
    reserva: 'Reserva de emergência',
    previdencia: 'Previdência',
    fgts: 'FGTS',
    outro: 'Outro',
  };

  // Tipos que não são líquidos: ficam fora do patrimônio líquido, num total próprio
  const TIPOS_NAO_LIQUIDOS = ['previdencia', 'fgts'];
  function ativoLiquido(a) {
    return !TIPOS_NAO_LIQUIDOS.includes(a.tipo);
  }
  function ativoNaoLiquido(a) {
    return TIPOS_NAO_LIQUIDOS.includes(a.tipo);
  }

  // Ativos da lista inicial. Podem ser removidos depois.
  const ATIVOS_INICIAIS = [
    { nome: 'Ações', tipo: 'renda-variavel' },
    { nome: 'Renda fixa', tipo: 'renda-fixa' },
    { nome: 'Caixa de emergência', tipo: 'reserva' },
    { nome: 'FGTS', tipo: 'fgts' },
    { nome: 'Previdência', tipo: 'previdencia' },
    { nome: 'Caixa de oportunidades', tipo: 'outro' },
    { nome: 'Criptomoedas', tipo: 'outro' },
  ];

  // Mudanças feitas depois da primeira versão. Cada uma roda uma única vez por conta
  // (a marca em "migracoes" evita repetir, mesmo que o ativo seja removido depois).
  function acrescentarAtivos(dados, lista) {
    lista.forEach((a) => {
      if (!dados.ativos.some((x) => x.nome === a.nome)) {
        dados.ativos.push({ id: novoId(), nome: a.nome, tipo: a.tipo });
      }
    });
  }

  const MIGRACOES = [
    {
      id: 'ativos-oportunidades-cripto',
      aplicar: (dados) =>
        acrescentarAtivos(dados, [
          { nome: 'Caixa de oportunidades', tipo: 'outro' },
          { nome: 'Criptomoedas', tipo: 'outro' },
        ]),
    },
    {
      id: 'liquidez-previdencia-fgts',
      aplicar: (dados) => {
        dados.ativos.forEach((a) => {
          if (a.nome === 'FGTS') a.tipo = 'fgts';
        });
        acrescentarAtivos(dados, [{ nome: 'Previdência', tipo: 'previdencia' }]);
      },
    },
  ];

  const formatarReal = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const formatarVariacaoReal = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    signDisplay: 'exceptZero',
  });
  const formatarVariacaoPercentual = new Intl.NumberFormat('pt-BR', {
    style: 'percent',
    maximumFractionDigits: 1,
    signDisplay: 'exceptZero',
  });

  const campoMes = document.getElementById('pat-mes');
  const corpoTabela = document.getElementById('pat-corpo');
  const avisoSemAtivos = document.getElementById('pat-vazio');
  const form = document.getElementById('pat-form');
  const campoNome = document.getElementById('pat-nome');
  const campoTipo = document.getElementById('pat-tipo');
  const mensagemErro = document.getElementById('pat-erro');
  const corpoHistorico = document.getElementById('pat-historico');
  const avisoSemHistorico = document.getElementById('pat-historico-vazio');
  const indicadorVariacao = document.getElementById('pat-variacao');

  // Id do ativo que espera o segundo clique para ser removido
  let aguardandoRemocao = null;

  // Formato guardado:
  // { ativos: [ { id, nome, tipo } ], saldos: { "2026-12": { [idDoAtivo]: valor } } }
  function novoId() {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function salvarDados(dados) {
    Armazem.setItem(CHAVE, JSON.stringify(dados));
  }

  function carregarDados() {
    const bruto = Armazem.getItem(CHAVE);

    // Primeira vez: cria a lista inicial e marca todas as mudanças como já feitas
    if (bruto === null) {
      const dados = { ativos: [], saldos: {}, migracoes: MIGRACOES.map((m) => m.id) };
      acrescentarAtivos(dados, ATIVOS_INICIAIS);
      salvarDados(dados);
      return dados;
    }

    try {
      const dados = JSON.parse(bruto) || {};
      const resultado = {
        ativos: Array.isArray(dados.ativos) ? dados.ativos : [],
        saldos: dados.saldos || {},
        migracoes: Array.isArray(dados.migracoes) ? dados.migracoes : [],
      };

      let mudou = false;
      MIGRACOES.forEach((m) => {
        if (resultado.migracoes.includes(m.id)) return;
        m.aplicar(resultado);
        resultado.migracoes.push(m.id);
        mudou = true;
      });
      if (mudou) salvarDados(resultado);

      return resultado;
    } catch (erro) {
      return { ativos: [], saldos: {}, migracoes: [] };
    }
  }

  function mesDeHoje() {
    const hoje = new Date();
    const mm = String(hoje.getMonth() + 1).padStart(2, '0');
    return `${hoje.getFullYear()}-${mm}`;
  }

  function nomeDoMes(mes) {
    const [ano, mm] = mes.split('-').map(Number);
    return new Date(ano, mm - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  }

  // Arredonda para centavos, evitando erros de ponto flutuante
  function arredondar(valor) {
    return Math.round(valor * 100) / 100;
  }

  // Soma os saldos do mês. Por padrão só conta os ativos líquidos (patrimônio líquido).
  function totalDoMes(dados, mes, filtro) {
    const considerar = filtro || ativoLiquido;
    const saldos = dados.saldos[mes] || {};
    const soma = dados.ativos
      .filter(considerar)
      .reduce((acumulado, a) => acumulado + Math.round((saldos[a.id] || 0) * 100), 0);
    return soma / 100;
  }

  // Meses em que pelo menos um ativo atual tem saldo, em ordem crescente
  function mesesComRegistro(dados) {
    return Object.keys(dados.saldos)
      .filter((mes) => {
        const saldos = dados.saldos[mes] || {};
        return dados.ativos.some((a) => saldos[a.id] !== undefined);
      })
      .sort();
  }

  function mesAnteriorComRegistro(meses, mes) {
    const anteriores = meses.filter((m) => m < mes);
    return anteriores.length ? anteriores[anteriores.length - 1] : null;
  }

  // Texto e cor da variação: verde se subiu, vermelho se caiu
  function descreverVariacao(diferenca, base) {
    if (diferenca === 0) return { texto: 'Sem variação', classe: '' };

    const partes = [formatarVariacaoReal.format(diferenca)];
    if (base > 0) partes.push(`(${formatarVariacaoPercentual.format(diferenca / base)})`);

    return { texto: partes.join(' '), classe: diferenca > 0 ? 'positivo' : 'negativo' };
  }

  function criarCelula(texto, classe) {
    const celula = document.createElement('td');
    celula.textContent = texto;
    if (classe) celula.className = classe;
    return celula;
  }

  function criarLinhaAtivo(ativo, valorAtual) {
    const linha = document.createElement('tr');

    const celulaTipo = criarCelula(TIPOS[ativo.tipo] || TIPOS.outro, 'texto-suave');

    const celulaSaldo = document.createElement('td');
    const campo = document.createElement('input');
    campo.type = 'text';
    campo.inputMode = 'decimal';
    campo.placeholder = '0,00';
    campo.className = 'campo-saldo';
    campo.dataset.id = ativo.id;
    campo.setAttribute('aria-label', `Saldo de ${ativo.nome}`);
    if (valorAtual !== undefined) campo.value = Formato.paraCampo(valorAtual);
    celulaSaldo.appendChild(campo);

    const celulaAcao = document.createElement('td');
    const botaoRemover = document.createElement('button');
    botaoRemover.type = 'button';
    botaoRemover.className = 'excluir';
    botaoRemover.dataset.acao = 'remover';
    botaoRemover.dataset.id = ativo.id;
    if (aguardandoRemocao === ativo.id) {
      botaoRemover.textContent = 'Confirmar remoção';
      botaoRemover.classList.add('perigo');
    } else {
      botaoRemover.textContent = 'Remover';
    }
    celulaAcao.appendChild(botaoRemover);

    linha.append(criarCelula(ativo.nome), celulaTipo, celulaSaldo, celulaAcao);
    return linha;
  }

  function atualizarTela() {
    const dados = carregarDados();
    const mes = campoMes.value;
    const saldosDoMes = dados.saldos[mes] || {};
    const meses = mesesComRegistro(dados);

    // Indicadores do topo
    const total = totalDoMes(dados, mes);
    document.getElementById('pat-total').textContent = formatarReal.format(total);
    document.getElementById('pat-reserva').textContent = formatarReal.format(
      totalDoMes(dados, mes, (a) => a.tipo === 'reserva')
    );
    document.getElementById('pat-naoliquido').textContent = formatarReal.format(
      totalDoMes(dados, mes, ativoNaoLiquido)
    );

    const anterior = mesAnteriorComRegistro(meses, mes);
    let variacao;
    if (!meses.includes(mes)) {
      variacao = { texto: 'Ainda sem saldos neste mês', classe: '' };
    } else if (anterior === null) {
      variacao = { texto: 'Primeiro mês com saldos', classe: '' };
    } else {
      const totalAnterior = totalDoMes(dados, anterior);
      const v = descreverVariacao(arredondar(total - totalAnterior), totalAnterior);
      variacao = { texto: `${v.texto} em relação a ${nomeDoMes(anterior)}`, classe: v.classe };
    }
    indicadorVariacao.textContent = variacao.texto;
    indicadorVariacao.className = variacao.classe;

    // Tabela de saldos do mês
    corpoTabela.replaceChildren(...dados.ativos.map((a) => criarLinhaAtivo(a, saldosDoMes[a.id])));
    avisoSemAtivos.hidden = dados.ativos.length > 0;

    // Evolução: uma linha por mês com saldos, mais recente primeiro
    const linhas = meses.map((m, i) => {
      const linha = document.createElement('tr');
      const totalDoMesAtual = totalDoMes(dados, m);
      linha.append(criarCelula(nomeDoMes(m)), criarCelula(formatarReal.format(totalDoMesAtual)));

      if (i === 0) {
        linha.append(criarCelula('—', 'texto-suave'));
      } else {
        const totalAnterior = totalDoMes(dados, meses[i - 1]);
        const v = descreverVariacao(arredondar(totalDoMesAtual - totalAnterior), totalAnterior);
        linha.append(criarCelula(v.texto, v.classe));
      }
      return linha;
    });
    corpoHistorico.replaceChildren(...linhas.reverse());
    avisoSemHistorico.hidden = meses.length > 0;
  }

  function mostrarErro(texto) {
    mensagemErro.textContent = texto;
    mensagemErro.hidden = false;
  }

  function limparErro() {
    mensagemErro.textContent = '';
    mensagemErro.hidden = true;
  }

  // Saldo digitado: vazio remove o registro do mês; negativo não é aceito
  corpoTabela.addEventListener('change', (evento) => {
    const campo = evento.target;
    if (!campo.classList.contains('campo-saldo')) return;

    const dados = carregarDados();
    const mes = campoMes.value;
    dados.saldos[mes] = dados.saldos[mes] || {};

    const texto = campo.value.trim();
    if (texto === '') {
      delete dados.saldos[mes][campo.dataset.id];
    } else {
      const valor = Formato.lerCampo(texto);
      if (!(valor >= 0)) {
        mostrarErro(Number.isNaN(valor) ? 'Digite um valor válido, como 1.234,56.' : 'O saldo não pode ser negativo.');
        atualizarTela();
        return;
      }
      dados.saldos[mes][campo.dataset.id] = arredondar(valor);
    }

    salvarDados(dados);
    limparErro();
    atualizarTela();
  });

  // Remoção em dois cliques: o primeiro pede confirmação, o segundo remove
  corpoTabela.addEventListener('click', (evento) => {
    const botao = evento.target.closest('button[data-acao="remover"]');
    if (!botao) return;

    const id = botao.dataset.id;
    if (aguardandoRemocao !== id) {
      aguardandoRemocao = id;
      atualizarTela();
      return;
    }

    const dados = carregarDados();
    dados.ativos = dados.ativos.filter((a) => a.id !== id);
    Object.keys(dados.saldos).forEach((mes) => {
      delete dados.saldos[mes][id];
    });
    salvarDados(dados);

    aguardandoRemocao = null;
    limparErro();
    atualizarTela();
  });

  form.addEventListener('submit', (evento) => {
    evento.preventDefault();

    const nome = campoNome.value.trim();
    if (!nome) {
      mostrarErro('Escreva o nome do ativo.');
      return;
    }

    const dados = carregarDados();
    const repetido = dados.ativos.some((a) => a.nome.toLowerCase() === nome.toLowerCase());
    if (repetido) {
      mostrarErro('Já existe um ativo com esse nome.');
      return;
    }

    dados.ativos.push({ id: novoId(), nome, tipo: campoTipo.value });
    salvarDados(dados);

    limparErro();
    campoNome.value = '';
    campoNome.focus();
    aguardandoRemocao = null;
    atualizarTela();
  });

  campoMes.addEventListener('change', () => {
    if (!campoMes.value) campoMes.value = mesDeHoje();
    aguardandoRemocao = null;
    limparErro();
    atualizarTela();
  });

  campoMes.value = mesDeHoje();
  atualizarTela();
})();
