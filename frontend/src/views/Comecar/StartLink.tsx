// A ação discreta para /comecar nos estados vazios, no Hoje do primeiro uso e em Ajustes (R-2 itens
// 3 e 4).
import ActionLink from "../../components/ActionLink";

export default function StartLink() {
  return <ActionLink icon="i-caminho" to="/comecar">Ver como começar</ActionLink>;
}
