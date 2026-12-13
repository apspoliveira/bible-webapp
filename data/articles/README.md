# Artigos de sites adventistas

Artigos descarregados por `scripts/import_article_sites.py`. Cada site tem a sua
pasta, com um ficheiro JSON por número: o título, o autor, a data, o endereço e os
parágrafos de cada artigo.

```
data/articles/
├── ministry/issues/<ano>-<mês>.json           https://www.ministrymagazine.org/archive/ (1928 até hoje)
├── ssnet/issues/<trimestre ou ano-mês>.json   https://ssnet.org (lição diária, apoio aos professores, comentários)
├── revista-adventista/issues/<ano>-<mês>.json https://www.revistaadventista.com.br (artigos, colunas, editoriais, entrevistas)
├── licoes/issues/<língua>-<trimestre>.json    lições da Escola Sabatina (API da Adventech, licença MIT): adultos,
│                                              professor, universitários e notas de Ellen White, em pt, es e en
├── amazing-facts/issues/…json                 https://www.amazingfacts.org: os livros grátis e os estudos bíblicos
│                                              (en, pt, es)
└── internet-archive/issues/<identificador>.json  livros das editoras da Igreja (Review and Herald, Pacific Press,
                                               Southern Publishing…) com texto integral (OCR) no Internet Archive
```

## Critério de qualidade

Só entra conteúdo de estudo bíblico de fontes oficiais ou reconhecidas:
- **Sem notícias, blogues nem devocionais curtos.** Ficam de fora o Novo Tempo, o Nuevo Tiempo, as notícias e os devocionais da Amazing Facts, e as notícias da Revista Adventista.
- **Internet Archive:** só livros das editoras da Igreja. Ficam de fora:
  - revistas como Liberty, Listen e Junior Guide;
  - os itens só de empréstimo;
  - as obras de Ellen G. White, que já estão na coleção Espírito de Profecia;
  - os livros com menos de 50 versículos citados (história, culinária, livros escolares).
- **Transcrições da 3ABN e da Amara** (em `data/media/`): só entram na biblioteca as que citam pelo menos 5 versículos. As que ficam de fora estão em `data/media/rejected.json`.

## Revistas académicas (PDF)

O Kerygma (UNASP, em português) e a JAAS (Journal of Asia Adventist Seminary, AIIAS) são descarregados como PDF com `scripts/download_journal_pdfs.py kerygma|jaas`. Ficam em `data/magazines/<revista>/<língua>/` e são importados com `scripts/import_magazine_pdfs.py`.

Algumas fontes não puderam ser usadas porque recusam programas:
- AUSS e Journal of Adventist Mission Studies (Digital Commons da Andrews);
- Adventist Review, BRI e Associação Ministerial;
- Adventist Archives.

Cada número torna-se uma revista na biblioteca
(`study-library.html?collection=magazine`, ficheiros em `data/study-books/revistas/<site>/`,
catálogo `data/study-books/magazines.json`). Cada artigo é uma secção, e a
primeira linha da secção tem a ligação «Ler no site» para a página original.

```bash
python3 scripts/import_article_sites.py                          # todos os sites
python3 scripts/import_article_sites.py --site ssnet --site revista-adventista
python3 scripts/import_article_sites.py --site licoes --site amazing-facts
python3 scripts/import_article_sites.py --site internet-archive --limit 20
python3 scripts/import_article_sites.py --site ministry          # lento: 10 s entre pedidos (robots.txt); retoma onde parou
python3 scripts/import_article_sites.py --rebuild                # só reconstruir os livros
```

Os direitos dos textos pertencem aos respetivos autores e publicações. São para estudo pessoal.
