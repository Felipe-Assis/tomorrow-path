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

# R3: todos estes casos percorrem célula/cabeçalho, prévia, transporte e registro.
CASES += [
    (f"r3-sep-{i}", sep.join(("111", "222", "333", "44")), ("111", "222", "333", "44"))
    for i, sep in enumerate(
        (" \u2011 ", " \u2013 ", " \u2212 ", " \u200b ", "\u2009", "\u00a0", "\u202f", "\ufeff")
    )
]
CASES += [
    ("r3-cpf-label", "CPF: 111 \u2013 222 \u2013 333 \u2013 44", ("111", "222", "333", "44")),
    ("r3-transfer-nfd", "transfere\u0302ncia amélia çorrea", ("amélia", "çorrea")),
    ("r3-agency-nfd", "age\u0302ncia: 4321", ("4321",)),
    ("r3-pix-zw", "pi\u200bx amélia çorrea", ("amélia", "çorrea")),
    ("r3-pix-mn", "p\u0338i\u034fx amélia çorrea", ("amélia", "çorrea")),
    ("r3-agency-mn", "a\u0338gência: 4321", ("4321",)),
    ("r3-agency-accent", "ÁGÉNCÍA: 4321", ("4321",)),
    ("r3-pix-accent", "PÍX amélia çorrea", ("amélia", "çorrea")),
    ("r3-cpf-cf", "C\u200eP\ufeffF: 11122233344", ("11122233344",)),
    ("r3-cpf-wide", "ＣＰＦ: １１１２２２３３３４４", ("11122233344", "１１１")),
    (
        "r3-card-wide",
        "９８７６ ５４３２.１０９８ ７６５４",
        ("9876", "5432", "1098", "7654", "９８７６"),
    ),
    ("r3-phone-zw", "Ｔｅｌ: 98888 \u200b 7777", ("98888", "7777")),
    ("r3-account-dash", "C/C: 12345 \u2212 X", ("12345",)),
    ("r3-cnpj-dash", "CNPJ: 11 \u2011 222.33 \u2013 30001 \u2212 44", ("11", "222", "30001", "44")),
    ("r3-mail-cf", "joao/conta@exam\u200bple.test", ("joao", "conta", "example")),
]

R3_EXPECTED = [
    (f"r3-url-{i}", url, "[URL]")
    for i, url in enumerate(
        (
            "https://banco.example.test/extrato?token=segredoSinteticoAlfa",
            "https://banco.example.test/recibo/segredoSinteticoAlfa",
            "https://banco.example.test/extrato?token=abc123def",
            "WWW.banco.example.test/recibo/segredoSinteticoAlfa",
            "banco.example.test/recibo/segredoSinteticoAlfa",
            "custom://usuario:senha@banco.example.test/caminho",
            "https://banco.example.test/recibo/segredoSinteticoAlfa,",
            "https\u200b://banco.example.test/extrato?token=segredoSinteticoAlfa",
            "www.banco.example.test?token=segredoSinteticoAlfa",
            "custom://segredoSinteticoAlfa",
            "banco.example.test./recibo/segredoSinteticoAlfa",
            "banco.x/recibo/segredoSinteticoAlfa",
        )
    )
]
R3_EXPECTED += [
    (f"r3-punct-{i}-{j}", text + punct, text + punct)
    for i, text in enumerate(
        ("Data: 02/11/2026", "Valor: R$ -12,34", "Data: 2026-11-02", "US$ +1,234.56")
    )
    for j, punct in enumerate((",", ";", ".", ":", "!", "?"))
]
R3_EXPECTED += [
    ("r3-adjacent", "CPF: 11122233344 R$ 12,34.", "CPF: [NUMERO] R$ 12,34."),
    ("r3-spaces", "R$\u00a0-12,34 US$\u202f+56.78", "R$ -12,34 US$ +56.78"),
    ("r3-minus", "R$ \u221212,34", "R$ -12,34"),
    ("r3-words", "CAFÉ pi\u200bxel LOJA a\u0338zul", "CAFÉ pixel LOJA a\u0338zul"),
    ("r3-bad-money", "R$ 12345678,901.", "[NUMERO]."),
    ("r3-url-currency", "R$ www.example.test", "R$ [URL]"),
]

R4_URLS = [
    (f"r4-url-{i}", url, "[URL]")
    for i, url in enumerate(
        (
            "banco.example.test?token=segredoSinteticoAlfa",
            "https://banco.example.test?token=segredoSinteticoAlfa",
            "banco.example.test#segredoSinteticoAlfa",
            "banco.example.test:443?token=segredoSinteticoAlfa",
            "banco.example.test./#segredoSinteticoAlfa",
            "banco.x#segredoSinteticoAlfa",
            "banco.exam\u200bple.test?token=segredoSinteticoAlfa",
        )
    )
]

R4_CELLS = [
    ("r4-pix-phone", "+5521988887777", "[NUMERO]"),
    ("r4-pix-label", "Chave Pix", "[TEXTO]"),
    ("r4-pix-type", "PIX", "[TEXTO]"),
    ("r4-name", "AMELIA CORREA", "[TEXTO]"),
    ("r4-cpf-value", "CPF:11122233344 14,56", "[NUMERO]"),
    ("r4-cnpj-value", "CNPJ:11.222.333/0001-44 R$ 12,34.", "[NUMERO]"),
    ("r4-cpf-paren", "Compra (CPF:11122233344) -12,34", "[NUMERO]"),
    ("r4-two-values", "R$ -12,34, R$ 56,78.", "[NUMERO]"),
    ("r4-ocr", "D0C AMELIA CORREA", "[NUMERO]"),
    ("r4-cyrillic", "P\u0406X AMELIA CORREA", "[TEXTO]"),
    ("r4-control-prefix", "pi\u0000x AMELIA CORREA", "[TEXTO]"),
    ("r4-control-number", "111 \u0081 222 \u0081 333 \u0081 44", "[NUMERO]"),
]

R4_HEADERS = [
    ("r4-header-cpf", "CPF:11122233344 14,56", "CPF:[NUMERO] 14,56"),
    (
        "r4-header-cnpj",
        "CNPJ:11.222.333/0001-44 R$ 12,34.",
        "CNPJ:[NUMERO] R$ 12,34.",
    ),
    (
        "r4-header-cpf-paren",
        "Compra (CPF:11122233344) -12,34",
        "Compra (CPF:[NUMERO]) -12,34",
    ),
    ("r4-header-money-comma", "R$ -12,34, R$ 56,78.", "R$ -12,34, R$ 56,78."),
]
