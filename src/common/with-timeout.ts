// Rejeita se a promise não terminar em `ms`. A operação original não é
// cancelada: quem chama tem de descartar o recurso que ela estava a usar.
export function withTimeout<T>(promise: Promise<T>, ms: number, descricao: string): Promise<T> {
  let timer: NodeJS.Timeout;
  const limite = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Timeout após ${ms / 1000}s: ${descricao}`)), ms);
  });
  return Promise.race([promise, limite]).finally(() => clearTimeout(timer));
}
