// Tela de entrar: e-mail e senha. Depois de entrar, carrega os dados da conta
// e só então abre os módulos.

(function () {
  // Ordem de carregamento dos módulos (depois que os dados estiverem prontos)
  // Versão dos módulos: mudar este número força o navegador a baixar os arquivos novos
  const VERSAO = '11';
  const MODULOS = ['financas', 'patrimonio', 'simulador', 'tarefas', 'habitos', 'metas', 'painel'];

  const tela = document.getElementById('entrar');
  const formulario = document.getElementById('entrar-form');
  const campoEmail = document.getElementById('entrar-email');
  const campoSenha = document.getElementById('entrar-senha');
  const botaoCriar = document.getElementById('entrar-criar');
  const botaoEsqueci = document.getElementById('entrar-esqueci');
  const erroEl = document.getElementById('entrar-erro');
  const okEl = document.getElementById('entrar-ok');
  const carregandoEl = document.getElementById('entrar-carregando');
  const app = document.getElementById('app');
  const botaoSair = document.getElementById('sair');

  // Quando a pessoa chega pelo link de "esqueci a senha", ela define uma senha nova
  let definindoSenha = window.location.hash.indexOf('type=recovery') !== -1;

  function mostrarErro(mensagem) {
    okEl.hidden = true;
    erroEl.textContent = mensagem;
    erroEl.hidden = false;
  }

  function mostrarOk(mensagem) {
    erroEl.hidden = true;
    okEl.textContent = mensagem;
    okEl.hidden = false;
  }

  function traduzir(mensagem) {
    const m = String(mensagem || '');
    if (m.indexOf('Invalid login credentials') !== -1) return 'E-mail ou senha incorretos.';
    if (m.indexOf('rate limit') !== -1) return 'Limite de envio de e-mails atingido. Espere cerca de uma hora e tente de novo.';
    if (m.indexOf('already registered') !== -1) return 'Esse e-mail já tem conta. Use o botão Entrar.';
    if (m.indexOf('at least 6') !== -1) return 'A senha precisa ter pelo menos 6 caracteres.';
    return 'Não consegui: ' + m;
  }

  function dadosDigitados() {
    const email = campoEmail.value.trim();
    const senha = campoSenha.value;
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      mostrarErro('Digite um e-mail válido.');
      return null;
    }
    return { email: email, senha: senha };
  }

  if (!window.supabase || !window.CONFIG_SUPABASE || !window.Armazem) {
    mostrarErro('Não consegui carregar a conexão com o banco. Confira a internet e recarregue a página.');
    return;
  }

  const config = window.CONFIG_SUPABASE;
  const cli = window.supabase.createClient(config.url, config.chave, {
    auth: { persistSession: true, detectSessionInUrl: true, autoRefreshToken: true },
  });

  function carregarModulos() {
    MODULOS.forEach((nome) => {
      const script = document.createElement('script');
      script.src = 'js/' + nome + '.js?v=' + VERSAO;
      script.async = false;
      document.body.appendChild(script);
    });
  }

  async function abrirApp(sessao) {
    formulario.hidden = true;
    carregandoEl.hidden = false;

    try {
      await window.Armazem.iniciar(cli, sessao.user);
    } catch (erro) {
      carregandoEl.hidden = true;
      formulario.hidden = false;
      mostrarErro('Não consegui carregar seus dados: ' + erro.message);
      return;
    }

    tela.hidden = true;
    app.hidden = false;
    botaoSair.hidden = false;
    carregarModulos();
  }

  let iniciou = false;
  cli.auth.onAuthStateChange((evento, sessao) => {
    if (evento === 'PASSWORD_RECOVERY') {
      definindoSenha = true;
      mostrarOk('Digite a nova senha no campo Senha e clique em Entrar.');
      return;
    }
    if (sessao && !iniciou && !definindoSenha && (evento === 'INITIAL_SESSION' || evento === 'SIGNED_IN')) {
      iniciou = true;
      abrirApp(sessao);
    }
  });

  // Botão Entrar. Se a pessoa estiver definindo a senha pelo link, salva a nova senha.
  formulario.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const dados = dadosDigitados();
    if (!dados) return;

    if (dados.senha.length < 6) {
      mostrarErro('A senha precisa ter pelo menos 6 caracteres.');
      return;
    }

    if (definindoSenha) {
      const { data, error } = await cli.auth.updateUser({ password: dados.senha });
      if (error) {
        mostrarErro(traduzir(error.message));
        return;
      }
      definindoSenha = false;
      const sessao = (await cli.auth.getSession()).data.session;
      if (sessao && !iniciou) {
        iniciou = true;
        abrirApp(sessao);
      }
      return;
    }

    const { error } = await cli.auth.signInWithPassword({ email: dados.email, password: dados.senha });
    if (error) {
      mostrarErro(traduzir(error.message));
    }
  });

  // Criar conta com a senha escolhida (primeira vez)
  botaoCriar.addEventListener('click', async () => {
    const dados = dadosDigitados();
    if (!dados) return;
    if (dados.senha.length < 6) {
      mostrarErro('A senha precisa ter pelo menos 6 caracteres.');
      return;
    }

    const { data, error } = await cli.auth.signUp({ email: dados.email, password: dados.senha });
    if (error) {
      mostrarErro(traduzir(error.message));
      return;
    }
    if (!data.session) {
      mostrarOk('Conta criada. Agora clique em Entrar com o mesmo e-mail e senha.');
    }
  });

  // Esqueci a senha: manda um link para criar uma senha nova
  botaoEsqueci.addEventListener('click', async () => {
    const email = campoEmail.value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      mostrarErro('Digite o e-mail primeiro.');
      return;
    }
    const { error } = await cli.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + window.location.pathname,
    });
    if (error) {
      mostrarErro(traduzir(error.message));
      return;
    }
    mostrarOk('Enviamos um link para criar a senha. Abra o e-mail e siga o link.');
  });

  botaoSair.addEventListener('click', async () => {
    await cli.auth.signOut();
    window.location.reload();
  });
})();
