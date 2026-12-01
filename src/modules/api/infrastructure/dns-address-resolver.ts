import { lookup } from 'node:dns/promises';
import type { AddressResolver } from '../application/webhook-store';

/** How long a name may take to resolve before it counts as not resolving. */
export const RESOLVE_TIMEOUT_MS = 3_000;

/**
 * The system resolver, asked afresh at every save and every send (SC-19): every A and AAAA answer, so the caller judges
 * them all. A name that fails or takes too long resolves to nothing, which the caller refuses.
 */
export class DnsAddressResolver implements AddressResolver {
  constructor(private readonly timeoutMs: number = RESOLVE_TIMEOUT_MS) {}

  async resolve(host: string): Promise<string[]> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<string[]>((resolve) => {
      timer = setTimeout(() => resolve([]), this.timeoutMs);
    });
    try {
      return await Promise.race([lookup(host, { all: true, verbatim: true }).then((answers) => answers.map((a) => a.address)), timeout]);
    } catch (error) {
      // A name that does not resolve is refused by the caller as UNRESOLVED: nothing else to do with the error.
      if (error instanceof Error) return [];
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
}
