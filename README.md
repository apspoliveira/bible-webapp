# Explorador e ferramentas bíblicas

Aplicação web estática para prática de memorização, consulta de recursos de
estudo e exploração de referências cruzadas.

**Perdido na estrutura? Veja o [mapa do projeto](docs/MAPA.md).**

## Executar localmente

1. Instale Python 3 e PyMuPDF (`python -m pip install pymupdf`).
2. Execute `start_server.bat` (o browser só abre depois de o servidor responder; feche uma instância antiga antes de iniciar outra).
3. Abra <http://localhost:8791/>. O explorador de referências está em
<http://localhost:8791/crossrefs.html>, a maratona TSK em
<http://localhost:8791/daily-crossrefs.html> e a cadeia Thompson em
   <http://localhost:8791/tcr-chain.html>.

### Interface (React)

A aplicação abre em <http://localhost:8791/app/>; o endereço `/` também redireciona para lá.
A interface é feita em React 19 + TypeScript, com Tailwind CSS 4, componentes
acessíveis Radix, pesquisa global (Ctrl+K) e modo claro/escuro. O código está em
`frontend/` e o resultado compilado em `app/`, que é servido pelo `serve.py`.
Para usar a aplicação não é preciso Node.js, porque `app/` já vem compilado.

- Páginas já reescritas em React: Início, Maratona TSK, Ranking de palavras a cores
  e Versículos mais comentados. Usam os mesmos módulos e dados de `src/js/` e
  `data/`, e o progresso guardado no navegador é o mesmo.
- As restantes páginas (prática, explorador de referências, cadeia Thompson,
  comentário, biblioteca, marcar palavras, Gemini) continuam a ser as páginas HTML
  existentes, abertas dentro da nova interface. `src/js/app-shell.js` deteta isso,
  esconde a navegação antiga e mantém o endereço, o título, o tema e o botão
  «Voltar» sincronizados. `src/css/design-system.css` aplica-lhes a mesma paleta e
  tipografia. Cada página pode ser migrada para React individualmente: basta
  acrescentá-la a `NATIVE_ROUTES` em `frontend/src/lib/routes.ts` e ao router em
  `frontend/src/main.tsx`.
- A pesquisa (Ctrl+K) encontra ferramentas e abre passagens, por exemplo
  «João 3:16» ou «sl 23», na prática de memorização ou no comentário.

Para alterar a interface (requer Node.js 20 ou superior):

```
cd frontend
npm install
npm run dev     # http://localhost:5173/app/ (com o serve.py a correr na porta 8791)
npm run build   # verifica os tipos e atualiza app/
```

Após atualizar o servidor, feche a instância antiga antes de executar
`start_server.bat` novamente. Se a porta 8791 estiver ocupada por uma versão
antiga, o arranque informa que é necessário fechá-la.

### Assistente de estudo com IA local

O botão «Assistente IA» está disponível na aplicação, nas páginas anteriores. Por predefinição, a primeira pergunta descarrega
automaticamente o modelo gratuito Qwen2.5 0.5B (mais de 500 MB) e executa-o
no próprio dispositivo, sem conta nem servidor de IA. As perguntas não são
enviadas ao fornecedor do modelo. O navegador pode eliminar a sua cache; nesse
caso o modelo precisa de ser descarregado novamente. Este modelo pequeno é
limitado, pode ser lento e exige memória e um navegador compatível com WebAssembly.
O Android requer uma nova compilação do APK e ainda não foi testado num aparelho.

Como alternativa avançada, pode escolher Ollama para usar um modelo maior:

