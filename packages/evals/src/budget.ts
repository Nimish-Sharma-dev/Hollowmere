import type {
  LlmProvider,
  ProviderRequest,
  ProviderResponse,
} from "../../director/src/client.ts";
import type { Pricing } from "../../director/src/cost.ts";
import { costUsd, priceFor } from "../../director/src/cost.ts";
/** Reserve a pessimistic UTF-8 byte/token upper bound BEFORE each request, including retries. */
export class CappedProvider implements LlmProvider {
  readonly name = "capped-eval";
  calls = 0;
  reservedUsd = 0;
  actualUsd = 0;
  private provider: LlmProvider;
  private pricing: Pricing;
  private maxUsd: number;
  private maxCalls: number;
  constructor(
    provider: LlmProvider,
    pricing: Pricing,
    maxUsd: number,
    maxCalls = 24,
  ) {
    this.provider = provider;
    this.pricing = pricing;
    this.maxUsd = maxUsd;
    this.maxCalls = maxCalls;
    if (
      !Number.isFinite(maxUsd) ||
      maxUsd <= 0 ||
      maxUsd > 1 ||
      maxCalls < 1 ||
      maxCalls > 100
    )
      throw new Error("Eval budget must be >0 and <= $1; calls 1..100");
  }
  async call(req: ProviderRequest): Promise<ProviderResponse> {
    const price = priceFor(req.model, this.pricing);
    const inputUpper =
      Buffer.byteLength(req.system + req.prompt, "utf8") + 4096;
    const reserve =
      (inputUpper * Math.max(price.inPerM, price.cachedPerM) +
        req.maxTokens * price.outPerM) /
      1e6;
    if (this.calls >= this.maxCalls || this.reservedUsd + reserve > this.maxUsd)
      throw new Error("Eval budget exhausted");
    this.calls++;
    this.reservedUsd += reserve;
    const result = await this.provider.call(req);
    this.actualUsd += costUsd(result.usage, req.model, this.pricing);
    return result;
  }
}
