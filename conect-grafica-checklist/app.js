/**
 * app.js — interface e acesso a dados do checklist de projeto compartilhado.
 *
 * Organização:
 *   1. Constantes e utilitários gerais (datas, localStorage, validações).
 *   2. Acesso a dados:
 *        - criarApiSupabase(): RPCs security definer do Supabase.
 *        - criarApiDemo(): dados fictícios em memória + localStorage.
 *      As duas APIs têm exatamente os mesmos métodos e o mesmo formato de retorno.
 *   3. Interface (DOM): montagem, renderização, eventos, otimismo e acessibilidade.
 *
 * O bloco de interface só roda quando existe `document`; por isso as fábricas de
 * API podem ser importadas em testes do Node sem precisar de navegador.
 */

import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import {
  calcularProgresso,
  agruparPorGrupo,
  statusPrazo,
  filtrarItens,
  formatarData,
  formatarDataHora,
  descreverEvento,
  hojeEmRecife,
} from './logic.js';

// -----------------------------------------------------------------------------
// 1. Constantes e utilitários
// -----------------------------------------------------------------------------

const CDN_SUPABASE = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';

const CHAVE_AUTOR = 'checklist_autor_v1';
const CHAVE_DEMO = 'checklist_demo_estado_v1';

const COR_PADRAO_1 = '#9C00CA';
const COR_PADRAO_2 = '#E3047B';

const MSG_ACESSO_NEGADO = 'acesso negado';
const INTERVALO_ATUALIZACAO_MS = 20000;
const ATRASO_DEMO_MS = 120;
const LIMITE_OBSERVACAO = 1000;
const LIMITE_TITULO = 200;
const LIMITE_DESCRICAO = 1000;
const LIMITE_GRUPO = 80;
const LIMITE_AUTOR = 60;

// Projeto fictício do modo demonstração. Os tokens são os mesmos do
// exemplo-seed.sql para que os links funcionem nos dois modos.
const DEMO = {
  slug: 'loja-exemplo',
  nome: 'Loja Exemplo',
  clienteNome: 'Cliente Exemplo',
  agenciaNome: 'Rendelab',
  corPrimaria: COR_PADRAO_1,
  corSecundaria: COR_PADRAO_2,
  tokenAdmin: 'f854c2e30fe49352eca244f839a8d88e0089',
  tokenCliente: '30e5c213c2b793be58beaf8e3271b4899e2a',
};

// Fallback em memória para quando o localStorage não está disponível
// (modo privado restrito, file:// em alguns navegadores, testes no Node).
const memoriaStorage = new Map();

function obterLocalStorage() {
  try {
    // Checa window.localStorage (e não o global localStorage) para não acionar
    // o localStorage experimental do Node quando as APIs são testadas por lá.
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch (erro) {
    // Acesso bloqueado (modo privado restrito): usa só a memória.
  }
  return null;
}

function lerStorage(chave) {
  const armazenamento = obterLocalStorage();
  if (armazenamento) {
    try {
      return armazenamento.getItem(chave);
    } catch (erro) {
      // Sem localStorage: cai para a memória.
    }
  }
  return memoriaStorage.has(chave) ? memoriaStorage.get(chave) : null;
}

function gravarStorage(chave, valor) {
  const texto = String(valor);
  memoriaStorage.set(chave, texto);
  const armazenamento = obterLocalStorage();
  if (!armazenamento) return;
  try {
    armazenamento.setItem(chave, texto);
  } catch (erro) {
    // Sem localStorage: a memória continua funcionando dentro desta página.
  }
}

function removerStorage(chave) {
  memoriaStorage.delete(chave);
  const armazenamento = obterLocalStorage();
  if (!armazenamento) return;
  try {
    armazenamento.removeItem(chave);
  } catch (erro) {
    // Ignora falha de armazenamento.
  }
}

function aguardar(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function clonarJson(valor) {
  return JSON.parse(JSON.stringify(valor));
}

function contarCaracteres(texto) {
  return Array.from(String(texto)).length;
}

function compararTexto(a, b) {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

function textoOu(valor, padrao) {
  return typeof valor === 'string' && valor.trim() ? valor.trim() : padrao;
}

function normalizarCor(valor, padrao) {
  if (typeof valor === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(valor.trim())) {
    return valor.trim();
  }
  return padrao;
}

function criarErroAcesso() {
  const erro = new Error(MSG_ACESSO_NEGADO);
  erro.codigo = 'ACESSO_NEGADO';
  return erro;
}

function criarErroValidacao(mensagem) {
  const erro = new Error(mensagem);
  erro.codigo = 'VALIDACAO';
  return erro;
}

function criarErroItemNaoEncontrado() {
  const erro = new Error('item não encontrado');
  erro.codigo = 'ITEM_NAO_ENCONTRADO';
  return erro;
}

function ehAcessoNegado(erro) {
  return Boolean(erro) && (erro.codigo === 'ACESSO_NEGADO' || /acesso negado/i.test(String(erro.message || '')));
}

function dataIsoValida(texto) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(texto || ''));
  if (!m) return false;
  const ano = Number(m[1]);
  const mes = Number(m[2]);
  const dia = Number(m[3]);
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return false;
  const data = new Date(0);
  data.setUTCHours(0, 0, 0, 0);
  data.setUTCFullYear(ano, mes - 1, dia);
  return data.getUTCFullYear() === ano && data.getUTCMonth() === mes - 1 && data.getUTCDate() === dia;
}

function somarDiasIso(iso, dias) {
  const [ano, mes, dia] = String(iso).split('-').map(Number);
  const data = new Date(0);
  data.setUTCHours(0, 0, 0, 0);
  data.setUTCFullYear(ano, mes - 1, dia + dias);
  const a = String(data.getUTCFullYear()).padStart(4, '0');
  const m = String(data.getUTCMonth() + 1).padStart(2, '0');
  const d = String(data.getUTCDate()).padStart(2, '0');
  return `${a}-${m}-${d}`;
}

function gerarUuidDemo() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
    try {
      return globalThis.crypto.randomUUID();
    } catch (erro) {
      // Alguns contextos inseguros bloqueiam randomUUID; cai no fallback abaixo.
    }
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function normalizarAutor(valor) {
  const texto = typeof valor === 'string' ? valor.trim() : '';
  const autor = texto || 'Sem nome';
  if (contarCaracteres(autor) > LIMITE_AUTOR) {
    throw criarErroValidacao('o nome do autor deve ter no máximo 60 caracteres');
  }
  return autor;
}

// -----------------------------------------------------------------------------
// 2. Normalização dos dados vindos de qualquer uma das APIs
// -----------------------------------------------------------------------------

function normalizarItem(bruto) {
  if (!bruto || typeof bruto !== 'object') return null;
  if (bruto.lado !== 'agencia' && bruto.lado !== 'cliente') return null;
  const id = bruto.id === null || bruto.id === undefined ? '' : String(bruto.id);
  if (!id) return null;
  const ordem = Number(bruto.ordem);
  return {
    id,
    lado: bruto.lado,
    grupo: typeof bruto.grupo === 'string' ? bruto.grupo : null,
    titulo: typeof bruto.titulo === 'string' ? bruto.titulo : String(bruto.titulo ?? ''),
    descricao: typeof bruto.descricao === 'string' ? bruto.descricao : null,
    prazo: typeof bruto.prazo === 'string' ? bruto.prazo : null,
    feito: Boolean(bruto.feito),
    feito_em: typeof bruto.feito_em === 'string' ? bruto.feito_em : null,
    feito_por: typeof bruto.feito_por === 'string' ? bruto.feito_por : null,
    observacao: typeof bruto.observacao === 'string' ? bruto.observacao : null,
    ordem: Number.isFinite(ordem) ? ordem : 0,
    criado_em: typeof bruto.criado_em === 'string' ? bruto.criado_em : '',
    atualizado_em: typeof bruto.atualizado_em === 'string' ? bruto.atualizado_em : '',
  };
}

function normalizarEvento(bruto) {
  if (!bruto || typeof bruto !== 'object') return null;
  return {
    id: bruto.id ?? null,
    item_id: bruto.item_id === null || bruto.item_id === undefined ? null : String(bruto.item_id),
    acao: typeof bruto.acao === 'string' ? bruto.acao : '',
    autor: typeof bruto.autor === 'string' ? bruto.autor : '',
    detalhe: typeof bruto.detalhe === 'string' ? bruto.detalhe : null,
    criado_em: typeof bruto.criado_em === 'string' ? bruto.criado_em : '',
  };
}

/**
 * Valida e limpa a resposta de checklist_carregar.
 * Nunca deixa passar tokens nem campos fora da lista permitida.
 */
export function normalizarDados(bruto) {
  let dados = bruto;
  if (typeof dados === 'string') {
    try {
      dados = JSON.parse(dados);
    } catch (erro) {
      throw new Error('Resposta inválida do servidor.');
    }
  }
  if (!dados || typeof dados !== 'object' || Array.isArray(dados)) {
    throw new Error('Resposta inválida do servidor.');
  }
  const papel = dados.papel === 'admin' || dados.papel === 'cliente' ? dados.papel : null;
  if (!papel) throw new Error('Resposta inválida do servidor.');

  const p = dados.projeto && typeof dados.projeto === 'object' ? dados.projeto : {};
  const projeto = {
    slug: textoOu(p.slug, ''),
    nome: textoOu(p.nome, 'Projeto sem nome'),
    cliente_nome: textoOu(p.cliente_nome, 'Cliente'),
    agencia_nome: textoOu(p.agencia_nome, 'Rendelab'),
    cor_primaria: normalizarCor(p.cor_primaria, COR_PADRAO_1),
    cor_secundaria: normalizarCor(p.cor_secundaria, COR_PADRAO_2),
  };

  const itens = Array.isArray(dados.itens)
    ? dados.itens.map(normalizarItem).filter(Boolean)
    : [];
  const eventos = Array.isArray(dados.eventos)
    ? dados.eventos.map(normalizarEvento).filter(Boolean)
    : [];

  return { projeto, papel, itens, eventos };
}

// -----------------------------------------------------------------------------
// 3. API Supabase
// -----------------------------------------------------------------------------

function converterErroSupabase(erro) {
  if (!erro) return new Error('O servidor não conseguiu concluir a operação. Tente novamente.');
  const mensagem = String(
    erro.message || erro.error_description || erro.details || erro.hint || (typeof erro === 'string' ? erro : ''),
  ).trim();

  if (/acesso negado/i.test(mensagem)) return criarErroAcesso();

  if (/item n[ãa]o encontrado/i.test(mensagem)) {
    return criarErroItemNaoEncontrado();
  }

  if (/failed to fetch|fetch failed|networkerror|load failed|network request failed|err_name_not_resolved/i.test(mensagem)
    || (typeof navigator !== 'undefined' && navigator.onLine === false && /fetch/i.test(mensagem))) {
    const e = new Error('Não foi possível conectar ao servidor. Verifique sua internet e tente novamente.');
    e.codigo = 'REDE';
    return e;
  }

  // Mensagens de validação levantadas pelas próprias funções RPC são seguras e úteis.
  if (/^(o |a |lado inválido|prazo inválido|ordem inválida|informe se|dados do item)/i.test(mensagem)
    && contarCaracteres(mensagem) <= 160) {
    const e = new Error(mensagem);
    e.codigo = 'VALIDACAO';
    return e;
  }

  return new Error('O servidor não conseguiu concluir a operação. Tente novamente.');
}

/**
 * Cria a API real. Recebe opcionalmente um cliente já pronto (útil em testes);
 * no navegador usa window.supabase.createClient com as constantes de config.js.
 */
export function criarApiSupabase(cliente) {
  let sb = cliente || null;
  if (!sb) {
    if (!SUPABASE_URL || !SUPABASE_KEY) {
      throw new Error('Supabase não configurado. Preencha SUPABASE_URL e SUPABASE_KEY em config.js.');
    }
    const biblioteca = globalThis.supabase;
    if (!biblioteca || typeof biblioteca.createClient !== 'function') {
      throw new Error('A biblioteca do Supabase ainda não foi carregada.');
    }
    sb = biblioteca.createClient(SUPABASE_URL, SUPABASE_KEY);
  }

  async function chamar(nome, parametros) {
    let resposta;
    try {
      resposta = await sb.rpc(nome, parametros);
    } catch (falha) {
      throw converterErroSupabase(falha);
    }
    if (!resposta || resposta.error) {
      throw converterErroSupabase(resposta ? resposta.error : null);
    }
    return resposta.data;
  }

  return {
    modo: 'supabase',

    async carregar(slug, token) {
      const dados = await chamar('checklist_carregar', { p_slug: slug, p_token: token });
      return normalizarDados(dados);
    },

    async marcar(slug, token, itemId, feito, autor) {
      await chamar('checklist_marcar', {
        p_slug: slug,
        p_token: token,
        p_item: itemId,
        p_feito: feito,
        p_autor: autor,
      });
    },

    async observar(slug, token, itemId, observacao, autor) {
      await chamar('checklist_observar', {
        p_slug: slug,
        p_token: token,
        p_item: itemId,
        p_observacao: observacao,
        p_autor: autor,
      });
    },

    async salvarItem(slug, token, item, autor) {
      return chamar('checklist_salvar_item', {
        p_slug: slug,
        p_token: token,
        p_item: item,
        p_autor: autor,
      });
    },

    async excluirItem(slug, token, itemId, autor) {
      await chamar('checklist_excluir_item', {
        p_slug: slug,
        p_token: token,
        p_item: itemId,
        p_autor: autor,
      });
    },
  };
}

let promessaBibliotecaSupabase = null;

/** Carrega o supabase-js v2 do CDN jsDelivr somente quando o modo Supabase está ativo. */
export function carregarSupabaseJs() {
  if (globalThis.supabase && typeof globalThis.supabase.createClient === 'function') {
    return Promise.resolve(globalThis.supabase);
  }
  if (promessaBibliotecaSupabase) return promessaBibliotecaSupabase;
  if (typeof document === 'undefined') {
    return Promise.reject(new Error('A biblioteca do Supabase só pode ser carregada no navegador.'));
  }

  promessaBibliotecaSupabase = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = CDN_SUPABASE;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.onload = () => {
      if (globalThis.supabase && typeof globalThis.supabase.createClient === 'function') {
        resolve(globalThis.supabase);
      } else {
        promessaBibliotecaSupabase = null;
        reject(new Error('Não foi possível carregar a biblioteca do Supabase.'));
      }
    };
    script.onerror = () => {
      promessaBibliotecaSupabase = null;
      reject(new Error('Não foi possível carregar a biblioteca do Supabase. Verifique sua conexão com a internet e recarregue a página.'));
    };
    document.head.appendChild(script);
  });
  return promessaBibliotecaSupabase;
}

