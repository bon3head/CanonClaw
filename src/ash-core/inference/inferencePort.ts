export interface ChatMessage { role: string; content: string }
export interface ChatReq { model: string; messages: ChatMessage[] }
export interface ChatResult { ok: boolean; text: string; status: number }
export interface InferencePort { chat(req: ChatReq): Promise<ChatResult>; }
