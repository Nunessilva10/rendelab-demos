/**
 * logic.js — funções puras do checklist de projeto.
 *
 * Este arquivo não acessa DOM, rede, localStorage nem relógio global de forma
 * imprevisível: tudo que depende da data de hoje é recebido por parâmetro.
 * Ele é um módulo ES (funciona no navegador e no Node 20+ com `node --test`).
 */

const FUSO_PROJETO = 'America/Recife';

// Validamos as datas civis (ano/mês/dia) por conta própria antes de confiar no Intl.
function dataCivilValida(ano, mes, dia) {
  if (!Number.isInteger(ano) || !Number.isInteger(mes) || !Number.isInteger(dia)) return false;
  if (ano < 1 || mes < 1 || mes > 12 || dia < 1 || dia > 31) return false;
  const data = new Date(0);
  data.setUTCHours(0, 0, 0, 0);
  data.setUTCFullYear(ano, mes - 1, dia);
  return (
    data.getUTCFullYear() === ano &&
    data.getUTCMonth() === mes - 1 &&
    data.getUTCDate() === dia
  );
}

function doisDigitos(valor) {
  return String(valor).padStart(2, '0');
}

function partesNoFuso(data, comHora) {
  const formatador = new Intl.DateTimeFormat('pt-BR', {
    timeZone: FUSO_PROJETO,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    ...(comHora ? { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } : {}),
  });
  const mapa = {};
  for (const parte of formatador.formatToParts(data)) {
    if (parte.type !== 'literal') mapa[parte.type] = parte.value;
  }
  // Alguns mecanismos antigos devolvem "24" à meia-noite mesmo com hourCycle h23.
  if (mapa.hour === '24') mapa.hour = '00';
  return mapa;
}

/**
 * Interpreta uma entrada de data/hora sem cair na armadilha do fuso local da máquina.
 *
 * - `AAAA-MM-DD`: data civil (sem horário).
 * - `AAAA-MM-DDTHH:mm[:ss[.fff]]` sem offset: horário "de parede" em America/Recife.
 * - Com `Z` ou offset (`+HH:MM`, `-HHMM`...): instante convertido para America/Recife.
 * - `Date`: instante convertido para America/Recife.
 *
 * Retorna null para entradas vazias ou inválidas.
 */
function interpretarDataHora(entrada) {
  if (entrada instanceof Date) {
    if (Number.isNaN(entrada.getTime())) return null;
    return { tipo: 'instante', data: entrada };
  }

  if (typeof entrada === 'number') {
    if (!Number.isFinite(entrada)) return null;
    const data = new Date(entrada);
    return Number.isNaN(data.getTime()) ? null : { tipo: 'instante', data };
  }

  if (typeof entrada !== 'string') return null;
  const texto = entrada.trim();
  if (!texto) return null;

  const somenteData = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (somenteData) {
    const ano = Number(somenteData[1]);
    const mes = Number(somenteData[2]);
    const dia = Number(somenteData[3]);
    if (!dataCivilValida(ano, mes, dia)) return null;
    return { tipo: 'data', ano, mes, dia };
  }

  // Data e hora sem offset: já estão no horário de Recife (não converter).
  const semOffset = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,9})?)?$/.exec(texto);
  if (semOffset) {
    const ano = Number(semOffset[1]);
    const mes = Number(semOffset[2]);
    const dia = Number(semOffset[3]);
    const hora = Number(semOffset[4]);
    const minuto = Number(semOffset[5]);
    const segundo = semOffset[6] === undefined ? 0 : Number(semOffset[6]);
    if (!dataCivilValida(ano, mes, dia)) return null;
    if (hora > 23 || minuto > 59 || segundo > 59) return null;
    return { tipo: 'local', ano, mes, dia, hora, minuto, segundo };
  }

  // Instantes com fuso explícito precisam começar com uma data civil válida.
  // Sem esta checagem, o Date.parse aceitaria "2026-02-31T10:00:00Z" e laminaria
  // silenciosamente para 03/03/2026.
  const inicioIso = /^(\d{4})-(\d{2})-(\d{2})[T ]/.exec(texto);
  if (!inicioIso || !dataCivilValida(Number(inicioIso[1]), Number(inicioIso[2]), Number(inicioIso[3]))) {
    return null;
  }

  // Trocamos o espaço entre data e hora por "T" para facilitar a vida de
  // mecanismos que só aceitam ISO 8601 estrito.
  const normalizado = texto.replace(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})/, '$1T$2');
  const ms = Date.parse(normalizado);
  if (Number.isNaN(ms)) return null;
  return { tipo: 'instante', data: new Date(ms) };
}