// -----------------------------------------------------------------------------
// 4. API de demonstração (mesma interface, dados em memória + localStorage)
// -----------------------------------------------------------------------------

function criarSeedDemo() {
  const agora = new Date();
  const hoje = hojeEmRecife(agora) || agora.toISOString().slice(0, 10);
  const criadoEm = new Date(agora.getTime() - 20 * 24 * 3600 * 1000).toISOString();
  const diasAtras = (dias) => new Date(agora.getTime() - dias * 24 * 3600 * 1000).toISOString();

  const definicoes = [
    {
      lado: 'agencia', grupo: 'Identidade', ordem: 10,
      titulo: 'Criar logotipo e manual da marca',
      descricao: 'Logo em versão colorida, monocromática e para fundo escuro, com um guia rápido de uso.',
      diasPrazo: -21, feito: true, diasFeito: 9, feitoPor: 'Ana (agência)', observacao: null,
    },
    {
      lado: 'agencia', grupo: 'Identidade', ordem: 20,
      titulo: 'Definir paleta de cores e tipografia',
      descricao: 'Cores principais e secundárias, fonte dos títulos e fonte dos textos da loja.',
      diasPrazo: -14, feito: true, diasFeito: 6, feitoPor: 'Ana (agência)', observacao: null,
    },
    {
      lado: 'agencia', grupo: 'Site', ordem: 30,
      titulo: 'Montar protótipo navegável da loja',
      descricao: 'Telas de início, categoria, produto, carrinho e checkout, nas versões celular e desktop.',
      diasPrazo: -2, feito: true, diasFeito: 1, feitoPor: 'Bruno (agência)', observacao: null,
    },
    {
      lado: 'agencia', grupo: 'Site', ordem: 40,
      titulo: 'Desenvolver a loja virtual',
      descricao: 'Implementação do tema, catálogo, carrinho e checkout integrados à plataforma escolhida.',
      diasPrazo: 12, feito: false, diasFeito: null, feitoPor: null, observacao: null,
    },
    {
      lado: 'agencia', grupo: 'Integrações', ordem: 50,
      titulo: 'Configurar pagamentos e fretes',
      descricao: 'Ativar Pix, cartão e boleto, além das regras de frete por CEP e retirada na loja.',
      diasPrazo: 18, feito: false, diasFeito: null, feitoPor: null, observacao: null,
    },
    {
      lado: 'agencia', grupo: 'Lançamento', ordem: 60,
      titulo: 'Treinar a equipe e publicar a loja',
      descricao: 'Sessão de treinamento com a equipe do cliente e virada da loja para o ar.',
      diasPrazo: 25, feito: false, diasFeito: null, feitoPor: null, observacao: null,
    },
    {
      lado: 'cliente', grupo: 'Identidade', ordem: 10,
      titulo: 'Enviar o logotipo atual, se houver',
      descricao: 'Arquivos em alta resolução ou o vetor original. Se não houver, avise que criamos um novo.',
      diasPrazo: -20, feito: true, diasFeito: 12, feitoPor: 'Marina (cliente)', observacao: null,
    },
    {
      lado: 'cliente', grupo: 'Conteúdo', ordem: 20,
      titulo: 'Enviar fotos dos produtos',
      descricao: 'Fotos nítidas, com boa luz, de preferência em fundo branco. Mínimo de 3 ângulos por produto.',
      diasPrazo: -3, feito: false, diasFeito: null, feitoPor: null,
      observacao: 'Ainda faltam as fotos dos kits de presente.',
    },
    {
      lado: 'cliente', grupo: 'Conteúdo', ordem: 30,
      titulo: 'Enviar textos e descrições dos produtos',
      descricao: 'Nome, descrição, materiais, cuidados e diferenciais de cada item do catálogo.',
      diasPrazo: 0, feito: false, diasFeito: null, feitoPor: null, observacao: null,
    },
    {
      lado: 'cliente', grupo: 'Conteúdo', ordem: 40,
      titulo: 'Enviar lista de produtos, preços e variações',
      descricao: 'Planilha com SKU, preço, estoque inicial, tamanhos, cores e pesos para o frete.',
      diasPrazo: -1, feito: false, diasFeito: null, feitoPor: null, observacao: null,
    },
    {
      lado: 'cliente', grupo: 'Aprovações', ordem: 50,
      titulo: 'Aprovar a identidade visual',
      descricao: 'Revisar o logotipo e o manual da marca e dar o retorno em um único lugar.',
      diasPrazo: 6, feito: false, diasFeito: null, feitoPor: null, observacao: null,
    },
    {
      lado: 'cliente', grupo: 'Aprovações', ordem: 60,
      titulo: 'Aprovar o protótipo da loja',
      descricao: 'Validar as telas e o fluxo de compra antes do início do desenvolvimento.',
      diasPrazo: 9, feito: false, diasFeito: null, feitoPor: null, observacao: null,
    },
  ];

  const itens = [];
  const idsPorTitulo = new Map();
  for (const definicao of definicoes) {
    const id = gerarUuidDemo();
    const feitoEm = definicao.feito ? diasAtras(definicao.diasFeito) : null;
    itens.push({
      id,
      lado: definicao.lado,
      grupo: definicao.grupo,
      titulo: definicao.titulo,
      descricao: definicao.descricao,
      prazo: somarDiasIso(hoje, definicao.diasPrazo),
      feito: Boolean(definicao.feito),
      feito_em: feitoEm,
      feito_por: definicao.feito ? definicao.feitoPor : null,
      observacao: definicao.observacao || null,
      ordem: definicao.ordem,
      criado_em: criadoEm,
      atualizado_em: feitoEm || criadoEm,
    });
    idsPorTitulo.set(definicao.titulo, id);
  }

  const eventosDef = [
    ['Criar logotipo e manual da marca', 'criado', 'Ana (agência)', 15],
    ['Definir paleta de cores e tipografia', 'criado', 'Ana (agência)', 15],
    ['Montar protótipo navegável da loja', 'criado', 'Bruno (agência)', 15],
    ['Desenvolver a loja virtual', 'criado', 'Bruno (agência)', 15],
    ['Configurar pagamentos e fretes', 'criado', 'Ana (agência)', 15],
    ['Treinar a equipe e publicar a loja', 'criado', 'Ana (agência)', 15],
    ['Enviar o logotipo atual, se houver', 'criado', 'Marina (cliente)', 14],
    ['Enviar fotos dos produtos', 'criado', 'Marina (cliente)', 14],
    ['Enviar textos e descrições dos produtos', 'criado', 'Marina (cliente)', 14],
    ['Enviar lista de produtos, preços e variações', 'criado', 'Marina (cliente)', 14],
    ['Aprovar a identidade visual', 'criado', 'Marina (cliente)', 14],
    ['Aprovar o protótipo da loja', 'criado', 'Marina (cliente)', 14],
    ['Enviar o logotipo atual, se houver', 'marcado', 'Marina (cliente)', 12],
    ['Criar logotipo e manual da marca', 'marcado', 'Ana (agência)', 9],
    ['Definir paleta de cores e tipografia', 'marcado', 'Ana (agência)', 6],
    ['Enviar fotos dos produtos', 'observacao', 'Marina (cliente)', 4],
    ['Montar protótipo navegável da loja', 'marcado', 'Bruno (agência)', 1],
  ];

  let proximoEventoId = 1;
  const eventos = eventosDef.map(([titulo, acao, autor, dias]) => ({
    id: proximoEventoId++,
    item_id: idsPorTitulo.get(titulo) || null,
    acao,
    autor,
    detalhe: titulo,
    criado_em: diasAtras(dias),
  }));

  return { versao: 1, itens, eventos, proximoEventoId };
}

function estadoDemoValido(estado) {
  return Boolean(estado)
    && typeof estado === 'object'
    && estado.versao === 1
    && Array.isArray(estado.itens)
    && Array.isArray(estado.eventos)
    && Number.isFinite(estado.proximoEventoId);
}

function lerEstadoDemo() {
  const bruto = lerStorage(CHAVE_DEMO);
  if (bruto) {
    try {
      const estado = JSON.parse(bruto);
      if (estadoDemoValido(estado)) return estado;
    } catch (erro) {
      // Conteúdo corrompido: recria abaixo.
    }
  }
  const novo = criarSeedDemo();
  gravarStorage(CHAVE_DEMO, JSON.stringify(novo));
  return novo;
}

function persistirEstadoDemo(estado) {
  gravarStorage(CHAVE_DEMO, JSON.stringify(estado));
}

function autenticarDemo(slug, token) {
  if (slug !== DEMO.slug) throw criarErroAcesso();
  if (token === DEMO.tokenAdmin) return 'admin';
  if (token === DEMO.tokenCliente) return 'cliente';
  throw criarErroAcesso();
}

function acharItemDemo(estado, id) {
  return estado.itens.find((item) => item.id === id) || null;
}

function respostaDemo(estado, papel) {
  const itens = estado.itens
    .slice()
    .sort((a, b) => compararTexto(a.lado, b.lado)
      || (Number(a.ordem) - Number(b.ordem))
      || compararTexto(a.criado_em || '', b.criado_em || '')
      || compararTexto(a.id, b.id))
    .map((item) => ({ ...item }));

  const eventos = estado.eventos
    .slice()
    .sort((a, b) => compararTexto(b.criado_em || '', a.criado_em || '') || (Number(b.id) - Number(a.id)))
    .slice(0, 30)
    .map((evento) => ({ ...evento }));

  return clonarJson({
    projeto: {
      slug: DEMO.slug,
      nome: DEMO.nome,
      cliente_nome: DEMO.clienteNome,
      agencia_nome: DEMO.agenciaNome,
      cor_primaria: DEMO.corPrimaria,
      cor_secundaria: DEMO.corSecundaria,
    },
    papel,
    itens,
    eventos,
  });
}

function registrarEventoDemo(estado, itemId, acao, autor, detalhe) {
  estado.eventos.push({
    id: estado.proximoEventoId++,
    item_id: itemId || null,
    acao,
    autor,
    detalhe,
    criado_em: new Date().toISOString(),
  });
}

function validarItemDemo(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    throw criarErroValidacao('dados do item inválidos');
  }
  const lado = typeof item.lado === 'string' ? item.lado.trim() : '';
  if (lado !== 'agencia' && lado !== 'cliente') {
    throw criarErroValidacao('lado inválido (use agencia ou cliente)');
  }
  const grupo = typeof item.grupo === 'string' ? item.grupo.trim() : '';
  if (contarCaracteres(grupo) > LIMITE_GRUPO) {
    throw criarErroValidacao('o grupo deve ter no máximo 80 caracteres');
  }
  const titulo = typeof item.titulo === 'string' ? item.titulo.trim() : '';
  if (!titulo) throw criarErroValidacao('o título é obrigatório');
  if (contarCaracteres(titulo) > LIMITE_TITULO) {
    throw criarErroValidacao('o título deve ter no máximo 200 caracteres');
  }
  const descricao = typeof item.descricao === 'string' ? item.descricao.trim() : '';
  if (contarCaracteres(descricao) > LIMITE_DESCRICAO) {
    throw criarErroValidacao('a descrição deve ter no máximo 1000 caracteres');
  }
  const prazo = typeof item.prazo === 'string' ? item.prazo.trim() : '';
  if (prazo && !dataIsoValida(prazo)) {
    throw criarErroValidacao('prazo inválido (use o formato AAAA-MM-DD)');
  }

  let ordem = 0;
  const ordemBruta = item.ordem;
  if (ordemBruta !== null && ordemBruta !== undefined && ordemBruta !== '') {
    ordem = Number(ordemBruta);
    if (!Number.isInteger(ordem) || ordem < -2147483648 || ordem > 2147483647) {
      throw criarErroValidacao('ordem inválida (use um número inteiro)');
    }
  }

  let id = null;
  if (item.id !== null && item.id !== undefined && item.id !== '') {
    if (typeof item.id !== 'string') throw criarErroValidacao('item inválido');
    id = item.id.trim();
  }

  return {
    id,
    lado,
    grupo: grupo || null,
    titulo,
    descricao: descricao || null,
    prazo: prazo || null,
    ordem,
  };
}

/**
 * Cria a API de demonstração. Mesmos métodos da API Supabase.
 * O estado fica em localStorage (com fallback em memória) e é relido a cada
 * operação para que duas abas do mesmo navegador enxerguem as mesmas mudanças.
 */
