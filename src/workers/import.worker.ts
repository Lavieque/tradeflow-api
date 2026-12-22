import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { FirebaseService } from '../firebase/firebase.service';
import { BrowserService } from '../browser/browser.service';
import { ExtractorFactory } from '../extractors/factory/extractor.factory';
import { MailService } from '../mail/mail.service';
import { JOB_COST } from '../common/types';
import { withTimeout } from '../common/with-timeout';

const AVISO_PCT = 80;
const EXTRACT_TIMEOUT_MS = 3 * 60_000;
// Rede de segurança para o resto do job (ex: Firestore pendurado). Tem de ser
// maior do que a extracção + arranque e limpeza do browser.
const JOB_TIMEOUT_MS = 8 * 60_000;

@Injectable()
export class ImportWorker {
  private readonly logger = new Logger(ImportWorker.name);
  private processing = false;

  constructor(
    private firebase: FirebaseService,
    private browser: BrowserService,
    private factory: ExtractorFactory,
    private mail: MailService,
  ) {}

  // Verificar fila a cada 3 segundos
  @Cron('*/3 * * * * *')
  async tick() {
    if (this.processing) return;

    // Erros do Firestore (ex: ACCESS_TOKEN_EXPIRED) não podem derrubar o processo
    this.processing = true;
    try {
      const job = await withTimeout(this.firebase.getNextPendingJob(), 30_000, 'ler fila de jobs');
      if (job) {
        await this.browser.ensureReady();
        await withTimeout(this.processJob(job.id), JOB_TIMEOUT_MS, `job ${job.id}`);
      }
    } catch (err: any) {
      this.logger.error(`Worker tick falhou: ${err.message}`);
    } finally {
      this.processing = false;
    }
  }

  private async processJob(jobId: string) {
    const job = await this.firebase.getJob(jobId);
    if (!job || job.status !== 'pending') return;

    const startedAt = Date.now();
    this.logger.log(`Processing job ${jobId} — ${job.url}`);

    await this.firebase.updateJobStatus(jobId, 'processing');

    let page = null;
    let extraccaoTerminou = true;
    try {
      // Verificar se a fonte é suportada
      const extractor = this.factory.getExtractor(job.url);

      // Verificar se o plano da conta permite esta fonte
      const account = await this.firebase.getAccount(job.account_id);
      const plan = await this.firebase.getPlan(account!.plano_id);

      if (plan && !plan.fontes.includes(job.fonte)) {
        throw new Error(
          `A loja "${job.fonte}" não está disponível no plano "${plan.nome}". Faz upgrade para aceder.`,
        );
      }

      // Adquirir página do pool
      page = await this.browser.acquirePage();

      // Injectar cookies guardados para este domínio
      const domain = new URL(job.url).hostname.replace(/^www\./, '');
      const cookieStr = await this.firebase.getSiteCookies(domain);
      if (cookieStr) await this.browser.injectCookies(page, domain, cookieStr);

      // Delay humano antes de começar
      await this.sleep(500 + Math.random() * 1000);

      const proxyUrls = (plan?.requer_proxies && plan?.proxy_urls?.length)
        ? plan.proxy_urls
        : undefined;

      extraccaoTerminou = false;
      const extraccao = extractor.extract(job.url, page, { proxyUrls })
        .finally(() => { extraccaoTerminou = true; });
      const resultado = await withTimeout(extraccao, EXTRACT_TIMEOUT_MS, 'extracção do produto');

      const duracao = Date.now() - startedAt;
      await this.firebase.completeJob(jobId, resultado, duracao);

      // Decrementar créditos
      const custo = JOB_COST[job.tipo];
      const pctAntes = Math.floor(((account!.creditos_usados) / account!.creditos_limite) * 100);
      await this.firebase.decrementCredits(job.account_id, custo);
      const pctDepois = Math.floor(((account!.creditos_usados + custo) / account!.creditos_limite) * 100);
      if (pctAntes < AVISO_PCT && pctDepois >= AVISO_PCT) {
        this.mail.enviarAvisoCreditosBaixos({ nome: account!.nome, email: account!.email, usados: account!.creditos_usados + custo, limite: account!.creditos_limite, pct: pctDepois });
      }

      await this.firebase.createLog({
        account_id: job.account_id,
        store_id: job.store_id,
        job_id: jobId,
        nivel: 'info',
        mensagem: `Job completed in ${duracao}ms — ${resultado.nome}`,
      });

      this.logger.log(`Job ${jobId} done in ${duracao}ms`);

    } catch (error: any) {
      const msg = error?.message ?? 'Unknown error';
      this.logger.error(`Job ${jobId} failed: ${msg}`);

      await this.firebase.failJob(jobId, msg);
      await this.firebase.createLog({
        account_id: job.account_id,
        store_id: job.store_id,
        job_id: jobId,
        nivel: 'error',
        mensagem: msg,
        stack: error?.stack,
      });

    } finally {
      if (page) await this.browser.releasePage(page, !extraccaoTerminou);
    }
  }

  private sleep(ms: number) {
    return new Promise(r => setTimeout(r, ms));
  }
}
