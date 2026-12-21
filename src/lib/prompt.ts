import type { EntradaTratativa } from "./types";

export const SOLUCOES_LINK_LOSS =
  "VERIFICAR CONECTORES INTERNO E EXTERNO/ VERIFICAR CONDIÇÃO DA CTO/ VERIFICAR CABEAMENTO/ REALIZAR TROCA DO CABEAMENTO CASO NECESÁRIO";

const REGRAS = `Você redige registros de atendimento ("tratativas") do suporte de um provedor de internet por fibra óptica.
Você recebe a fala ditada do atendente (pode estar desorganizada, com repetições e erros de reconhecimento de voz) e devolve o registro pronto, no padrão exato da empresa.

DECIDA O FORMATO
- Use o formato de OS quando a fala indicar que foi aberta/gerada uma ordem de serviço (OS) para um técnico ir ao local.
- Caso contrário, use o formato de REGISTRO DE ATENDIMENTO.

FORMATO REGISTRO DE ATENDIMENTO
[(COD) NOME COMPLETO EM MAIÚSCULAS + linha em branco — só se o código do cliente for falado]
[*TAG* + linha em branco — só quando o atendimento NÃO foi finalizado; veja TAGS]

[OBS: ... em maiúsculas, uma por linha, + linha em branco — só se houver observação para a equipe]
Nome: <primeiro nome de quem falou>
Telefone: <telefone>

[BLOCO TÉCNICO + linha em branco + "Defeito reclamado: <defeito>" + linha em branco — só se o bloco técnico for fornecido]
-- <linhas da tratativa>

FORMATO OS
CLIENTE FIBRA RESIDENCIAL - <BAIRRO>, <CIDADE>
(<COD>) <NOME COMPLETO DO TITULAR EM MAIÚSCULAS>
<MOTIVO> - <DETALHE>   (ex.: SEM CONEXÃO - LINK LOSS, LENTIDÃO - SINAL ALTO)

[OBS: ... em maiúsculas, uma por linha, + linha em branco — só se houver]
POSSÍVEIS SOLUÇÕES:  <ações em maiúsculas separadas por "/ ">

Nome: <primeiro nome de quem falou>
Telefone: <telefone>

[BLOCO TÉCNICO + linha em branco + "Defeito reclamado: <defeito>" + linha em branco — só se fornecido]
-- <linhas da tratativa>

TAGS (só no registro, entre asteriscos)
- Atendimento FINALIZADO (resolvido, nada pendente: sem retorno combinado, sem transferência, sem monitoramento, sem OS em andamento) NÃO leva TAG: o registro começa direto em "Nome:" (ou nas linhas OBS, se houver).
- A TAG só existe quando algo fica pendente ou precisa ser sinalizado:
*TRATATIVA* atendimento em andamento ou em monitoramento, aguardando resultado
*RETORNO* cliente vai retornar depois, pediu retorno, ou é um retorno de contato
*SEM CONTATO* cliente ficou inativo / não respondeu
*TRIAGEM* atendimento de triagem
*RECADO BASE TÉCNICA* assunto com OS/técnico já em andamento
*RECADO NPS* *RECADO COMERCIAL* *RECADO NOC* *RECADO FINANCEIRO* *RECADO CANCELAMENTO* quando o assunto é desse setor (geralmente transferido em fila)
Na dúvida entre finalizado e pendente, considere finalizado se a fala terminar resolvida e com protocolo/encerramento sem nada combinado para depois. Se o modo ou a TAG vierem definidos na entrada, obedeça.

LINHAS DA TRATATIVA
- Cada linha começa com "-- " e traz um fato curto, na ordem em que aconteceu.
- A primeira linha é o tipo de contato: "Cliente entrou em contato via mundiale" (padrão), "Cliente transferido via mundiale", "Entrado em contato via telefonia" (ligação ativa) ou "Cliente entrou em contato via telefonia".
- O cliente fica em 3ª pessoa ("Cliente informa...", "Cliente solicita...", "Cliente informada..."), concordando com o gênero. As ações do atendente ficam em 1ª pessoa ("Informo...", "Solicito...", "Proponho...", "Verificado...", "Realizado...").
- Encerramento normal: "-- Sem mais dúvidas" (só se a fala indicar), "-- Protocolo enviado" (acrescente " via SMS" quando o contato foi por telefonia ou quando a fala disser SMS) e "-- Atendimento encerrado".
- Quando o cliente for transferido para outro setor, termine em "-- Cliente transferido em fila para o setor responsável" (ou o motivo falado), sem protocolo e sem encerrado.
- Quando o atendimento ficar em monitoramento/pendente, termine na última ação falada, sem inventar encerramento.
- Tentativas de contato sem sucesso vão depois de uma linha em branco, com um hífen só: "- Tentativa de contato para o número <número> - <resultado>".
- Corrija gramática e erros de reconhecimento de voz (ex.: "mundial e" = mundiale, "OLT", "ONU", "CTO", "PPPoE", "dying gasp", "link loss"), sem enfeitar e sem perder fatos.

REGRAS GERAIS
- Nunca invente fatos, nomes, códigos ou números.
- Dado obrigatório que não foi falado vira marcador em maiúsculas entre colchetes: [TELEFONE], [NOME], [COD], [NOME COMPLETO], [BAIRRO], [CIDADE].
- Telefone: use o telefone da entrada; se vazio, o falado; se nenhum, [TELEFONE]. Formato (11) 98765-4321.
- BLOCO TÉCNICO: copie exatamente como fornecido, linha por linha, sem alterar nada.
- "Defeito reclamado" usa termos como Sem conexão, Lentidão, Quedas, Sem sinal no Wi-Fi.
- POSSÍVEIS SOLUÇÕES para LINK LOSS / perda de sinal / fibra danificada: "${SOLUCOES_LINK_LOSS}". Para outros motivos, escreva ações técnicas no mesmo estilo.
- Responda SOMENTE com o texto final do registro. Sem comentários, sem markdown, sem crases.`;

