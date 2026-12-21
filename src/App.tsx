import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Check, Copy, Eraser, FileText, KeyRound, Mic, MicOff, Sparkles, Square, TriangleAlert, Wand2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Toaster } from "@/components/ui/sonner";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Historico } from "@/components/historico";
import { Configuracoes } from "@/components/configuracoes";
import { useConfigIA, useDitado, useHistorico, useRascunho } from "@/lib/hooks";
import { ErroIA, PROVEDORES, gerarTexto } from "@/lib/ia";
import { limparSaida, montarAjuste, montarPrompt, tituloDe } from "@/lib/prompt";
import { TAGS, type EntradaTratativa, type Modo, type RegistroHistorico, type Tag } from "@/lib/types";

type OpcaoTag = Tag | "auto" | "nenhuma";

interface Rascunho {
  fala: string;
  telefone: string;
  bloco: string;
  resultado: string;
  modo: Modo;
  tag: OpcaoTag;
  atualId: string | null;
}

const novoId = (): string => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const temPendencia = (t: string): boolean => /\[[A-ZÇÃÁÉÍÓÚÊÔ ]+\]/.test(t);

function tipoDoTexto(t: string): string | null {
  const linhas = t.split("\n").map((l) => l.trim()).filter(Boolean);
  if (!linhas.length) return null;
  if (linhas[0].startsWith("CLIENTE ")) return "OS";
  const tag = linhas.find((l) => /^\*.+\*$/.test(l));
  return tag ? tag.replace(/\*/g, "") : "Finalizado";
}

