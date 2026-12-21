/**
 * The three angels' messages of Revelation 14:6-12, summarised in our own words. The outline follows the Wikipedia article
 * «Three Angels' Messages» (CC BY-SA 4.0, https://en.wikipedia.org/wiki/Three_Angels%27_Messages), the church's belief 13
 * (https://www.adventist.org/beliefs/) and the works of this app's library. Same shape as the eschatology page.
 */
import { dis, egw, lit, type EschatologyTopic, type Reading, type Source } from '@/data/escatologia';
import type { LibraryWork } from '@/data/crencas';

const book = (id: string, title: string): LibraryWork => ({ kind: 'study', id, title, en: true });

const INTRO =
  'Apocalipse 14:6-12 descreve três anjos que levam uma mensagem a «toda a nação, tribo, língua e povo». A Igreja Adventista lê-os como a mensagem que prepara o mundo para a vinda de Cristo e vê neles o centro da sua missão: a declaração oficial de missão fala em anunciar o evangelho eterno «no contexto das mensagens dos três anjos». Esta página resume cada mensagem, o modo como os pioneiros as entenderam e as leituras diferentes.';

const TOPIC_LIST: EschatologyTopic[] = [
  {
    id: 'texto',
    title: 'O texto: Apocalipse 14:6-12',
    body: [
      'O primeiro anjo traz o evangelho eterno e diz: «Temei a Deus, dai-lhe glória, porque chegou a hora do seu juízo; adorai Aquele que fez o céu, a terra, o mar e as fontes».',
      'O segundo anuncia: «Caiu, caiu a grande Babilónia». O terceiro avisa contra quem adora a besta e a sua imagem e recebe a sua marca. Termina com a descrição dos santos: os que guardam os mandamentos de Deus e a fé de Jesus.',
    ],
    texts: ['Apocalipse 14:6-7', 'Apocalipse 14:8', 'Apocalipse 14:9-11', 'Apocalipse 14:12', 'Apocalipse 14:1-5'],
    works: [dis(1787, '"You Must Prophesy Again": The Mission of God\'s People in Revelation 10-14'), book('symposium-revelation-1', 'Symposium on Revelation – Book 1')],
  },
  {
    id: 'primeiro',
    title: 'O primeiro anjo: evangelho, juízo e Criador',
    body: [
      'A tradição adventista sublinha três coisas no primeiro anjo: é evangelho (boas novas de amor infinito), anuncia que a hora do juízo chegou e chama a adorar o Criador. Esta última ligação aponta para o sábado, memorial da criação (Êxodo 20:8-11), e para o juízo de Daniel 7 e 8, que se inicia em 1844.',
      'Os pioneiros viram o cumprimento da primeira mensagem na pregação milerita da vinda de Cristo, nas duas décadas anteriores a 1844.',
    ],
    texts: ['Apocalipse 14:6-7', 'Êxodo 20:8-11', 'Daniel 7:9-14', 'Daniel 8:14', 'Gálatas 1:6-9'],
    works: [dis(155, "The Sanctuary and the Three Angels' Messages 1844-1863: Integrating Factors in the Development of Seventh-day Adventist Doctrines"), dis(19, 'The Historical Background, Interconnected Development and Integration of the Doctrines of the Sanctuary, the Sabbath and the Three Angels\' Messages'), dis(51, 'The Sabbath in the Pentateuch: an Exegetical and Theological Study')],
  },
  {
    id: 'segundo',
    title: 'O segundo anjo: a queda de Babilónia',
    body: [
      'Babilónia é símbolo de um sistema religioso que se afasta da verdade e confunde os povos. Os milleritas liam-na como o papado até ao verão de 1843; Charles Fitch alargou-a às igrejas que rejeitavam a mensagem do advento e chamou «Saí dela, povo meu» (Apocalipse 18:4). Miller nunca aceitou essa ideia.',
      'Hoje a leitura habitual é que o chamado é para sair de tudo o que, na religião organizada, se opõe ao evangelho puro. A igreja afirma também que há muitos crentes sinceros em todas as igrejas, incluindo a católica.',
    ],
    texts: ['Apocalipse 14:8', 'Apocalipse 18:1-4', 'Apocalipse 17:1-6', 'Jeremias 51:6-9', 'Isaías 21:9'],
    works: [dis(137, 'The Sodom/Egypt/Babylon Motif in the Book of Revelation'), dis(102, 'James White and the Development of Seventh-day Adventist Organization, 1844-1881'), lit(61394, 'Life Incidents: the Great Advent Movement and the Three Angels (James White)'), lit(73721, 'Sketches of the Christian life and public labors of William Miller (James White)')],
  },
  {
    id: 'terceiro',
    title: 'O terceiro anjo: a besta, a marca e o selo',
    body: [
      'O terceiro anjo é o aviso mais solene: quem adora a besta e a sua imagem e recebe a sua marca beberá do vinho da ira de Deus. Os adventistas ligam o selo de Deus (Apocalipse 7:2-3) ao quarto mandamento e a marca da besta ao seu oposto, a observância imposta do domingo.',
      'Sublinham que a marca ainda não foi dada: só será recebida quando todos conhecerem o dever de guardar o sábado e escolherem à luz disso. Quem hoje guarda o domingo sem esse conhecimento não a tem. O texto fecha com a perseverança dos santos, os que guardam os mandamentos e a fé de Jesus, a ligar a lei à graça.',
    ],
    texts: ['Apocalipse 14:9-12', 'Apocalipse 13:11-18', 'Apocalipse 7:1-4', 'Apocalipse 12:17', 'Efésios 1:13'],
    works: [dis(1602, 'The Background and Meaning of the Image of the Beast in Rev. 13:14, 15'), dis(762, 'Up from Sea and Earth: Revelation 13:1, 11 in Context'), dis(1868, 'Continuity and Development in the Eschatological Sabbath: Themes in Seventh-day Adventist Thought (1842–2020)'), lit(12364, 'The United States in the Light of Prophecy (Uriah Smith)'), lit(68714, 'History of the Sabbath and first day of the week (J. N. Andrews)'), lit(61071, 'The Constitutional Amendment: the Sunday, the Sabbath, the Change (W. H. Littlejohn)')],
  },
  {
    id: 'remanescente',
    title: 'O remanescente e a missão',
    body: [
      'A crença 13 diz que, nos últimos dias, um remanescente é chamado a guardar os mandamentos e a fé de Jesus, a anunciar a hora do juízo, a proclamar a salvação em Cristo e a apontar para a sua vinda. Cada crente é chamado a ter parte pessoal nesse testemunho.',
      'O Manual da Igreja diz que esta mensagem cumpre-se no grande movimento do advento. A Igreja Adventista entende-se a si mesma como esse remanescente, o que explica a insistência em levar a mensagem a todo o mundo.',
    ],
    texts: ['Apocalipse 12:17', 'Apocalipse 14:12', 'Mateus 24:14', 'Apocalipse 18:1-4', 'Isaías 8:16'],
    works: [dis(100, 'The Remnant Motif in the Context of Judgment and Salvation in the Book of Jeremiah'), dis(72, 'Aspects of the Remnant Concept in the Gospel of Matthew'), dis(83, "The Development of the Seventh-day Adventist Understanding of Ellen G. White's Prophetic Gift, 1844-1889"), egw('egw-a-igreja-remanescente', 'A igreja remanescente')],
  },
  {
    id: 'ellen-white',
    title: 'Ellen G. White e os escritos clássicos',
    body: [
      'Ellen White desenvolve o tema em O Grande Conflito, Primeiros Escritos e Eventos Finais. O Grande Conflito liga as mensagens ao movimento de 1844 e ao conflito final sobre o culto.',
      'Entre os autores adventistas que escreveram sobre elas contam-se Uriah Smith, A. T. Jones e E. J. Waggoner («The Glad Tidings» já está na biblioteca), e Hans LaRondelle, com o capítulo «O Remanescente e as mensagens dos três anjos» no Handbook of Seventh-day Adventist Theology.',
    ],
    texts: ['Apocalipse 14:6-12', 'Apocalipse 18:1-4'],
    works: [egw('egw-grande-conflito', 'O Grande Conflito'), egw('egw-primeiros-escritos', 'Primeiros Escritos'), egw('egw-eventos-finais', 'Eventos Finais'), book('secrets-of-daniel-pdf', 'Secrets of Daniel'), lit(25833, 'The Great Controversy Between Christ and Satan (Ellen G. White, 1888)'), lit(63636, 'The Glad Tidings (E. J. Waggoner)')],
  },
];

