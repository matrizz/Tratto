import { useCallback, useEffect, useRef, useState } from "react";
import { CONFIG_PADRAO, type ConfigIA } from "./ia";
import type { RegistroHistorico } from "./types";

function ler<T>(chave: string, padrao: T): T {
  try {
    const bruto = localStorage.getItem(chave);
    return bruto ? (JSON.parse(bruto) as T) : padrao;
  } catch {
    return padrao;
  }
}

function gravar(chave: string, valor: unknown): void {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
  } catch {
  }
}

const LS_CONFIG = "tratativas.config.v1";

export function useConfigIA(): [ConfigIA, (c: ConfigIA) => void] {
  const [config, setConfig] = useState<ConfigIA>(() => ({ ...CONFIG_PADRAO, ...ler<Partial<ConfigIA>>(LS_CONFIG, {}) }));
  const salvar = useCallback((c: ConfigIA) => {
    setConfig(c);
    gravar(LS_CONFIG, c);
  }, []);
  return [config, salvar];
}

export function useRascunho<T extends object>(chave: string, valor: T, restaurar: (salvo: Partial<T>) => void): void {
  const restaurarRef = useRef(restaurar);
  restaurarRef.current = restaurar;
  useEffect(() => {
    restaurarRef.current(ler<Partial<T>>(chave, {}));
  }, [chave]);
  useEffect(() => {
    const t = window.setTimeout(() => gravar(chave, valor), 300);
    return () => window.clearTimeout(t);
  }, [chave, valor]);
}

interface AlternativaFala {
  transcript: string;
}
interface ResultadoFala {
  readonly isFinal: boolean;
  readonly length: number;
  [indice: number]: AlternativaFala;
}
interface EventoResultadoFala extends Event {
  readonly resultIndex: number;
  readonly results: { readonly length: number; [indice: number]: ResultadoFala };
}
interface EventoErroFala extends Event {
  readonly error: string;
}
interface ReconhecedorFala extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: EventoResultadoFala) => void) | null;
  onerror: ((e: EventoErroFala) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}
type ConstrutorReconhecedor = new () => ReconhecedorFala;

function obterReconhecedor(): ConstrutorReconhecedor | null {
  const w = window as unknown as { SpeechRecognition?: ConstrutorReconhecedor; webkitSpeechRecognition?: ConstrutorReconhecedor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export type EstadoDitado = "idle" | "starting" | "listening";
export type Disponibilidade = "sim" | "nao" | "inseguro";

const errosFala: Record<string, string> = {
  "not-allowed": "Microfone bloqueado. Libere a permissão do microfone no navegador.",
  "service-not-allowed": "O navegador não liberou o reconhecimento de voz.",
  "audio-capture": "Nenhum microfone encontrado.",
  network: "O reconhecimento de voz precisa de internet.",
  "language-not-supported": "Português não está disponível no reconhecimento deste navegador.",
};

export interface UseDitado {
  disponivel: Disponibilidade;
  estado: EstadoDitado;
  parcial: string;
  aviso: string;
  alternar: () => void;
  parar: () => void;
}

export function useDitado(aoFinalizar: (texto: string) => void): UseDitado {
  const Reconhecedor = obterReconhecedor();
  const disponivel: Disponibilidade = !Reconhecedor ? "nao" : window.isSecureContext ? "sim" : "inseguro";
  const finalRef = useRef(aoFinalizar);
  finalRef.current = aoFinalizar;
  const recRef = useRef<ReconhecedorFala | null>(null);
  const querOuvirRef = useRef(false);
  const [estado, setEstado] = useState<EstadoDitado>("idle");
  const [parcial, setParcial] = useState("");
  const [aviso, setAviso] = useState("");

  const criar = useCallback((): ReconhecedorFala | null => {
    if (!Reconhecedor) return null;
    const rec = new Reconhecedor();
    rec.lang = "pt-BR";
    rec.continuous = true;
    rec.interimResults = true;
    rec.onstart = () => setEstado("listening");
    rec.onresult = (e) => {
      let provisorio = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        const t = res[0]?.transcript ?? "";
        if (res.isFinal) finalRef.current(" " + t.trim());
        else provisorio += t;
      }
      setParcial(provisorio);
    };
    rec.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      querOuvirRef.current = false;
      setAviso(errosFala[e.error] ?? `Falha no reconhecimento de voz (${e.error}).`);
    };
    rec.onend = () => {
      setParcial("");
      if (querOuvirRef.current) {
        try {
          rec.start();
          return;
        } catch {
          querOuvirRef.current = false;
        }
      }
      setEstado("idle");
    };
    return rec;
  }, [Reconhecedor]);

  const parar = useCallback(() => {
    querOuvirRef.current = false;
    recRef.current?.stop();
  }, []);

  const alternar = useCallback(() => {
    if (disponivel !== "sim") return;
    if (querOuvirRef.current) {
      parar();
      return;
    }
    setAviso("");
    const rec = recRef.current ?? criar();
    if (!rec) return;
    recRef.current = rec;
    querOuvirRef.current = true;
    setEstado("starting");
    try {
      rec.start();
    } catch {
    }
  }, [criar, disponivel, parar]);

  useEffect(() => () => {
    querOuvirRef.current = false;
    recRef.current?.abort();
  }, []);

  return { disponivel, estado, parcial, aviso, alternar, parar };
}

const LS_HIST = "tratativas.historico.v1";

export interface UseHistorico {
  itens: RegistroHistorico[];
  salvar: (reg: RegistroHistorico) => void;
  apagar: (id: string) => void;
}

export function useHistorico(): UseHistorico {
  const [itens, setItens] = useState<RegistroHistorico[]>(() => ler<RegistroHistorico[]>(LS_HIST, []));
  useEffect(() => gravar(LS_HIST, itens), [itens]);
  const salvar = useCallback((reg: RegistroHistorico) => {
    setItens((atual) => [reg, ...atual.filter((r) => r.id !== reg.id)].slice(0, 200));
  }, []);
  const apagar = useCallback((id: string) => {
    setItens((atual) => atual.filter((r) => r.id !== id));
  }, []);
  return { itens, salvar, apagar };
}
