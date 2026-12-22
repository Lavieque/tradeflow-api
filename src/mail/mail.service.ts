import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import * as tpl from './mail.templates';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: nodemailer.Transporter | null = null;

  constructor(private config: ConfigService) {
    const user = this.config.get('GMAIL_USER');
    const pass = this.config.get('GMAIL_APP_PASSWORD');
    if (user && pass) {
      this.transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user, pass },
      });
    } else {
      this.logger.warn('GMAIL_USER ou GMAIL_APP_PASSWORD não configurados — emails desactivados');
    }
  }

  // Remetente: MAIL_FROM_ADDRESS tem de ser um alias "Enviar como" da conta Gmail,
  // senão o Gmail reescreve o remetente para GMAIL_USER.
  private get fromAddress(): string {
    return this.config.get<string>('MAIL_FROM_ADDRESS') || this.config.get<string>('GMAIL_USER') || '';
  }

  private get from(): string {
    return `"${this.config.get('MAIL_FROM_NAME') || 'TradeFlow'}" <${this.fromAddress}>`;
  }

  private get replyTo(): string {
    return this.config.get('MAIL_REPLY_TO') || this.fromAddress;
  }

  private get base(): tpl.EmailBase {
    return {
      appUrl: this.config.get('APP_URL') || 'https://tradeflow.pt',
      suporte: this.replyTo,
    };
  }

  private async send(to: string, email: tpl.Email, descricao: string) {
    if (!this.transporter) return;
    try {
      await this.transporter.sendMail({
        from: this.from,
        replyTo: this.replyTo,
        to,
        subject: email.subject,
        html: email.html,
      });
      this.logger.log(`${descricao} enviado para ${to}`);
    } catch (err: any) {
      this.logger.error(`Falha ao enviar ${descricao} para ${to}: ${err.message}`);
    }
  }

  async enviarBoasVindas(dados: { nome: string; email: string; plano: string; license_key: string }) {
    await this.send(dados.email, tpl.boasVindas(this.base, dados), 'Boas-vindas');
  }

  async enviarCancelamento(dados: { nome: string; email: string; ate?: Date }) {
    await this.send(dados.email, tpl.cancelamento(this.base, dados), 'Cancelamento');
  }

  async enviarMudancaPlano(dados: { nome: string; email: string; plano: string }) {
    await this.send(dados.email, tpl.mudancaPlano(this.base, dados), `Mudança de plano (${dados.plano})`);
  }

  async enviarConfirmacaoPlano(dados: { nome: string; email: string; plano: string; creditos: number }) {
    await this.send(dados.email, tpl.confirmacaoPlano(this.base, dados), `Confirmação de plano (${dados.plano})`);
  }

  async enviarAvisoCreditosBaixos(dados: { nome: string; email: string; usados: number; limite: number; pct: number }) {
    await this.send(dados.email, tpl.avisoCreditosBaixos(this.base, dados), `Aviso de créditos (${dados.pct}%)`);
  }

  async enviarTrialExpirado(dados: { nome: string; email: string }) {
    await this.send(dados.email, tpl.trialExpirado(this.base, dados), 'Trial expirado');
  }

  async enviarAvisoTrialExpira(dados: { nome: string; email: string; dias: number }) {
    await this.send(dados.email, tpl.avisoTrialExpira(this.base, dados), `Aviso de trial (${dados.dias}d)`);
  }

  async enviarPagamentoFalhou(dados: { nome: string; email: string }) {
    await this.send(dados.email, tpl.pagamentoFalhou(this.base, dados), 'Aviso de pagamento falhado');
  }

  async notificarNovaSubscricao(dados: {
    nome: string;
    email: string;
    plano: string;
    store_url: string;
    license_key: string;
  }) {
    const destino = this.config.get('NOTIFY_EMAIL');
    if (!destino) return;
    const adminUrl = this.config.get('ADMIN_URL') || 'https://admin.tradeflow.pt';
    await this.send(destino, tpl.novaSubscricao({ ...this.base, adminUrl }, dados), `Notificação de subscrição (${dados.email})`);
  }
}
