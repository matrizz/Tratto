import { useMemo, useState } from "react";
import { FileText, HardDrive, History, Search, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "@/components/ui/item";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { RegistroHistorico } from "@/lib/types";

interface HistoricoProps {
  itens: RegistroHistorico[];
  atualId: string | null;
  onAbrir: (r: RegistroHistorico) => void;
  onApagar: (id: string) => void;
}

const fmt = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export function Historico({ itens, atualId, onAbrir, onApagar }: HistoricoProps) {
  const [busca, setBusca] = useState("");
  const [apagando, setApagando] = useState<RegistroHistorico | null>(null);

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return q ? itens.filter((r) => r.texto.toLowerCase().includes(q)) : itens;
  }, [itens, busca]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <History className="size-4 text-muted-foreground" /> Histórico
        </CardTitle>
        <CardDescription className="flex items-center gap-1.5">
          <HardDrive className="size-3.5" /> Salvo neste navegador
        </CardDescription>
        <CardAction>
          <Badge variant="secondary">{itens.length}</Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <InputGroup className="sm:max-w-80">
          <InputGroupInput value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar nome, TAG, código…" aria-label="Buscar no histórico" />
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
        </InputGroup>

        {filtrados.length === 0 ? (
          <Empty className="border border-dashed">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <History />
              </EmptyMedia>
              <EmptyTitle>{itens.length ? "Nada encontrado" : "Nenhuma tratativa ainda"}</EmptyTitle>
              <EmptyDescription>
                {itens.length ? "Tente outro nome, TAG ou código." : "As tratativas geradas aparecem aqui para copiar de novo."}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ItemGroup className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {filtrados.map((r) => (
              <Item key={r.id} variant={r.id === atualId ? "muted" : "outline"} size="sm" className="relative">
                <ItemMedia variant="icon">
                  <FileText />
                </ItemMedia>
                <ItemContent className="min-w-0">
                  <ItemTitle className="w-full">
                    <button type="button" onClick={() => onAbrir(r)} className="truncate text-left after:absolute after:inset-0 focus-visible:outline-none">
                      {r.titulo}
                    </button>
                  </ItemTitle>
                  <ItemDescription>{fmt.format(new Date(r.criadoEm))}</ItemDescription>
                </ItemContent>
                <ItemActions className="relative z-10">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button variant="ghost" size="icon-sm" onClick={() => setApagando(r)} aria-label={`Apagar ${r.titulo}`}>
                        <Trash2 />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Apagar</TooltipContent>
                  </Tooltip>
                </ItemActions>
              </Item>
            ))}
          </ItemGroup>
        )}
      </CardContent>

      <AlertDialog open={apagando !== null} onOpenChange={(aberto) => !aberto && setApagando(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apagar esta tratativa?</AlertDialogTitle>
            <AlertDialogDescription>
              "{apagando?.titulo}" sai do histórico e não dá para desfazer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => { if (apagando) onApagar(apagando.id); setApagando(null); }}
            >
              Apagar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
