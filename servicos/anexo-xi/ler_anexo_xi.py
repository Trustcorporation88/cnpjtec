import re, json, sys
txt = open(sys.argv[1], encoding="utf-8").read()
CNAE = re.compile(r"\d{4}-\d/\d{2}")
linhas = txt.replace("\f", "\n").split("\n")
tabela = "A"
blocos, atual = [], []
for l in linhas:
    if l.strip() == "TABELA B":
        if atual: blocos.append((tabela, atual)); atual = []
        tabela = "B"; continue
    if not l.strip() or l.strip().startswith(("OCUPAÇÃO", "ANEXO XI", "(Anexo XI", "(arts.", "Permitidas", "TABELA", "(Fl.")) or re.match(r"^\s*\d+\s*$", l):
        if atual: blocos.append((tabela, atual)); atual = []
        continue
    atual.append(l)
if atual: blocos.append((tabela, atual))
# Bloco com duas linhas de CNAE vira dois; bloco sem CNAE é continuação da ocupação anterior.
separados = []
for tab, b in blocos:
    idx = [i for i, l in enumerate(b) if CNAE.search(l)]
    if len(idx) <= 1:
        separados.append((tab, b)); continue
    for k, i in enumerate(idx):
        fim = idx[k + 1] if k + 1 < len(idx) else len(b)
        separados.append((tab, b[i:fim]))
itens, problemas = [], []
for tab, b in separados:
    com = [l for l in b if CNAE.search(l)]
    if len(com) == 0 and itens:
        itens[-1]["ocupacao"] = re.sub(r"\s+", " ", itens[-1]["ocupacao"] + " " + " ".join(x.strip() for x in b)).replace("/ ", "/").strip()
        continue
    if len(com) != 1:
        problemas.append((len(com), b)); continue
    lc = com[0]; m = CNAE.search(lc); pos = m.start()
    resto = lc[m.end():]
    mm = re.match(r"^(.*?)\s+([SN])\s+([SN])\s*$", resto) or re.match(r"^(.*?)\s*([SN])\s+([SN])\s*$", resto)
    if not mm:
        problemas.append(("sn", b)); continue
    desc_ini = m.end() + (len(resto) - len(resto.lstrip())) if mm.group(1).strip() else m.end() + 2
    ocup, desc = [], []
    for l in b:
        if l is lc:
            ocup.append(l[:pos]); desc.append(mm.group(1))
        else:
            # A ocupação pode passar da coluna do CNAE; a descrição começa na coluna dela.
            corte = None
            for g in re.finditer(r"\s{2,}(?=\S)", l):
                if g.end() >= desc_ini - 3:
                    corte = g.end(); break
            if l.strip() and len(l) - len(l.lstrip()) >= desc_ini - 3:
                corte = 0
            if corte is None:
                ocup.append(l); desc.append("")
            else:
                ocup.append(l[:corte]); desc.append(l[corte:])
    j = lambda xs: re.sub(r"/ ", "/", re.sub(r"\s+", " ", " ".join(x.strip() for x in xs if x.strip()))).strip()
    itens.append({"ocupacao": j(ocup), "cnae": m.group(0), "descricao": j(desc), "iss": mm.group(2) == "S", "icms": mm.group(3) == "S", "tabela": tab})
# Uma célula em que a letra "E" da descrição colou na coluna do ISS no PDF.
for x in itens:
    if x["cnae"] == "3314-7/06":
        x["descricao"] = "MANUTENÇÃO E REPARAÇÃO DE MÁQUINAS, APARELHOS E EQUIPAMENTOS PARA INSTALAÇÕES TÉRMICAS"
print(len(itens), "itens;", len(problemas), "problemas", file=sys.stderr)
for p in problemas[:10]: print("PROB", p, file=sys.stderr)
json.dump(itens, open(sys.argv[2], "w"), ensure_ascii=False, indent=1)
