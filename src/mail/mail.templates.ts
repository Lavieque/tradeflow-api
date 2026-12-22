// Templates de email do TradeFlow.
// Layout em tabelas + estilos inline para compatibilidade com Gmail/Outlook.
// Cores alinhadas com a landing (src/styles/global.css do tradeflow-landing).

const C = {
  bg: '#08100f',
  surface: '#0d1918',
  surface2: '#122320',
  line: '#1d2f2c',
  accent: '#2dd8c1',
  accentInk: '#04201c',
  text: '#e7f3f0',
  muted: '#93aba6',
  faint: '#7a918c',
  warm: '#f4c26b',
  danger: '#ff9087',
};

const FONT = "'Inter','Segoe UI',Helvetica,Arial,sans-serif";
const FONT_DISPLAY = "'Outfit','Inter','Segoe UI',Helvetica,Arial,sans-serif";
const FONT_MONO = "'JetBrains Mono',Consolas,'Courier New',monospace";

export const LIMITES: Record<string, string> = {
  trial: '20 produtos/mês',
  starter: '800 produtos/mês',
  pro: '2 500 produtos/mês',
  business: '8 000 produtos/mês',
};

export const PRECOS: Record<string, string> = {
  starter: '12 €/mês',
  pro: '29 €/mês',
  business: '89 €/mês',
};

export type Tom = 'default' | 'aviso' | 'erro';

export interface EmailBase {
  appUrl: string;
  suporte: string;
}

