// Tela de entrar: pede o e-mail, envia o link de acesso e, depois de entrar,
// carrega os dados da conta e só então abre os módulos.

(function () {
  // Ordem de carregamento dos módulos (depois que os dados estiverem prontos)
  const MODULOS = ['financas', 'patrimonio', 'simulador', 'tarefas', 'habitos', 'metas', 'painel'];

  const tela = document.getElementById('entrar');
  const formulario = document.getElementById('entrar-form');
  const campoEmail = document.getElementById('entrar-email');
  const erroEl = document.getElementById('entrar-erro');
  const okEl = document.getElementById('entrar-ok');
  const carregandoEl = document.getElementById('entrar-carregando');
  const app = document.getElementById('app');
  const botaoSair = document.getElementById('sair');

  function mostrarErro(mensagem) {
    erroEl.textContent = mensagem;
    erroEl.hidden = false;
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
      script.src = 'js/' + nome + '.js';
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
    if (sessao && !iniciou && (evento === 'INITIAL_SESSION' || evento === 'SIGNED_IN')) {
      iniciou = true;
      abrirApp(sessao);
    }
  });

  formulario.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    erroEl.hidden = true;
    okEl.hidden = true;

    const email = campoEmail.value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      mostrarErro('Digite um e-mail válido.');
      return;
    }

    const { error } = await cli.auth.signInWithOtp({
      email: email,
      options: { emailRedirectTo: window.location.origin + window.location.pathname },
    });
    if (error) {
      mostrarErro('Não consegui enviar o link: ' + error.message);
      return;
    }
    okEl.hidden = false;
  });

  botaoSair.addEventListener('click', async () => {
    await cli.auth.signOut();
    window.location.reload();
  });
})();
