// Ícone de cada categoria de dinheiro, pelo nome: as iniciais do app e as criadas pela pessoa.
import type { IconName } from "./Icons";

// A primeira regra que combinar vale; "casa" e "compras" são genéricas e ficam por último.
const RULES: [RegExp, IconName][] = [
  [/internet|celular|telefon|telecom|banda larga/, "categoria-internet"],
  [/software|aplicativ|\bapps?\b|\bia\b|inteligencia artificial/, "categoria-software"],
  [/eletronic|informatica|computador|tecnologia/, "categoria-eletronicos"],
  [/viage[mn]|viajar|turismo|hospedage|hote(l|is)\b|passage(m|ns)/, "categoria-viagens"],
  [/mercado|feira|hortifruti|acougue/, "categoria-mercado"],
  [/restaurante|lanche|delivery|alimentacao|refeic|padaria|\bbar(es)?\b|\bcafes?\b/, "categoria-restaurantes"],
  [/assinatura|streaming/, "categoria-assinaturas"],
  [/transporte|combustivel|gasolina|\bcarros?\b|\bmotos?\b|\buber\b|\btaxi\b|onibus|metro\b|estacionamento|pedagio/, "categoria-transporte"],
  [/roupa|vestuario|acessorio|calcado|sapato|\bmoda\b/, "categoria-roupas"],
  [/\bpets?\b|anima(l|is)\b|cachorro|\bgatos?\b|veterinari/, "categoria-animais"],
  [/academia|esporte|treino|ginastica|corrida/, "categoria-esportes"],
  [/beleza|cuidado|cabelo|barbe|salao|estetica|cosmetic|higiene/, "categoria-cuidados"],
  [/saude|farmacia|remedio|medic|dentista|psicolog|terapia/, "categoria-saude"],
  [/educacao|curso|escola|faculdade|estudo|livro|papelaria/, "categoria-educacao"],
  [/lazer|cinema|\bshows?\b|jogos?\b|passeio|diversao|hobb/, "categoria-lazer"],
  [/presente|doac/, "categoria-presentes"],
  [/imposto|tributo|\bip(tu|va)\b|\birpf\b/, "categoria-impostos"],
  [/\btaxas?\b|tarifa|\biof\b|\bjuros\b|\bmultas?\b|anuidade/, "categoria-taxas"],
  [/salario|receita|renda/, "i-entrada"],
  [/moradia|aluguel|condominio/, "categoria-moradia"],
  [/manutencao|reforma|moveis|\bcasa\b/, "categoria-casa-manutencao"],
  [/compras?\b|shopping|\blojas?\b/, "categoria-compras"],
];

const plain = (name: string) => name.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR");

/** `null` é gasto sem categoria. Nome que nenhuma regra conhece recebe a etiqueta. */
export function categoryIcon(name: string | null): IconName {
  if (name === null) return "categoria-identificar";
  const text = plain(name);
  return RULES.find(([rule]) => rule.test(text))?.[1] ?? "i-etiqueta";
}
