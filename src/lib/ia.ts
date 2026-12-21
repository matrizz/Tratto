export type Provedor = "anthropic" | "openai" | "gemini" | "compativel";

export interface ConfigIA {
  provedor: Provedor;
  chave: string;
  modelo: string;
  baseUrl: string;
}

export interface InfoProvedor {
  nome: string;
  modeloPadrao: string;
  exemplos: string;
  ondePegarChave: string;
}

export const PROVEDORES: Record<Provedor, InfoProvedor> = {
  anthropic: {
    nome: "Anthropic (Claude)",
    modeloPadrao: "claude-haiku-5-5",
    exemplos: "claude-haiku-5-5, claude-sonnet-5-5",
    ondePegarChave: "console.anthropic.com",
  },
  openai: {
    nome: "OpenAI",
    modeloPadrao: "",
    exemplos: "Carregue a lista para ver os modelos da sua conta",
    ondePegarChave: "platform.openai.com",
  },
  gemini: {
    nome: "Google Gemini",
    modeloPadrao: "",
    exemplos: "Carregue a lista para ver os modelos da sua conta",
    ondePegarChave: "aistudio.google.com",
  },
  compativel: {
    nome: "Compatível com OpenAI",
    modeloPadrao: "",
    exemplos: "OpenRouter, Groq, DeepSeek, Ollama…",
    ondePegarChave: "o painel do seu provedor",
  },
};

export const CONFIG_PADRAO: ConfigIA = {
  provedor: "anthropic",
  chave: "",
  modelo: PROVEDORES.anthropic.modeloPadrao,
  baseUrl: "",
};

export interface OpcoesGeracao {
  signal?: AbortSignal;
  onText?: (textoAteAgora: string) => void;
  maxTokens?: number;
}

export interface ResultadoGeracao {
  texto: string;
  cortado: boolean;
}

export type CodigoErroIA = "sem_config" | "chave_invalida" | "limite" | "modelo" | "rede" | "cancelado" | "vazio" | "outro";

export class ErroIA extends Error {
  readonly codigo: CodigoErroIA;
  readonly parcial?: string;
  constructor(codigo: CodigoErroIA, mensagem: string, parcial?: string) {
    super(mensagem);
    this.codigo = codigo;
    this.parcial = parcial;
  }
}

const ANTHROPIC_URL = "https://api.anthropic.com/v1";
const OPENAI_URL = "https://api.openai.com/v1";
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta";

function baseOpenAI(c: ConfigIA): string {
  const base = c.provedor === "openai" ? OPENAI_URL : c.baseUrl.trim();
  return base.replace(/\/+$/, "");
}

function cabecalhosAnthropic(chave: string): Record<string, string> {
  return {
    "x-api-key": chave,
    "anthropic-version": "2023-06-01",
    "anthropic-dangerous-direct-browser-access": "true",
    "content-type": "application/json",
  };
}

function validar(c: ConfigIA): void {
  if (!c.chave.trim() && c.provedor !== "compativel") throw new ErroIA("sem_config", "Informe a chave de API nas configurações.");
  if (c.provedor === "compativel" && !/^https?:\/\//.test(c.baseUrl.trim())) throw new ErroIA("sem_config", "Informe a URL base do provedor nas configurações.");
}

async function erroHttp(r: Response): Promise<ErroIA> {
  let detalhe = "";
  try {
    const corpo: unknown = await r.json();
    const obj = corpo as { error?: { message?: string } | string; message?: string } | Array<{ error?: { message?: string } }>;
    if (Array.isArray(obj)) detalhe = obj[0]?.error?.message ?? "";
    else detalhe = typeof obj.error === "string" ? obj.error : obj.error?.message ?? obj.message ?? "";
  } catch {
  }
  const sufixo = detalhe ? ` (${detalhe})` : "";
  if (r.status === 401 || r.status === 403) return new ErroIA("chave_invalida", `Chave de API inválida ou sem permissão${sufixo}.`);
  if (r.status === 429) return new ErroIA("limite", `Limite de uso ou de créditos atingido${sufixo}.`);
  if (r.status === 404) return new ErroIA("modelo", `Modelo ou endereço não encontrado${sufixo}.`);
  if (r.status === 400) return new ErroIA("modelo", `Pedido recusado pelo provedor${sufixo}.`);
  return new ErroIA("outro", `Erro ${r.status} do provedor${sufixo}.`);
}

async function lerSSE(r: Response, aoEvento: (dados: unknown) => void, signal?: AbortSignal): Promise<void> {
  if (!r.body) throw new ErroIA("rede", "O provedor não devolveu conteúdo.");
  const leitor = r.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    if (signal?.aborted) {
      await leitor.cancel().catch(() => undefined);
      break;
    }
    const { value, done } = await leitor.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const linhas = buffer.split(/\r?\n/);
    buffer = linhas.pop() ?? "";
    for (const linha of linhas) {
      if (!linha.startsWith("data:")) continue;
      const dado = linha.slice(5).trim();
      if (!dado || dado === "[DONE]") continue;
      try {
        aoEvento(JSON.parse(dado));
      } catch {
      }
    }
  }
}

interface EventoAnthropic {
  type?: string;
  delta?: { type?: string; text?: string; stop_reason?: string };
  error?: { message?: string };
}

interface EventoOpenAI {
  choices?: Array<{ delta?: { content?: string | null }; finish_reason?: string | null }>;
  error?: { message?: string };
}