function textoDataCivil(ano, mes, dia) {
  return `${doisDigitos(dia)}/${doisDigitos(mes)}/${String(ano).padStart(4, '0')}`;
}

function formatarInstante(data, comHora) {
  const p = partesNoFuso(data, comHora);
  const dataTexto = `${p.day}/${p.month}/${p.year}`;
  return comHora ? `${dataTexto} às ${p.hour}:${p.minute}` : dataTexto;
}

/**
 * Devolve a data de hoje no fuso America/Recife no formato `AAAA-MM-DD`.
 * Útil para alimentar `statusPrazo` sem depender do fuso do aparelho.
 */
export function hojeEmRecife(data = new Date()) {
  const base = data instanceof Date ? data : new Date(data);
  if (Number.isNaN(base.getTime())) return '';
  const p = partesNoFuso(base, false);
  return `${p.year.padStart(4, '0')}-${p.month}-${p.day}`;
}

/**
 * Progresso de uma lista de itens.
 * @param {Array} itens
 * @param {'agencia'|'cliente'} [lado] quando informado, considera só aquele lado
 * @returns {{total: number, feitos: number, percentual: number}}
 */
export function calcularProgresso(itens, lado) {
  const lista = Array.isArray(itens) ? itens : [];
  const filtrados = lado === undefined || lado === null || lado === ''
    ? lista
    : lista.filter((item) => item && item.lado === lado);
  const total = filtrados.length;
  const feitos = filtrados.filter((item) => item && Boolean(item.feito)).length;
  const percentual = total === 0 ? 0 : Math.max(0, Math.min(100, Math.round((feitos / total) * 100)));
  return { total, feitos, percentual };
}

/**
 * Agrupa itens por `grupo`, mantendo a ordem em que os grupos aparecem e a
 * ordem relativa dos itens dentro de cada grupo. Itens sem grupo (ou com texto
 * em branco) vão para o grupo "Geral".
 * @param {Array} itens
 * @returns {Array<{grupo: string, itens: Array}>}
 */
export function agruparPorGrupo(itens) {
  if (!Array.isArray(itens)) return [];
  const grupos = new Map();
  for (const item of itens) {
    if (!item || typeof item !== 'object') continue;
    const grupoBruto = item.grupo === null || item.grupo === undefined ? '' : String(item.grupo).trim();
    const grupo = grupoBruto || 'Geral';
    if (!grupos.has(grupo)) grupos.set(grupo, []);
    grupos.get(grupo).push(item);
  }
  return Array.from(grupos, ([grupo, lista]) => ({ grupo, itens: lista }));
}

function comoDataIso(valor) {
  const info = interpretarDataHora(valor);
  if (!info) return null;
  if (info.tipo === 'data') {
    return `${String(info.ano).padStart(4, '0')}-${doisDigitos(info.mes)}-${doisDigitos(info.dia)}`;
  }
  if (info.tipo === 'local') {
    return `${String(info.ano).padStart(4, '0')}-${doisDigitos(info.mes)}-${doisDigitos(info.dia)}`;
  }
  const p = partesNoFuso(info.data, false);
  return `${p.year.padStart(4, '0')}-${p.month}-${p.day}`;
}

/**
 * Classifica o prazo de um item em relação a `hoje`.
 * Itens feitos sempre retornam 'feito', mesmo sem prazo ou atrasados.
 * @param {{feito?: boolean, prazo?: string|null}} item
 * @param {string|Date} [hoje] data civil `AAAA-MM-DD` ou instante; padrão: agora em Recife
 * @returns {'feito'|'atrasado'|'hoje'|'no_prazo'|'sem_prazo'}
 */
export function statusPrazo(item, hoje) {
  if (!item || typeof item !== 'object') return 'sem_prazo';
  if (Boolean(item.feito)) return 'feito';
  const prazo = comoDataIso(item.prazo);
  if (!prazo) return 'sem_prazo';
  const dataHoje = comoDataIso(hoje === undefined || hoje === null ? new Date() : hoje);
  if (!dataHoje) return 'sem_prazo';
  if (prazo < dataHoje) return 'atrasado';
  if (prazo === dataHoje) return 'hoje';
  return 'no_prazo';
}