export function criarApiDemo() {
  return {
    modo: 'demo',

    async carregar(slug, token) {
      await aguardar(ATRASO_DEMO_MS);
      const papel = autenticarDemo(slug, token);
      return normalizarDados(respostaDemo(lerEstadoDemo(), papel));
    },

    async marcar(slug, token, itemId, feito, autor) {
      await aguardar(ATRASO_DEMO_MS);
      autenticarDemo(slug, token);
      if (typeof feito !== 'boolean') throw criarErroValidacao('informe se o item foi marcado como feito');
      const autorOk = normalizarAutor(autor);
      const estado = lerEstadoDemo();
      const item = acharItemDemo(estado, itemId);
      if (!item) throw criarErroItemNaoEncontrado();
      item.feito = feito;
      item.feito_em = feito ? new Date().toISOString() : null;
      item.feito_por = feito ? autorOk : null;
      item.atualizado_em = new Date().toISOString();
      registrarEventoDemo(estado, item.id, feito ? 'marcado' : 'desmarcado', autorOk, item.titulo);
      persistirEstadoDemo(estado);
    },

    async observar(slug, token, itemId, observacao, autor) {
      await aguardar(ATRASO_DEMO_MS);
      autenticarDemo(slug, token);
      const autorOk = normalizarAutor(autor);
      const observacaoOk = typeof observacao === 'string' ? observacao.trim() : '';
      if (contarCaracteres(observacaoOk) > LIMITE_OBSERVACAO) {
        throw criarErroValidacao('a observação deve ter no máximo 1000 caracteres');
      }
      const estado = lerEstadoDemo();
      const item = acharItemDemo(estado, itemId);
      if (!item) throw criarErroItemNaoEncontrado();
      item.observacao = observacaoOk || null;
      item.atualizado_em = new Date().toISOString();
      registrarEventoDemo(estado, item.id, 'observacao', autorOk, item.titulo);
      persistirEstadoDemo(estado);
    },

    async salvarItem(slug, token, item, autor) {
      await aguardar(ATRASO_DEMO_MS);
      if (autenticarDemo(slug, token) !== 'admin') throw criarErroAcesso();
      const autorOk = normalizarAutor(autor);
      const dados = validarItemDemo(item);
      const estado = lerEstadoDemo();
      const agora = new Date().toISOString();

      if (!dados.id) {
        const id = gerarUuidDemo();
        estado.itens.push({
          id,
          lado: dados.lado,
          grupo: dados.grupo,
          titulo: dados.titulo,
          descricao: dados.descricao,
          prazo: dados.prazo,
          feito: false,
          feito_em: null,
          feito_por: null,
          observacao: null,
          ordem: dados.ordem,
          criado_em: agora,
          atualizado_em: agora,
        });
        registrarEventoDemo(estado, id, 'criado', autorOk, dados.titulo);
        persistirEstadoDemo(estado);
        return id;
      }

      const existente = acharItemDemo(estado, dados.id);
      if (!existente) throw criarErroItemNaoEncontrado();
      existente.lado = dados.lado;
      existente.grupo = dados.grupo;
      existente.titulo = dados.titulo;
      existente.descricao = dados.descricao;
      existente.prazo = dados.prazo;
      existente.ordem = dados.ordem;
      existente.atualizado_em = agora;
      registrarEventoDemo(estado, existente.id, 'editado', autorOk, dados.titulo);
      persistirEstadoDemo(estado);
      return existente.id;
    },

    async excluirItem(slug, token, itemId, autor) {
      await aguardar(ATRASO_DEMO_MS);
      if (autenticarDemo(slug, token) !== 'admin') throw criarErroAcesso();
      const autorOk = normalizarAutor(autor);
      const estado = lerEstadoDemo();
      const indice = estado.itens.findIndex((item) => item.id === itemId);
      if (indice === -1) throw criarErroItemNaoEncontrado();
      const [removido] = estado.itens.splice(indice, 1);
      // Eventos antigos do item continuam existindo; o vínculo fica nulo, como no banco.
      for (const evento of estado.eventos) {
        if (evento.item_id === itemId) evento.item_id = null;
      }
      registrarEventoDemo(estado, null, 'excluido', autorOk, removido.titulo);
      persistirEstadoDemo(estado);
    },

    /** Extra do modo demo: restaura os 12 itens originais neste navegador. */
    async reiniciarDemo() {
      await aguardar(ATRASO_DEMO_MS);
      removerStorage(CHAVE_DEMO);
      const novo = criarSeedDemo();
      persistirEstadoDemo(novo);
      return novo;
    },
  };
}

// =============================================================================
// 5. INTERFACE (só executa no navegador)
// =============================================================================

const estado = {
  api: null,
  modoDemo: false,
  slug: null,
  token: null,
  projeto: null,
  papel: null,
  itens: [],
  eventos: [],
  autor: '',
  filtro: 'todos',
  abaAtiva: 'agencia',
  comentarioAbertoId: null,
  comentarioSalvandoId: null,
  rascunhos: Object.create(null),
  pendentes: new Map(),
  historicoAberto: false,
  timer: null,
  atualizando: false,
  ativo: false,
  visualMontado: false,
  impressaoDados: '',
  itemEmEdicao: null,
  salvandoItem: false,
  nomePrimeiroAcesso: false,
};

const DOM = {
  dialogoNome: null,
  formNome: null,
  campoNome: null,
  erroNome: null,
  cancelarNome: null,
  fecharNome: null,
  salvarNome: null,
  dialogoItem: null,
  formItem: null,
  camposItem: {},
  erroItem: null,
  salvarItem: null,
  cancelarItem: null,
  fecharItem: null,
  dialogoConfirmar: null,
  confirmarTitulo: null,
  confirmarMensagem: null,
  confirmarOk: null,
  confirmarCancelar: null,
};

let resolverConfirmacao = null;
let eventosEstaticosLigados = false;

function porId(id) {
  return document.getElementById(id);
}

function criar(tag, atributos, ...filhos) {
  const no = document.createElement(tag);
  if (atributos) {
    for (const [chave, valor] of Object.entries(atributos)) {
      if (valor === null || valor === undefined || valor === false) continue;
      if (chave === 'className') {
        no.className = valor;
      } else if (chave === 'text') {
        no.textContent = String(valor);
      } else if (chave === 'dataset') {
        for (const [k, v] of Object.entries(valor)) {
          if (v !== null && v !== undefined) no.dataset[k] = String(v);
        }
      } else if (valor === true) {
        no.setAttribute(chave, '');
      } else {
        no.setAttribute(chave, String(valor));
      }
    }
  }
  for (const filho of filhos.flat(Infinity)) {
    if (filho === null || filho === undefined || filho === false) continue;
    no.append(filho instanceof Node ? filho : document.createTextNode(String(filho)));
  }
  return no;
}

function criarIcone(nome, classeExtra) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', classeExtra ? `icone ${classeExtra}` : 'icone');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `#icone-${nome}`);
  svg.appendChild(use);
  return svg;
}

function nomeAgencia() {
  return (estado.projeto && estado.projeto.agencia_nome) || 'Rendelab';
}

function nomeCliente() {
  return (estado.projeto && estado.projeto.cliente_nome) || 'Cliente';
}

function rotuloLado(lado) {
  return lado === 'cliente'
    ? `O que ${nomeCliente()} entrega`
    : `O que a ${nomeAgencia()} entrega`;
}

function autorAtual() {
  return estado.autor || 'Sem nome';
}

function acharItem(id) {
  return estado.itens.find((item) => item.id === id) || null;
}

function iniciaisDoNome(nome) {
  const partes = String(nome || '').trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return '?';
  if (partes.length === 1) return Array.from(partes[0]).slice(0, 2).join('').toUpperCase();
  const primeira = Array.from(partes[0])[0] || '';
  const ultima = Array.from(partes[partes.length - 1])[0] || '';
  return (primeira + ultima).toUpperCase();
}

function textoProgressoGeral(progresso) {
  if (progresso.total === 0) return 'Nenhuma entrega cadastrada';
  if (progresso.total === 1) return `${progresso.feitos} de 1 entrega concluída`;
  return `${progresso.feitos} de ${progresso.total} entregas concluídas`;
}

function textoProgressoLado(progresso) {
  if (progresso.total === 0) return 'Nenhum item ainda';
  if (progresso.total === 1) return `${progresso.feitos} de 1 item concluído`;
  return `${progresso.feitos} de ${progresso.total} itens concluídos`;
}

function mensagemErro(erro, padrao) {
  if (erro && typeof erro.message === 'string' && erro.message.trim()) return erro.message;
  return padrao;
}

// -----------------------------------------------------------------------------
// 5.1 Avisos (toasts), textos e faixa de demonstração
// -----------------------------------------------------------------------------

function mostrarAviso(mensagem, opcoes) {
  const area = porId('area-avisos');
  if (!area) return;
  const config = typeof opcoes === 'string' ? { tipo: opcoes } : (opcoes || {});
  const tipo = config.tipo === 'erro' || config.tipo === 'sucesso' ? config.tipo : 'info';
  const duracao = config.duracao === undefined ? (tipo === 'erro' ? 10000 : 4500) : config.duracao;

  while (area.children.length >= 3) area.firstElementChild.remove();

  let aviso = null;
  const remover = () => {
    if (aviso && aviso.isConnected) aviso.remove();
  };

  const partes = [
    criarIcone(tipo === 'erro' ? 'alerta' : 'check-circulo'),
    criar('span', { className: 'aviso-texto', text: mensagem }),
  ];

  if (config.acaoRotulo && typeof config.aoAcionar === 'function') {
    const botaoAcao = criar('button', { type: 'button', className: 'aviso-acao', text: config.acaoRotulo });
    botaoAcao.addEventListener('click', () => {
      remover();
      Promise.resolve()
        .then(config.aoAcionar)
        .catch(() => {});
    });
    partes.push(botaoAcao);
  }

  const fechar = criar('button', { type: 'button', className: 'aviso-fechar', 'aria-label': 'Fechar aviso' }, criarIcone('x'));
  fechar.addEventListener('click', remover);
  partes.push(fechar);

  aviso = criar('div', { className: `aviso aviso--${tipo}`, role: tipo === 'erro' ? 'alert' : 'status' }, ...partes);
  area.appendChild(aviso);
  if (duracao > 0) setTimeout(remover, duracao);
}

function mostrarAvisoAtualizacao() {
  const aviso = porId('aviso-atualizacao');
  if (!aviso) return;
  const texto = porId('aviso-atualizacao-texto');
  if (texto) texto.textContent = 'Não foi possível atualizar o checklist. Os dados na tela podem estar desatualizados.';
  aviso.hidden = false;
}

function esconderAvisoAtualizacao() {
  const aviso = porId('aviso-atualizacao');
  if (aviso) aviso.hidden = true;
}

function configurarFaixaDemoInicial(modoDemo) {
  const faixa = porId('faixa-demo');
  if (!faixa) return;
  faixa.hidden = !modoDemo;
  const link = porId('demo-link-papel');
  const botao = porId('demo-reiniciar');
  if (link) link.hidden = true;
  if (botao) botao.hidden = true;
}

function configurarFaixaDemo(papel) {
  if (!estado.modoDemo) {
    const faixa = porId('faixa-demo');
    if (faixa) faixa.hidden = true;
    return;
  }
  const faixa = porId('faixa-demo');
  const link = porId('demo-link-papel');
  const botao = porId('demo-reiniciar');
  if (!faixa || !link || !botao) return;
  faixa.hidden = false;

  if (papel !== 'admin' && papel !== 'cliente') {
    link.hidden = true;
    botao.hidden = true;
    return;
  }

  const proximoPapel = papel === 'admin' ? 'cliente' : 'admin';
  const token = proximoPapel === 'admin' ? DEMO.tokenAdmin : DEMO.tokenCliente;
  try {
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('p', DEMO.slug);
    url.searchParams.set('k', token);
    link.href = url.toString();
  } catch (erro) {
    link.href = `index.html?p=${encodeURIComponent(DEMO.slug)}&k=${encodeURIComponent(token)}`;
  }
  link.textContent = proximoPapel === 'admin' ? 'Ver como agência' : 'Ver como cliente';
  link.hidden = false;
  botao.hidden = false;
}

// -----------------------------------------------------------------------------
// 5.2 Diálogos (nome, item, confirmação)
// -----------------------------------------------------------------------------

function atualizarTravaRolagem() {
  const algumAberto = Array.from(document.querySelectorAll('dialog[open]')).length > 0;
  document.body.classList.toggle('fundo-dialogo-aberto', algumAberto);
}

function fecharTodosOsDialogos() {
  for (const dialogo of document.querySelectorAll('dialog[open]')) {
    try {
      dialogo.close();
    } catch (erro) {
      // Ignora.
    }
  }
  atualizarTravaRolagem();
}

function abrirDialogoNome(opcoes) {
  const config = opcoes || {};
  const primeiroAcesso = !estado.autor || Boolean(config.primeiroAcesso);
  estado.nomePrimeiroAcesso = primeiroAcesso;

  DOM.campoNome.value = estado.autor || '';
  DOM.campoNome.removeAttribute('aria-invalid');
  DOM.erroNome.hidden = true;
  DOM.erroNome.textContent = '';
  DOM.cancelarNome.hidden = primeiroAcesso;
  DOM.fecharNome.hidden = primeiroAcesso;
  DOM.salvarNome.textContent = estado.autor ? 'Salvar nome' : 'Começar';

  if (!DOM.dialogoNome.open) {
    DOM.dialogoNome.showModal();
    atualizarTravaRolagem();
  }
  DOM.campoNome.focus();
  DOM.campoNome.select();
}

function mostrarErroNome(mensagem) {
  DOM.erroNome.textContent = mensagem;
  DOM.erroNome.hidden = false;
  DOM.campoNome.setAttribute('aria-invalid', 'true');
  DOM.campoNome.focus();
}

