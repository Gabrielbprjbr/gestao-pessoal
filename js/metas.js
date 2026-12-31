// Módulo Metas: o que você quer ter, ser, poder, ler e estudar aos 35 e aos 40 anos.
// Começa com os itens da planilha de referência. Dá para marcar, incluir e remover.
// Os dados ficam no navegador (Supabase, com cópia neste navegador), na chave abaixo.

(function () {
  const CHAVE = 'gestao-pessoal:metas:v1';
  const IDADES = [35, 40];

  const CATEGORIAS = {
    ter: 'Ter (financeiro)',
    ser: 'Ser (profissional)',
    poder: 'Poder (saúde)',
    livros: 'Livros',
    cursos: 'Cursos',
  };

  // Itens lidos da planilha "Anual Gabriel.xlsx". Ponto de partida, editável.
  const ITENS_INICIAIS = [
    { idade: 35, categoria: 'ser', texto: 'Coordenador de manutenção' },
    { idade: 35, categoria: 'ser', texto: 'Especialista em Lean Seis Sigma' },
    { idade: 35, categoria: 'ser', texto: 'Especialista em gestão empresarial' },
    { idade: 35, categoria: 'ser', texto: 'Inglês avançado' },
    { idade: 35, categoria: 'poder', texto: '18% de gordura corporal' },
    { idade: 35, categoria: 'poder', texto: '100 kg' },
    { idade: 35, categoria: 'poder', texto: 'Prova de 5 km' },
    { idade: 35, categoria: 'poder', texto: 'Prova de 5 km em menos de 30 min' },
    { idade: 35, categoria: 'livros', texto: '12 livros por ano' },
    { idade: 35, categoria: 'livros', texto: 'Comece pelo porquê (janeiro)' },
    { idade: 35, categoria: 'cursos', texto: 'Green Belt' },
    { idade: 35, categoria: 'cursos', texto: 'Black Belt' },
    { idade: 35, categoria: 'cursos', texto: 'Master Black Belt' },
    { idade: 40, categoria: 'ter', texto: '10k de renda passiva' },
    { idade: 40, categoria: 'ter', texto: 'Apartamento quitado' },
    { idade: 40, categoria: 'ter', texto: 'Uma cafeteria, loja de celular ou de tênis' },
    { idade: 40, categoria: 'ter', texto: '2 milhões na conta' },
    { idade: 40, categoria: 'ser', texto: 'Gerente' },
    { idade: 40, categoria: 'ser', texto: 'Doutor em engenharia' },
    { idade: 40, categoria: 'ser', texto: 'Professor de pós-graduação' },
    { idade: 40, categoria: 'ser', texto: 'Fluente em inglês e alemão' },
    { idade: 40, categoria: 'poder', texto: '10% de gordura corporal' },
    { idade: 40, categoria: 'poder', texto: 'Meditação por 1 hora' },
    { idade: 40, categoria: 'poder', texto: '100 kg' },
    { idade: 40, categoria: 'poder', texto: 'Maratonista' },
    { idade: 40, categoria: 'livros', texto: '12 livros por ano' },
  ];

  const form = document.getElementById('met-form');
  const campoIdade = document.getElementById('met-idade');
  const campoCategoria = document.getElementById('met-categoria');
  const campoTexto = document.getElementById('met-texto');
  const mensagemErro = document.getElementById('met-erro');
  const conteudo = document.getElementById('met-conteudo');

  // Id da meta que espera o segundo clique para ser removida
  let aguardandoRemocao = null;

  // Textos antigos que já estão salvos e passam a usar o texto da planilha
  const AJUSTES_DE_TEXTO = {
    '10 mil de renda passiva por mês': '10k de renda passiva',
    'Ser maratonista': 'Maratonista',
  };

  // Formato guardado: { itens: [ { id, idade, categoria, texto, feita } ] }
  function novoId() {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function salvar(dados) {
    Armazem.setItem(CHAVE, JSON.stringify(dados));
  }

  function carregar() {
    const bruto = Armazem.getItem(CHAVE);

    // Primeira vez: cria os itens da planilha de referência
    if (bruto === null) {
      const dados = { itens: ITENS_INICIAIS.map((i) => ({ id: novoId(), ...i, feita: false })) };
      salvar(dados);
      return dados;
    }

    try {
      const dados = JSON.parse(bruto) || {};
      const itens = Array.isArray(dados.itens) ? dados.itens : [];

      // Troca os textos antigos pelos da planilha, uma única vez
      let mudou = false;
      itens.forEach((item) => {
        if (AJUSTES_DE_TEXTO[item.texto]) {
          item.texto = AJUSTES_DE_TEXTO[item.texto];
          mudou = true;
        }
      });
      if (mudou) salvar({ itens });

      return { itens };
    } catch (erro) {
      return { itens: [] };
    }
  }

  function criarItem(item) {
    const linha = document.createElement('li');

    const caixa = document.createElement('input');
    caixa.type = 'checkbox';
    caixa.checked = item.feita;
    caixa.dataset.id = item.id;
    caixa.setAttribute('aria-label', `Feita: ${item.texto}`);

    const info = document.createElement('div');
    info.className = 'lancamento-info';
    const texto = document.createElement('span');
    texto.textContent = item.texto;
    if (item.feita) texto.className = 'riscado';
    info.append(texto);

    const botaoRemover = document.createElement('button');
    botaoRemover.type = 'button';
    botaoRemover.className = 'excluir';
    botaoRemover.dataset.acao = 'remover';
    botaoRemover.dataset.id = item.id;
    if (aguardandoRemocao === item.id) {
      botaoRemover.textContent = 'Confirmar remoção';
      botaoRemover.classList.add('perigo');
    } else {
      botaoRemover.textContent = 'Remover';
    }

    linha.append(caixa, info, botaoRemover);
    return linha;
  }

  // Um bloco por idade, com uma subseção para cada categoria que tem itens
  function criarBloco(dados, idade) {
    const itens = dados.itens.filter((i) => i.idade === idade);
    const feitas = itens.filter((i) => i.feita).length;

    const bloco = document.createElement('div');
    bloco.className = 'cartao bloco-meta';

    const titulo = document.createElement('h3');
    titulo.textContent = `Aos ${idade} anos`;
    bloco.append(titulo);

    if (itens.length === 0) {
      const vazio = document.createElement('p');
      vazio.className = 'em-breve';
      vazio.textContent = 'Nenhuma meta para esta idade ainda.';
      bloco.append(vazio);
      return bloco;
    }

    const resumo = document.createElement('p');
    resumo.className = 'dica';
    resumo.textContent = `${feitas} de ${itens.length} feitas`;
    bloco.append(resumo);

    Object.keys(CATEGORIAS).forEach((categoria) => {
      const doGrupo = itens.filter((i) => i.categoria === categoria);
      if (doGrupo.length === 0) return;

      const subtitulo = document.createElement('h4');
      subtitulo.textContent = CATEGORIAS[categoria];
      const lista = document.createElement('ul');
      lista.className = 'lista';
      lista.replaceChildren(...doGrupo.map(criarItem));
      bloco.append(subtitulo, lista);
    });

    return bloco;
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
    const dados = carregar();

    IDADES.forEach((idade) => {
      const itens = dados.itens.filter((i) => i.idade === idade);
      const feitas = itens.filter((i) => i.feita).length;
      document.getElementById(`met-${idade}`).textContent = `${feitas} de ${itens.length}`;
    });

    conteudo.replaceChildren(...IDADES.map((idade) => criarBloco(dados, idade)));
  }

  form.addEventListener('submit', (evento) => {
    evento.preventDefault();

    const texto = campoTexto.value.trim();
    if (!texto) {
      mostrarErro('Escreva a meta.');
      return;
    }

    const dados = carregar();
    dados.itens.push({
      id: novoId(),
      idade: Number(campoIdade.value),
      categoria: campoCategoria.value,
      texto,
      feita: false,
    });
    salvar(dados);

    limparErro();
    campoTexto.value = '';
    campoTexto.focus();
    aguardandoRemocao = null;
    atualizarTela();
  });

  // Marcar ou desmarcar a meta
  conteudo.addEventListener('change', (evento) => {
    const caixa = evento.target;
    if (caixa.type !== 'checkbox') return;

    const dados = carregar();
    const item = dados.itens.find((i) => i.id === caixa.dataset.id);
    if (!item) return;

    item.feita = caixa.checked;
    salvar(dados);
    aguardandoRemocao = null;
    atualizarTela();
  });

  // Remoção em dois cliques: o primeiro pede confirmação, o segundo remove
  conteudo.addEventListener('click', (evento) => {
    const botao = evento.target.closest('button[data-acao="remover"]');
    if (!botao) return;

    const id = botao.dataset.id;
    if (aguardandoRemocao !== id) {
      aguardandoRemocao = id;
      atualizarTela();
      return;
    }

    const dados = carregar();
    dados.itens = dados.itens.filter((i) => i.id !== id);
    salvar(dados);
    aguardandoRemocao = null;
    atualizarTela();
  });

  atualizarTela();
})();