1. Instale o [Ollama](https://ollama.com/download) e inicie-o em
   `127.0.0.1:11434`. Desative as funções cloud, seguindo a
   [documentação oficial](https://docs.ollama.com/faq#how-do-i-disable-ollamas-cloud-features),
   e reinicie o Ollama. A app não consegue verificar a configuração do serviço.
2. Num computador com cerca de 16 GB de RAM, experimente
   `ollama pull qwen3.5:9b` (cerca de 7 GB de descarga, mais memória durante a
   execução). É uma sugestão, não uma garantia de velocidade ou qualidade.
   Pode instalar e escolher outros modelos locais compatíveis.
3. Abra o assistente, atualize a lista de modelos e confirme o modo local.
   A pergunta e o contexto opcional seguem para o Ollama; o texto selecionado só
   é recolhido ao clicar em «Usar texto selecionado». A conversa e o contexto
   anterior são reenviados durante a conversa, ficam apenas na memória da
   página e podem ser limpos com «Nova conversa». Consulte as fontes bíblicas:
   o modelo pode inventar referências ou errar.

No modo Ollama, não é instalado nem descarregado um modelo automaticamente. Para evitar serviços
externos, não use modelos cloud e desative a cloud no Ollama; a confirmação
depende da configuração feita pelo utilizador, não de uma verificação da app.
No Android, `127.0.0.1` refere-se ao próprio dispositivo: o serviço no computador
não é automaticamente acessível, e esta integração não foi validada no APK.

### Gemini Notebook (pré-visualização)

Em «Biblioteca → Gemini Notebook» pode listar, criar e renomear cadernos,
adicionar ligações HTTPS públicas e consultar o estado das fontes. Esta API não
disponibiliza ainda resumos, transcrições ou respostas. O utilizador escolhe cada
ligação: não são enviados automaticamente livros, textos ou ficheiros locais.
As fontes são guardadas na conta Google; respeite os direitos dos conteúdos.

Para configurar:

1. Use uma conta Google pessoal e inicie sessão uma vez em
   <https://notebook.google.com>. Contas Workspace não são suportadas na prévia.
2. Crie ou selecione um projeto Google Cloud e ative a
   [Gemini Notebook API](https://console.cloud.google.com/apis/library/notebook.googleapis.com).
3. Configure o ecrã de consentimento OAuth, incluindo o âmbito
   `https://www.googleapis.com/auth/notebook`. Se a aplicação estiver em teste,
   adicione a conta pessoal como utilizador de teste.
4. Crie um cliente OAuth do tipo **aplicação Web** e adicione a origem exata
   da app, por exemplo `http://localhost:8791`, às origens JavaScript autorizadas.
   Introduza o ID do cliente na página e escolha «Ligar ao Google».

O token temporário permanece apenas na memória da página e os pedidos são feitos
diretamente ao Google. Fechar a página ou terminar sessão elimina o token local;
para revogar a autorização, utilize as definições da conta Google. É necessária
Internet. A API é gratuita durante a pré-visualização, sujeita a
[limites e quotas](https://developers.google.com/notebook/docs/rate-limits);
as condições podem mudar posteriormente.

Na prática de versículo único, abra «Encontrar um versículo para este momento»
e escolha um tema para ler sugestões na tradução atual ou iniciar a prática.
As sugestões são uma seleção fixa, não uma avaliação das suas necessidades:
os versículos desse tema já consultados na prática aparecem primeiro, por ordem
de consulta. O histórico começa com as novas consultas após esta atualização,
fica apenas no navegador e pode ser apagado no próprio painel. A lista de
memorização e os restantes dados não são apagados.

No separador «Ficheiro .md / prática livre», escolha «Prática livre (sem
ficheiro)» para escrever versículos de vários livros, uma referência por linha
(por exemplo, `João 3:16 ` e `Romanos 8:28 `). Tal como no editor de ficheiros,
Tab completa as palavras a partir da Bíblia ACF e Enter inicia outra linha. O
rascunho é guardado neste navegador, mesmo ao mudar para um ficheiro; pode voltar
a abri-lo pelo mesmo botão ou descarregá-lo como Markdown. «Limpar prática
livre» apaga o rascunho depois de confirmar, sem alterar ficheiros. Limpar os
dados do navegador também elimina o rascunho, pelo que deve descarregá-lo para
uma cópia externa.

O servidor só aceita ligações do próprio computador. A extração de excertos de
*The Desire of Ages* usa o PDF `en_DA.pdf` em `Downloads` e só é feita quando
se abre um excerto.

### Tradução local dos excertos

Nos livros de estudo e no Espírito de Profecia, ative «Traduzir automaticamente»
na pesquisa por versículo para ver em português o excerto e o contexto próximo,
ao lado do original. Também se aplica aos comentários dos versículos. A leitura
integral dos livros não é traduzida. O processamento ocorre no próprio
computador, sem enviar o texto a serviços externos; a primeira tradução pode
demorar e a tradução automática pode conter erros. As marcas do original e da
tradução são independentes.

A opção requer Argos Translate e o modelo inglês–português instalados no mesmo
Python que inicia o servidor. Se faltarem, instale-os uma vez com:

```
python -m pip install argostranslate
python -c "import argostranslate.package as p; p.update_package_index(); p.install_from_path(next(x for x in p.get_available_packages() if x.from_code == 'en' and x.to_code == 'pt').download())"
```

O descarregamento inicial do modelo requer Internet, mas a tradução funciona
localmente depois de instalado. Reinicie o servidor após atualizar a aplicação.

No explorador de referências cruzadas pode escolher o testamento e o âmbito dos
livros, incluir ou excluir referências em intervalo, limitar as ligações por
versículo, percorrer a rede em largura ou profundidade e ordenar/priorizar os
resultados por proximidade, ligações recebidas ou ligações próprias. A exploração
pára ao atingir o máximo de ligações listadas, mesmo que a profundidade pedida
seja maior; os resultados indicam o nível alcançado e o aviso informa quando esse
limite interrompe a pesquisa. As métricas de ligações recebidas contam apenas os
versículos alcançados na exploração.
O ponto de partida pode ser um versículo, um intervalo no mesmo capítulo ou
entre capítulos, ou o capítulo inicial inteiro. Para intervalos, escolha os
capítulos e versículos inicial e final; a opção «Explorar o capítulo inicial
inteiro» inclui todos os versículos desse capítulo. O filtro «Incluir referências
cruzadas que abrangem vários versículos» continua a controlar as ligações
encontradas, não o intervalo de partida.
Uma passagem é listada uma vez por cada versículo de origem distinto que a
referencia, mostrando as ligações repetidas e a respetiva origem.
O âmbito dos livros permite combinar grupos canónicos e temáticos (por exemplo,
Pentateuco, livros históricos, profetas maiores/menores, Evangelhos, cartas e
literatura apocalíptica) ou selecionar livros individuais; a pesquisa pode
filtrar essa lista por nome.
O ficheiro de resultados descarregado recebe o nome do versículo inicial, por
exemplo, `lucas 1-1.txt` (o `:` é substituído por `-` para ser compatível com
nomes de ficheiro no Windows).

Na página «Maratona TSK» (`daily-crossrefs.html`), pode percorrer ou descarregar
todo o índice TSK incluído na aplicação, pesquisar referências de origem e
destino, filtrar por livro e capítulo e praticar com cartões. O catálogo é
paginado; a memorização é marcada por passagem de origem e guardada no navegador.
O índice contém milhares de ligações e não pretende ser uma lista universal de
todas as relações bíblicas.

No «Explorador de referências cruzadas» (`crossrefs.html`), pode priorizar a
exploração ou ordenar os resultados pela pontuação do ranking ponderado de
palavras coloridas, normalizada pelo número de palavras de cada versículo. Para
referências que abrangem vários versículos, usa-se a média destas densidades.
Referências que contêm palavras coloridas também presentes no versículo de
origem recebem prioridade significativa na ordenação. Nos textos apresentados,
as palavras coloridas são exibidas com as respetivas cores e sublinhado.
A lista pode ser copiada com o texto dos versículos ou apenas com as referências.

Na opção «Ranking ponderado de palavras a cores» da prática `.md`, o ranking
(`highlight-ranking.html`) percorre todos os versículos ACF e conta as palavras
destacadas pelas mesmas regras de `highlight.js`; frases coloridas contam cada
palavra. Cada ocorrência de Jesus, Espírito (com E maiúsculo), Cristo, Senhor ou
Deus acrescenta um ponto, mesmo quando não está colorida; se também estiver
colorida, vale dois pontos. A lista ordena pela pontuação ponderada, depois pelo
número de palavras coloridas e pela ordem bíblica. Inclui todos os versículos,
mesmo os sem destaques ou termos valorizados. Pode filtrar por livro e capítulo,
abrir um versículo diretamente na prática de memorização ou descarregar o
ranking em CSV.

Na página «Cadeia Thompson», escolha um versículo, intervalo no mesmo capítulo,
intervalo entre capítulos ou o capítulo inicial inteiro para seguir em
profundidade os tópicos Thompson associados e as passagens citadas por esses
tópicos. Quando o módulo contém cabeçalhos internos, a cadeia usa-os para
restringir o percurso a subdivisões mais específicas (por exemplo,
«Future, The» → «The Glory will be Endless»). As referências sob títulos
descritivos são agregadas ao respetivo cabeçalho numerado, para que uma passagem
encontrada numa subdivisão não oculte as outras referências desse tópico (por
exemplo, «Guidance» → «Promised to the Obedient»). A profundidade e o máximo de
versículos limitam a dimensão da exploração. O percurso é feito nível a nível:
ao aumentar a profundidade, os versículos já encontrados nos níveis anteriores
mantêm-se e conservam o seu nível mais próximo. Cada resultado apresenta também
o texto do versículo de origem, além do texto do próprio versículo encontrado.
Pode filtrar as referências por testamento e por livros, e ordenar os resultados
por nível, tópico Thompson, número de tópicos associados ou ordem bíblica. Os
filtros de livros e testamento também se aplicam aos passos seguintes da cadeia.
Esta funcionalidade é independente do explorador de referências cruzadas TSK.
Nos resultados da cadeia pode marcar palavras e frases dos versículos e dos
respetivos textos de origem, com as mesmas cores e estilos das referências
cruzadas. As marcações ACF são partilhadas entre as páginas.

Na página «Versículos com mais comentário» (`commentary-ranking.html`), os
versículos com comentário numerado são ordenados pela soma de palavras extraídas
dos seus comentários; empates usam o número de entradas e a ordem bíblica. Pode
filtrar por livro e capítulo, abrir o comentário de cada versículo ou descarregar
o ranking em CSV.
O índice `data/commentary/verse-stats.json` é gerado junto com os dados do
comentário e usa uma contagem de palavras separadas por espaços.

Na página «Comentário adventista», escolha um livro, capítulo e versículo de
Gênesis a Apocalipse para ver o texto bíblico ACF e os comentários em inglês,
lidos de ficheiros JSON locais organizados por documento, capítulo e versículo.
As referências bíblicas reconhecidas
nos comentários estão ligadas aos respetivos versículos ACF; podem não ser
identificadas todas as abreviaturas ou referências implícitas. Os atalhos na
prática bíblica e nos resultados da cadeia Thompson abrem o versículo escolhido.
Nem todos os versículos têm um comentário numerado; nesse caso pode consultar o
texto extraído das páginas do capítulo. Também pode percorrer o texto de todas
as páginas, incluindo introduções, notas adicionais e listas de referências a
Ellen G. White. Imagens e páginas digitalizadas sem texto extraível não são
incluídas; a formatação e a ordem do texto podem diferir do PDF.
O PDF de Êxodo numera por engano o comentário de 4:3 como «13»; a aplicação
associa-o a 4:3 e assinala a discrepância.
O PDF de 2 Reis numera por engano o comentário de 24:13 como «3»; a aplicação
associa-o a 24:13 e assinala igualmente a discrepância.
No PDF dos Salmos, um cabeçalho prematuro de Salmo 53 precede uma duplicação
do comentário do Salmo 52; essa duplicação é ignorada na extração.
O PDF de Lucas numera por engano o comentário de 17:14 como «4»; a aplicação
associa-o a 17:14 e assinala a discrepância.
O PDF de 2 Coríntios numera por engano o comentário de 11:14 como «1»;
a aplicação associa-o a 11:14 e assinala a discrepância.
O PDF de Filemom numera o comentário de 1:14 como «4»; a aplicação associa-o
a 1:14 e assinala a discrepância. Os comentários de 2 e 3 João são extraídos
separadamente do PDF que contém ambos os livros.
Em Gênesis 50, uma referência a «chapter 23» isolada numa linha é tratada
como texto, não como cabeçalho de capítulo.
Pode marcar palavras e frases do versículo, dos versículos citados e do texto
inglês (incluindo a introdução). As marcas bíblicas são partilhadas com
«Marcar palavras» e as referências cruzadas; as marcas do comentário são
guardadas separadamente no navegador. As ligações a referências permanecem
clicáveis e não são palavras marcáveis.

Os dados gerados estão em `data/commentary/` e estão excluídos do Git; faça
uma cópia de segurança antes de apagar os PDFs. O leitor usa estes ficheiros,
sem precisar dos PDFs ou de PyMuPDF para extrair comentários em cada consulta.
O servidor da aplicação continua a precisar de PyMuPDF para outras funções.
Os dados não são guardados na cache offline e requerem o servidor local.
Verifique os direitos antes de redistribuir o conteúdo.

Para gerar ou voltar a gerar os JSON, instale PyMuPDF e coloque os 77 PDFs em
`Downloads/SdaBibleCommentary1980/`, com os
nomes `SdaBc-1 (00) Introduction.pdf`, `SdaBc-1 (01) Genesis.pdf`,
`SdaBc-1 (02) Exodus.pdf`, `SdaBc-1 (03) Leviticus.pdf`,
`SdaBc-1 (04) Numbers.pdf`, `SdaBc-1 (05) Deuteronomy.pdf`,
`SdaBc-2 (00) The Ancient World (c.1400-586bc), Heb. Calendar (OT), Bible Chronology; Exodus to Exile.pdf`,
`SdaBc-2 (06) Joshua.pdf`, `SdaBc-2 (07) Judges.pdf`, `SdaBc-2 (08) Ruth.pdf`,
`SdaBc-2 (09) 1-Samuel.pdf`, `SdaBc-2 (10) 2-Samuel.pdf`,
`SdaBc-2 (11) 1-Kings.pdf`, `SdaBc-2 (12) 2-Kings.pdf`,
`SdaBc-3 (00a) Poetry and Music in the Bible.pdf`,
`SdaBc-3 (00b) The Ancient World (c.586-400bc).pdf`,
`SdaBc-3 (13) 1-Chronicles.pdf`, `SdaBc-3 (14) 2-Chronicles.pdf`,
`SdaBc-3 (15) Ezra.pdf`, `SdaBc-3 (16) Nehemiah.pdf`,
`SdaBc-3 (17) Esther.pdf`, `SdaBc-3 (18) Job.pdf`,
`SdaBc-3 (19) Psalms.pdf`, `SdaBc-3 (20) Proverbs (COMPLETE).pdf`,
`SdaBc-3 (21) Ecclesiastes.pdf`, `SdaBc-3 (22) The Song of Solomon.pdf`,
`SdaBc-4 (00) Chronology of Old Testament Prophets.pdf`,
`SdaBc-4 (23) Isaiah.pdf`, `SdaBc-4 (24) Jeremiah.pdf`,
`SdaBc-4 (25) Lamentations of Jeremiah.pdf`, `SdaBc-4 (26) Ezekiel.pdf`,
`SdaBc-4 (27) Daniel.pdf`, `SdaBc-4 (28) Hosea.pdf`, `SdaBc-4 (29) Joel.pdf`,
`SdaBc-4 (30) Amos.pdf`, `SdaBc-4 (31) Obadiah.pdf`, `SdaBc-4 (32) Jonah.pdf`,
`SdaBc-4 (33) Micah.pdf`, `SdaBc-4 (34) Nahum.pdf`, `SdaBc-4 (35) Habakkuk.pdf`,
`SdaBc-4 (36) Zephaniah.pdf`, `SdaBc-4 (37) Haggai.pdf`,
`SdaBc-4 (38) Zechariah.pdf`, `SdaBc-4 (39) Malachi.pdf`,
`SdaBc-5 (00a) Between the Testaments ; 1st Cent. Jews ; Ancient Jewish Lit. ; NT Languages, Mss and Canon ; Bible Criticism.pdf`,
`SdaBc-5 (00b) Fourfold Gospel Narrative ; NT Chronology.pdf`,
`SdaBc-5 (40) Matthew.pdf`, `SdaBc-5 (41) Mark.pdf`,
`SdaBc-5 (42) Luke.pdf`, `SdaBc-5 (43) John.pdf`,
`SdaBc-6 (00a) The Early Christian Church.pdf`,
`SdaBc-6 (00b) Roman History in New Testament Times.pdf`,
`SdaBc-6 (00c) Chronology of the Acts and Pauline Epistles.pdf`,
`SdaBc-6 (44) Acts.pdf`, `SdaBc-6 (45) Romans.pdf`,
`SdaBc-6 (46) 1 Corinthians.pdf`, `SdaBc-6 (47) 2 Corinthians.pdf`,
`SdaBc-6 (48) Galatians.pdf`, `SdaBc-6 (49) Ephesians.pdf`,
`SdaBc-7 (00a) The Medieval Church.pdf`,
`SdaBc-7 (00b) John and the Isle of Patmos.pdf`,
`SdaBc-7 (50) Phillippians.pdf`, `SdaBc-7 (51) Colossians.pdf`,
`SdaBc-7 (52) 1 Thessalonians.pdf`, `SdaBc-7 (53) 2 Thessalonians.pdf`,
`SdaBc-7 (54) 1 Timothy.pdf`, `SdaBc-7 (55) 2 Timothy.pdf`,
`SdaBc-7 (56) Titus.pdf`, `SdaBc-7 (57) Philemon.pdf`,
`SdaBc-7 (58) Hebrews.pdf`, `SdaBc-7 (59) James.pdf`,
`SdaBc-7 (60) 1 Peter.pdf`, `SdaBc-7 (61) 2 Peter.pdf`,
`SdaBc-7 (62) 1 John.pdf`, `SdaBc-7 (63-64) 2-3 John.pdf`,
`SdaBc-7 (65) Jude.pdf` e `SdaBc-7 (66) Revelation.pdf`. Execute
`python build_commentary_data.py`; para substituir dados gerados anteriormente,
execute `python build_commentary_data.py --force`. O comando verifica os ficheiros,
escreve um JSON por documento, gera o índice compacto para o ranking e indica
quantas páginas não têm texto extraível.
Antes de apagar os PDFs, verifique os resultados e conserve uma cópia dos
originais se precisar das imagens ou da apresentação original.

Na página «Marcar palavras», escolha um livro e capítulo da Almeida Corrigida
Fiel (ACF), selecione uma cor e combine realce, sublinhado, círculo, negrito,
itálico e linha ondulada em palavras ou frases selecionadas. Pode procurar
palavras e frases no capítulo, desfazer a última ação, e exportar/importar uma
cópia das marcações. Pode carregar uma cópia de marcações para a interface, ou
importar uma cópia JSON do arquivo de capítulos; cada capítulo arquivado também
pode ser carregado individualmente no editor, sem remover a cópia do arquivo.
Capítulos já existentes são ignorados ao importar, sem substituir o arquivo
local. O tema, tipo e tamanho de letra, espaçamento, cor, estilos,
livro/capítulo e âmbito de impressão escolhidos ficam guardados localmente no
navegador, juntamente com as marcações. «Imprimir / Guardar PDF» prepara o
capítulo selecionado, o livro selecionado ou a Bíblia completa; a fonte, o
tamanho, o espaçamento e a disposição de leitura escolhidos também se aplicam
ao documento impresso. Na janela de impressão, escolha «Guardar como PDF». Os
dados pessoais não são enviados para um servidor. Ao marcar todas as palavras
de um capítulo, as marcas podem ser arquivadas automaticamente no IndexedDB
local (opção configurável) e removidas das marcas ativas. Também é possível
arquivar manualmente as marcas do capítulo atual, mesmo que esteja incompleto.
O arquivo fica disponível na mesma página e pode ser descarregado como cópia
JSON; não tem limite definido pela aplicação, mas está sujeito à quota de
armazenamento do navegador e do dispositivo. A aplicação
solicita armazenamento persistente ao navegador para reduzir o risco de remoção
automática dos dados.
Na página «Livros de estudo» é possível ler *Symposium on Revelation — Book 1*,
*Divorce and Remarriage*, as fontes selecionadas de *Love and Respect* e
*Highly Effective Marriage* por secção e parte, ou escolher um versículo bíblico
para encontrar linhas que contenham uma referência explícita reconhecida. A
pesquisa pode abranger o livro selecionado ou todos os livros de estudo; os
seletores apresentam apenas livros, capítulos e versículos indexados no âmbito
escolhido. Cada resultado identifica o livro e inclui uma ligação para ler no contexto. As referências bíblicas
no texto são clicáveis, e as palavras do livro e do versículo podem ser
marcadas; as marcas do livro são independentes das do comentário adventista.
O versículo selecionado pode ser guardado na lista de memorização, praticado
ou aberto nas referências cruzadas e no comentário adventista. Nestas páginas,
«Voltar aos livros de estudo» retoma a seleção e a página de resultados.

Em «Procurar por versículo», «Exportar referências em TXT» pesquisa todas as
coleções locais de livros de estudo, Espírito de Profecia, dissertações,
revistas e Escola Sabatina, independentemente da coleção aberta. O ficheiro
inclui cada ocorrência reconhecida, parágrafos de contexto e a respetiva
origem. Selecione «Todo o capítulo» no campo de versículo para reunir os
versículos indexados desse capítulo, sem repetir a mesma linha de origem.
Menções apenas ao capítulo não são indexadas. A operação pode demorar,
pois consulta todos os documentos. Se algum
catálogo ou documento não puder ser lido, a exportação é interrompida com erro.
Só são incluídas referências explícitas indexadas; o OCR e a indexação podem
conter falhas e as menções encontradas não são necessariamente comentários.

A indexação reconhece nomes e abreviaturas inglesas suportadas pela aplicação
seguidos de capítulo e versículo, incluindo intervalos reconhecidos. Nos livros
OCR portugueses, também reconhece os nomes bíblicos portugueses completos e
referências como `1Tessalonicenses 4.6`. Não
infere referências implícitas, menções só de capítulos nem todos os formatos
de listas; uma menção não é necessariamente uma interpretação do versículo.
O texto completo continua disponível na leitura. A separação automática de
secções identifica linhas como `Chapter I` e `Appendix A`, bem como os formatos
dos três livros acrescentados. Em *Love and Respect*, a fonte é uma transcrição
de páginas selecionadas, não necessariamente o livro completo; as secções
seguem as imagens identificadas na transcrição.

### Resource Books do Ministério da Família

A página oficial [Resource Book](https://family.adventist.org/resources/resource-book/)
disponibiliza edições de 2021 a 2027, com PDFs em português em vários anos e
inglês como alternativa. Descarregue os PDFs pretendidos para uma pasta local e
use nomes que indiquem o ano e o idioma, por exemplo `2025-por.pdf` ou
`2027-eng.pdf`. Se houver português e inglês do mesmo ano, o importador escolhe
português. Confirme o idioma real do PDF, especialmente em 2027, cuja página
apresenta um rótulo de transferência inconsistente.

Com PyMuPDF e Node.js instalados, execute:

```
python import_resource_books.py "C:\Users\utilizador\Downloads\ResourceBooks"
```

O importador extrai e indexa localmente os PDFs disponíveis, gera um JSON por
edição em `data/study-books/` e atualiza o catálogo local. Os livros importados
aparecem na lista de estudo após atualizar a página. O conteúdo e o catálogo
gerados estão excluídos do Git; não são enviados a serviços externos. Confirme
os direitos antes de redistribuir os JSON ou o texto extraído.

### Escola Sabatina

Em «Biblioteca → Escola Sabatina», consulte o arquivo de lições da
Sabbath School Net por período ou abra as lições recentes no site original,
na janela atual; use o botão de voltar do navegador para regressar à aplicação.
Os conteúdos são externos, em inglês, e exigem internet; não são importados
nem pesquisáveis offline na aplicação.

### Revistas (ex.: Elders' Digest)

A coleção «GRI — Artigos» reúne os ficheiros Markdown locais do
[Geoscience Research Institute](https://www.grisda.org/articles), com cada
artigo como secção e referências bíblicas reconhecidas na pesquisa. Os
ficheiros que indicam não ter o texto integral estão identificados como
«apenas resumo»; não são obtidos conteúdos adicionais da Internet. A fonte e
os metadados originais são preservados. Confirme os direitos de utilização
antes de redistribuir os textos ou o JSON.

Para importar uma pasta local numa instalação sem esta coleção, execute:

```
node scripts\import_grisda_articles.js "C:\caminho\artigos"
```

O importador não substitui uma coleção existente.

Para importar o ficheiro local `bri_pt_texto.json`, execute:

```
node scripts\import_bri_articles.js "C:\caminho\bri_pt_texto.json"
```

A coleção «BRI — Artigos» preserva texto e metadados originais, incluindo
notas, e permite pesquisar títulos, texto e referências bíblicas reconhecidas.
Imagens e anexos indicados no ficheiro não são descarregados; o ficheiro de
origem pode conter artigos noutras línguas. O importador não substitui uma
coleção já existente. Confirme os direitos antes de redistribuir os textos.

A coleção «Revistas» (`study-library.html?collection=magazine`, também na
secção Biblioteca da página inicial) mostra números de revistas importados a
partir de PDFs locais, com cada artigo como secção e as referências bíblicas
indexadas para a pesquisa por passagem. O site
[Elders' Digest](https://www.eldersdigest.org/en/2025/) usa uma verificação
Cloudflare que impede descargas automáticas: descarregue os PDFs no navegador
para uma pasta (um PDF por número; o nome do ficheiro passa a ser o nome do
número) e execute:

```
python import_magazine_pdfs.py "C:\Users\utilizador\Downloads\EldersDigest2025" --magazine "Elders' Digest" --language eng --source https://www.eldersdigest.org/en/2025/
```

Os artigos vêm dos marcadores do PDF; se não houver, são detetados pelo texto
em letra maior de cada página.

Revistas académicas que publicam um PDF por artigo — o
[JATS](https://digitalcommons.andrews.edu/jats/) e a
[DavarLogos](https://publicaciones.uap.edu.ar/index.php/davarlogos) — são
descarregadas e juntadas num PDF por número (um marcador por artigo) com
`download_journal_pdfs.py`. No JATS, a lista de números e a ordem dos artigos
vêm do Digital Commons (que recusa descargas automáticas dos PDFs) e os PDFs
vêm do arquivo da própria sociedade em atsjats.org, associados pelo título. Na
DavarLogos, os artigos são separados pelo idioma do texto (`spa`, `eng`,
`por`), uma pasta por idioma:

```
python download_journal_pdfs.py jats
python import_magazine_pdfs.py data\magazines\jats --magazine JATS --language eng --source https://digitalcommons.andrews.edu/jats/
python download_journal_pdfs.py davarlogos
python import_magazine_pdfs.py data\magazines\davarlogos\spa --magazine DavarLogos --language spa --source https://publicaciones.uap.edu.ar/index.php/davarlogos
python import_magazine_pdfs.py data\magazines\davarlogos\eng --magazine DavarLogos --language eng --source https://publicaciones.uap.edu.ar/index.php/davarlogos
```

Os JSON dos livros ficam em `data/study-books/`, numa pasta por coleção
(regras em `study-book-paths.js` e `study_book_paths.py`, que devem ser
iguais): `ellen-white/`, `dissertacoes/`, `biblioteca/`, `familia/`,
`livros/`, `revistas/<revista>/` e `youtube/<canal>/`. Os catálogos
(`magazines.json`, `youtube.json`, `dissertations.json`,
`resource-books.json`) ficam na raiz. Para um APK mais pequeno, deixe
coleções de fora: `node prepare-www.js --sem dissertacoes,revistas/jats`
(na pasta `biblia-android`).

A coleção «YouTube» (`study-library.html?collection=youtube`) mostra as
transcrições de vídeos: escolhe-se o canal e depois o vídeo; cada parágrafo
tem um botão «▶ m:ss» que abre o vídeo nesse momento, e as referências
bíblicas ditas no vídeo ficam indexadas para a pesquisa por passagem. As
transcrições são as legendas do próprio canal ou, na falta delas, as legendas
automáticas do YouTube no idioma original do vídeo (português, inglês ou
espanhol; vídeos noutras línguas ou sem legendas são ignorados). Requer o
`yt-dlp` (`python -m pip install yt-dlp`). A lista de canais está em
`data/youtube/channels.txt` (uma linha «Nome - URL» por canal):

```
python import_youtube_channel.py --channels data\youtube\channels.txt --wait-on-limit 30
python import_youtube_channel.py https://www.youtube.com/@3abnaustraliaradio885 --limit 50
```

O YouTube limita o número de pedidos (erro 429). Sem `--wait-on-limit` o
comando termina e basta voltar a executá-lo mais tarde; com essa opção espera
os minutos indicados e continua. Cada execução retoma onde parou: vídeos já
importados não são repetidos e vídeos sem transcrição ficam registados em
`data/youtube/<canal>/no-transcript.json` (`--retry-skipped` tenta-os de
novo). Com centenas de canais, a importação completa demora dias. O registo
da execução em segundo plano fica em `data/youtube/import.log`.

Com vários canais, cada volta importa `--per-round` vídeos de cada canal (10
por omissão). Entre vídeos há uma pausa de `--pause` segundos (20 por
omissão), que aumenta depois de cada erro 429. Só pode correr uma importação
de cada vez (`data/youtube/import.lock`).

**Transcrição local com o Whisper.** A opção `--whisper quando-falhar` ouve o
áudio no próprio computador nos vídeos sem legendas e durante 30 minutos
sempre que o YouTube recusa as legendas (429). Com `--whisper sempre` usa o
Whisper em todos os vídeos. É descarregada apenas a faixa de áudio original,
na qualidade mais baixa, para uma pasta temporária, e apagada no fim. O
modelo por omissão é o `base`: num Ryzen 5 de 4 núcleos transcreve cerca de 4
a 6 vezes mais depressa do que o tempo real, ou seja, uma hora de vídeo leva
10 a 15 minutos. Com `--whisper-model small` a qualidade é melhor, mas é
cerca de 3 vezes mais lento. Vídeos com mais de `--whisper-max-minutes`
minutos (180 por omissão) não são transcritos. No catálogo, cada vídeo indica
`"transcript": "legendas"` ou `"whisper"`. Requer:

```
python -m pip install faster-whisper "av<16"
python import_youtube_channel.py --channels data\youtube\channels.txt --wait-on-limit 30 --whisper quando-falhar
```

Nos números em espanhol (`spa`), as referências bíblicas com nomes espanhóis
(«Gén 1:1», «1 Rey 3:4», «Apoc 14:6») ficam ligadas e a leitura em voz alta
usa `es-ES`; a tradução local só existe para inglês, por isso não aparece. Voltar a executar só importa PDFs novos. Os JSON
e o catálogo `data/study-books/magazines.json` ficam fora do Git; o servidor
local disponibiliza o catálogo em `/magazines`.

Tradução automática inglês→português, por ordem de preferência: na app
Android, o Google ML Kit traduz no próprio telemóvel (gratuito, sem limite e
offline; o modelo de português, ~30 MB, é descarregado uma vez); no
computador, o Argos Translate através do servidor local; em navegadores que o
tenham, o tradutor integrado do navegador; por fim, o serviço online
MyMemory, que tem uma quota diária gratuita (quando acaba, a app avisa e só
volta a tentar no dia seguinte). As traduções feitas ficam guardadas no
aparelho e não são pedidas de novo.

Na leitura de um livro em inglês, «Traduzir o livro completo para português»
envia o texto inteiro numa única operação ao Argos Translate local e só mostra
a tradução quando estiver concluída, em vez de a apresentar parágrafo a
parágrafo. O resultado fica em cache enquanto o servidor estiver ativo;
traduções integrais podem demorar conforme o tamanho do livro e estão limitadas
a um milhão de caracteres.

Para gerar os dados deste livro novamente, execute
`node build_study_book.js symposium-revelation-1 "C:\Users\apspo\Documents\Code\KindleBookExporter\Books\Revelation.md" "Symposium on Revelation — Book 1"`.
O comando não substitui ficheiros existentes. Os JSON em `data/study-books/`
são locais, excluídos do Git e da cache offline; faça uma cópia de segurança
e verifique os direitos antes de os redistribuir. A leitura requer o servidor
local, mas não o ficheiro Markdown original. Para outros livros, o exportador
aceita um ID, o caminho do Markdown e um título; é também necessário acrescentar
o ID e título ao catálogo `study-books.js` e verificar as secções e referências.
Para os restantes ficheiros fornecidos, use:

```
node build_study_book.js divorce-remarriage "C:\Users\apspo\Documents\Code\KindleBookExporter\Divorce.md" "Divorce and Remarriage"
node build_study_book.js love-and-respect "C:\Users\apspo\Documents\Code\KindleBookExporter\LoveRespect.md" "Love and Respect — fontes selecionadas"
node build_study_book.js highly-effective-marriage "C:\Users\apspo\Documents\Code\KindleBookExporter\Effective Marriage.md" "Highly Effective Marriage"
```

### Poesia

A coleção «Poesia» (`study-library.html?collection=poetry`) funciona como os
livros de estudo e o Espírito de Profecia. Cada autor é um livro e cada poema
é um capítulo. Referências citadas no texto ou nos comentários são
identificadas separadamente das sugestões automáticas por semelhança, que não
são confirmações de inspiração bíblica. O leitor permite tradução para
português e pesquisa por passagem. Não há áudio nem comentários.

Os poemas importados ficam em `data/poesia/<coleção>.json`, que guarda também
os comentários usados para escolher os versículos e não entra no APK. A partir
daí são criados os livros `data/study-books/poesia/poetry-*.json` e o catálogo
`data/study-books/poetry.json`, que o `serve.py` serve em `/poetry`. Para os
criar:

```
python import_poetry.py                        # todas as coleções
python import_poetry.py --colecao practicapoetica
```

- **practicapoetica**: as páginas de practicapoetica.com obtidas pela API
  pública do WordPress. Só ficam os poemas com pelo menos um comentário.
- **pioneiros**: *Poems: with a Sketch of the Life and Experience of Annie R.
  Smith* (1871), com poemas de Rebekah, Annie R. e Uriah Smith. É domínio
  público (Project Gutenberg n.º 34752). A cópia descarregada fica em
  `data/poesia/fontes/`, que não entra no APK. Este livro não tem
  comentários.

### Letras de músicas

Em `study-library.html?collection=music` encontram-se os conjuntos identificados
como hinários ou canções da Practica Poetica, sem duplicar os ficheiros. Os
grupos ambíguos permanecem em Poesia. A seleção é feita na aplicação e
mantém-se quando se regenera o catálogo de poesia.

O hinário *Hymns for Second Advent Believers* (1852) é importado de
[Advent Hymnals](https://www.adventhymnals.org/hymns-for-second-advent-believers/).
Cada página tem de indicar «Public Domain»; as restantes são excluídas. A
letra, a fonte, os créditos disponíveis e as passagens indicadas são
conservados. Correspondências automáticas com a Bíblia KJV são sugestões baseadas em
palavras e podem não ter relação temática; não são referências confirmadas.
A aplicação não importa áudio nem partituras.
As indicações de domínio público devem ser verificadas na jurisdição de
distribuição; edições, traduções e arranjos posteriores podem ter outros direitos.

```
python import_hymns.py
```

O importador usa `scikit-learn` para sugestões e grava o catálogo
`data/study-books/music.json` e o livro em `data/study-books/musica/`. O APK
precisa de ser novamente preparado e compilado para incorporar os dados novos.

#### Pesquisa online Musixmatch

Na mesma página, «Pesquisar letras na Musixmatch» procura por artista ou título.
Não identifica automaticamente quais músicas são adventistas e não garante
cobertura completa. As letras são consultadas individualmente, sem download
em massa, cache, indexação bíblica ou tradução automática; fechar ou mudar de
letra limpa o texto apresentado. A visualização carrega o pixel de utilização
da Musixmatch e mostra os respetivos créditos e ligação.

É necessária uma chave e uma licença Musixmatch que autorizem este uso;
consulte os [termos](https://about.musixmatch.com/apiterms) e as
[orientações de integração](https://docs.musixmatch.com/implementation-guidelines).
Confirme também eventuais autorizações adicionais, limites territoriais,
aprovação para disponibilização pública e restrições de utilização com IA.
O fornecedor pode não disponibilizar letras para certas obras ou países.
Não introduza a chave na página, no código, no APK ou em conversas.

No computador onde corre o servidor, depois de obter a licença, feche a
instância antiga e execute em PowerShell na pasta da aplicação:

```powershell
$segredo = Read-Host "Chave Musixmatch" -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($segredo)
try { $env:MUSIXMATCH_API_KEY = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
$env:MUSIXMATCH_LICENSE_CONFIRMED = "1"
python serve.py
```

O servidor fica acessível apenas no próprio computador. A integração usa as
restrições aplicadas pelo serviço ao IP do servidor; letras com regras
territoriais específicas recebidas na resposta são recusadas, pois esta
integração não determina o país do utilizador. Não a exponha na rede como
serviço multiutilizador. O APK autónomo não inclui o servidor Python e ainda
não suporta esta pesquisa online; a coleção histórica continua disponível.

Os versículos de cada poema vêm de três fontes, por esta ordem:

1. as referências escritas no poema ou no título;
2. as referências escritas nos comentários;
3. os versículos da KJV mais próximos do texto (TF-IDF). O mais próximo entra
   sempre que nada é citado; os outros só entram se a semelhança for de pelo
   menos 0,2.

Versículos seguidos juntam-se num intervalo, por exemplo `Isaiah 41:10-13`.

Spectrum e Adventist Today também publicam poesia. Ficaram de fora porque os
sites só autorizam usar o conteúdo como referência (`Content-Signal:
use=reference` no robots.txt) e não expõem os comentários. Os poemas do
Adventist Record são poucos e estão misturados com notícias.

#### Artigos da Academia.edu (importador)

Em `academia.html` (porta 8792), selecione artigos da lista recolhida e tente
descargas públicas ou indique uma pasta local com PDFs ou DOCX já descarregados.
Os ficheiros locais têm de corresponder de forma inequívoca ao título ou
identificador da lista. Importe apenas obras que esteja autorizado a guardar.
A lista pode estar incompleta. O importador para perante autenticação, CAPTCHA
ou limitação e não guarda credenciais. A ausência de acesso ou um ficheiro
ilegível não significa que o artigo não cite versículos. Só os documentos com
referências efetivamente indexadas entram na biblioteca; o progresso fica em
`data/academia/import-progress-v2.json`.

#### Músicas de um artista do Spotify (importador)

A página `spotify.html` do importador (porta 8792) recebe o endereço de um artista
(`open.spotify.com/…/artist/…`). Um Chrome sem janela, sem conta nem chave do Spotify,
abre a página do artista, depois cada álbum e cada faixa, e guarda em
`data/spotify/<artista>.json` só os **dados das faixas** (título, artista, álbum, ano
e ligação). Pode parar e continuar; o que já foi lido é mantido. A discografia aparece
à medida que a página desce, por isso artistas com muitos lançamentos podem precisar
de uma segunda leitura.

**As letras não são lidas nem guardadas.** A licença da Musixmatch (ver acima) não
permite descarregar em massa, guardar em cache nem indexar. «Ver letra» consulta uma
faixa de cada vez na Musixmatch, com a chave e a licença descritas acima, mostra os
créditos e a ligação, e o texto desaparece ao fechar ou mudar de faixa.

### Livros em PDFs de capturas de ecrã

Os livros identificados com «OCR» foram reconhecidos localmente a partir de
capturas, não de uma camada de texto. Cada secção corresponde a uma captura do
PDF, normalmente com duas páginas do livro. A leitura preserva a ordem das
capturas e das colunas, mas pode conter erros, cabeçalhos da interface, texto
ausente ou mal ordenado; imagens e formatação não são preservadas. Uma captura
sem texto reconhecido é assinalada. O PDF pode também conter apenas parte do
livro, e o índice pode não reconhecer algumas referências ou incluir falsos
positivos. A tradução inglês–português não é aplicada aos livros em português.
As versões PDF de livros já importados em Markdown são entradas separadas e
mantêm marcações independentes.

Para processar outro PDF semelhante, instale PyMuPDF e o Tesseract OCR com os
dados de idioma `eng` ou `por`. Execute, por exemplo:

```
python ocr_study_book.py "C:\caminho\livro.pdf" "C:\caminho\ocr-livro.json" --tesseract "C:\Program Files\Tesseract-OCR\tesseract.exe"
node build_study_book.js --ocr livro-pdf "C:\caminho\ocr-livro.json" "Livro (PDF)"
```

Para português use `--language por` e, se necessário, `--tessdata` com a pasta
que contém `por.traineddata`. Para capturas com uma única página centrada use
`--layout single`; o padrão divide a imagem em duas colunas. O modelo português
pode ser obtido do projeto oficial
[tessdata_fast](https://github.com/tesseract-ocr/tessdata_fast). O comando OCR
não substitui resultados existentes e informa sobre capturas sem texto; o
segundo comando também não substitui JSON existentes. Depois acrescente o ID e
título a `study-books.js`. Os JSON intermédios também contêm texto e devem ser
protegidos. Guarde uma cópia dos dados e confirme a qualidade e completude antes
de considerar apagar os PDFs; conserve os originais se precisar das imagens.

### Espírito de Profecia

Em <http://localhost:8791/study-library.html?collection=prophecy> pode ler os
livros da coleção, pesquisar referências num livro ou em todos, marcar palavras,
memorizar o versículo e abrir referências cruzadas ou comentário, regressando à
pesquisa. Filtre o catálogo pelo título e selecione um capítulo ou secção no
índice visível; os botões no fim da leitura permitem avançar sem regressar ao
topo. Na pesquisa por versículo, o modo foco apresenta uma passagem de cada
vez e pode ser desativado. No explorador de referências, as ocorrências
disponíveis são apresentadas uma de cada vez; o total encontrado pode ser
superior ao número de excertos disponíveis. Ao voltar pelo navegador, estas
duas páginas procuram restaurar as respetivas seleções e resultados.
O catálogo inclui edições distintas, como *Caminho a Cristo (nova
edição)*, *O Grande Conflito (condensado)* e *O Desejado de Todas as Nações* em
português, além de *The Desire of Ages* em inglês. A tradução automática é
oferecida para os excertos ingleses, não para os livros já em português.

Os textos foram extraídos das camadas de texto dos PDFs, agrupados por blocos e
organizados pelos marcadores de capítulos disponíveis. A formatação e imagens
não são preservadas, e algumas páginas não têm texto extraível; o leitor
identifica-as. A pesquisa reconhece referências explícitas inglesas ou
portuguesas, incluindo abreviaturas comuns como `At` e `1Co`, intervalos e
algumas listas. Referências implícitas ou outros formatos podem não ser
encontrados; uma referência não é necessariamente um comentário ao versículo.

Para regenerar um livro, instale PyMuPDF e execute, por exemplo:

```
python extract_study_pdf.py "C:\Users\apspo\Downloads\pt_AA(AA).pdf" "C:\caminho\atos-extraido.json" --language por
node build_study_book.js --pdf egw-atos-apostolos "C:\caminho\atos-extraido.json" "Atos dos Apóstolos"
```

Para *The Desire of Ages* use `--language eng`. Os dois comandos não substituem
ficheiros existentes. Tanto os JSON intermédios como os finais contêm o texto
dos livros; guarde-os localmente, faça cópias de segurança e verifique os
direitos antes de os redistribuir. Confirme a extração antes de apagar os PDFs.

As divisões e títulos das perícopes vêm do conjunto inglês BSB de
[Clear Bible/Biblelib](https://github.com/Clear-Bible/Biblelib/blob/main/biblelib/pericope/pericopes_eng_BSB.tsv)
e são traduzidos para português para esta aplicação; são divisões editoriais
BSB, não títulos da tradução ACF. A licença de dados do Biblelib é CC BY 4.0
([LICENSE.md](https://github.com/Clear-Bible/Biblelib/blob/main/LICENSE.md));
o repositório [BSB-publishing/bsb2usfm](https://github.com/BSB-publishing/bsb2usfm/blob/main/LICENSING_INFO.md)
identifica o texto BSB como domínio público.

No editor de ficheiros, o download usa o livro, capítulo e versículo reconhecidos
na linha atual (por exemplo, `Lucas 1-1.md`). O `:` da referência é substituído
por `-` para compatibilidade com nomes de ficheiro no Windows; sem referência
reconhecida, mantém-se o nome original.

## Dados locais e atribuição

- `data/egw_index.js` e `data/md_files.js` são dados locais e estão excluídos
  do Git. O índice EGW não deve ser redistribuído sem autorização; as notas
  indexadas em `md_files.js` podem ser pessoais.
- Para usar a integração local com *The Desire of Ages*, coloque uma cópia
  autorizada de `egw_index.js` em `data/`, mantenha o PDF em `Downloads` com o
  nome `en_DA.pdf` e gere o mapa de páginas com
  `python build_da_pages.py`. O mapa contém números de página, não o texto do
  livro.
- Os ficheiros de dados mantêm os avisos de origem e licença disponíveis nos
  próprios ficheiros e scripts de geração. Verifique os termos de cada fonte
  antes de redistribuir os dados ou publicar uma cópia pública da aplicação.

O repositório não declara uma licença única para os dados de terceiros.
