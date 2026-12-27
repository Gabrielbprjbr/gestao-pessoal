// Navegação entre as seções: o endereço (#tarefas, #financas...) decide o que aparece na tela.

const SECOES = ['painel', 'tarefas', 'financas', 'patrimonio', 'simulador', 'metas', 'habitos'];
const SECAO_INICIAL = 'painel';

function mostrarSecao() {
  const pedida = window.location.hash.replace('#', '');
  const secao = SECOES.includes(pedida) ? pedida : SECAO_INICIAL;

  document.querySelectorAll('.section').forEach((el) => {
    el.hidden = el.id !== secao;
  });

  document.querySelectorAll('.nav-link').forEach((link) => {
    link.classList.toggle('ativo', link.dataset.section === secao);
  });
}

window.addEventListener('hashchange', mostrarSecao);
mostrarSecao();
