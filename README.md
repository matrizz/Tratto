# Tratto

Transforma a fala do atendimento em registro de tratativa ou abertura de OS no padrão do suporte.
React + TypeScript + shadcn/ui. Roda 100% no navegador: não tem backend.

## Provedores de IA

Configure em **Configurar IA** (canto superior direito):

| Provedor | Onde criar a chave | Observação |
|---|---|---|
| Anthropic (Claude) | console.anthropic.com | Padrão: `claude-haiku-5-5` |
| OpenAI | platform.openai.com | Use "Carregar lista" para ver os modelos |
| Google Gemini | aistudio.google.com | Use "Carregar lista" |
| Compatível com OpenAI | painel do provedor | OpenRouter, Groq, DeepSeek, Ollama… informe a URL base terminando em `/v1` |

A chave fica salva no `localStorage` do navegador e vai direto para a API do provedor.
Use em aparelhos seus. Quem tiver acesso ao navegador consegue ver a chave.

Ollama local precisa liberar o acesso do navegador: `OLLAMA_ORIGINS="*" ollama serve`.

## Rodar em desenvolvimento

```bash
npm install
npm run dev
```

## Gerar os arquivos para publicar

```bash
npm run build
```

A pasta `dist/` funciona em qualquer hospedagem estática (Nginx, Apache, Vercel, Netlify, GitHub Pages, Cloudflare Pages).

## Docker (servidor de casa)

```bash
docker compose up -d --build
```

Fica disponível em `http://IP-DO-SERVIDOR:8080`.

## Microfone e HTTPS

O ditado usa o reconhecimento de voz do navegador (Chrome e Edge no PC e no Android).
Firefox não tem. No iPhone, use o microfone do teclado.

O navegador **só libera o microfone em HTTPS ou em `localhost`**. Acessando por `http://192.168…`
o botão de microfone fica desativado. Opções:

- Cloudflare Tunnel apontando para a porta 8080 (dá HTTPS de graça e acesso fora de casa).
- Caddy ou Nginx Proxy Manager com certificado.
- Hospedar o `dist/` em Vercel, Netlify ou Cloudflare Pages.

## Estrutura

```
src/
  App.tsx                    tela principal
  components/configuracoes.tsx   tela de provedor, chave e modelo
  components/historico.tsx   histórico local
  components/ui/             componentes oficiais do shadcn/ui
  lib/ia.ts                  adaptadores de IA com streaming (Anthropic, OpenAI, Gemini, compatível)
  lib/prompt.ts              regras do padrão de tratativa e exemplos
  lib/hooks.ts               ditado, configuração, histórico e rascunho
```

Para ajustar o padrão das tratativas, edite `src/lib/prompt.ts`.
