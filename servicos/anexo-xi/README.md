# Ocupações permitidas ao MEI (Anexo XI)

- `Anexo_XI.txt`: texto do PDF oficial da Receita (`pdftotext -layout`), baixado em 10/12/2026.
- `ler_anexo_xi.py`: lê esse texto e gera as 471 ocupações (ocupação, CNAE, descrição, ISS, ICMS, tabela).
- O resultado fica em `packages/regras/dados/ocupacoes-mei.json`, com o sha256 do PDF.
- O workflow `anexo-xi` confere todo mês se o PDF da Receita mudou.