function salvarNomeDoFormulario(evento) {
  evento.preventDefault();
  const nome = DOM.campoNome.value.trim();
  if (!nome) {
    mostrarErroNome('Digite um nome para continuar.');
    return;
  }
  if (contarCaracteres(nome) > LIMITE_AUTOR) {
    mostrarErroNome('O nome deve ter no máximo 60 caracteres.');
    return;
  }
  const nomeAnterior = estado.autor;
  const eraPrimeiroAcesso = !nomeAnterior;
  estado.autor = nome;
  gravarStorage(CHAVE_AUTOR, nome);
  estado.nomePrimeiroAcesso = false;
  DOM.dialogoNome.close();
  atualizarTravaRolagem();
  renderizarCabecalho();
  if (!eraPrimeiroAcesso && nomeAnterior !== nome) {
    mostrarAviso('Nome atualizado.', 'sucesso');
  }
  if (eraPrimeiroAcesso) {
    const usuario = porId('btn-usuario');
    if (usuario) usuario.focus({ preventScroll: true });
  }
}

function garantirNome() {
  if (estado.autor) return true;
  abrirDialogoNome({ primeiroAcesso: true });
  return false;
}

function preencherDatalistGrupos() {
  const lista = porId('lista-grupos');
  if (!lista) return;
  const vistos = new Set();
  const fragmento = document.createDocumentFragment();
  for (const item of estado.itens) {
    const grupo = typeof item.grupo === 'string' ? item.grupo.trim() : '';
    if (!grupo || vistos.has(grupo)) continue;
    vistos.add(grupo);
    const opcao = document.createElement('option');
    opcao.value = grupo;
    fragmento.appendChild(opcao);
  }
  lista.replaceChildren(fragmento);
}

function proximaOrdem(lado) {
  const ordens = estado.itens
    .filter((item) => item.lado === lado)
    .map((item) => Number(item.ordem) || 0);
  return ordens.length ? Math.max(...ordens) + 1 : 0;
}

function atualizarOpcoesLado() {
  const select = DOM.camposItem.lado;
  if (!select) return;
  const opcoes = select.options;
  if (opcoes.length >= 2) {
    opcoes[0].textContent = `Agência — ${nomeAgencia()}`;
    opcoes[1].textContent = `Cliente — ${nomeCliente()}`;
  }
}

function limparErroItem() {
  DOM.erroItem.hidden = true;
  DOM.erroItem.textContent = '';
  for (const campo of Object.values(DOM.camposItem)) {
    if (campo && campo.removeAttribute) campo.removeAttribute('aria-invalid');
  }
}

function mostrarErroItem(mensagem, campo) {
  DOM.erroItem.textContent = mensagem;
  DOM.erroItem.hidden = false;
  for (const c of Object.values(DOM.camposItem)) {
    if (c && c.removeAttribute) c.removeAttribute('aria-invalid');
  }
  const alvo = campo || DOM.camposItem.titulo;
  if (alvo) {
    alvo.setAttribute('aria-invalid', 'true');
    alvo.focus();
  }
}

function abrirFormularioItem(opcoes) {
  if (!garantirNome()) return;
  const config = opcoes || {};
  const item = config.item || null;
  estado.itemEmEdicao = item ? item.id : null;

  atualizarOpcoesLado();
  preencherDatalistGrupos();
  limparErroItem();

  const ladoInicial = item ? item.lado : (config.lado === 'cliente' ? 'cliente' : 'agencia');
  DOM.camposItem.lado.value = ladoInicial;
  DOM.camposItem.grupo.value = item && item.grupo ? item.grupo : '';
  DOM.camposItem.ordem.value = item ? String(item.ordem ?? 0) : String(proximaOrdem(ladoInicial));
  DOM.camposItem.titulo.value = item ? (item.titulo || '') : '';
  DOM.camposItem.descricao.value = item ? (item.descricao || '') : '';
  DOM.camposItem.prazo.value = item && item.prazo ? item.prazo : '';

  porId('dialogo-item-titulo').textContent = item ? 'Editar item' : 'Adicionar item';
  porId('dialogo-item-subtitulo').textContent = item
    ? 'Atualize os dados da entrega. As marcações e observações são mantidas.'
    : `Novo item em: ${rotuloLado(ladoInicial)}.`;
  DOM.salvarItem.textContent = item ? 'Salvar alterações' : 'Salvar item';

  if (!DOM.dialogoItem.open) {
    DOM.dialogoItem.showModal();
    atualizarTravaRolagem();
  }
  DOM.salvarItem.disabled = false;
  DOM.cancelarItem.disabled = false;
  DOM.fecharItem.disabled = false;
  DOM.camposItem.titulo.focus();
}

function coletarItemDoFormulario() {
  const lado = DOM.camposItem.lado.value === 'cliente' ? 'cliente' : 'agencia';
  const grupo = DOM.camposItem.grupo.value.trim();
  const titulo = DOM.camposItem.titulo.value.trim();
  const descricao = DOM.camposItem.descricao.value.trim();
  const prazo = DOM.camposItem.prazo.value.trim();
  const ordemTexto = DOM.camposItem.ordem.value.trim();

  if (!titulo) {
    const erro = criarErroValidacao('Informe o título do item.');
    erro.campo = 'titulo';
    throw erro;
  }
  if (contarCaracteres(titulo) > LIMITE_TITULO) {
    const erro = criarErroValidacao('O título deve ter no máximo 200 caracteres.');
    erro.campo = 'titulo';
    throw erro;
  }
  if (contarCaracteres(grupo) > LIMITE_GRUPO) {
    const erro = criarErroValidacao('A etapa/grupo deve ter no máximo 80 caracteres.');
    erro.campo = 'grupo';
    throw erro;
  }
  if (contarCaracteres(descricao) > LIMITE_DESCRICAO) {
    const erro = criarErroValidacao('A descrição deve ter no máximo 1000 caracteres.');
    erro.campo = 'descricao';
    throw erro;
  }
  if (prazo && !dataIsoValida(prazo)) {
    const erro = criarErroValidacao('Informe um prazo válido.');
    erro.campo = 'prazo';
    throw erro;
  }

  let ordem = 0;
  if (ordemTexto !== '') {
    ordem = Number(ordemTexto);
    if (!Number.isInteger(ordem) || ordem < -2147483648 || ordem > 2147483647) {
      const erro = criarErroValidacao('A ordem deve ser um número inteiro.');
      erro.campo = 'ordem';
      throw erro;
    }
  }

  const item = {
    lado,
    grupo: grupo || null,
    titulo,
    descricao: descricao || null,
    prazo: prazo || null,
    ordem,
  };
  if (estado.itemEmEdicao) item.id = estado.itemEmEdicao;
  return item;
}

function fecharDialogoItem() {
  if (estado.salvandoItem) return;
  if (DOM.dialogoItem.open) DOM.dialogoItem.close();
}

async function salvarItemDoFormulario(evento) {
  evento.preventDefault();
  if (estado.salvandoItem) return;

  let item;
  try {
    item = coletarItemDoFormulario();
  } catch (erro) {
    mostrarErroItem(erro.message, erro.campo ? DOM.camposItem[erro.campo] : null);
    return;
  }

  estado.salvandoItem = true;
  DOM.salvarItem.disabled = true;
  DOM.cancelarItem.disabled = true;
  DOM.fecharItem.disabled = true;
  const eraEdicao = Boolean(item.id);
  DOM.salvarItem.textContent = 'Salvando…';
  limparErroItem();

  try {
    const idSalvo = await estado.api.salvarItem(estado.slug, estado.token, item, autorAtual());
    const idFinal = item.id || idSalvo;
    if (!idFinal) throw new Error('O servidor não devolveu o identificador do item.');

    const agora = new Date().toISOString();
    if (eraEdicao) {
      const existente = acharItem(idFinal);
      if (existente) {
        Object.assign(existente, {
          lado: item.lado,
          grupo: item.grupo,
          titulo: item.titulo,
          descricao: item.descricao,
          prazo: item.prazo,
          ordem: item.ordem,
          atualizado_em: agora,
        });
      }
    } else {
      estado.itens.push({
        id: idFinal,
        lado: item.lado,
        grupo: item.grupo,
        titulo: item.titulo,
        descricao: item.descricao,
        prazo: item.prazo,
        feito: false,
        feito_em: null,
        feito_por: null,
        observacao: null,
        ordem: item.ordem,
        criado_em: agora,
        atualizado_em: agora,
      });
    }

    // No celular, garante que o lado do item salvo esteja visível (útil ao
    // adicionar para o outro lado ou ao mudar um item de lado).
    estado.abaAtiva = item.lado;
    estado.salvandoItem = false;
    estado.itemEmEdicao = null;
    if (DOM.dialogoItem.open) DOM.dialogoItem.close();
    atualizarTravaRolagem();

    // Mantém o foco no botão que abriu o formulário (ou no botão de adicionar).
    const chaveFoco = eraEdicao ? `editar:${idFinal}` : `adicionar:${item.lado}`;
    estado.impressaoDados = ''; // força o próximo carregamento a refletir o servidor
    renderizarTudo({ preservarFoco: false });
    if (!focarChave(chaveFoco)) {
      if (eraEdicao) focarChave(`comentar:${idFinal}`);
      else focarChave(`check:${idFinal}`);
    }
    mostrarAviso(eraEdicao ? 'Item atualizado.' : 'Item adicionado.', 'sucesso');
    await atualizarSilencioso({ aposMudanca: true });
  } catch (erro) {
    estado.salvandoItem = false;
    DOM.salvarItem.disabled = false;
    DOM.cancelarItem.disabled = false;
    DOM.fecharItem.disabled = false;
    DOM.salvarItem.textContent = eraEdicao ? 'Salvar alterações' : 'Salvar item';

    if (ehAcessoNegado(erro)) {
      if (DOM.dialogoItem.open) DOM.dialogoItem.close();
      mostrarTelaInvalida();
      return;
    }
    if (erro && erro.codigo === 'ITEM_NAO_ENCONTRADO') {
      mostrarErroItem('Este item não existe mais. Feche o formulário e atualize a lista.', DOM.camposItem.titulo);
      return;
    }
    mostrarErroItem(mensagemErro(erro, 'Não foi possível salvar o item. Tente novamente.'), DOM.camposItem.titulo);
  }
}

function confirmarAcao(opcoes) {
  const config = opcoes || {};
  return new Promise((resolve) => {
    if (resolverConfirmacao) {
      const anterior = resolverConfirmacao;
      resolverConfirmacao = null;
      anterior(false);
    }
    resolverConfirmacao = resolve;
    DOM.confirmarTitulo.textContent = config.titulo || 'Confirmar?';
    DOM.confirmarMensagem.textContent = config.mensagem || '';
    DOM.confirmarOk.textContent = config.rotuloConfirmar || 'Confirmar';
    DOM.confirmarOk.className = config.perigo ? 'botao botao--perigo' : 'botao botao--primario';
    if (!DOM.dialogoConfirmar.open) {
      DOM.dialogoConfirmar.showModal();
      atualizarTravaRolagem();
    }
    DOM.confirmarCancelar.focus();
  });
}

function responderConfirmacao(resultado) {
  // Retira o resolver antes de fechar: o evento "close" do diálogo também
  // resolve como false quando ninguém respondeu, e não pode atropelar o "true".
  const resolver = resolverConfirmacao;
  resolverConfirmacao = null;
  if (DOM.dialogoConfirmar.open) DOM.dialogoConfirmar.close();
  atualizarTravaRolagem();
  if (resolver) resolver(resultado);
}

// -----------------------------------------------------------------------------
// 5.3 Montagem e renderização da aplicação
// -----------------------------------------------------------------------------

function mostrarTelaCarregando() {
  pararAtualizacaoAutomatica();
  estado.ativo = false;
  estado.visualMontado = false;
  estado.impressaoDados = '';
  document.body.classList.remove('modo-admin', 'modo-cliente');
  const areaAvisos = porId('area-avisos');
  if (areaAvisos) areaAvisos.replaceChildren();

  const app = porId('app');
  if (!app) return;
  app.setAttribute('aria-busy', 'true');
  app.replaceChildren(
    criar('div', { className: 'tela-estado tela-carregando', role: 'status', 'aria-live': 'polite' },
      criar('span', { className: 'marca-carregando', 'aria-hidden': 'true' }, criarIcone('check')),
      criar('p', { className: 'tela-carregando-titulo', text: 'Carregando checklist…' }),
      criar('p', { className: 'tela-carregando-texto', text: 'Buscando as entregas do projeto.' }),
      criar('span', { className: 'spinner', 'aria-hidden': 'true' }),
    ),
  );
}

function mostrarTelaInvalida() {
  pararAtualizacaoAutomatica();
  fecharTodosOsDialogos();
  estado.ativo = false;
  estado.visualMontado = false;
  estado.api = null;
  estado.impressaoDados = '';
  document.body.classList.remove('modo-admin', 'modo-cliente');
  configurarFaixaDemo(null);
  document.title = 'Link inválido ou expirado · Checklist';
  const areaAvisos = porId('area-avisos');
  if (areaAvisos) areaAvisos.replaceChildren();

  const acoes = [];
  if (estado.modoDemo) {
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    acoes.push(criar('a', { className: 'botao botao--primario', href: url.toString(), text: 'Abrir demonstração' }));
  }

  const app = porId('app');
  if (!app) return;
  app.setAttribute('aria-busy', 'false');
  app.replaceChildren(
    criar('div', { className: 'tela-estado tela-estado--pagina' },
      criar('div', { className: 'tela-estado-cartao' },
        criar('span', { className: 'tela-estado-icone tela-estado-icone--perigo', 'aria-hidden': 'true' }, criarIcone('cadeado')),
        criar('h1', { className: 'tela-estado-titulo', text: 'Link inválido ou expirado' }),
        criar('p', {
          className: 'tela-estado-texto',
          text: 'Confira se o endereço veio completo. Se o problema continuar, peça um novo link para a agência.',
        }),
        acoes.length ? criar('div', { className: 'tela-estado-acoes' }, ...acoes) : null,
      ),
    ),
  );
}