interface EventoGemini {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> }; finishReason?: string }>;
  error?: { message?: string };
}

export async function gerarTexto(c: ConfigIA, prompt: string, op: OpcoesGeracao = {}): Promise<ResultadoGeracao> {
  validar(c);
  if (!c.modelo.trim()) throw new ErroIA("sem_config", "Escolha um modelo nas configurações.");
  const maxTokens = op.maxTokens ?? 2048;
  let texto = "";
  let cortado = false;
  let erroStream = "";
  const somar = (pedaco: string | undefined | null): void => {
    if (!pedaco) return;
    texto += pedaco;
    op.onText?.(texto);
  };

  let r: Response;
  try {
    if (c.provedor === "anthropic") {
      r = await fetch(`${ANTHROPIC_URL}/messages`, {
        method: "POST",
        headers: cabecalhosAnthropic(c.chave.trim()),
        body: JSON.stringify({ model: c.modelo.trim(), max_tokens: maxTokens, stream: true, messages: [{ role: "user", content: prompt }] }),
        signal: op.signal,
      });
    } else if (c.provedor === "gemini") {
      const url = `${GEMINI_URL}/models/${encodeURIComponent(c.modelo.trim().replace(/^models\//, ""))}:streamGenerateContent?alt=sse`;
      r = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": c.chave.trim() },
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: maxTokens } }),
        signal: op.signal,
      });
    } else {
      const headers: Record<string, string> = { "content-type": "application/json" };
      if (c.chave.trim()) headers.authorization = `Bearer ${c.chave.trim()}`;
      r = await fetch(`${baseOpenAI(c)}/chat/completions`, {
        method: "POST",
        headers,
        body: JSON.stringify({ model: c.modelo.trim(), stream: true, max_tokens: maxTokens, messages: [{ role: "user", content: prompt }] }),
        signal: op.signal,
      });
    }
  } catch (e) {
    if (op.signal?.aborted) throw new ErroIA("cancelado", "Geração interrompida.");
    throw new ErroIA("rede", `Não consegui falar com o provedor. Confira a internet${c.provedor === "compativel" ? " e a URL base" : ""}.${e instanceof Error && e.message ? ` (${e.message})` : ""}`);
  }
  if (!r.ok) throw await erroHttp(r);

  try {
    await lerSSE(
      r,
      (d) => {
        if (c.provedor === "anthropic") {
          const ev = d as EventoAnthropic;
          if (ev.type === "content_block_delta" && ev.delta?.type === "text_delta") somar(ev.delta.text);
          else if (ev.type === "message_delta" && ev.delta?.stop_reason === "max_tokens") cortado = true;
          else if (ev.type === "error") erroStream = ev.error?.message ?? "erro no streaming";
        } else if (c.provedor === "gemini") {
          const ev = d as EventoGemini;
          if (ev.error) erroStream = ev.error.message ?? "erro no streaming";
          const cand = ev.candidates?.[0];
          for (const p of cand?.content?.parts ?? []) somar(p.text);
          if (cand?.finishReason === "MAX_TOKENS") cortado = true;
        } else {
          const ev = d as EventoOpenAI;
          if (ev.error) erroStream = ev.error.message ?? "erro no streaming";
          const ch = ev.choices?.[0];
          somar(ch?.delta?.content);
          if (ch?.finish_reason === "length") cortado = true;
        }
      },
      op.signal,
    );
  } catch (e) {
    if (op.signal?.aborted) throw new ErroIA("cancelado", "Geração interrompida.", texto);
    if (e instanceof ErroIA) throw e;
    throw new ErroIA("rede", "A conexão caiu no meio da resposta.", texto);
  }
  if (op.signal?.aborted) throw new ErroIA("cancelado", "Geração interrompida.", texto);
  if (erroStream && !texto) throw new ErroIA("outro", `O provedor retornou um erro: ${erroStream}`);
  if (!texto.trim()) throw new ErroIA("vazio", "A IA não devolveu texto. Tente de novo ou troque de modelo.");
  return { texto, cortado };
}

export async function listarModelos(c: ConfigIA, signal?: AbortSignal): Promise<string[]> {
  validar(c);
  let r: Response;
  try {
    if (c.provedor === "anthropic") {
      r = await fetch(`${ANTHROPIC_URL}/models?limit=100`, { headers: cabecalhosAnthropic(c.chave.trim()), signal });
    } else if (c.provedor === "gemini") {
      r = await fetch(`${GEMINI_URL}/models?pageSize=200`, { headers: { "x-goog-api-key": c.chave.trim() }, signal });
    } else {
      const headers: Record<string, string> = {};
      if (c.chave.trim()) headers.authorization = `Bearer ${c.chave.trim()}`;
      r = await fetch(`${baseOpenAI(c)}/models`, { headers, signal });
    }
  } catch {
    throw new ErroIA("rede", "Não consegui falar com o provedor para listar os modelos.");
  }
  if (!r.ok) throw await erroHttp(r);
  const corpo = (await r.json()) as {
    data?: Array<{ id?: string }>;
    models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
  };
  if (c.provedor === "gemini") {
    return (corpo.models ?? [])
      .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
      .map((m) => (m.name ?? "").replace(/^models\//, ""))
      .filter(Boolean);
  }
  return (corpo.data ?? []).map((m) => m.id ?? "").filter(Boolean).sort();
}
