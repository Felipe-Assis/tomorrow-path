"""Casos sintéticos da revisão A-1, compartilhados pelas regressões pura e HTTP."""

CASES = [
    ("brackets", "PIX [NOME SINTETICO]", ("NOME", "SINTETICO")),
    ("cpf-name", "PIX 111.222.333-44 NOME SINTETICO", ("111.222.333-44", "NOME", "SINTETICO")),
    ("date-name", "TED 02/11 NOME SINTETICO", ("NOME", "SINTETICO")),
    ("pag-brackets", "PAG* [NOME SINTETICO]", ("NOME", "SINTETICO")),
    ("split-name", "PIX NOME [TESTE] SINTETICO", ("NOME", "TESTE", "SINTETICO")),
    ("mail-decimal", "123.45@example.test", ("123.45@example.test",)),
    ("mail-sign", "+12345678901@example.test", ("+12345678901@example.test",)),
    ("pix-mail", "PIX 123.45@example.test", ("123.45@example.test",)),
    ("cpf-sign", "CPF: +11122233344", ("11122233344",)),
    ("cnpj-sign", "CNPJ: +11222333000144", ("11222333000144",)),
    ("phone-local", "Tel: 98888-7777", ("98888", "7777")),
    ("phone-dot", "Tel 21 98888.7777", ("98888", "7777")),
    ("account-slash", "C/C: 12345", ("12345",)),
    ("uuid", "123e4567-e89b-42d3-a456-426614174000", ("123e4567", "426614174000")),
    ("name-date", "PIX NOME 02/11 SINTETICO", ("NOME", "SINTETICO")),
    ("name-cpf", "TED NOME 111.222.333-44 SINTETICO", ("NOME", "111.222.333-44", "SINTETICO")),
    ("malformed-money", "R$ 12345678,901", ("12345678",)),
    ("malformed-date", "12345678/02/11", ("12345678",)),
    ("ambiguous-decimal", "123,45,678", ("123,45,678",)),
    ("money-suffix", "12345678,90@example.test", ("12345678",)),
    ("internal-marker", "PIX \ue000\ue100\ue001 NOME SINTETICO", ("NOME", "SINTETICO")),
    ("card-partial", "9876 *1234", ("9876", "1234")),
    ("name-pipe", "PIX | NOME SINTETICO", ("NOME", "SINTETICO")),
    ("name-semicolon", "PIX ; NOME SINTETICO", ("NOME", "SINTETICO")),
    ("name-tab", "PIX\tNOME SINTETICO", ("NOME", "SINTETICO")),
    ("name-newline", "PIX\nNOME SINTETICO", ("NOME", "SINTETICO")),
]

CASES += [
    ("cpf-spaces", "111 222 333 44", ("111", "222", "333", "44")),
    ("cpf-mixed", "111.222 333-44", ("111", "222", "333", "44")),
    ("cpf-mixed2", "111 222.333 44", ("111", "222", "333", "44")),
    ("cpf-decimals", "111.22 2333.44", ("111", "22", "2333", "44")),
    ("cnpj-mixed", "11 222.33 30001 44", ("11", "222", "33", "30001", "44")),
    ("card-mixed", "9876 5432.1098 7654", ("9876", "5432", "1098", "7654")),
    ("phone-space", "Tel: 98888 7777", ("98888", "7777")),
    ("phone-short", "Tel: 9888 7777", ("9888", "7777")),
    ("reference-space", "referência 123 456", ("123", "456")),
    ("mail-slash", "joao/conta@example.test", ("joao", "conta@example")),
    ("mail-apostrophe", "o'neill@example.test", ("o'", "neill")),
    ("account-x", "Conta: 12345-X", ("12345", "-X")),
    ("account-space", "C/C: 12345 6", ("12345", "6")),
    ("pix-sign-phone", "Chave Pix: +21988887777", ("21988887777",)),
    ("pix-sign-cpf", "Chave Pix: +11122233344", ("11122233344",)),
    ("pix-decimal", "Chave Pix: 111222333.44", ("111222333", "44")),
    ("cpf-adjacent", "CPF: 111.222.333-44", ("111", "222", "333", "44")),
    ("cnpj-adjacent", "CNPJ: 11.222.333/0001-44", ("11", "222", "333", "0001", "44")),
    ("cpf-plain-adjacent", "CPF: 11122233344", ("11122233344",)),
]

CONTROLS = [
    "03/10/2026 -14,56",
    "14,56",
    "Data: 03/10/2026.",
    "R$ 12,34 R$ 56,78",
    "-111.22 +2333.44",
    "123456",
    "+12345678901",
    "R$ 123.456.789",
    "US$ -1,234.56",
]

ADJACENT = [
    ("CPF: 111.222.333-44 03/10/2026 -14,56", "CPF: [NUMERO] 03/10/2026 -14,56"),
    ("CNPJ: 11.222.333/0001-44 03/10/2026 -14,56", "CNPJ: [NUMERO] 03/10/2026 -14,56"),
    ("CPF: 11122233344 14,56", "CPF: [NUMERO] 14,56"),
]

CASES += [
    ("decimal-run", "12,34 56,78", ("12,34", "56,78")),
    ("long-integer", "1234567", ("1234567",)),
    ("account-sign-space", "1234 -5", ("1234", "-5")),
    ("mixed-sign-run", "12,34 +56,78", ("12,34", "56,78")),
    ("mixed-currency-run", "1234 R$ 56,78", ("1234", "56,78")),
    ("name-label-word", "PIX NOME Conta", ("NOME", "Conta")),
    ("name-label-middle", "PIX NOME Agência SINTETICO", ("NOME", "Agência", "SINTETICO")),
    ("loose-dots", "111 . 222 . 333 - 44", ("111", "222", "333", "44")),
    ("loose-slashes", "11 / 222 / 333 / 0001 / 44", ("11", "222", "333", "0001", "44")),
    ("loose-mixed", "111. 222 / 333 - 44", ("111", "222", "333", "44")),
]
