// Motivo curto de um OFX que não foi lido. Só os códigos que têm orientação própria; os demais seguem
// com a mensagem genérica de quem chama. Nunca repete conteúdo do arquivo.
const STATUS = "O status do extrato impede a leitura. Exporte o OFX de novo no banco.";
const OFX_FAILURES: Record<string, string> = {
  ofx_currency_unsupported: "O extrato ou um lançamento não confirma a moeda em reais. Peça ao banco um OFX em BRL.",
  ofx_status_error: STATUS,
  ofx_truncated: "O arquivo OFX parece incompleto. Exporte o extrato de novo no banco.",
};

export const ofxFailure = (code: string): string | undefined => OFX_FAILURES[code];
