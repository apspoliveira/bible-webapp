# Pré-visualização Angular

Pré-visualização independente da migração: leitura de livros do Espírito de
Profecia, com pesquisa de livros e capítulos, navegação por partes e pesquisa
de referências e de texto no livro aberto ou em toda a coleção, leitura parcial
das outras coleções, e rankings
de comentários e palavras destacadas com filtros, paginação e exportação CSV,
e maratona TSK com catálogo, cartões e progresso partilhado. A aplicação
atual mantém-se em `/app/`. A ligação «versão completa» abre a secção e parte
atuais no leitor existente, onde continuam disponíveis marcações e outras
ferramentas ainda não migradas.
A pesquisa de referências de toda a coleção do Espírito de Profecia utiliza um
índice gerado automaticamente no `prebuild`;
apenas o livro da ocorrência selecionada é carregado para mostrar o contexto.
Execute novamente o build após alterar os livros ou as suas referências.
Nas restantes coleções, a pesquisa de referências de toda a coleção continua
na versão completa; a pesquisa no livro aberto está disponível em Angular.
Em Revistas, um índice local permite pesquisar títulos e autores dos artigos do
Geoscience Research Institute; os textos abrem no site original e não são
copiados nem pesquisados na app. Para atualizar o índice, execute
`python scripts\index_grisda_articles.py` na raiz da aplicação, com internet.
A pesquisa de texto na coleção lê os livros sequencialmente, pode demorar e
transferir muitos dados, e pode ser cancelada; não apresenta resultados parciais
como se fossem completos quando algum livro falha.

O comentário bíblico pode ser aberto dentro da pré-visualização, mas continua
a usar a página existente integrada numa moldura; ainda não foi reescrito em
Angular. O endereço acompanha o documento e versículo selecionados; ao voltar,
a posição e a página original são restauradas quando estiverem disponíveis.
As ligações a outras ferramentas abrem a versão atual fora da moldura.
Existe também uma leitura Angular experimental com textos, páginas originais
e versículos citados. A tradução do comentário usa apenas o serviço local;
as marcações continuam na versão integrada.

O leitor do Espírito de Profecia partilha o diário espiritual, os tesouros e o
progresso com a aplicação atual; a maratona TSK também partilha o seu progresso.
O botão de áudio lê a parte visível usando a síntese de voz do navegador, quando
disponível.
Livros em inglês podem ser traduzidos integralmente pelo serviço local da
aplicação, se o modelo de tradução estiver instalado. Esta opção não recorre
a serviços externos; o limite é de um milhão de caracteres por livro.
O cancelamento interrompe a espera no navegador, mas o servidor poderá
continuar a processar a tradução já iniciada.
A pré-visualização está integrada no APK Android (`biblia-android/prepare-www.js` copia o build de `angular-frontend/dist/angular-frontend/browser` e a tradução usa o ML Kit no dispositivo quando disponível).
O modo claro ou escuro utiliza a mesma preferência guardada pela aplicação atual.
Requer os dados e o servidor local da aplicação; não funciona como aplicação
isolada nem deve ser servida com `ng serve`.

Com Node.js compatível com Angular 22:

```powershell
cd angular-frontend
npm install
npm run build
npm test -- --watch=false
```

Inicie o servidor da aplicação a partir da raiz `webapp` e abra:

`http://localhost:8791/angular-frontend/dist/angular-frontend/browser/`

O ranking também pode ser aberto em
`http://localhost:8791/angular-frontend/dist/angular-frontend/browser/?view=comentarios`.

O ranking de palavras destacadas está disponível em
`http://localhost:8791/angular-frontend/dist/angular-frontend/browser/?view=palavras`.

A maratona está disponível em
`http://localhost:8791/angular-frontend/dist/angular-frontend/browser/?view=maratona`.

A página inicial de transição reúne os atalhos Angular e as ferramentas que
continuam na versão atual:
`http://localhost:8791/angular-frontend/dist/angular-frontend/browser/?view=inicio`.
