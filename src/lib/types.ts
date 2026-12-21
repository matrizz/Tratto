export type Modo = "auto" | "registro" | "os";

export const TAGS = [
  "TRATATIVA",
  "RETORNO",
  "SEM CONTATO",
  "TRIAGEM",
  "RECADO BASE TÉCNICA",
  "RECADO NPS",
  "RECADO COMERCIAL",
  "RECADO NOC",
  "RECADO FINANCEIRO",
  "RECADO CANCELAMENTO",
] as const;

export type Tag = (typeof TAGS)[number];

export interface EntradaTratativa {
  modo: Modo;
  tag: Tag | "auto" | "nenhuma";
  telefone: string;
  blocoTecnico: string;
  fala: string;
}

export interface RegistroHistorico {
  id: string;
  criadoEm: number;
  titulo: string;
  texto: string;
  entrada: EntradaTratativa;
}
