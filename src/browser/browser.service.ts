import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Browser, BrowserContext, Page } from 'playwright';
import { chromium } from 'playwright-extra';
import { withTimeout } from '../common/with-timeout';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const StealthPlugin = require('puppeteer-extra-plugin-stealth');

chromium.use(StealthPlugin());

// Várias chamadas do Playwright (newPage, clearCookies, close) não têm timeout
// próprio e ficam penduradas para sempre se o browser deixar de responder.
const OP_TIMEOUT_MS = 10_000;
const LAUNCH_TIMEOUT_MS = 90_000;

interface PoolEntry {
  page: Page;
  inUse: boolean;
}

@Injectable()
export class BrowserService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BrowserService.name);
  private browser: Browser;
  private context: BrowserContext;
  private pool: PoolEntry[] = [];
  private precisaReiniciar = false;
  private readonly POOL_SIZE = parseInt(process.env.BROWSER_POOL_SIZE ?? '3');

  constructor(private config: ConfigService) {}

  async onModuleInit() {
    await this.launch();
  }

  async onModuleDestroy() {
    await this.close();
  }

  private async launch() {
    const headless = process.env.BROWSER_HEADLESS !== 'false';
    this.logger.log(`Launching browser (headless=${headless})...`);

    const args = [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
    ];

    // Tentar Chrome real primeiro — fingerprint mais realista, menos detectável
    try {
      this.browser = await chromium.launch({ headless, channel: 'chrome', args });
      this.logger.log(`Using system Chrome (headless=${headless})`);
    } catch {
      this.logger.warn('System Chrome not found, using bundled Chromium');
      this.browser = await chromium.launch({ headless, args });
    }

    // Contexto com stealth — evita detecção de bot
    this.context = await this.browser.newContext({
      userAgent: this.randomUserAgent(),
      viewport: { width: 1366 + Math.floor(Math.random() * 100), height: 768 },
      locale: 'pt-PT',
      timezoneId: 'Africa/Maputo',
      extraHTTPHeaders: {
        'Accept-Language': 'pt-PT,pt;q=0.9,en;q=0.8',
      },
    });

    // Injectar scripts de stealth em cada nova página
    await this.context.addInitScript(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => false });
      Object.defineProperty(navigator, 'plugins', { get: () => [1, 2, 3] });
    });

    // Pré-criar páginas no pool
    for (let i = 0; i < this.POOL_SIZE; i++) {
      const page = await this.context.newPage();
      this.pool.push({ page, inUse: false });
    }

    this.logger.log(`Browser pool ready (${this.POOL_SIZE} pages)`);
  }

  // Garante um browser utilizável; reinicia-o se morreu ou deixou de responder.
  // Só deve ser chamado sem páginas em uso.
  async ensureReady(): Promise<void> {
    if (!this.precisaReiniciar && this.pool.length > 0 && this.browser?.isConnected()) return;

    this.logger.warn('Browser indisponível — a reiniciar');
    this.precisaReiniciar = true;
    const antigo = this.browser;
    this.pool = [];
    if (antigo) {
      await withTimeout(antigo.close(), OP_TIMEOUT_MS, 'fechar browser')
        .catch(err => this.logger.warn(err.message));
    }
    await withTimeout(this.launch(), LAUNCH_TIMEOUT_MS, 'arrancar browser');
    this.precisaReiniciar = false;
  }

  async acquirePage(): Promise<Page> {
    const MAX_WAIT_MS = 30_000;
    const POLL_MS = 200;
    let waited = 0;

    while (waited < MAX_WAIT_MS) {
      const entry = this.pool.find(e => !e.inUse);
      if (entry) {
        entry.inUse = true;
        // Rodar user agent a cada uso
        try {
          await withTimeout(
            entry.page.setExtraHTTPHeaders({ 'User-Agent': this.randomUserAgent() }),
            OP_TIMEOUT_MS,
            'preparar página',
          );
        } catch (err) {
          entry.inUse = false;
          this.precisaReiniciar = true;
          throw err;
        }
        return entry.page;
      }
      await this.sleep(POLL_MS);
      waited += POLL_MS;
    }

    throw new Error('Browser pool exhausted — no page available');
  }

  // descartar: a página ainda pode ter uma extracção a correr (timeout), não reutilizar
  async releasePage(page: Page, descartar = false): Promise<void> {
    const entry = this.pool.find(e => e.page === page);
    if (!entry) return;

    try {
      if (descartar) throw new Error('página descartada');
      // Limpar estado da página para o próximo uso
      await page.goto('about:blank', { timeout: OP_TIMEOUT_MS });
      await withTimeout(page.context().clearCookies(), OP_TIMEOUT_MS, 'limpar cookies');
    } catch {
      // Se a página estiver corrompida, substituir por nova
      try {
        await withTimeout(entry.page.close(), OP_TIMEOUT_MS, 'fechar página');
        entry.page = await withTimeout(this.context.newPage(), OP_TIMEOUT_MS, 'criar página');
        await withTimeout(this.context.clearCookies(), OP_TIMEOUT_MS, 'limpar cookies');
      } catch (err: any) {
        this.logger.error(`Browser não responde: ${err.message}`);
        this.precisaReiniciar = true;
      }
    }

    entry.inUse = false;
  }

  availablePages(): number {
    return this.pool.filter(e => !e.inUse).length;
  }

  async injectCookies(page: Page, domain: string, cookieString: string): Promise<void> {
    try {
      let cookies: any[];
      // Formato JSON completo (vindo da extensão Chrome)
      if (cookieString.trimStart().startsWith('[')) {
        cookies = JSON.parse(cookieString).filter((c: any) => c.name && c.value !== undefined);
      } else {
        // Formato legacy name=value; name2=value2 (vindo do VNC/sidecar)
        cookies = cookieString.split(';').map(pair => {
          const [name, ...rest] = pair.trim().split('=');
          return { name: name.trim(), value: rest.join('=').trim(), domain: `.${domain}`, path: '/' };
        }).filter(c => c.name && c.value);
      }
      if (cookies.length > 0) {
        await withTimeout(page.context().addCookies(cookies), OP_TIMEOUT_MS, 'injectar cookies');
      }
    } catch (err) {
      this.logger.warn(`Failed to inject cookies for ${domain}: ${err}`);
    }
  }

  private async close() {
    for (const entry of this.pool) {
      await entry.page.close().catch(() => {});
    }
    await this.context?.close().catch(() => {});
    await this.browser?.close().catch(() => {});
    this.logger.log('Browser closed');
  }

  private randomUserAgent(): string {
    const agents = [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36',
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
    ];
    return agents[Math.floor(Math.random() * agents.length)];
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(r => setTimeout(r, ms));
  }
}