function mostrarTelaErro(mensagem) {
  pararAtualizacaoAutomatica();
  estado.ativo = false;
  estado.visualMontado = false;
  estado.api = null;
  estado.impressaoDados = '';
  document.body.classList.remove('modo-admin', 'modo-cliente');
  configurarFaixaDemo(null);
  document.title = 'Não foi possível carregar · Checklist';
  const areaAvisos = porId('area-avisos');
  if (areaAvisos) areaAvisos.replaceChildren();

  const app = porId('app');
  if (!app) return;
  app.setAttribute('aria-busy', 'false');
  app.replaceChildren(
    criar('div', { className: 'tela-estado tela-estado--pagina' },
      criar('div', { className: 'tela-estado-cartao' },
        criar('span', { className: 'tela-estado-icone tela-estado-icone--perigo', 'aria-hidden': 'true' }, criarIcone('alerta')),
        criar('h1', { className: 'tela-estado-titulo', text: 'Não foi possível carregar o checklist' }),
        criar('p', { className: 'tela-estado-texto', text: mensagem }),
        criar('div', { className: 'tela-estado-acoes' },
          criar('button', { type: 'button', className: 'botao botao--primario', dataset: { acao: 'tentar-novamente' }, text: 'Tentar novamente' }),
        ),
      ),
    ),
  );
}

function aplicarTema() {
  if (!estado.projeto) return;
  document.documentElement.style.setProperty('--cor-1', estado.projeto.cor_primaria);
  document.documentElement.style.setProperty('--cor-2', estado.projeto.cor_secundaria);
  const meta = porId('meta-theme-color');
  if (meta) meta.setAttribute('content', estado.projeto.cor_primaria);
  document.body.classList.toggle('modo-demo', estado.modoDemo);
  document.body.classList.toggle('modo-admin', estado.papel === 'admin');
  document.body.classList.toggle('modo-cliente', estado.papel !== 'admin');
  document.title = `${estado.projeto.nome} · Checklist`;
}

function criarResumoLado(lado) {
  return criar('div', { className: `resumo-lado resumo-lado--${lado}` },
    criar('div', { className: 'resumo-lado-topo' },
      criar('span', { className: 'resumo-lado-nome' },
        criar('span', { className: `resumo-ponto${lado === 'cliente' ? ' resumo-ponto--cliente' : ''}`, 'aria-hidden': 'true' }),
        criar('span', { id: `resumo-${lado}-nome` }),
      ),
      criar('strong', { className: 'resumo-lado-percentual', id: `resumo-${lado}-percentual`, text: '0%' }),
    ),
    criar('div', {
      className: 'barra',
      id: `barra-${lado}`,
      role: 'progressbar',
      'aria-valuemin': '0',
      'aria-valuemax': '100',
      'aria-valuenow': '0',
      'aria-label': `Progresso de ${rotuloLado(lado)}`,
    }, criar('span', { className: 'barra-preenchimento', id: `barra-${lado}-preenchimento` })),
    criar('span', { className: 'resumo-lado-contagem', id: `resumo-${lado}-contagem` }),
  );
}

function criarPainelLado(lado) {
  const nomeIcone = lado === 'agencia' ? 'agencia' : 'cliente';
  const botaoAdicionar = criar('button', {
    type: 'button',
    className: 'botao-adicionar',
    id: `btn-adicionar-${lado}`,
    dataset: { acao: 'adicionar', lado, foco: `adicionar:${lado}` },
    hidden: estado.papel !== 'admin',
  }, criarIcone('mais'), 'Adicionar item');

  return criar('section', {
    className: `lado lado--${lado}`,
    id: `painel-${lado}`,
    role: 'tabpanel',
    'aria-labelledby': `aba-${lado}`,
  },
    criar('div', { className: 'lado-topo' },
      criar('div', { className: 'lado-titulo' },
        criar('span', { className: 'lado-icone', 'aria-hidden': 'true' }, criarIcone(nomeIcone)),
        criar('div', {},
          criar('h2', { id: `titulo-lado-${lado}` }),
          criar('p', { className: 'lado-resumo', id: `resumo-lado-${lado}` }),
        ),
      ),
      botaoAdicionar,
    ),
    criar('div', { className: 'lado-lista', id: `lista-${lado}` }),
  );
}

function criarBotaoFiltro(valor, rotulo) {
  return criar('button', {
    type: 'button',
    className: 'filtro',
    id: `filtro-${valor}`,
    dataset: { acao: 'filtro', filtro: valor, foco: `filtro:${valor}` },
    'aria-pressed': valor === estado.filtro ? 'true' : 'false',
  },
    criar('span', { text: rotulo }),
    criar('span', { className: 'filtro-contagem', id: `filtro-${valor}-contagem`, text: '0' }),
  );
}

function montarVista() {
  const app = porId('app');
  if (!app) return;
  app.setAttribute('aria-busy', 'false');

  const usuario = criar('button', {
    type: 'button',
    className: 'usuario',
    id: 'btn-usuario',
    dataset: { acao: 'usuario' },
    title: 'Trocar nome',
  },
    criar('span', { className: 'usuario-avatar', id: 'usuario-avatar', 'aria-hidden': 'true' }),
    criar('span', { className: 'usuario-texto' },
      criar('span', { className: 'usuario-rotulo', text: 'Você é' }),
      criar('span', { className: 'usuario-nome', id: 'usuario-nome' }),
    ),
    criarIcone('editar'),
  );

  const cabecalho = criar('header', { className: 'cabecalho' },
    criar('div', { className: 'cabecalho-conteudo' },
      criar('div', { className: 'cabecalho-topo' },
        criar('span', { className: 'marca', 'aria-hidden': 'true' }, criarIcone('check-circulo')),
        usuario,
      ),
      criar('div', { className: 'cabecalho-titulo' },
        criar('h1', { id: 'titulo-projeto' }),
        criar('p', { className: 'relacao', id: 'relacao-projeto' }),
      ),
      criarIcone('check-circulo', 'cabecalho-enfeite'),
    ),
    criar('div', { className: 'resumo', role: 'group', 'aria-label': 'Progresso do projeto' },
      criar('div', { className: 'resumo-geral' },
        criar('span', { className: 'resumo-rotulo', text: 'Progresso geral' }),
        criar('div', { className: 'resumo-geral-topo' },
          criar('strong', { className: 'resumo-percentual', id: 'resumo-percentual', text: '0%' }),
          criar('span', { className: 'resumo-contagem', id: 'resumo-contagem' }),
        ),
        criar('div', {
          className: 'barra',
          id: 'barra-geral',
          role: 'progressbar',
          'aria-valuemin': '0',
          'aria-valuemax': '100',
          'aria-valuenow': '0',
          'aria-label': 'Progresso geral do projeto',
        }, criar('span', { className: 'barra-preenchimento', id: 'barra-geral-preenchimento' })),
      ),
      criar('div', { className: 'resumo-lados' },
        criarResumoLado('agencia'),
        criarResumoLado('cliente'),
      ),
    ),
  );

  const abas = criar('div', { className: 'abas', role: 'tablist', 'aria-label': 'Escolha o lado do checklist' },
    criar('button', {
      type: 'button', className: 'aba', role: 'tab', id: 'aba-agencia',
      'aria-controls': 'painel-agencia', 'aria-selected': 'true',
      dataset: { acao: 'aba', lado: 'agencia' },
    },
      criar('span', { className: 'aba-rotulo', id: 'aba-agencia-rotulo' }),
      criar('span', { className: 'aba-contagem', id: 'aba-agencia-contagem' }),
    ),
    criar('button', {
      type: 'button', className: 'aba', role: 'tab', id: 'aba-cliente',
      'aria-controls': 'painel-cliente', 'aria-selected': 'false', tabindex: '-1',
      dataset: { acao: 'aba', lado: 'cliente' },
    },
      criar('span', { className: 'aba-rotulo', id: 'aba-cliente-rotulo' }),
      criar('span', { className: 'aba-contagem', id: 'aba-cliente-contagem' }),
    ),
  );

  const filtros = criar('div', { className: 'filtros', role: 'group', 'aria-label': 'Filtrar itens' },
    criarBotaoFiltro('todos', 'Todos'),
    criarBotaoFiltro('pendentes', 'Pendentes'),
    criarBotaoFiltro('feitos', 'Feitos'),
  );

  const botaoAtualizar = criar('button', {
    type: 'button', className: 'botao-atualizar', id: 'btn-atualizar',
    dataset: { acao: 'atualizar' }, 'aria-label': 'Atualizar agora', title: 'Atualizar agora',
  },
    criarIcone('atualizar'),
    criar('span', { className: 'botao-atualizar-texto', text: 'Atualizar' }),
  );

  const barraControles = criar('div', { className: 'barra-controles' }, abas, filtros, botaoAtualizar);

  const avisoAtualizacao = criar('div', { className: 'aviso-atualizacao', id: 'aviso-atualizacao', role: 'status', hidden: true },
    criarIcone('alerta'),
    criar('span', { className: 'aviso-atualizacao-texto', id: 'aviso-atualizacao-texto' }),
    criar('button', { type: 'button', className: 'aviso-atualizacao-botao', dataset: { acao: 'atualizar' }, text: 'Tentar agora' }),
  );

  const colunas = criar('div', { className: 'colunas' },
    criarPainelLado('agencia'),
    criarPainelLado('cliente'),
  );

  const historico = criar('details', { className: 'historico', id: 'historico' },
    criar('summary', { dataset: { foco: 'historico-summary' } },
      criar('span', { className: 'historico-resumo-icone', 'aria-hidden': 'true' }, criarIcone('historico')),
      criar('span', { className: 'historico-titulo', text: 'Histórico de atividades' }),
      criar('span', { className: 'historico-contagem', id: 'historico-contagem' }),
      criarIcone('seta', 'historico-seta'),
    ),
    criar('div', { className: 'historico-corpo', id: 'historico-corpo' }),
  );
  historico.open = Boolean(estado.historicoAberto);

  const conteudo = criar('div', { className: 'conteudo', id: 'conteudo-principal' },
    barraControles,
    avisoAtualizacao,
    colunas,
    historico,
    criar('footer', { className: 'rodape', id: 'rodape' }),
  );

  app.replaceChildren(cabecalho, conteudo);
}

function renderizarCabecalho() {
  if (!estado.projeto) return;
  const projeto = estado.projeto;

  const titulo = porId('titulo-projeto');
  if (titulo) titulo.textContent = projeto.nome;

  const relacao = porId('relacao-projeto');
  if (relacao) {
    relacao.replaceChildren(
      criar('span', { className: 'relacao-nome', text: projeto.agencia_nome }),
      criar('span', { className: 'relacao-x', 'aria-hidden': 'true', text: '×' }),
      criar('span', { className: 'relacao-nome', text: projeto.cliente_nome }),
    );
    relacao.setAttribute('aria-label', `Agência ${projeto.agencia_nome} e cliente ${projeto.cliente_nome}`);
  }

  // Usuário
  const nome = estado.autor || 'Definir nome';
  const nomeEl = porId('usuario-nome');
  if (nomeEl) nomeEl.textContent = nome;
  const avatar = porId('usuario-avatar');
  if (avatar) avatar.textContent = iniciaisDoNome(estado.autor);
  const usuario = porId('btn-usuario');
  if (usuario) {
    usuario.setAttribute('aria-label', estado.autor
      ? `Trocar nome. Nome atual: ${estado.autor}`
      : 'Definir seu nome');
  }

  // Progresso geral
  const geral = calcularProgresso(estado.itens);
  const percentual = porId('resumo-percentual');
  if (percentual) percentual.textContent = `${geral.percentual}%`;
  const contagem = porId('resumo-contagem');
  if (contagem) contagem.textContent = textoProgressoGeral(geral);
  const barraGeral = porId('barra-geral');
  if (barraGeral) {
    barraGeral.setAttribute('aria-valuenow', String(geral.percentual));
    barraGeral.setAttribute('aria-valuetext', `${geral.percentual}% — ${textoProgressoGeral(geral)}`);
  }
  const preenchimentoGeral = porId('barra-geral-preenchimento');
  if (preenchimentoGeral) preenchimentoGeral.style.width = `${geral.percentual}%`;

  // Progresso de cada lado
  for (const lado of ['agencia', 'cliente']) {
    const progresso = calcularProgresso(estado.itens, lado);
    const nomeLado = lado === 'agencia' ? projeto.agencia_nome : projeto.cliente_nome;
    const nomeLadoEl = porId(`resumo-${lado}-nome`);
    if (nomeLadoEl) nomeLadoEl.textContent = nomeLado;
    const percentualLado = porId(`resumo-${lado}-percentual`);
    if (percentualLado) percentualLado.textContent = `${progresso.percentual}%`;
    const barraLado = porId(`barra-${lado}`);
    if (barraLado) {
      barraLado.setAttribute('aria-valuenow', String(progresso.percentual));
      barraLado.setAttribute('aria-valuetext', `${progresso.percentual}% — ${textoProgressoLado(progresso)}`);
      barraLado.setAttribute('aria-label', `Progresso de ${rotuloLado(lado)}`);
    }
    const preenchimentoLado = porId(`barra-${lado}-preenchimento`);
    if (preenchimentoLado) preenchimentoLado.style.width = `${progresso.percentual}%`;
    const contagemLado = porId(`resumo-${lado}-contagem`);
    if (contagemLado) contagemLado.textContent = textoProgressoLado(progresso);
  }
}

