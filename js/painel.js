// Painel: resumo de todos os módulos, lido dos dados salvos no navegador.
// Esta tela só mostra o que está nas outras telas. Não grava nada.

(function () {
  const CHAVES = {
    financas: 'gestao-pessoal:financas:v1',
    financasRepetidos: 'gestao-pessoal:financas-repetidos:v1',
    patrimonio: 'gestao-pessoal:patrimonio:v1',
    simulador: 'gestao-pessoal:simulador:v1',
    tarefas: 'gestao-pessoal:tarefas:v1',
    habitos: 'gestao-pessoal:habitos:v1',
    metas: 'gestao-pessoal:metas:v1',
  };
  const TAXA_PADRAO = 1; // mesmo padrão do Simulador, em porcentagem ao mês
  const MAXIMO_PROXIMAS = 5;

  const formatarReal = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

  // Lê um valor salvo. Se não houver, ou estiver quebrado, devolve o padrão
  function ler(chave, padrao) {
    try {
      const valor = JSON.parse(Armazem.getItem(chave));
      return valor === null || valor === undefined ? padrao : valor;
    } catch (erro) {
      return padrao;
    }
  }

  function centavos(valor) {
    return Math.round(valor * 100);
  }

  function mesDeHoje() {
    const hoje = new Date();
    const mm = String(hoje.getMonth() + 1).padStart(2, '0');
    return `${hoje.getFullYear()}-${mm}`;
  }

  function hojeISO() {
    const hoje = new Date();
    const mm = String(hoje.getMonth() + 1).padStart(2, '0');
    const dd = String(hoje.getDate()).padStart(2, '0');
    return `${hoje.getFullYear()}-${mm}-${dd}`;
  }

  function nomeDoMes(mes) {
    const [ano, mm] = mes.split('-').map(Number);
    return new Date(ano, mm - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  }

  function formatarData(iso) {
    const [ano, mes, dia] = iso.split('-');
    return `${dia}/${mes}/${ano}`;
  }

  function definir(id, texto, classe) {
    const elemento = document.getElementById(id);
    elemento.textContent = texto;
    if (classe !== undefined) elemento.className = classe;
  }

  // Mês seguinte ao atual, no formato "AAAA-MM"
  function proximoMes() {
    const hoje = new Date();
    const data = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 1);
    return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}`;
  }

  // Finanças: sobra de um mês (receitas menos despesas essenciais, não essenciais e investimentos)
  function sobraDoMes(mes) {
    const pontuais = ler(CHAVES.financas, {})[mes] || [];
    const repetidos = ler(CHAVES.financasRepetidos, []).filter(
      (r) => r.desde <= mes && (!r.ate || r.ate >= mes)
    );
    const lancamentos = pontuais.concat(repetidos);
    const somar = (tipo) =>
      lancamentos.filter((l) => l.tipo === tipo).reduce((acumulado, l) => acumulado + centavos(l.valor), 0);
    const receitas = somar('receita');
    const despesas = somar('essencial') + somar('nao-essencial') + somar('investimento');
    return { receitas: receitas / 100, sobra: (receitas - despesas) / 100 };
  }

  // Patrimônio: total do último mês com saldos registrados
  function patrimonioAtual() {
    const dados = ler(CHAVES.patrimonio, {});
    const ativos = Array.isArray(dados.ativos) ? dados.ativos : [];
    const saldos = dados.saldos || {};
    const meses = Object.keys(saldos)
      .filter((m) => ativos.some((a) => (saldos[m] || {})[a.id] !== undefined))
      .sort();
    if (meses.length === 0) return { valor: 0, mes: null };

    const ultimo = meses[meses.length - 1];
    // Só os ativos líquidos entram no patrimônio (previdência e FGTS ficam de fora)
    const liquidos = ativos.filter((a) => !['previdencia', 'fgts'].includes(a.tipo));
    const soma = liquidos.reduce((acumulado, a) => acumulado + centavos((saldos[ultimo] || {})[a.id] || 0), 0);
    return { valor: soma / 100, mes: ultimo };
  }

  // Simulador: renda passiva = patrimônio × taxa salva no Simulador
  function rendaPassiva(patrimonio) {
    const simulador = ler(CHAVES.simulador, {});
    const taxa = typeof simulador.taxaPercentual === 'number' ? simulador.taxaPercentual : TAXA_PADRAO;
    return { valor: (patrimonio * taxa) / 100, taxa };
  }

  // Tarefas: pendentes, atrasadas e as próximas (com prazo primeiro)
  function resumoTarefas() {
    const salvas = ler(CHAVES.tarefas, []);
    const tarefas = Array.isArray(salvas) ? salvas : [];
    const hoje = hojeISO();
    const pendentes = tarefas.filter((t) => !t.concluida);
    const atrasadas = pendentes.filter((t) => t.prazo && t.prazo < hoje);
    const proximas = [...pendentes].sort((a, b) => {
      if (!a.prazo && !b.prazo) return 0;
      if (!a.prazo) return 1;
      if (!b.prazo) return -1;
      return a.prazo.localeCompare(b.prazo);
    });
    return { pendentes, atrasadas, proximas: proximas.slice(0, MAXIMO_PROXIMAS) };
  }

  // Hábitos: quais foram feitos hoje
  function resumoHabitos() {
    const dados = ler(CHAVES.habitos, {});
    const lista = Array.isArray(dados.lista) ? dados.lista : [];
    const feitosHoje = (dados.registros || {})[hojeISO()] || [];
    const itens = lista.map((h) => ({ nome: h.nome, feito: feitosHoje.includes(h.id) }));
    return { itens, feitos: itens.filter((i) => i.feito).length };
  }

  // Metas: null se a tela Metas ainda não foi aberta (os itens só são criados nela)
  function resumoMetas() {
    if (Armazem.getItem(CHAVES.metas) === null) return null;
    const itens = ler(CHAVES.metas, {}).itens;
    const lista = Array.isArray(itens) ? itens : [];
    return { total: lista.length, feitas: lista.filter((i) => i.feita).length };
  }

  function criarItem(nome, detalhe, classeDetalhe) {
    const linha = document.createElement('li');
    const info = document.createElement('div');
    info.className = 'lancamento-info';
    const titulo = document.createElement('strong');
    titulo.textContent = nome;
    const texto = document.createElement('small');
    texto.textContent = detalhe;
    if (classeDetalhe) texto.className = classeDetalhe;
    info.append(titulo, texto);
    linha.append(info);
    return linha;
  }

  function atualizarTela() {
    document.getElementById('pai-data').textContent = `Hoje é ${new Date().toLocaleDateString('pt-BR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })}.`;

    // Linha 1: dinheiro (sobra do mês seguinte, que é o que está sendo planejado)
    const mesSobra = proximoMes();
    const [anoSobra, mmSobra] = mesSobra.split('-').map(Number);
    const nomeMesSobra = new Date(anoSobra, mmSobra - 1, 1).toLocaleDateString('pt-BR', {
      month: 'long',
      year: 'numeric',
    });
    definir('pai-sobra-titulo', `Sobra de ${nomeMesSobra} (Finanças)`);
    const fin = sobraDoMes(mesSobra);
    definir('pai-sobra', formatarReal.format(fin.sobra));
    if (fin.receitas > 0) {
      const percentual = ((fin.sobra / fin.receitas) * 100).toFixed(1).replace('.', ',');
      definir('pai-sobra-detalhe', `${percentual}% da receita do mês`, fin.sobra < 0 ? 'negativo' : '');
    } else {
      definir('pai-sobra-detalhe', 'Sem receita lançada neste mês', '');
    }

    const patrimonio = patrimonioAtual();
    definir('pai-patrimonio', formatarReal.format(patrimonio.valor));
    definir(
      'pai-patrimonio-detalhe',
      patrimonio.mes ? `Último saldo: ${nomeDoMes(patrimonio.mes)}` : 'Sem saldos no módulo Patrimônio',
      ''
    );

    const renda = rendaPassiva(patrimonio.valor);
    definir('pai-renda', formatarReal.format(renda.valor));
    definir(
      'pai-renda-detalhe',
      `por mês, com ${String(renda.taxa).replace('.', ',')}% ao mês (Simulador)`,
      ''
    );

    // Linha 2: tarefas, hábitos e metas
    const tarefas = resumoTarefas();
    definir('pai-tarefas', String(tarefas.pendentes.length));
    definir(
      'pai-tarefas-detalhe',
      tarefas.atrasadas.length > 0 ? `${tarefas.atrasadas.length} atrasada(s)` : 'Nenhuma atrasada',
      tarefas.atrasadas.length > 0 ? 'negativo' : ''
    );

    const habitos = resumoHabitos();
    definir('pai-habitos', `${habitos.feitos} de ${habitos.itens.length}`);
    definir('pai-habitos-detalhe', habitos.itens.length === 0 ? 'Nenhum hábito cadastrado' : 'feitos hoje', '');

    const metas = resumoMetas();
    if (metas === null) {
      definir('pai-metas', '—');
      definir('pai-metas-detalhe', 'Abra Metas para começar', '');
    } else {
      definir('pai-metas', `${metas.feitas} de ${metas.total}`);
      definir('pai-metas-detalhe', 'metas feitas (aos 35 e 40 anos)', '');
    }

    // Listas
    const listaProximas = document.getElementById('pai-proximas');
    listaProximas.replaceChildren(
      ...tarefas.proximas.map((t) =>
        criarItem(t.descricao, t.prazo ? `prazo ${formatarData(t.prazo)}` : 'sem prazo', '')
      )
    );
    document.getElementById('pai-proximas-vazio').hidden = tarefas.proximas.length > 0;

    const listaHabitos = document.getElementById('pai-habitos-lista');
    listaHabitos.replaceChildren(
      ...habitos.itens.map((h) => criarItem(h.nome, h.feito ? 'feito' : 'pendente', h.feito ? 'positivo' : ''))
    );
    document.getElementById('pai-habitos-vazio').hidden = habitos.itens.length > 0;
  }

  // Ao voltar para o Painel, os números são recalculados
  window.addEventListener('hashchange', () => {
    if (!window.location.hash || window.location.hash === '#painel') atualizarTela();
  });

  atualizarTela();
})();