const VIEWS: Reading[] = [
  { title: 'Adventistas progressistas', note: 'Rejeitam, em regra, que as mensagens se cumpram na Igreja Adventista e preferem alargar o conceito de remanescente a cristãos de outras igrejas (por exemplo, Steve Daily). A corrente dominante defende que Deus conduziu movimentos cristãos ao longo da história, mas vê no movimento do advento o cumprimento destas mensagens.' },
  { title: 'Luteranos', note: 'Algumas leituras luteranas históricas viram no primeiro anjo Martinho Lutero e a Reforma (P. E. Kretzmann); outras, como Siebert Becker, preferem uma leitura idealista, sem um acontecimento único.' },
  { title: 'Leitura idealista e futurista', note: 'Os que as não ligam a 1844 entendem as mensagens como o apelo permanente do evangelho, ou como acontecimento do fim. A biblioteca tem dissertações sobre o método historicista que os adventistas usam (veja Escatologia).' },
];

const SOURCES: Source[] = [
  { label: "Three Angels' Messages (Wikipedia, CC BY-SA 4.0)", href: 'https://en.wikipedia.org/wiki/Three_Angels%27_Messages', note: 'Base do esquema desta página, reescrito por nós.' },
  { label: 'As 28 crenças fundamentais (adventist.org)', href: 'https://www.adventist.org/beliefs/', note: 'Crença 13, o remanescente e a sua missão.' },
];

export const THREE_ANGELS = { intro: INTRO, topics: TOPIC_LIST, views: VIEWS, sources: SOURCES, kind: 'Três anjos', viewsTitle: 'Outras leituras', beliefs: 'Crença 13 e crença 20' };