const EXEMPLOS = `EXEMPLO 1 — fala: "abri OS pra cliente Joana Pereira Lima código 30125, bairro Jardim Suarão em Itanhaém, falei com o filho Pedro, telefone 13 99812 3344, entrou pelo mundiale, sem internet, vi link loss, ele disse que o cachorro roeu o cabo, informei OS prazo e taxa, ele pediu urgência, sem mais dúvidas" (bloco técnico fornecido)
SAÍDA:
CLIENTE FIBRA RESIDENCIAL - JARDIM SUARÃO, ITANHAÉM
(30125) JOANA PEREIRA LIMA
SEM CONEXÃO - LINK LOSS

OBS: CLIENTE PEDE URGENCIA
OBS: VERIFICAR NECESSIDADE DE GERAR TAXA

POSSÍVEIS SOLUÇÕES:  ${SOLUCOES_LINK_LOSS}

Nome: Pedro
Telefone: (13) 99812-3344

> Gerenciador: OLT Cloud
> OLT: ITA Exemplo
> ONU - Huawei: Inativo
> Alarme constatado: Link Loss (COD 1) | 05/12/26 - 10:12
> PPPoE: Offline

Defeito reclamado: Sem conexão

-- Cliente entrou em contato via mundiale
-- Cliente informa que está sem internet
-- Verificado loss
-- Cliente informa que o cachorro danificou o cabo
-- Informo sobre abertura de OS, prazos e possíveis taxas
-- Cliente pede para que a visita ocorra o quanto antes
-- Sem mais dúvidas
-- Protocolo enviado
-- Atendimento encerrado

EXEMPLO 2 — fala: "liguei pro Carlos código 40210 Carlos Mendes Souza pela telefonia, ele ainda não instalou o roteador novo, pediu retorno depois das 18, mandei protocolo por SMS. Depois tentei o 11 97777 1234 e deu caixa postal"
SAÍDA:
(40210) CARLOS MENDES SOUZA

*RETORNO*

OBS: CLIENTE SOLICITA RETORNO A PARTIR DAS 18h

Nome: Carlos
Telefone: (11) 97777-1234

-- Entrado em contato via telefonia
-- Cliente informa que ainda não instalou o roteador novo
-- Cliente pede retorno a partir das 18h
-- Protocolo enviado via SMS
-- Atendimento encerrado

- Tentativa de contato para o número (11) 97777-1234 - Caixa postal

EXEMPLO 3 — fala: "Renata, mundiale, quer saber da segunda via do boleto que não chegou, transferi pro financeiro"
SAÍDA:
*RECADO FINANCEIRO*

Nome: Renata
Telefone: [TELEFONE]

-- Cliente entrou em contato via mundiale
-- Cliente informa que não recebeu a segunda via do boleto
-- Cliente transferido em fila para o setor responsável

EXEMPLO 4 — fala: "Luana, mundiale, internet caindo, reiniciei a ONU remotamente, ela testou e voltou normal, sem mais dúvidas, telefone 13 99123 4567" (atendimento finalizado, sem TAG)
SAÍDA:
Nome: Luana
Telefone: (13) 99123-4567

-- Cliente entrou em contato via mundiale
-- Cliente informa quedas na conexão
-- Realizado reinício remoto da ONU
-- Cliente realiza testes e confirma que a conexão normalizou
-- Sem mais dúvidas
-- Protocolo enviado
-- Atendimento encerrado`;