export default function App() {
  const [fala, setFala] = useState("");
  const [telefone, setTelefone] = useState("");
  const [bloco, setBloco] = useState("");
  const [resultado, setResultado] = useState("");
  const [ajuste, setAjuste] = useState("");
  const [modo, setModo] = useState<Modo>("auto");
  const [tag, setTag] = useState<OpcaoTag>("auto");
  const [gerando, setGerando] = useState(false);
  const [status, setStatus] = useState("");
  const [atualId, setAtualId] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const entradaRef = useRef<EntradaTratativa | null>(null);
  const ctlRef = useRef<AbortController | null>(null);
  const falaRef = useRef<HTMLTextAreaElement>(null);
  const resultadoRef = useRef<HTMLTextAreaElement>(null);

  const anexar = useCallback((texto: string) => {
    setFala((atual) => atual + (atual.trim() ? texto : texto.replace(/^\s+/, "")));
    requestAnimationFrame(() => {
      const el = falaRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }, []);

  const ditado = useDitado(anexar);
  const [config, salvarConfig] = useConfigIA();
  const [configAberta, setConfigAberta] = useState(false);
  const historico = useHistorico();
  const iaPronta = Boolean(config.modelo && (config.chave || config.provedor === "compativel") && (config.provedor !== "compativel" || config.baseUrl));

  const rascunho = useMemo<Rascunho>(() => ({ fala, telefone, bloco, resultado, modo, tag, atualId }), [fala, telefone, bloco, resultado, modo, tag, atualId]);
  useRascunho<Rascunho>("tratativas.rascunho.v1", rascunho, (r) => {
    if (typeof r.fala === "string") setFala(r.fala);
    if (typeof r.telefone === "string") setTelefone(r.telefone);
    if (typeof r.bloco === "string") setBloco(r.bloco);
    if (typeof r.resultado === "string") setResultado(r.resultado);
    if (r.modo) setModo(r.modo);
    if (r.tag) setTag(r.tag);
    if (r.atualId !== undefined) setAtualId(r.atualId);
  });

  const entradaAtual = (): EntradaTratativa => ({ modo, tag: modo === "os" ? "auto" : tag, telefone, blocoTecnico: bloco, fala });

  async function pedirIA(prompt: string): Promise<string | null> {
    if (!iaPronta) {
      setStatus("Configure o provedor, a chave e o modelo da IA primeiro.");
      setConfigAberta(true);
      return null;
    }
    ctlRef.current?.abort();
    const ctl = new AbortController();
    ctlRef.current = ctl;
    setGerando(true);
    setStatus("Pensando…");
    try {
      const { texto, cortado } = await gerarTexto(config, prompt, {
        signal: ctl.signal,
        onText: (parcial) => {
          setResultado(limparSaida(parcial));
          setStatus("Escrevendo…");
        },
      });
      const final = limparSaida(texto);
      setResultado(final);
      setStatus(cortado ? "Saiu cortado. Peça um ajuste ou divida a fala." : "Pronto. Revise e copie.");
      return final;
    } catch (err) {
      const e = err instanceof ErroIA ? err : new ErroIA("outro", "Falha ao falar com a IA. Tente de novo.");
      if (e.parcial) setResultado(limparSaida(e.parcial));
      setStatus(e.message);
      if (e.codigo !== "cancelado") toast.error(e.message);
      if (e.codigo === "chave_invalida" || e.codigo === "modelo" || e.codigo === "sem_config") setConfigAberta(true);
      return null;
    } finally {
      setGerando(false);
    }
  }

  async function guardar(texto: string, id: string): Promise<void> {
    const existente = historico.itens.find((r) => r.id === id);
    if (existente?.texto === texto) return;
    const reg: RegistroHistorico = {
      id,
      criadoEm: existente?.criadoEm ?? Date.now(),
      titulo: tituloDe(texto),
      texto,
      entrada: entradaRef.current ?? entradaAtual(),
    };
    historico.salvar(reg);
  }

  async function gerar(): Promise<void> {
    if (!fala.trim()) {
      setStatus("Fale ou digite o atendimento primeiro.");
      falaRef.current?.focus();
      return;
    }
    await ditado.parar();
    const entrada = entradaAtual();
    const final = await pedirIA(montarPrompt(entrada));
    if (final) {
      const id = novoId();
      entradaRef.current = entrada;
      setAtualId(id);
      await guardar(final, id);
    }
  }

  async function ajustar(): Promise<void> {
    if (!ajuste.trim() || !resultado.trim()) {
      setStatus("Gere uma tratativa e escreva o ajuste (ex.: troca a TAG para RETORNO).");
      return;
    }
    const final = await pedirIA(montarAjuste(resultado, ajuste));
    if (final) {
      setAjuste("");
      await guardar(final, atualId ?? novoId());
    }
  }

  async function copiar(): Promise<void> {
    if (!resultado.trim()) return;
    try {
      await navigator.clipboard.writeText(resultado);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 1800);
      toast.success(temPendencia(resultado) ? "Copiado, mas ainda há campos entre colchetes" : "Tratativa copiada");
    } catch {
      resultadoRef.current?.select();
      const ok = document.execCommand("copy");
      if (ok) toast.success("Tratativa copiada");
      else toast("Texto selecionado. Use Ctrl+C para copiar.");
    }
    const id = atualId ?? novoId();
    if (!atualId) setAtualId(id);
    await guardar(resultado, id);
  }

  function novo(): void {
    ctlRef.current?.abort();
    setFala("");
    setTelefone("");
    setBloco("");
    setResultado("");
    setAjuste("");
    setAtualId(null);
    setStatus("");
    entradaRef.current = null;
    falaRef.current?.focus();
  }

  function abrir(r: RegistroHistorico): void {
    setAtualId(r.id);
    entradaRef.current = r.entrada;
    setResultado(r.texto);
    setFala(r.entrada?.fala ?? "");
    setTelefone(r.entrada?.telefone ?? "");
    setBloco(r.entrada?.blocoTecnico ?? "");
    setStatus("Tratativa do histórico carregada.");
    resultadoRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  const tipo = useMemo(() => tipoDoTexto(resultado), [resultado]);
  const pendente = useMemo(() => temPendencia(resultado), [resultado]);
  const ouvindo = ditado.estado === "listening";
  const ocupado = ditado.estado === "starting";

  const rotuloMic =
    ditado.disponivel !== "sim" ? "Ditado indisponível" :
    ouvindo ? "Ouvindo… toque para parar" :
    ditado.estado === "starting" ? "Abrindo microfone…" : "Toque para falar";

  return (
    <TooltipProvider>
      <div className="mx-auto flex max-w-6xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="scroll-m-20 text-3xl font-semibold tracking-tight">Tratto</h1>
            <p className="text-muted-foreground">Fale o atendimento, cole o bloco técnico e copie o registro pronto.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={iaPronta ? "secondary" : "outline"}>
              {iaPronta ? <Sparkles /> : <KeyRound />}
              {iaPronta ? `${PROVEDORES[config.provedor].nome} · ${config.modelo}` : "IA não configurada"}
            </Badge>
            <Configuracoes config={config} onSalvar={salvarConfig} aberto={configAberta} onAbertoChange={setConfigAberta} />
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Fala do atendimento</CardTitle>
              <CardDescription>Conte o atendimento do jeito que lembrar. A IA organiza.</CardDescription>
              <CardAction>
                <Button variant="ghost" size="sm" onClick={() => setFala("")} disabled={!fala}>
                  <Eraser /> Limpar
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col gap-6">
              <div className="flex items-center gap-4">
                <Button
                  size="icon-lg"
                  variant={ouvindo ? "destructive" : "default"}
                  onClick={ditado.alternar}
                  disabled={ditado.disponivel !== "sim"}
                  aria-pressed={ouvindo}
                  aria-label={rotuloMic}
                  className={ouvindo ? "size-20 rounded-full animate-pulse [&_svg:not([class*='size-'])]:size-8" : "size-20 rounded-full [&_svg:not([class*='size-'])]:size-8"}
                >
                  {ocupado ? <Spinner className="size-8" /> : ditado.disponivel === "nao" ? <MicOff /> : <Mic />}
                </Button>
                <div className="flex flex-col gap-1">
                  <p className="text-lg font-semibold">{rotuloMic}</p>
                  <p className="text-sm text-muted-foreground">
                    {ditado.aviso || "Fale em português. O texto aparece abaixo e pode ser corrigido."}
                  </p>
                </div>
              </div>

              {ditado.disponivel === "nao" && (
                <Alert>
                  <MicOff />
                  <AlertTitle>Este navegador não tem reconhecimento de voz</AlertTitle>
                  <AlertDescription>Use o Chrome ou o Edge (no PC ou no Android), ou o microfone do teclado do celular na caixa abaixo.</AlertDescription>
                </Alert>
              )}
              {ditado.disponivel === "inseguro" && (
                <Alert>
                  <MicOff />
                  <AlertTitle>O microfone precisa de HTTPS</AlertTitle>
                  <AlertDescription>O navegador só libera o microfone em sites com https:// ou em localhost. Configure HTTPS no servidor ou use o microfone do teclado.</AlertDescription>
                </Alert>
              )}
              {!iaPronta && (
                <Alert>
                  <KeyRound />
                  <AlertTitle>Configure a IA para começar</AlertTitle>
                  <AlertDescription>
                    <p>Escolha o provedor, cole sua chave de API e o modelo.</p>
                    <Button variant="outline" size="sm" className="mt-2" onClick={() => setConfigAberta(true)}>Configurar IA</Button>
                  </AlertDescription>
                </Alert>
              )}

              <Field className="flex-1">
                <FieldLabel htmlFor="fala">O que aconteceu</FieldLabel>
                <Textarea
                  id="fala"
                  ref={falaRef}
                  value={fala}
                  onChange={(e) => setFala(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                      e.preventDefault();
                      void gerar();
                    }
                  }}
                  placeholder="Ex.: Cliente Marcos entrou pelo mundiale, sem internet, verifiquei link loss, ele disse que puxou o rack e danificou a fibra, abri OS, informei prazo e taxa, sem mais dúvidas…"
                  className="min-h-56 flex-1"
                />
                <FieldDescription aria-live="polite" className="min-h-5 italic">{ditado.parcial}</FieldDescription>
              </Field>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Opções</CardTitle>
              <CardDescription>Deixe no automático ou force o formato e a TAG.</CardDescription>
            </CardHeader>
            <CardContent>
              <FieldGroup>
                <Field>
                  <FieldLabel id="modo-l">Formato</FieldLabel>
                  <ToggleGroup
                    type="single"
                    variant="outline"
                    value={modo}
                    onValueChange={(v) => v && setModo(v as Modo)}
                    aria-labelledby="modo-l"
                    className="w-full"
                  >
                    <ToggleGroupItem value="auto" className="flex-1">Automático</ToggleGroupItem>
                    <ToggleGroupItem value="registro" className="flex-1">Registro</ToggleGroupItem>
                    <ToggleGroupItem value="os" className="flex-1">OS</ToggleGroupItem>
                  </ToggleGroup>
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="tag">TAG</FieldLabel>
                    <Select value={tag} onValueChange={(v) => setTag(v as OpcaoTag)} disabled={modo === "os"}>
                      <SelectTrigger id="tag" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="auto">Automática</SelectItem>
                        <SelectItem value="nenhuma">Sem TAG (finalizado)</SelectItem>
                        <SelectSeparator />
                        <SelectGroup>
                          <SelectLabel>Pendências</SelectLabel>
                          {TAGS.map((t) => (
                            <SelectItem key={t} value={t}>{t}</SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="telefone">Telefone</FieldLabel>
                    <Input id="telefone" type="tel" inputMode="tel" value={telefone} onChange={(e) => setTelefone(e.target.value)} placeholder="Ou fale no áudio" />
                  </Field>
                </div>
                <Field>
                  <FieldLabel htmlFor="bloco">Bloco técnico (opcional)</FieldLabel>
                  <Textarea
                    id="bloco"
                    value={bloco}
                    onChange={(e) => setBloco(e.target.value)}
                    spellCheck={false}
                    placeholder={"> Gerenciador: OLT Cloud\n> OLT: …\n> ONU - Huawei: …"}
                    className="min-h-36 font-mono text-sm"
                  />
                  <FieldDescription>Cole do sistema. Entra exatamente como está, seguido de "Defeito reclamado".</FieldDescription>
                </Field>
              </FieldGroup>
            </CardContent>
            <CardFooter className="mt-auto flex-col items-stretch gap-3">
              <div className="flex flex-wrap gap-2">
                <Button size="lg" onClick={() => void gerar()} disabled={gerando} className="flex-1 basis-48">
                  {gerando ? <Spinner /> : <Wand2 />}
                  {gerando ? "Gerando…" : "Gerar tratativa"}
                </Button>
                {gerando && (
                  <Button size="lg" variant="outline" onClick={() => ctlRef.current?.abort()}>
                    <Square /> Parar
                  </Button>
                )}
                <Button size="lg" variant="outline" onClick={novo} className="flex-1 basis-40 sm:flex-none">
                  Novo atendimento
                </Button>
              </div>
              <div className="flex min-h-5 items-center justify-between gap-2 text-sm text-muted-foreground" role="status" aria-live="polite">
                <span>{status}</span>
                <span className="hidden items-center gap-1.5 sm:flex">
                  <KbdGroup>
                    <Kbd>Ctrl</Kbd>
                    <Kbd>Enter</Kbd>
                  </KbdGroup>
                  gera
                </span>
              </div>
            </CardFooter>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-2">
              <FileText className="size-4 text-muted-foreground" /> Tratativa
              {tipo && <Badge variant={tipo === "Finalizado" ? "secondary" : "default"}>{tipo}</Badge>}
              {pendente && (
                <Badge variant="outline">
                  <TriangleAlert /> Campos para preencher
                </Badge>
              )}
            </CardTitle>
            <CardDescription>Edite à vontade antes de copiar. O que está entre colchetes, como [TELEFONE], faltou no áudio.</CardDescription>
            <CardAction>
              <Button onClick={() => void copiar()} disabled={!resultado.trim()} variant={copiado ? "secondary" : "default"}>
                {copiado ? <Check /> : <Copy />}
                {copiado ? "Copiado" : "Copiar"}
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Textarea
              ref={resultadoRef}
              value={resultado}
              onChange={(e) => setResultado(e.target.value)}
              spellCheck={false}
              aria-label="Tratativa gerada"
              placeholder="A tratativa aparece aqui."
              className="min-h-80 font-mono text-sm leading-relaxed"
            />
            <InputGroup>
              <InputGroupInput
                value={ajuste}
                onChange={(e) => setAjuste(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void ajustar();
                  }
                }}
                placeholder="Pedir ajuste: troca a TAG para RETORNO, tira o Sem mais dúvidas…"
                aria-label="Pedir ajuste"
              />
              <InputGroupAddon align="inline-end">
                <InputGroupButton variant="secondary" onClick={() => void ajustar()} disabled={gerando || !resultado.trim()}>
                  <Sparkles /> Ajustar
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </CardContent>
        </Card>

        <Historico itens={historico.itens} atualId={atualId} onAbrir={abrir} onApagar={historico.apagar} />
      </div>
      <Toaster position="bottom-center" />
    </TooltipProvider>
  );
}
