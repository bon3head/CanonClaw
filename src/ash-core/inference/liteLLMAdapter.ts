import { assertFreeOnly } from "./freeOnlyGuard";
import type { ChatReq, ChatResult, InferencePort } from "./inferencePort";

export class LiteLLMAdapter implements InferencePort {
  constructor(
    private baseUrl: string,
    private apiKey: string = process.env.LITELLM_KEY ?? "sk-noauth",
    private fetchFn: typeof fetch = fetch,
  ) {}

  async chat(req: ChatReq): Promise<ChatResult> {
    assertFreeOnly([req.model]);
    const res = await this.fetchFn(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ model: req.model, messages: req.messages }),
    });
    if (!res.ok) return { ok: false, text: "", status: res.status };
    const data: any = await res.json();
    const text = data?.choices?.[0]?.message?.content ?? "";
    return { ok: true, text, status: res.status };
  }
}