/**
 * Filtra itens pelo estado de conclusão.
 * @param {Array} itens
 * @param {'todos'|'pendentes'|'feitos'} filtro
 * @returns {Array} nova lista (não altera a original)
 */
export function filtrarItens(itens, filtro) {
  if (!Array.isArray(itens)) return [];
  const normalizado = typeof filtro === 'string' ? filtro.trim().toLowerCase() : 'todos';
  if (normalizado === 'pendentes') return itens.filter((item) => item && !item.feito);
  if (normalizado === 'feitos') return itens.filter((item) => item && Boolean(item.feito));
  return itens.slice();
}

/**
 * Formata uma data no padrão brasileiro (`dd/mm/aaaa`) no fuso America/Recife.
 * Strings `AAAA-MM-DD` são tratadas como data civil e não sofrem deslocamento.
 * Entradas vazias ou inválidas retornam string vazia.
 */
export function formatarData(iso) {
  const info = interpretarDataHora(iso);
  if (!info) return '';
  if (info.tipo === 'data') return textoDataCivil(info.ano, info.mes, info.dia);
  if (info.tipo === 'local') return textoDataCivil(info.ano, info.mes, info.dia);
  return formatarInstante(info.data, false);
}

/**
 * Formata data e hora no padrão brasileiro (`dd/mm/aaaa às hh:mm`) no fuso
 * America/Recife. Instantes são convertidos para Recife; horários sem offset
 * são entendidos como já estando em Recife. Data civil vira meia-noite.
 * Entradas vazias ou inválidas retornam string vazia.
 */
export function formatarDataHora(iso) {
  const info = interpretarDataHora(iso);
  if (!info) return '';
  if (info.tipo === 'data') {
    return `${textoDataCivil(info.ano, info.mes, info.dia)} às 00:00`;
  }
  if (info.tipo === 'local') {
    return `${textoDataCivil(info.ano, info.mes, info.dia)} às ${doisDigitos(info.hora)}:${doisDigitos(info.minuto)}`;
  }
  return formatarInstante(info.data, true);
}

/**
 * Escapa os cinco caracteres perigosos para interpolação em HTML.
 * O app usa textContent/DOM, mas a função fica disponível e testada como
 * defesa em profundidade. Valores nulos viram string vazia.
 */
export function escaparHtml(texto) {
  if (texto === null || texto === undefined) return '';
  return String(texto).replace(/[&<>"']/g, (caractere) => {
    switch (caractere) {
      case '&': return '&amp;';
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '"': return '&quot;';
      case "'": return '&#39;';
      default: return caractere;
    }
  });
}

/**
 * Transforma um evento do histórico numa frase legível (sem data/hora).
 * O texto retornado é texto puro: quem exibe deve usar textContent.
 * @param {{acao?: string, autor?: string, detalhe?: string, item_titulo?: string}} evento
 * @returns {string}
 */
export function descreverEvento(evento) {
  if (!evento || typeof evento !== 'object') return '';
  const autor = typeof evento.autor === 'string' && evento.autor.trim()
    ? evento.autor.trim()
    : 'Sem nome';

  let titulo = '';
  if (typeof evento.detalhe === 'string' && evento.detalhe.trim()) {
    titulo = evento.detalhe.trim();
  } else if (typeof evento.item_titulo === 'string' && evento.item_titulo.trim()) {
    titulo = evento.item_titulo.trim();
  }
  const temTitulo = titulo.length > 0;
  const alvo = temTitulo ? `'${titulo}'` : 'um item';

  switch (evento.acao) {
    case 'criado':
      return temTitulo ? `${autor} adicionou ${alvo}` : `${autor} adicionou um item`;
    case 'editado':
      return temTitulo ? `${autor} editou ${alvo}` : `${autor} editou um item`;
    case 'excluido':
      return temTitulo ? `${autor} excluiu ${alvo}` : `${autor} excluiu um item`;
    case 'marcado':
      return temTitulo ? `${autor} marcou ${alvo} como feito` : `${autor} marcou um item como feito`;
    case 'desmarcado':
      return temTitulo ? `${autor} desmarcou ${alvo}` : `${autor} desmarcou um item`;
    case 'observacao':
      return temTitulo ? `${autor} comentou em ${alvo}` : `${autor} comentou em um item`;
    default:
      return temTitulo ? `${autor} atualizou ${alvo}` : `${autor} atualizou o checklist`;
  }
}
