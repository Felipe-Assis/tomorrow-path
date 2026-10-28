// Ponto de extensão do Ano (Task 18): cada bloco registrado no backend por `register_year_block`
// chega em `YearView.blocks` com a sua `key`. X-3, X-9 e X-10 acrescentam aqui o componente da chave;
// bloco sem componente fica de fora, sem quebrar a tela.
import type { ComponentType } from "react";
import type { components } from "../../api/types";
import PassosFc from "./PassosFc";
import LastFmBlock from "../Ajustes/LastFm/Bloco";
import Humor from "./Humor";

export type YearBlock = components["schemas"]["YearBlock"];
export type BlockProps = { block: YearBlock; year: number };

export const BLOCKS: Record<string, ComponentType<BlockProps>> = { passos_fc: PassosFc, lastfm: LastFmBlock, humor: Humor };

export function YearBlocks({ blocks, year }: { blocks: YearBlock[]; year: number }) {
  const known = blocks.filter((block) => BLOCKS[block.key]);
  if (!known.length) return null;
  return (
    <div className="ano-blocks">
      {known.map((block) => {
        const Block = BLOCKS[block.key];
        return <Block key={block.key} block={block} year={year} />;
      })}
    </div>
  );
}
