// Formato dos valores em reais: milhar com ponto e centavos com vírgula (ex.: 48.881,81).
// paraCampo: número -> texto para mostrar no campo.
// lerCampo: texto digitado -> número. Vazio devolve null; texto inválido devolve NaN.

window.Formato = (function () {
  function paraCampo(numero) {
    if (numero === undefined || numero === null || numero === '') return '';
    const valor = Number(numero);
    if (!isFinite(valor)) return '';
    return valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function lerCampo(texto) {
    const t = String(texto || '').trim();
    if (t === '') return null;

    let limpo;
    if (t.indexOf(',') !== -1) {
      // Formato brasileiro: 48.881,81
      limpo = t.replace(/\./g, '').replace(',', '.');
    } else if (/\.\d{1,2}$/.test(t)) {
      // Ponto seguido de 1 ou 2 casas: tratado como decimal (48881.81)
      limpo = t;
    } else {
      // Só milhar: 48.881 vira 48881
      limpo = t.replace(/\./g, '');
    }

    if (!/^-?\d+(\.\d+)?$/.test(limpo)) return NaN;
    return Number(limpo);
  }

  return { paraCampo: paraCampo, lerCampo: lerCampo };
})();
