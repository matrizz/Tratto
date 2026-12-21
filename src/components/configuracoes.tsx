import { useEffect, useRef, useState } from "react";
import { CircleCheck, CircleX, Eye, EyeOff, RefreshCw, Settings } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { ErroIA, PROVEDORES, gerarTexto, listarModelos, type ConfigIA, type Provedor } from "@/lib/ia";

interface ConfiguracoesProps {
  config: ConfigIA;
  onSalvar: (c: ConfigIA) => void;
  aberto: boolean;
  onAbertoChange: (aberto: boolean) => void;
}

type Teste = { estado: "ok" | "erro"; mensagem: string } | null;

export function Configuracoes({ config, onSalvar, aberto, onAbertoChange }: ConfiguracoesProps) {
  const [rascunho, setRascunho] = useState<ConfigIA>(config);
  const [mostrarChave, setMostrarChave] = useState(false);
  const [modelos, setModelos] = useState<string[]>([]);
  const [carregando, setCarregando] = useState<"modelos" | "teste" | null>(null);
  const [teste, setTeste] = useState<Teste>(null);
  const ctlRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (aberto) {
      setRascunho(config);
      setModelos([]);
      setTeste(null);
    } else ctlRef.current?.abort();
  }, [aberto, config]);

  const info = PROVEDORES[rascunho.provedor];
  const atualizar = (parcial: Partial<ConfigIA>): void => {
    setRascunho((r) => ({ ...r, ...parcial }));
    setTeste(null);
  };

  function trocarProvedor(p: Provedor): void {
    atualizar({ provedor: p, modelo: PROVEDORES[p].modeloPadrao, baseUrl: p === "compativel" ? rascunho.baseUrl : "" });
    setModelos([]);
  }

  async function carregarModelos(): Promise<void> {
    ctlRef.current?.abort();
    const ctl = new AbortController();
    ctlRef.current = ctl;
    setCarregando("modelos");
    setTeste(null);
    try {
      const lista = await listarModelos(rascunho, ctl.signal);
      setModelos(lista);
      if (!lista.length) setTeste({ estado: "erro", mensagem: "A conta não retornou nenhum modelo. Digite o nome do modelo à mão." });
      else if (!rascunho.modelo || !lista.includes(rascunho.modelo)) atualizar({ modelo: lista[0] });
    } catch (e) {
      if (!ctl.signal.aborted) setTeste({ estado: "erro", mensagem: e instanceof ErroIA ? e.message : "Não consegui listar os modelos." });
    } finally {
      setCarregando(null);
    }
  }

  async function testar(): Promise<void> {
    ctlRef.current?.abort();
    const ctl = new AbortController();
    ctlRef.current = ctl;
    setCarregando("teste");
    setTeste(null);
    try {
      const { texto } = await gerarTexto(rascunho, "Responda apenas: OK", { signal: ctl.signal, maxTokens: 20 });
      setTeste({ estado: "ok", mensagem: `Conectado. O modelo respondeu: "${texto.trim().slice(0, 40)}"` });
    } catch (e) {
      if (!ctl.signal.aborted) setTeste({ estado: "erro", mensagem: e instanceof ErroIA ? e.message : "Falha no teste." });
    } finally {
      setCarregando(null);
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={onAbertoChange}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Settings /> Configurar IA
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Configurar IA</DialogTitle>
          <DialogDescription>A chave fica salva só neste navegador e vai direto para o provedor escolhido.</DialogDescription>
        </DialogHeader>

        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="provedor">Provedor</FieldLabel>
            <Select value={rascunho.provedor} onValueChange={(v) => trocarProvedor(v as Provedor)}>
              <SelectTrigger id="provedor" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(PROVEDORES) as Provedor[]).map((p) => (
                  <SelectItem key={p} value={p}>{PROVEDORES[p].nome}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {rascunho.provedor === "compativel" && <FieldDescription>{info.exemplos}</FieldDescription>}
          </Field>

          {rascunho.provedor === "compativel" && (
            <Field>
              <FieldLabel htmlFor="base-url">URL base</FieldLabel>
              <Input
                id="base-url"
                value={rascunho.baseUrl}
                onChange={(e) => atualizar({ baseUrl: e.target.value })}
                placeholder="https://openrouter.ai/api/v1"
                autoComplete="off"
                spellCheck={false}
              />
              <FieldDescription>O endereço que termina em /v1. Ollama local: http://localhost:11434/v1</FieldDescription>
            </Field>
          )}

          <Field>
            <FieldLabel htmlFor="chave">Chave de API</FieldLabel>
            <InputGroup>
              <InputGroupInput
                id="chave"
                type={mostrarChave ? "text" : "password"}
                value={rascunho.chave}
                onChange={(e) => atualizar({ chave: e.target.value })}
                placeholder={rascunho.provedor === "compativel" ? "Opcional para Ollama local" : "Cole sua chave aqui"}
                autoComplete="off"
                spellCheck={false}
              />
              <InputGroupAddon align="inline-end">
                <InputGroupButton size="icon-xs" onClick={() => setMostrarChave((m) => !m)} aria-label={mostrarChave ? "Esconder chave" : "Mostrar chave"}>
                  {mostrarChave ? <EyeOff /> : <Eye />}
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
            <FieldDescription>Crie a chave em {info.ondePegarChave}.</FieldDescription>
          </Field>

          <Field>
            <FieldLabel htmlFor="modelo">Modelo</FieldLabel>
            <InputGroup>
              <InputGroupInput
                id="modelo"
                value={rascunho.modelo}
                onChange={(e) => atualizar({ modelo: e.target.value })}
                placeholder="Nome do modelo"
                autoComplete="off"
                spellCheck={false}
              />
              <InputGroupAddon align="inline-end">
                <InputGroupButton variant="secondary" onClick={() => void carregarModelos()} disabled={carregando !== null}>
                  {carregando === "modelos" ? <Spinner /> : <RefreshCw />} Carregar lista
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
            {modelos.length > 0 ? (
              <Select value={modelos.includes(rascunho.modelo) ? rascunho.modelo : undefined} onValueChange={(v) => atualizar({ modelo: v })}>
                <SelectTrigger className="w-full" aria-label="Modelos da conta">
                  <SelectValue placeholder={`${modelos.length} modelos na conta`} />
                </SelectTrigger>
                <SelectContent className="max-h-72">
                  {modelos.map((m) => (
                    <SelectItem key={m} value={m}>{m}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <FieldDescription>{info.exemplos}. Modelos rápidos e baratos dão conta bem desta tarefa.</FieldDescription>
            )}
          </Field>
        </FieldGroup>

        {teste && (
          <Alert variant={teste.estado === "erro" ? "destructive" : "default"}>
            {teste.estado === "ok" ? <CircleCheck /> : <CircleX />}
            <AlertTitle>{teste.estado === "ok" ? "Tudo certo" : "Não funcionou"}</AlertTitle>
            <AlertDescription>{teste.mensagem}</AlertDescription>
          </Alert>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => void testar()} disabled={carregando !== null}>
            {carregando === "teste" ? <Spinner /> : null} Testar conexão
          </Button>
          <DialogClose asChild>
            <Button onClick={() => onSalvar({ ...rascunho, chave: rascunho.chave.trim(), modelo: rascunho.modelo.trim(), baseUrl: rascunho.baseUrl.trim() })}>
              Salvar
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