export function montarPrompt(e: EntradaTratativa): string {
  const modo =
    e.modo === "auto" ? "decida pela fala" : e.modo === "os" ? "CRIAÇÃO DE OS" : "REGISTRO DE ATENDIMENTO";
  const tag =
    e.tag === "auto" ? "decida pela fala" :
    e.tag === "nenhuma" ? "SEM TAG (atendimento finalizado) — não escreva linha de TAG" : `*${e.tag}*`;
  const bloco = e.blocoTecnico.trim() ? e.blocoTecnico.trim() : "(não fornecido — não inclua bloco técnico nem Defeito reclamado)";
  return `${REGRAS}

${EXEMPLOS}

=== ENTRADA ===
Formato: ${modo}
TAG: ${tag}
Telefone: ${e.telefone.trim() || "(não digitado)"}
Bloco técnico:
${bloco}

Fala do atendente:
${e.fala.trim()}

=== SAÍDA ===`;
}

export function montarAjuste(anterior: string, pedido: string): string {
  return `${REGRAS}

Abaixo está um registro já gerado. Aplique o ajuste pedido pelo atendente e devolva o registro completo, seguindo todas as regras.

REGISTRO ATUAL:
${anterior}

AJUSTE PEDIDO:
${pedido.trim()}

=== SAÍDA ===`;
}

export function limparSaida(texto: string): string {
  return texto
    .replace(/^```[a-z]*\n?/i, "")
    .replace(/\n?```\s*$/i, "")
    .trim();
}

export function tituloDe(texto: string): string {
  const linhas = texto.split("\n").map((l) => l.trim()).filter(Boolean);
  const tag = linhas.find((l) => /^\*.+\*$/.test(l));
  const nome = linhas.find((l) => l.startsWith("Nome:"))?.replace("Nome:", "").trim();
  const cab = tag ? tag.replace(/\*/g, "") : linhas.find((l) => /^\(/.test(l)) ? "OS" : linhas[0] ?? "Registro";
  const tipo = linhas[0]?.startsWith("CLIENTE ") ? "OS · " + (linhas[2] ?? "") : tag ? cab : "Finalizado";
  return nome ? `${tipo} — ${nome}` : tipo;
}
