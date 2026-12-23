"""Monta as páginas de apresentação a partir de salas/*.json. Uso: python docs/apresentacao/montar.py"""
import json
from html import escape
from pathlib import Path

from PIL import Image

AQUI = Path(__file__).parent
ORDEM = ["hub", "gaming", "reading", "watch", "content", "social", "finance"]


def img(sala, nome, alt, extra='loading="lazy"'):
    with Image.open(AQUI / "img" / sala / f"{nome}.webp") as arquivo:
        largura, altura = arquivo.size
    return f'<img src="img/{sala}/{nome}.webp" width="{largura}" height="{altura}" alt="{escape(alt)}" {extra}>'


def tela(sala, item, classe="tela"):
    legenda = f'<figcaption>{escape(item["legenda"])}</figcaption>' if item.get("legenda") else ""
    return f'<figure class="{classe}"><button class="abrir" type="button">{img(sala, item["f"], item["alt"])}</button>{legenda}</figure>'


def corpo(sala, cena):
    imgs, tipo = cena["imgs"], cena["tipo"]
    if tipo == "passos":
        botoes = "".join(f'<li><button type="button" aria-pressed="{"true" if i == 0 else "false"}">{escape(x["legenda"])}</button></li>' for i, x in enumerate(imgs))
        telas = "".join(tela(sala, {**x, "legenda": ""}).replace("<figure", f'<figure{" hidden" if i else ""}', 1) for i, x in enumerate(imgs))
        return f'<div class="passos"><ol>{botoes}</ol><div class="palco">{telas}</div></div>'
    if tipo == "compara":
        a, b = imgs
        return (f'<div class="compara"><div class="par">{img(sala, a["f"], a["alt"])}<div class="cima">{img(sala, b["f"], b["alt"])}</div></div>'
                f'<label><span>{escape(a["legenda"])}</span><input type="range" min="0" max="100" value="50" aria-label="Comparar {escape(a["legenda"])} e {escape(b["legenda"])}"><span>{escape(b["legenda"])}</span></label></div>')
    classe = "tela fone" if tipo == "celular" else "tela"
    return f'<div class="telas n{len(imgs)}">{"".join(tela(sala, x, classe) for x in imgs)}</div>'


def cena_html(sala, cena):
    novo = '<span class="novo">Novo</span>' if cena.get("novo") else ""
    onde = f'<p class="onde">{escape(cena["onde"])}</p>' if cena.get("onde") else ""
    votos = "".join(f'<button type="button" data-voto="{v}" aria-pressed="false">{t}</button>' for v, t in [("gostei", "Gostei"), ("mudar", "Mudar"), ("tirar", "Tirar")])
    return f'''<section class="cena {cena["tipo"]}" id="{cena["id"]}" data-nome="{escape(cena["titulo"])}">
<div class="fala"><h3>{escape(cena["titulo"])}{novo}</h3><p>{escape(cena["texto"])}</p>{onde}
<div class="voto" role="group" aria-label="Avaliar {escape(cena["titulo"])}">{votos}</div>
<label class="nota" hidden>O que você faria diferente?<textarea rows="2"></textarea></label></div>
{corpo(sala, cena)}</section>'''


def pagina(dados, todas):
    s, t = dados["id"], dados["tema"]
    menu = "".join(f'<a href="{x["id"]}.html"{" aria-current=page" if x["id"] == s else ""}><img src="img/{x["id"]}.svg" alt="" width="22" height="22">{escape(x["curto"])}</a>' for x in todas)
    cenas = [c for g in dados["grupos"] for c in g["cenas"]]
    assert len({c["id"] for c in cenas}) == len(cenas), s
    faixa = "".join(f'<a href="#{c["id"]}">{img(s, c["imgs"][0]["f"], "")}<span>{escape(c["titulo"])}</span></a>' for c in cenas)
    grupos = "".join(f'<div class="grupo"><h2>{escape(g["titulo"])}</h2>{"".join(cena_html(s, c) for c in g["cenas"])}</div>' for g in dados["grupos"])
    fontes = "".join(f'@font-face{{font-family:"{n}";src:url(letras/{f}) format("woff2");font-weight:100 900}}' for n, f in t.get("letras", {}).items())
    estilo = f':root{{--fundo:{t["fundo"]};--papel:{t["papel"]};--tinta:{t["tinta"]};--suave:{t["suave"]};--cor:{t["cor"]};--capa:{t["capa"]};--capa-tinta:{t["capaTinta"]};--titulo:{t["titulo"]};--texto:{t["texto"]}}}'
    return f'''<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{escape(dados["nome"])}: o que dá para fazer</title><link rel="icon" href="img/{s}.svg">
<style>{fontes}{estilo}</style><link rel="stylesheet" href="apresentacao.css"></head>
<body data-sala="{s}" data-nome="{escape(dados["nome"])}">
<nav class="salas" aria-label="Aplicativos">{menu}</nav>
<header class="capa"><div class="chamada"><h1>{escape(dados["frase"])}</h1><p>{escape(dados["resumo"])}</p></div>
<div class="vitrine">{img(s, dados["capa"]["f"], dados["capa"]["alt"], "")}</div></header>
<nav class="faixa" aria-label="Funcionalidades">{faixa}</nav>
<main>{grupos}</main>
<footer><p>Telas reais da versão {dados.get("versao", "0.4.0")}, com dados e capas fictícios.</p></footer>
<div class="placar"><span role="status"></span><button type="button" id="copiar">Copiar avaliação</button></div>
<dialog class="lupa"><button type="button" class="fechar">Fechar</button><img alt=""></dialog>
<script src="apresentacao.js"></script></body></html>'''


def main():
    todas = [json.loads((AQUI / "salas" / f"{x}.json").read_text("utf-8")) for x in ORDEM if (AQUI / "salas" / f"{x}.json").exists()]
    for dados in todas:
        (AQUI / f'{dados["id"]}.html').write_text(pagina(dados, todas), "utf-8", newline="\n")
        print(dados["id"], sum(len(g["cenas"]) for g in dados["grupos"]), "cenas")


if __name__ == "__main__":
    main()