function renderizarAbas() {
  for (const lado of ['agencia', 'cliente']) {
    const progresso = calcularProgresso(estado.itens, lado);
    const rotulo = rotuloLado(lado);
    const rotuloEl = porId(`aba-${lado}-rotulo`);
    if (rotuloEl) rotuloEl.textContent = rotulo;
    const contagemEl = porId(`aba-${lado}-contagem`);
    if (contagemEl) contagemEl.textContent = `${progresso.feitos} de ${progresso.total}`;
    const aba = porId(`aba-${lado}`);
    if (aba) {
      aba.setAttribute('aria-label', `${rotulo}: ${textoProgressoLado(progresso)}`);
    }
    const painel = porId(`painel-${lado}`);
    if (painel) painel.setAttribute('aria-label', rotulo);
  }
  atualizarVisibilidadeAbas();
}

function atualizarVisibilidadeAbas() {
  if (!estado.visualMontado) return;
  const desktop = typeof window.matchMedia === 'function' && window.matchMedia('(min-width: 900px)').matches;
  for (const lado of ['agencia', 'cliente']) {
    const painel = porId(`painel-${lado}`);
    const aba = porId(`aba-${lado}`);
    if (!painel || !aba) continue;
    const ativa = estado.abaAtiva === lado;
    aba.setAttribute('aria-selected', ativa ? 'true' : 'false');
    aba.tabIndex = ativa ? 0 : -1;
    painel.hidden = !desktop && !ativa;
  }
}

function renderizarFiltros() {
  const contagens = {
    todos: estado.itens.length,
    pendentes: estado.itens.filter((item) => !item.feito).length,
    feitos: estado.itens.filter((item) => Boolean(item.feito)).length,
  };
  for (const valor of ['todos', 'pendentes', 'feitos']) {
    const botao = porId(`filtro-${valor}`);
    if (botao) botao.setAttribute('aria-pressed', estado.filtro === valor ? 'true' : 'false');
    const contagem = porId(`filtro-${valor}-contagem`);
    if (contagem) contagem.textContent = String(contagens[valor] ?? 0);
  }
}

function definirAba(lado, opcoes) {
  const config = opcoes || {};
  if (lado !== 'agencia' && lado !== 'cliente') return;
  estado.abaAtiva = lado;
  atualizarVisibilidadeAbas();
  if (config.focar) {
    const aba = porId(`aba-${lado}`);
    if (aba) aba.focus();
  }
}

function textoFeito(item) {
  const por = typeof item.feito_por === 'string' ? item.feito_por.trim() : '';
  const em = formatarDataHora(item.feito_em);
  let texto = 'Feito';
  if (por) texto += ` por ${por}`;
  if (em) texto += ` em ${em}`;
  return texto;
}

function criarCartaoItem(item) {
  const status = statusPrazo(item, hojeEmRecife());
  const pendente = estado.pendentes.has(item.id);
  const comentarioAberto = estado.comentarioAbertoId === item.id;

  const input = criar('input', {
    type: 'checkbox',
    className: 'check-input',
    id: `check-${item.id}`,
    dataset: { checkItem: item.id, foco: `check:${item.id}` },
    'aria-label': item.feito ? `Desmarcar "${item.titulo}"` : `Marcar "${item.titulo}" como feito`,
    'aria-disabled': pendente ? 'true' : null,
  });
  input.checked = Boolean(item.feito);

  const checkArea = criar('label', {
    className: 'check-area',
    for: `check-${item.id}`,
    dataset: { pendente: pendente ? 'true' : 'false' },
    title: pendente ? 'Salvando…' : (item.feito ? 'Desmarcar item' : 'Marcar como feito'),
  },
    input,
    criar('span', { className: 'check-visual', 'aria-hidden': 'true' }, criarIcone('check')),
  );

  const selos = [];
  if (!item.feito && status === 'atrasado') {
    selos.push(criar('span', { className: 'selo selo--atrasado' }, criarIcone('alerta'), 'Atrasado'));
  } else if (!item.feito && status === 'hoje') {
    selos.push(criar('span', { className: 'selo selo--hoje' }, criarIcone('relogio'), 'Vence hoje'));
  }

  const corpo = criar('div', { className: 'item-corpo' },
    criar('div', { className: 'item-topo' },
      criar('h3', { className: 'item-titulo', text: item.titulo }),
      selos.length ? criar('div', { className: 'item-selos' }, ...selos) : null,
    ),
  );

  if (item.descricao && item.descricao.trim()) {
    corpo.append(criar('p', { className: 'item-descricao', text: item.descricao }));
  }

  const metas = [];
  const prazoFormatado = formatarData(item.prazo);
  if (prazoFormatado) {
    metas.push(criar('span', { className: 'meta meta--prazo' }, criarIcone('calendario'), `Prazo: ${prazoFormatado}`));
  }
  if (item.feito) {
    metas.push(criar('span', { className: 'meta meta--feito' }, criarIcone('check-circulo'), textoFeito(item)));
  }
  if (metas.length) {
    corpo.append(criar('div', { className: 'item-meta' }, ...metas));
  }

  if (item.observacao && item.observacao.trim()) {
    corpo.append(
      criar('div', { className: 'observacao' },
        criar('span', { className: 'observacao-icone', 'aria-hidden': 'true' }, criarIcone('comentario')),
        criar('div', { className: 'observacao-conteudo' },
          criar('span', { className: 'observacao-rotulo', text: 'Observação' }),
          criar('p', { className: 'observacao-texto', text: item.observacao }),
        ),
      ),
    );
  }

  const acoes = [
    criar('button', {
      type: 'button',
      className: 'acao acao--comentar',
      dataset: { acao: 'comentar', itemId: item.id, foco: `comentar:${item.id}` },
      'aria-expanded': comentarioAberto ? 'true' : 'false',
      'aria-controls': `form-comentario-${item.id}`,
    },
      criarIcone('comentario'),
      'Comentar',
    ),
  ];

  if (estado.papel === 'admin') {
    acoes.push(
      criar('button', {
        type: 'button',
        className: 'acao acao--editar',
        dataset: { acao: 'editar', itemId: item.id, foco: `editar:${item.id}` },
      }, criarIcone('editar'), 'Editar'),
      criar('button', {
        type: 'button',
        className: 'acao acao--excluir',
        dataset: { acao: 'excluir', itemId: item.id, foco: `excluir:${item.id}` },
      }, criarIcone('excluir'), 'Excluir'),
    );
  }
  corpo.append(criar('div', { className: 'item-acoes' }, ...acoes));

  if (comentarioAberto) {
    const rascunho = Object.prototype.hasOwnProperty.call(estado.rascunhos, item.id)
      ? estado.rascunhos[item.id]
      : (item.observacao || '');
    const textarea = criar('textarea', {
      id: `obs-${item.id}`,
      rows: '3',
      maxlength: String(LIMITE_OBSERVACAO),
      placeholder: 'Ex.: Enviamos as fotos revisadas hoje.',
      dataset: { campoComentario: item.id, foco: `obs:${item.id}` },
    });
    textarea.value = rascunho;

    const botaoSalvar = criar('button', {
      type: 'submit',
      className: 'botao botao--primario botao--pequeno',
      dataset: { salvarComentario: item.id },
      disabled: rascunho.trim().length === 0,
      text: 'Salvar observação',
    });
    const botaoCancelar = criar('button', {
      type: 'button',
      className: 'botao botao--fantasma botao--pequeno',
      dataset: { acao: 'cancelar-comentario', itemId: item.id },
      text: 'Cancelar',
    });

    corpo.append(
      criar('form', { className: 'form-comentario', id: `form-comentario-${item.id}`, dataset: { formComentario: item.id }, novalidate: true },
        criar('label', { for: `obs-${item.id}`, text: 'Sua observação' }),
        textarea,
        criar('p', { className: 'form-erro', dataset: { erroComentario: item.id }, role: 'alert', hidden: true }),
        criar('div', { className: 'form-comentario-rodape' },
          criar('span', { className: 'contador', text: `${rascunho.length}/${LIMITE_OBSERVACAO}` }),
          criar('div', { className: 'form-comentario-acoes' }, botaoCancelar, botaoSalvar),
        ),
      ),
    );
  }

  return criar('article', {
    className: `item${item.feito ? ' item--feito' : ''}`,
    dataset: { itemId: item.id, feito: item.feito ? 'true' : 'false' },
  },
    criar('div', { className: 'item-principal' }, checkArea, corpo),
  );
}

function criarEstadoVazio(lado, tipo) {
  const ehFiltro = tipo === 'filtro-feitos' || tipo === 'filtro-pendentes';
  let titulo = '';
  let texto = '';
  let icone = 'check-circulo';
  let acao = null;

  if (tipo === 'filtro-feitos') {
    icone = 'circulo';
    titulo = 'Nenhum item feito ainda';
    texto = 'Assim que algo for marcado como feito, aparece aqui.';
    acao = criar('button', { type: 'button', className: 'botao botao--fantasma botao--pequeno', dataset: { acao: 'limpar-filtro' }, text: 'Ver todos os itens' });
  } else if (tipo === 'filtro-pendentes') {
    icone = 'check-circulo';
    titulo = 'Tudo em dia por aqui';
    texto = 'Não há itens pendentes neste lado.';
    acao = criar('button', { type: 'button', className: 'botao botao--fantasma botao--pequeno', dataset: { acao: 'limpar-filtro' }, text: 'Ver todos os itens' });
  } else {
    icone = lado === 'agencia' ? 'agencia' : 'cliente';
    titulo = 'Nenhum item por aqui ainda';
    texto = estado.papel === 'admin'
      ? 'Use o botão “+ Adicionar item” para cadastrar a primeira entrega deste lado.'
      : 'Quando a agência adicionar entregas deste lado, elas aparecem aqui.';
  }

  return criar('div', { className: 'vazio' },
    criar('span', { className: 'vazio-icone', 'aria-hidden': 'true' }, criarIcone(icone)),
    criar('p', { className: 'vazio-titulo', text: titulo }),
    criar('p', { className: 'vazio-texto', text: texto }),
    acao,
  );
}

function renderizarPainel(lado) {
  const painel = porId(`painel-${lado}`);
  const lista = porId(`lista-${lado}`);
  if (!painel || !lista) return;

  const progresso = calcularProgresso(estado.itens, lado);
  const rotulo = rotuloLado(lado);
  const titulo = porId(`titulo-lado-${lado}`);
  if (titulo) titulo.textContent = rotulo;
  const resumo = porId(`resumo-lado-${lado}`);
  if (resumo) resumo.textContent = textoProgressoLado(progresso);
  const adicionar = porId(`btn-adicionar-${lado}`);
  if (adicionar) {
    adicionar.hidden = estado.papel !== 'admin';
    adicionar.setAttribute('aria-label', `Adicionar item em: ${rotulo}`);
  }

  const itensLado = estado.itens.filter((item) => item.lado === lado);
  if (itensLado.length === 0) {
    lista.replaceChildren(criarEstadoVazio(lado, 'sem-itens'));
    return;
  }

  const filtrados = filtrarItens(itensLado, estado.filtro);
  if (filtrados.length === 0) {
    lista.replaceChildren(criarEstadoVazio(lado, estado.filtro === 'feitos' ? 'filtro-feitos' : 'filtro-pendentes'));
    return;
  }

  const grupos = agruparPorGrupo(filtrados);
  const fragmento = document.createDocumentFragment();
  grupos.forEach((grupo, indice) => {
    const tituloId = `grupo-${lado}-${indice}`;
    const itensDoGrupo = grupo.itens.map(criarCartaoItem);
    fragmento.appendChild(
      criar('section', { className: 'grupo', 'aria-labelledby': tituloId },
        criar('div', { className: 'grupo-cabecalho' },
          criar('h3', { className: 'grupo-nome', id: tituloId, text: grupo.grupo }),
          criar('span', { className: 'grupo-linha', 'aria-hidden': 'true' }),
          criar('span', { className: 'grupo-contagem', text: String(grupo.itens.length) }),
        ),
        criar('div', { className: 'grupo-itens' }, ...itensDoGrupo),
      ),
    );
  });
  lista.replaceChildren(fragmento);
}

function iconeDoEvento(acao) {
  switch (acao) {
    case 'marcado': return { nome: 'check-circulo', classe: 'evento-icone--marcado' };
    case 'desmarcado': return { nome: 'circulo', classe: '' };
    case 'observacao': return { nome: 'comentario', classe: 'evento-icone--observacao' };
    case 'criado': return { nome: 'mais', classe: '' };
    case 'editado': return { nome: 'editar', classe: '' };
    case 'excluido': return { nome: 'excluir', classe: 'evento-icone--excluido' };
    default: return { nome: 'historico', classe: '' };
  }
}

function renderizarHistorico() {
  const contagem = porId('historico-contagem');
  const corpo = porId('historico-corpo');
  if (!contagem || !corpo) return;

  const total = estado.eventos.length;
  contagem.textContent = total === 0 ? '0 eventos' : total === 1 ? '1 evento' : `${total} eventos`;

  if (total === 0) {
    corpo.replaceChildren(
      criar('p', { className: 'historico-vazio', text: 'Nenhuma atividade registrada ainda. As marcações, os comentários e as alterações de itens aparecem aqui.' }),
    );
    return;
  }

  const itens = estado.eventos.map((evento) => {
    const dadosIcone = iconeDoEvento(evento.acao);
    const dataFormatada = formatarDataHora(evento.criado_em);
    const texto = criar('p', { className: 'evento-texto' },
      criar('span', { text: descreverEvento(evento) }),
    );
    if (dataFormatada) {
      const time = criar('time', { className: 'evento-data', text: dataFormatada });
      if (evento.criado_em) time.setAttribute('datetime', evento.criado_em);
      texto.append(' ', time);
    }
    return criar('li', { className: 'evento' },
      criar('span', { className: `evento-icone${dadosIcone.classe ? ' ' + dadosIcone.classe : ''}`, 'aria-hidden': 'true' }, criarIcone(dadosIcone.nome)),
      texto,
    );
  });

  corpo.replaceChildren(criar('ol', { className: 'historico-lista' }, ...itens));
}