export function esc(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const tomCor = (tom: Tom) => (tom === 'aviso' ? C.warm : tom === 'erro' ? C.danger : C.accent);

// ── Blocos reutilizáveis ─────────────────────────────────────────────────────

export const p = (html: string, ultimo = false) =>
  `<p style="margin:0 0 ${ultimo ? 0 : 16}px;font-size:15px;line-height:1.65;color:${C.muted}">${html}</p>`;

export const forte = (t: unknown) => `<strong style="color:${C.text};font-weight:600">${esc(t)}</strong>`;

export const codigo = (t: unknown) =>
  `<code style="font-family:${FONT_MONO};font-size:13px;color:${C.accent};background:${C.surface2};padding:2px 6px;border-radius:4px">${esc(t)}</code>`;

export function tabela(linhas: Array<[string, string, { mono?: boolean; cor?: string }?]>): string {
  const rows = linhas
    .map(([k, v, o], i) => {
      const borda = i < linhas.length - 1 ? `border-bottom:1px solid ${C.line};` : '';
      const estilo = `${o?.mono ? `font-family:${FONT_MONO};font-size:13px;` : 'font-size:14px;'}color:${o?.cor ?? C.text};font-weight:600;`;
      return `<tr>
        <td style="padding:12px 0;${borda}font-size:13px;color:${C.faint};width:140px;vertical-align:top">${esc(k)}</td>
        <td style="padding:12px 0;${borda}${estilo}word-break:break-all">${v}</td>
      </tr>`;
    })
    .join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;border-collapse:collapse">${rows}</table>`;
}

export const bloco = (rotulo: string, valor: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 24px">
    <tr><td bgcolor="${C.bg}" style="background:${C.bg};border:1px solid ${C.line};border-radius:10px;padding:18px 20px">
      <div style="font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:${C.accent};margin:0 0 8px">${esc(rotulo)}</div>
      <div style="font-family:${FONT_MONO};font-size:14px;line-height:1.6;color:${C.text};word-break:break-all">${esc(valor)}</div>
    </td></tr>
  </table>`;

export const nota = (html: string) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 24px">
    <tr><td bgcolor="${C.surface2}" style="background:${C.surface2};border:1px solid ${C.line};border-radius:8px;padding:14px 16px;font-size:13px;line-height:1.7;color:${C.muted}">${html}</td></tr>
  </table>`;

export const botao = (url: string, label: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px">
    <tr><td bgcolor="${C.accent}" style="background:${C.accent};border-radius:10px">
      <a href="${esc(url)}" style="display:inline-block;padding:13px 24px;font-family:${FONT};font-size:14px;font-weight:600;color:${C.accentInk};text-decoration:none">${esc(label)}</a>
    </td></tr>
  </table>`;

// ── Layout base ──────────────────────────────────────────────────────────────

export function layout(
  base: EmailBase,
  o: { titulo: string; subtitulo?: string; tom?: Tom; corpo: string; preheader?: string },
): string {
  const cor = tomCor(o.tom ?? 'default');
  const url = base.appUrl.replace(/\/$/, '');
  const dominio = url.replace(/^https?:\/\//, '');

  return `<!DOCTYPE html>
<html lang="pt-PT">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>${esc(o.titulo)}</title>
</head>
<body style="margin:0;padding:0;background:${C.bg};font-family:${FONT}">
${o.preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.bg}">${esc(o.preheader)}</div>` : ''}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.bg}" style="background:${C.bg}">
  <tr><td align="center" style="padding:32px 16px">
    <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px">
      <tr><td style="padding:0 4px 20px;font-family:${FONT_DISPLAY};font-size:22px;font-weight:700;letter-spacing:-.02em;color:#ffffff">
        Trade<span style="color:${C.accent}">Flow</span>
      </td></tr>
      <tr><td bgcolor="${C.surface}" style="background:${C.surface};border:1px solid ${C.line};border-radius:14px;padding:32px">
        <h1 style="margin:0 0 ${o.subtitulo ? 6 : 20}px;font-family:${FONT_DISPLAY};font-size:22px;line-height:1.25;font-weight:700;letter-spacing:-.01em;color:#ffffff">${esc(o.titulo)}</h1>
        ${o.subtitulo ? `<p style="margin:0 0 20px;font-size:14px;color:${cor}">${esc(o.subtitulo)}</p>` : ''}
        ${o.corpo}
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:28px;border-top:1px solid ${C.line}">
          <tr><td style="padding-top:20px;font-size:13px;line-height:1.7;color:${C.faint}">
            Com os melhores cumprimentos,<br>
            <span style="color:${C.text};font-weight:600">Equipa TradeFlow</span><br>
            <a href="mailto:${esc(base.suporte)}" style="color:${C.accent};text-decoration:none">${esc(base.suporte)}</a>
          </td></tr>
        </table>
      </td></tr>
      <tr><td align="center" style="padding:20px 8px 0;font-size:12px;line-height:1.6;color:${C.faint}">
        <a href="${esc(url)}" style="color:${C.faint};text-decoration:none">${esc(dominio)}</a><br>
        Recebeste este email por teres uma conta TradeFlow.
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
}

// ── Emails ───────────────────────────────────────────────────────────────────

export interface Email {
  subject: string;
  html: string;
}

export function boasVindas(b: EmailBase, d: { nome: string; plano: string; license_key: string }): Email {
  const plano = d.plano.toUpperCase();
  return {
    subject: `A tua license key TradeFlow - Plano ${plano}`,
    html: layout(b, {
      titulo: 'Conta criada com sucesso',
      preheader: 'A tua license key TradeFlow está pronta.',
      corpo:
        p(`Olá ${forte(d.nome)},`) +
        p('A tua conta TradeFlow está ativa. Guarda a license key num local seguro: é necessária para autenticar todos os pedidos à API.') +
        bloco('License key', d.license_key) +
        tabela([
          ['Plano', esc(plano), { cor: C.accent }],
          ['Limite mensal', esc(LIMITES[d.plano] ?? '-')],
        ]) +
        nota(`${forte('Como usar:')} envia o header ${codigo('x-license-key')} em todos os pedidos à API.`) +
        nota(`${forte('Loja desenvolvida pela nossa equipa?')} A integração já está feita. A importação de produtos funciona diretamente no teu painel de administração.`),
    }),
  };
}

export function cancelamento(b: EmailBase, d: { nome: string; ate?: Date }): Email {
  const ate = d.ate
    ? d.ate.toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Lisbon' })
    : null;
  return {
    subject: 'A tua subscrição TradeFlow foi cancelada',
    html: layout(b, {
      titulo: 'Subscrição cancelada',
      preheader: ate ? `Manténs o acesso até ${ate}.` : 'O acesso à API foi suspenso.',
      corpo:
        p(`Olá ${forte(d.nome)},`) +
        (ate
          ? p(`A tua subscrição foi cancelada. Manténs o plano e os créditos que te restam até ${forte(ate)}. A partir dessa data, o acesso à API é suspenso.`)
          : p('A tua subscrição foi cancelada e o acesso à API foi suspenso.')) +
        p(`Se foi engano ou queres reativar, responde a este email ou escolhe um novo plano.`) +
        botao(`${b.appUrl.replace(/\/$/, '')}/#precos`, 'Ver planos'),
    }),
  };
}

export function mudancaPlano(b: EmailBase, d: { nome: string; plano: string }): Email {
  const plano = d.plano.toUpperCase();
  return {
    subject: `Plano atualizado para ${plano} - TradeFlow`,
    html: layout(b, {
      titulo: 'Plano atualizado',
      preheader: `O teu plano é agora ${plano}.`,
      corpo:
        p(`Olá ${forte(d.nome)},`) +
        p('O teu plano foi atualizado com sucesso.') +
        tabela([
          ['Novo plano', esc(plano), { cor: C.accent }],
          ['Limite mensal', esc(LIMITES[d.plano] ?? '-')],
        ]),
    }),
  };
}

export function confirmacaoPlano(b: EmailBase, d: { nome: string; plano: string; creditos: number }): Email {
  const plano = d.plano.toUpperCase();
  return {
    subject: `Subscrição confirmada - Plano ${plano} TradeFlow`,
    html: layout(b, {
      titulo: 'Subscrição confirmada',
      preheader: `Plano ${plano} ativo.`,
      corpo:
        p(`Olá ${forte(d.nome)},`) +
        p('A tua subscrição foi ativada com sucesso.') +
        tabela([
          ['Plano', `${esc(plano)}${PRECOS[d.plano] ? ` - ${esc(PRECOS[d.plano])}` : ''}`, { cor: C.accent }],
          ['Créditos mensais', esc(d.creditos.toLocaleString('pt-PT'))],
        ]),
    }),
  };
}

export function avisoCreditosBaixos(
  b: EmailBase,
  d: { nome: string; usados: number; limite: number; pct: number },
): Email {
  return {
    subject: `Créditos TradeFlow quase esgotados - ${d.pct}% utilizado`,
    html: layout(b, {
      titulo: 'Créditos quase esgotados',
      subtitulo: `${d.pct}% dos créditos deste mês utilizados`,
      tom: 'aviso',
      preheader: `Já utilizaste ${d.pct}% dos créditos.`,
      corpo:
        p(`Olá ${forte(d.nome)},`) +
        p(`Já utilizaste ${forte(`${d.pct}%`)} dos créditos deste mês.`) +
        tabela([
          ['Créditos usados', `${esc(d.usados)} / ${esc(d.limite)}`],
          ['Restantes', esc(+(d.limite - d.usados).toFixed(1)), { cor: C.warm }],
        ]) +
        p('Podes comprar créditos extra ou fazer upgrade do plano.') +
        botao(`${b.appUrl.replace(/\/$/, '')}/#precos`, 'Ver planos'),
    }),
  };
}

export function trialExpirado(b: EmailBase, d: { nome: string }): Email {
  return {
    subject: 'O teu trial TradeFlow expirou',
    html: layout(b, {
      titulo: 'O teu trial terminou',
      preheader: 'O acesso à API foi suspenso.',
      corpo:
        p(`Olá ${forte(d.nome)},`) +
        p('O período de trial terminou e o acesso à API foi suspenso.') +
        p('Para continuar a usar o TradeFlow, escolhe um plano.') +
        botao(`${b.appUrl.replace(/\/$/, '')}/#precos`, 'Escolher plano'),
    }),
  };
}

export function avisoTrialExpira(b: EmailBase, d: { nome: string; dias: number }): Email {
  return {
    subject: `O teu trial TradeFlow termina em ${d.dias} dias`,
    html: layout(b, {
      titulo: 'O teu trial está a terminar',
      subtitulo: `Termina em ${d.dias} dias`,
      tom: 'aviso',
      preheader: `Faltam ${d.dias} dias para o fim do trial.`,
      corpo:
        p(`Olá ${forte(d.nome)},`) +
        p(`O teu trial termina em ${forte(`${d.dias} dias`)}. Depois disso, o acesso à API será suspenso.`) +
        p('Escolhe um plano agora para não perderes o acesso.') +
        botao(`${b.appUrl.replace(/\/$/, '')}/#precos`, 'Escolher plano'),
    }),
  };
}

export function pagamentoFalhou(b: EmailBase, d: { nome: string }): Email {
  return {
    subject: 'Problema com o pagamento da tua subscrição TradeFlow',
    html: layout(b, {
      titulo: 'Não foi possível processar o pagamento',
      subtitulo: 'Ação necessária',
      tom: 'erro',
      preheader: 'Atualiza o método de pagamento para manter o acesso.',
      corpo:
        p(`Olá ${forte(d.nome)},`) +
        p('Não foi possível processar o pagamento da tua subscrição TradeFlow. O Stripe vai tentar novamente nos próximos dias.') +
        p('Se o problema persistir, atualiza o método de pagamento no portal de subscrição antes que o acesso seja suspenso.', true),
    }),
  };
}

// Aviso interno para o administrador
export function novaSubscricao(
  b: EmailBase & { adminUrl: string },
  d: { nome: string; email: string; plano: string; store_url: string; license_key: string },
): Email {
  const plano = d.plano.toUpperCase();
  return {
    subject: `Nova subscrição ${plano} - ${d.nome}`,
    html: layout(b, {
      titulo: 'Nova subscrição recebida',
      preheader: `${d.nome} subscreveu o plano ${plano}.`,
      corpo:
        tabela([
          ['Plano', `${esc(plano)}${PRECOS[d.plano] ? ` - ${esc(PRECOS[d.plano])}` : ''}`, { cor: C.accent }],
          ['Nome', esc(d.nome)],
          ['Email', esc(d.email)],
          ['Loja', esc(d.store_url)],
          ['License key', esc(d.license_key), { mono: true }],
        ]) + botao(b.adminUrl, 'Abrir painel de administração'),
    }),
  };
}