function renderizarRodape() {
  const rodape = porId('rodape');
  if (!rodape) return;
  rodape.replaceChildren(
    document.createTextNode('Checklist feito pela '),
    criar('strong', { text: nomeAgencia() }),
  );
}

function capturarFoco() {
  const ativo = document.activeElement;
  if (!ativo || typeof ativo.closest !== 'function' || !ativo.closest('#app')) return null;
  const chave = ativo.getAttribute('data-foco');
  if (!chave) return null;
  const selecao = typeof ativo.selectionStart === 'number'
    ? { inicio: ativo.selectionStart, fim: ativo.selectionEnd }
    : null;
  return { chave, selecao };
}

function acharPorChaveFoco(chave) {
  const candidatos = document.querySelectorAll('[data-foco]');
  for (const candidato of candidatos) {
    if (candidato.getAttribute('data-foco') === chave) return candidato;
  }
  return null;
}

function restaurarFoco(info) {
  if (!info) return false;
  const alvo = acharPorChaveFoco(info.chave);
  if (!alvo || alvo.disabled) return false;
  alvo.focus({ preventScroll: true });
  if (info.selecao && typeof alvo.setSelectionRange === 'function') {
    try {
      alvo.setSelectionRange(info.selecao.inicio, info.selecao.fim);
    } catch (erro) {
      // Campo pode não suportar seleção (ex.: checkbox).
    }
  }
  return true;
}

function focarChave(chave, opcoes) {
  const config = opcoes || {};
  const alvo = acharPorChaveFoco(chave);
  if (!alvo || alvo.disabled) return false;
  alvo.focus({ preventScroll: true });
  if (config.fim && typeof alvo.setSelectionRange === 'function' && typeof alvo.value === 'string') {
    try {
      alvo.setSelectionRange(alvo.value.length, alvo.value.length);
    } catch (erro) {
      // Ignora campos sem seleção de texto.
    }
  }
  return true;
}

function renderizarTudo(opcoes) {
  if (!estado.visualMontado || !estado.projeto) return;
  const config = opcoes || {};
  const foco = config.preservarFoco === false ? null : capturarFoco();
  renderizarCabecalho();
  renderizarAbas();
  renderizarFiltros();
  renderizarPainel('agencia');
  renderizarPainel('cliente');
  renderizarHistorico();
  renderizarRodape();
  atualizarVisibilidadeAbas();
  if (foco && !restaurarFoco(foco)) {
    // O controle focado sumiu (ex.: item marcado dentro do filtro "Pendentes").
    // Em vez de deixar o foco cair no body, devolve-o ao filtro ativo.
    const filtroAtivo = porId(`filtro-${estado.filtro}`);
    const ativo = document.activeElement;
    if (filtroAtivo && (!ativo || ativo === document.body)) {
      filtroAtivo.focus({ preventScroll: true });
    }
  }
}

// -----------------------------------------------------------------------------
// 5.4 Dados: carga inicial, atualização silenciosa e polling
// -----------------------------------------------------------------------------

function pararAtualizacaoAutomatica() {
  if (estado.timer !== null) {
    clearInterval(estado.timer);
    estado.timer = null;
  }
}

function iniciarAtualizacaoAutomatica() {
  pararAtualizacaoAutomatica();
  estado.timer = setInterval(() => {
    if (!estado.ativo) return;
    if (document.visibilityState === 'hidden') return;
    atualizarSilencioso();
  }, INTERVALO_ATUALIZACAO_MS);
}

function atualizarBotaoAtualizar(carregando) {
  const botao = porId('btn-atualizar');
  if (!botao) return;
  botao.setAttribute('aria-busy', carregando ? 'true' : 'false');
}

function aplicarDados(dados, opcoes) {
  const config = opcoes || {};
  const inicial = Boolean(config.inicial);
  const impressao = JSON.stringify({
    projeto: dados.projeto,
    papel: dados.papel,
    itens: dados.itens,
    eventos: dados.eventos,
  });

  if (!inicial && estado.visualMontado && impressao === estado.impressaoDados) {
    return false;
  }

  estado.projeto = dados.projeto;
  estado.papel = dados.papel;
  estado.itens = dados.itens;
  estado.eventos = dados.eventos;
  estado.impressaoDados = impressao;

  // Descarta rascunhos de itens que deixaram de existir.
  for (const chave of Object.keys(estado.rascunhos)) {
    if (!acharItem(chave)) delete estado.rascunhos[chave];
  }
  if (estado.comentarioAbertoId && !acharItem(estado.comentarioAbertoId)) {
    estado.comentarioAbertoId = null;
  }

  aplicarTema();

  if (!estado.visualMontado) {
    estado.itemEmEdicao = null;
    montarVista();
    estado.visualMontado = true;
    renderizarTudo({ preservarFoco: false });
  } else {
    renderizarTudo();
  }
  return true;
}

async function atualizarSilencioso(opcoes) {
  const config = opcoes || {};
  const manual = Boolean(config.manual);
  if (!estado.api || !estado.ativo || !estado.slug || !estado.token) return false;
  if (estado.atualizando) return false;
  if (estado.pendentes.size > 0) return false;

  estado.atualizando = true;
  if (manual) atualizarBotaoAtualizar(true);
  try {
    const dados = await estado.api.carregar(estado.slug, estado.token);
    if (!estado.ativo) return false;
    aplicarDados(dados, { inicial: false });
    esconderAvisoAtualizacao();
    return true;
  } catch (erro) {
    if (!estado.ativo) return false;
    if (ehAcessoNegado(erro)) {
      mostrarTelaInvalida();
      return false;
    }
    mostrarAvisoAtualizacao();
    if (manual) {
      mostrarAviso(mensagemErro(erro, 'Não foi possível atualizar agora. Tente novamente.'), 'erro');
    }
    return false;
  } finally {
    estado.atualizando = false;
    atualizarBotaoAtualizar(false);
  }
}

async function iniciar() {
  pararAtualizacaoAutomatica();
  fecharTodosOsDialogos();
  estado.ativo = false;
  estado.api = null;
  estado.slug = null;
  estado.token = null;
  estado.pendentes = new Map();
  estado.rascunhos = Object.create(null);
  estado.comentarioAbertoId = null;
  estado.comentarioSalvandoId = null;
  estado.filtro = 'todos';
  estado.abaAtiva = 'agencia';
  estado.atualizando = false;

  const modoDemo = !SUPABASE_URL.trim() || !SUPABASE_KEY.trim();
  estado.modoDemo = modoDemo;
  document.body.classList.toggle('modo-demo', modoDemo);
  configurarFaixaDemoInicial(modoDemo);
  mostrarTelaCarregando();

  const parametros = new URLSearchParams(window.location.search);
  const p = parametros.get('p');
  const k = parametros.get('k');
  const temParametros = Boolean((p !== null && p !== '') || (k !== null && k !== ''));

  let slug;
  let token;
  if (modoDemo) {
    if (!temParametros) {
      slug = DEMO.slug;
      token = DEMO.tokenAdmin;
    } else {
      slug = p;
      token = k;
      if (!slug || !token) {
        mostrarTelaInvalida();
        return;
      }
    }
  } else {
    if (!p || !k) {
      mostrarTelaInvalida();
      return;
    }
    slug = p;
    token = k;
  }

  estado.slug = slug;
  estado.token = token;

  try {
    let api;
    if (modoDemo) {
      api = criarApiDemo();
    } else {
      await carregarSupabaseJs();
      api = criarApiSupabase();
    }
    estado.api = api;
    const dados = await api.carregar(slug, token);
    estado.ativo = true;
    aplicarDados(dados, { inicial: true });
    configurarFaixaDemo(estado.papel);
    iniciarAtualizacaoAutomatica();

    if (!estado.autor) {
      abrirDialogoNome({ primeiroAcesso: true });
    }
  } catch (erro) {
    if (ehAcessoNegado(erro)) {
      mostrarTelaInvalida();
      return;
    }
    mostrarTelaErro(mensagemErro(erro, 'Não foi possível carregar o checklist. Tente novamente.'));
  }
}

// -----------------------------------------------------------------------------
// 5.5 Ações dos itens
// -----------------------------------------------------------------------------

function abrirComentario(id) {
  const item = acharItem(id);
  if (!item || !garantirNome()) return;
  estado.comentarioAbertoId = id;
  if (!Object.prototype.hasOwnProperty.call(estado.rascunhos, id)) {
    estado.rascunhos[id] = item.observacao || '';
  }
  renderizarTudo({ preservarFoco: false });
  focarChave(`obs:${id}`, { fim: true });
}

function fecharComentario(id) {
  if (estado.comentarioSalvandoId === id) return;
  if (estado.comentarioAbertoId !== id) return;
  estado.comentarioAbertoId = null;
  delete estado.rascunhos[id];
  const foco = capturarFoco();
  renderizarTudo({ preservarFoco: false });
  if (!focarChave(`comentar:${id}`)) restaurarFoco(foco);
}

function aoDigitarComentario(textarea) {
  const id = textarea.dataset.campoComentario;
  if (!id) return;
  estado.rascunhos[id] = textarea.value;
  const form = textarea.closest('form');
  if (!form) return;
  const contador = form.querySelector('.contador');
  if (contador) contador.textContent = `${textarea.value.length}/${LIMITE_OBSERVACAO}`;
  const salvar = form.querySelector('button[type="submit"]');
  if (salvar) salvar.disabled = textarea.value.trim().length === 0 || estado.comentarioSalvandoId === id;
  const erro = form.querySelector('[data-erro-comentario]');
  if (erro) {
    erro.hidden = true;
    erro.textContent = '';
  }
}

async function enviarComentario(form) {
  const id = form.dataset.formComentario;
  if (!id || estado.comentarioSalvandoId) return;
  if (!garantirNome()) return;

  const textarea = form.querySelector('[data-campo-comentario]');
  const botaoSalvar = form.querySelector('button[type="submit"]');
  const botaoCancelar = form.querySelector('[data-acao="cancelar-comentario"]');
  const erroEl = form.querySelector('[data-erro-comentario]');
  const valor = textarea ? textarea.value : (estado.rascunhos[id] || '');
  const texto = valor.trim();

  if (!texto) {
    if (erroEl) {
      erroEl.textContent = 'Escreva uma observação antes de salvar.';
      erroEl.hidden = false;
    }
    if (textarea) textarea.focus();
    return;
  }
  if (contarCaracteres(texto) > LIMITE_OBSERVACAO) {
    if (erroEl) {
      erroEl.textContent = 'A observação deve ter no máximo 1000 caracteres.';
      erroEl.hidden = false;
    }
    if (textarea) textarea.focus();
    return;
  }

  estado.comentarioSalvandoId = id;
  if (textarea) textarea.readOnly = true;
  if (botaoSalvar) {
    botaoSalvar.disabled = true;
    botaoSalvar.textContent = 'Salvando…';
  }
  if (botaoCancelar) botaoCancelar.disabled = true;
  if (erroEl) {
    erroEl.hidden = true;
    erroEl.textContent = '';
  }

  try {
    await estado.api.observar(estado.slug, estado.token, id, texto, autorAtual());
    const item = acharItem(id);
    if (item) item.observacao = texto;

    estado.comentarioSalvandoId = null;
    estado.comentarioAbertoId = null;
    delete estado.rascunhos[id];
    estado.impressaoDados = '';
    renderizarTudo({ preservarFoco: false });
    if (!focarChave(`comentar:${id}`)) porId('app')?.focus({ preventScroll: true });
    mostrarAviso('Observação salva.', 'sucesso');
    await atualizarSilencioso({ aposMudanca: true });
  } catch (erro) {
    estado.comentarioSalvandoId = null;
    if (textarea) textarea.readOnly = false;
    if (botaoSalvar) {
      botaoSalvar.disabled = false;
      botaoSalvar.textContent = 'Salvar observação';
    }
    if (botaoCancelar) botaoCancelar.disabled = false;

    if (ehAcessoNegado(erro)) {
      mostrarTelaInvalida();
      return;
    }
    if (erro && erro.codigo === 'ITEM_NAO_ENCONTRADO') {
      mostrarAviso('Este item não existe mais. A lista será atualizada.', 'erro');
      await atualizarSilencioso({ manual: true });
      return;
    }
    if (erroEl) {
      erroEl.textContent = mensagemErro(erro, 'Não foi possível salvar a observação. Tente novamente.');
      erroEl.hidden = false;
    } else {
      mostrarAviso(mensagemErro(erro, 'Não foi possível salvar a observação. Tente novamente.'), 'erro');
    }
  }
}

async function alternarItem(id, novoFeito) {
  const item = acharItem(id);
  if (!item) return;
  if (estado.pendentes.has(id)) return;
  if (!garantirNome()) return;

  const anterior = {
    feito: item.feito,
    feito_em: item.feito_em,
    feito_por: item.feito_por,
  };
  const autor = autorAtual();

  // Atualização otimista: a interface muda antes da resposta do servidor.
  item.feito = novoFeito;
  item.feito_em = novoFeito ? new Date().toISOString() : null;
  item.feito_por = novoFeito ? autor : null;
  estado.pendentes.set(id, { anterior, novoFeito });
  renderizarTudo();

  try {
    await estado.api.marcar(estado.slug, estado.token, id, novoFeito, autor);
    estado.pendentes.delete(id);
    renderizarTudo();
    if (estado.pendentes.size === 0) {
      await atualizarSilencioso({ aposMudanca: true });
    }
  } catch (erro) {
    estado.pendentes.delete(id);
    const atual = acharItem(id);
    if (atual) {
      atual.feito = anterior.feito;
      atual.feito_em = anterior.feito_em;
      atual.feito_por = anterior.feito_por;
    }
    estado.impressaoDados = '';
    renderizarTudo();

    if (ehAcessoNegado(erro)) {
      mostrarTelaInvalida();
      return;
    }
    if (erro && erro.codigo === 'ITEM_NAO_ENCONTRADO') {
      mostrarAviso('Este item não existe mais. A lista será atualizada.', 'erro');
      await atualizarSilencioso({ manual: true });
      return;
    }
    mostrarAviso('Não foi possível salvar a alteração. O item voltou ao estado anterior.', {
      tipo: 'erro',
      acaoRotulo: 'Tentar novamente',
      aoAcionar: () => alternarItem(id, novoFeito),
      duracao: 10000,
    });
  }
}

async function pedirExclusao(id) {
  const item = acharItem(id);
  if (!item || !garantirNome()) return;

  const confirmado = await confirmarAcao({
    titulo: 'Excluir item?',
    mensagem: `O item "${item.titulo}" e a observação dele serão removidos. O histórico de atividades é mantido.`,
    rotuloConfirmar: 'Excluir item',
    perigo: true,
  });
  if (!confirmado) return;

  const lado = item.lado;
  try {
    await estado.api.excluirItem(estado.slug, estado.token, id, autorAtual());
    estado.itens = estado.itens.filter((existente) => existente.id !== id);
    delete estado.rascunhos[id];
    if (estado.comentarioAbertoId === id) estado.comentarioAbertoId = null;
    estado.impressaoDados = '';
    renderizarTudo({ preservarFoco: false });

    const proximo = estado.itens.find((existente) => existente.lado === lado);
    if (!proximo || !focarChave(`check:${proximo.id}`)) {
      if (!focarChave(`adicionar:${lado}`)) {
        const app = porId('app');
        if (app) app.focus({ preventScroll: true });
      }
    }
    mostrarAviso('Item excluído.', 'sucesso');
    await atualizarSilencioso({ aposMudanca: true });
  } catch (erro) {
    if (ehAcessoNegado(erro)) {
      mostrarTelaInvalida();
      return;
    }
    if (erro && erro.codigo === 'ITEM_NAO_ENCONTRADO') {
      mostrarAviso('Este item não existe mais. A lista será atualizada.', 'erro');
      await atualizarSilencioso({ manual: true });
      return;
    }
    mostrarAviso(mensagemErro(erro, 'Não foi possível excluir o item. Tente novamente.'), 'erro');
  }
}

async function reiniciarDemonstracao() {
  if (!estado.modoDemo || !estado.api || typeof estado.api.reiniciarDemo !== 'function') return;
  const confirmado = await confirmarAcao({
    titulo: 'Reiniciar demonstração?',
    mensagem: 'Isso apaga as alterações feitas neste navegador e restaura os 12 itens originais do projeto de exemplo.',
    rotuloConfirmar: 'Reiniciar dados',
    perigo: true,
  });
  if (!confirmado) return;

  try {
    await estado.api.reiniciarDemo();
    await iniciar();
    const app = porId('app');
    if (app) app.focus({ preventScroll: true });
    mostrarAviso('Demonstração reiniciada.', 'sucesso');
  } catch (erro) {
    mostrarAviso(mensagemErro(erro, 'Não foi possível reiniciar a demonstração.'), 'erro');
  }
}

// -----------------------------------------------------------------------------
// 5.6 Eventos (delegação + listeners estáticos)
// -----------------------------------------------------------------------------

function aoClicarNaAplicacao(evento) {
  const alvo = evento.target instanceof Element ? evento.target : null;
  if (!alvo) return;
  const botao = alvo.closest('[data-acao]');
  if (!botao || !botao.closest('#app')) return;

  const acao = botao.dataset.acao;
  const itemId = botao.dataset.itemId || '';
  const lado = botao.dataset.lado || '';

  switch (acao) {
    case 'aba':
      definirAba(lado);
      break;
    case 'filtro':
      if (botao.dataset.filtro && botao.dataset.filtro !== estado.filtro) {
        estado.filtro = botao.dataset.filtro;
        renderizarTudo();
      }
      break;
    case 'limpar-filtro':
      estado.filtro = 'todos';
      renderizarTudo();
      focarChave('filtro:todos');
      break;
    case 'atualizar':
      atualizarSilencioso({ manual: true });
      break;
    case 'tentar-novamente':
      iniciar();
      break;
    case 'usuario':
      abrirDialogoNome({ primeiroAcesso: !estado.autor });
      break;
    case 'adicionar':
      abrirFormularioItem({ lado });
      break;
    case 'comentar':
      if (estado.comentarioAbertoId === itemId) fecharComentario(itemId);
      else abrirComentario(itemId);
      break;
    case 'cancelar-comentario':
      fecharComentario(itemId);
      break;
    case 'editar': {
      const item = acharItem(itemId);
      if (item) abrirFormularioItem({ item });
      break;
    }
    case 'excluir':
      pedirExclusao(itemId);
      break;
    default:
      break;
  }
}

function aoAlterarNaAplicacao(evento) {
  const alvo = evento.target instanceof Element ? evento.target : null;
  if (!alvo) return;
  const check = alvo.closest('[data-check-item]');
  if (!check) return;
  const id = check.dataset.checkItem;
  if (!id) return;
  const item = acharItem(id);
  if (!item) {
    check.checked = false;
    return;
  }
  if (estado.pendentes.has(id)) {
    // Ainda salvando a alteração anterior: ignora o clique e recompõe o estado visual.
    check.checked = Boolean(item.feito);
    return;
  }
  if (!estado.autor) {
    check.checked = Boolean(item.feito);
    abrirDialogoNome({ primeiroAcesso: true });
    return;
  }
  alternarItem(id, check.checked);
}

function aoDigitarNaAplicacao(evento) {
  const alvo = evento.target instanceof Element ? evento.target : null;
  if (!alvo) return;
  const textarea = alvo.closest('[data-campo-comentario]');
  if (textarea) aoDigitarComentario(textarea);
}

function aoEnviarNaAplicacao(evento) {
  const form = evento.target instanceof Element ? evento.target.closest('[data-form-comentario]') : null;
  if (!form) return;
  evento.preventDefault();
  enviarComentario(form);
}

function aoPressionarTeclaNaAplicacao(evento) {
  const alvo = evento.target instanceof Element ? evento.target : null;
  if (!alvo) return;
  const aba = alvo.closest('[role="tab"]');
  if (!aba || !aba.closest('#app')) return;
  const teclas = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];
  if (!teclas.includes(evento.key)) return;
  evento.preventDefault();
  let proxima = estado.abaAtiva === 'agencia' ? 'cliente' : 'agencia';
  if (evento.key === 'Home') proxima = 'agencia';
  else if (evento.key === 'End') proxima = 'cliente';
  definirAba(proxima, { focar: true });
}

function aoAlternarHistorico(evento) {
  if (evento.target instanceof Element && evento.target.id === 'historico') {
    estado.historicoAberto = Boolean(evento.target.open);
  }
}

function ligarEventosDaAplicacao() {
  const app = porId('app');
  if (!app) return;
  app.addEventListener('click', aoClicarNaAplicacao);
  app.addEventListener('change', aoAlterarNaAplicacao);
  app.addEventListener('input', aoDigitarNaAplicacao);
  app.addEventListener('submit', aoEnviarNaAplicacao);
  app.addEventListener('keydown', aoPressionarTeclaNaAplicacao);
  app.addEventListener('toggle', aoAlternarHistorico, true);
}

function ligarEventosEstaticos() {
  if (eventosEstaticosLigados) return;
  eventosEstaticosLigados = true;

  DOM.dialogoNome = porId('dialogo-nome');
  DOM.formNome = porId('form-nome');
  DOM.campoNome = porId('campo-nome');
  DOM.erroNome = porId('erro-nome');
  DOM.cancelarNome = porId('cancelar-nome');
  DOM.fecharNome = porId('fechar-dialogo-nome');
  DOM.salvarNome = porId('salvar-nome');

  DOM.dialogoItem = porId('dialogo-item');
  DOM.formItem = porId('form-item');
  DOM.camposItem = {
    lado: porId('item-lado'),
    grupo: porId('item-grupo'),
    ordem: porId('item-ordem'),
    titulo: porId('item-titulo'),
    descricao: porId('item-descricao'),
    prazo: porId('item-prazo'),
  };
  DOM.erroItem = porId('item-erro');
  DOM.salvarItem = porId('salvar-item');
  DOM.cancelarItem = porId('cancelar-item');
  DOM.fecharItem = porId('fechar-dialogo-item');

  DOM.dialogoConfirmar = porId('dialogo-confirmar');
  DOM.confirmarTitulo = porId('confirmar-titulo');
  DOM.confirmarMensagem = porId('confirmar-mensagem');
  DOM.confirmarOk = porId('confirmar-ok');
  DOM.confirmarCancelar = porId('confirmar-cancelar');

  // Nome -----------------------------------------------------------------------
  DOM.formNome.addEventListener('submit', salvarNomeDoFormulario);
  DOM.campoNome.addEventListener('input', () => {
    DOM.erroNome.hidden = true;
    DOM.erroNome.textContent = '';
    DOM.campoNome.removeAttribute('aria-invalid');
  });
  DOM.cancelarNome.addEventListener('click', () => {
    if (estado.autor) DOM.dialogoNome.close();
  });
  DOM.fecharNome.addEventListener('click', () => {
    if (estado.autor) DOM.dialogoNome.close();
  });
  DOM.dialogoNome.addEventListener('cancel', (evento) => {
    // Na primeira visita o nome é obrigatório: Esc não fecha o diálogo.
    if (!estado.autor) evento.preventDefault();
  });
  DOM.dialogoNome.addEventListener('close', () => {
    estado.nomePrimeiroAcesso = false;
    atualizarTravaRolagem();
  });

  // Item -----------------------------------------------------------------------
  DOM.formItem.addEventListener('submit', salvarItemDoFormulario);
  DOM.formItem.addEventListener('input', limparErroItem);
  DOM.formItem.addEventListener('change', limparErroItem);
  DOM.cancelarItem.addEventListener('click', fecharDialogoItem);
  DOM.fecharItem.addEventListener('click', fecharDialogoItem);
  DOM.dialogoItem.addEventListener('cancel', (evento) => {
    if (estado.salvandoItem) evento.preventDefault();
  });
  DOM.dialogoItem.addEventListener('close', () => {
    if (!estado.salvandoItem) estado.itemEmEdicao = null;
    atualizarTravaRolagem();
  });

  // Confirmação ----------------------------------------------------------------
  DOM.confirmarCancelar.addEventListener('click', () => responderConfirmacao(false));
  DOM.confirmarOk.addEventListener('click', () => responderConfirmacao(true));
  DOM.dialogoConfirmar.addEventListener('cancel', (evento) => {
    evento.preventDefault();
    responderConfirmacao(false);
  });
  DOM.dialogoConfirmar.addEventListener('close', () => {
    atualizarTravaRolagem();
    if (resolverConfirmacao) {
      const resolver = resolverConfirmacao;
      resolverConfirmacao = null;
      resolver(false);
    }
  });

  // Demonstração ---------------------------------------------------------------
  const reiniciar = porId('demo-reiniciar');
  if (reiniciar) reiniciar.addEventListener('click', reiniciarDemonstracao);

  // Ciclo de vida ---------------------------------------------------------------
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && estado.ativo) {
      atualizarSilencioso();
    }
  });
  window.addEventListener('online', () => {
    if (estado.ativo) atualizarSilencioso();
  });
  window.addEventListener('offline', () => {
    if (estado.ativo) mostrarAviso('Você está sem conexão. As alterações podem não ser salvas até a internet voltar.', {
      tipo: 'erro',
      duracao: 8000,
    });
  });

  if (typeof window.matchMedia === 'function') {
    const consulta = window.matchMedia('(min-width: 900px)');
    const aoMudarTela = () => {
      if (!estado.visualMontado) return;
      if (!consulta.matches) {
        // Ao voltar para o layout de abas, mantém visível o painel que tem o foco.
        const ativo = document.activeElement;
        if (ativo && typeof ativo.closest === 'function') {
          if (ativo.closest('#painel-cliente')) estado.abaAtiva = 'cliente';
          else if (ativo.closest('#painel-agencia')) estado.abaAtiva = 'agencia';
        }
      }
      atualizarVisibilidadeAbas();
    };
    if (typeof consulta.addEventListener === 'function') consulta.addEventListener('change', aoMudarTela);
    else if (typeof consulta.addListener === 'function') consulta.addListener(aoMudarTela);
  }
}

function iniciarApp() {
  estado.autor = (lerStorage(CHAVE_AUTOR) || '').trim().slice(0, LIMITE_AUTOR);
  ligarEventosEstaticos();
  ligarEventosDaAplicacao();
  iniciar();
}

// Auto-início no navegador (no Node, onde não há document, o módulo só exporta as APIs).
if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  if (!globalThis.__checklistAppIniciado) {
    globalThis.__checklistAppIniciado = true;
    iniciarApp();
  }
}
