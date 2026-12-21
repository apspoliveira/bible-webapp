/**
 * Adventist eschatology (the doctrine of the last things), summarised in our own words. The outline follows the article
 * «Seventh-day Adventist eschatology» of Wikipedia (CC BY-SA 4.0, https://en.wikipedia.org/wiki/Seventh-day_Adventist_eschatology)
 * and the church's beliefs 24 to 28 (https://www.adventist.org/beliefs/). `texts` are read by parseReference; `works` point at
 * items already in this app's library (dissertations, books, Ellen G. White).
 */
import type { LibraryWork } from '@/data/crencas';

export interface EschatologyTopic {
  id: string;
  title: string;
  /** Paragraphs, in Portuguese. */
  body: string[];
  texts: string[];
  works: LibraryWork[];
}

export const dis = (n: number, title: string): LibraryWork => ({ kind: 'dissertation', id: `dissertation-${n}`, title, en: true });
export const lit = (n: number, title: string): LibraryWork => ({ kind: 'literature', id: `literature-gutenberg-${n}`, title, en: true });
export const egw = (id: string, title: string): LibraryWork => ({ kind: 'prophecy', id, title });

const INTRO =
  'A escatologia adventista lê Daniel e o Apocalipse pelo método historicista: as profecias seguem a história, de reino em reino, até ao fim, e cada dia profético vale um ano. Rejeita o futurismo (tudo no fim), o preterismo (tudo no passado), o idealismo e o dispensacionalismo. O ponto central é a segunda vinda visível de Cristo, precedida por um juízo no céu.';

const TOPIC_LIST: EschatologyTopic[] = [
  {
    id: 'metodo',
    title: 'O método: profecia historicista',
    body: [
      'Os adventistas entendem que as profecias de Daniel e do Apocalipse se cumprem em sequência ao longo da história, desde o tempo do profeta até ao fim. Daniel 2, 7 e 8 repetem o mesmo percurso com imagens diferentes: Babilónia, Média-Pérsia, Grécia, Roma e a Europa dividida, seguidos do reino eterno de Deus.',
      'Nos períodos proféticos usam o princípio dia-ano (um dia simbólico corresponde a um ano), apoiado em Números 14:34 e Ezequiel 4:6. É assim que lêem os 1260 dias, os 2300 dias e as setenta semanas.',
    ],
    texts: ['Daniel 2:31-45', 'Daniel 7:1-28', 'Daniel 8:1-27', 'Números 14:34', 'Ezequiel 4:6'],
    works: [dis(1766, 'Isaac Newton as a Prophetic Interpreter'), dis(1656, "The Origins And Antecedents Of Joachim Of Fiore's (1135-1202) Historical-Continuous Method Of Prophetic Interpretation"), dis(113, 'The Vision of Daniel 8: Interpretations from 1700 to 1900')],
  },
  {
    id: 'daniel',
    title: 'Daniel: os 2300 dias e o juízo',
    body: [
      'Daniel 8:14 anuncia que, ao fim de 2300 tardes e manhãs, o santuário seria purificado. Contados como anos, a partir do decreto de Artaxerxes (457 a.C., Daniel 9:24-27), chegam a 1844. Para os adventistas, essa data abre uma fase nova do ministério de Cristo no santuário celeste: o juízo investigativo, que antecede a sua vinda.',
      'Daniel 7 mostra o tribunal celeste, os livros abertos e o Filho do Homem a receber o reino. É o fundo da crença 24.',
    ],
    texts: ['Daniel 7:9-14', 'Daniel 8:13-14', 'Daniel 9:24-27', 'Hebreus 9:23-28', 'Apocalipse 14:6-7'],
    works: [dis(120, 'An Investigation of the Chronology of Daniel 9:24-27'), dis(132, 'Truth and Terror: a Text-Oriented Analysis of Daniel 8:9-14'), dis(129, 'The Latter Days and the Time of the End in the Book of Daniel'), dis(1842, 'Correlating Text with History: A Critique of Method in Daniel 11: 2b-25'), dis(4, 'The Doctrine of the Sanctuary in the Seventh-day Adventist Church: Three Approaches')],
  },
  {
    id: 'antes-de-1844',
    title: 'Os 1260 anos e os sinais anteriores a 1844',
    body: [
      'O «tempo, tempos e metade de um tempo» (1260 dias proféticos) é entendido como o período de supremacia do papado, de 538 a 1798, e o «golpe mortal» da besta (Apocalipse 13:3) como o fim desse período.',
      'Os adventistas associam à abertura do sexto selo três sinais: o sismo de Lisboa (1755), o Dia Escuro (1780) e a chuva de meteoros de 1833. Seguem-se o movimento milerita e as mensagens dos três anjos (Apocalipse 14:6-12), que dão ao movimento adventista a missão de anunciar a hora do juízo.',
    ],
    texts: ['Daniel 7:24-25', 'Apocalipse 12:6', 'Apocalipse 13:1-10', 'Apocalipse 6:12-17', 'Mateus 24:29'],
    works: [dis(1602, 'The Background and Meaning of the Image of the Beast in Rev. 13:14, 15'), dis(762, 'Up from Sea and Earth: Revelation 13:1, 11 in Context'), dis(155, "The Sanctuary and the Three Angels' Messages 1844-1863: Integrating Factors in the Development of Seventh-day Adventist Doctrines"), egw('egw-grande-conflito', 'O Grande Conflito'), lit(16878, 'Observations upon the Prophecies of Daniel, and the Apocalypse of St. John (Isaac Newton)')],
  },
  {
    id: 'tres-anjos',
    title: 'Os três anjos e a marca da besta',
    body: [
      'As três mensagens de Apocalipse 14 são lidas como o evangelho eterno, a queda de Babilónia e o aviso contra adorar a besta e a sua imagem. A tradição adventista associa a marca da besta ao dia de culto: a observância do domingo imposta por lei seria o sinal do conflito final, enquanto o selo de Deus é associado ao sábado.',
      'A identificação da besta com o papado, e o número 666 (Apocalipse 13:18), são as leituras tradicionais. Dentro da igreja há quem as mantenha e quem as formule com mais cuidado, sublinhando que a decisão final é de consciência e de lealdade, não de rótulos.',
    ],
    texts: ['Apocalipse 14:6-12', 'Apocalipse 13:11-18', 'Apocalipse 7:1-4', 'Apocalipse 16:13-16', 'Êxodo 20:8-11'],
    works: [dis(1787, '"You Must Prophesy Again": The Mission of God\'s People in Revelation 10-14'), dis(137, 'The Sodom/Egypt/Babylon Motif in the Book of Revelation'), dis(1868, 'Continuity and Development in the Eschatological Sabbath: Themes in Seventh-day Adventist Thought (1842–2020)')],
  },
  {
    id: 'fim-dos-tempos',
    title: 'O tempo de angústia e as sete últimas pragas',
    body: [
      'Antes da vinda, a tradição adventista descreve o fim do tempo de graça (Daniel 12:1), um período de angústia, as sete últimas pragas e a batalha de Armagedom, entendida como conflito espiritual universal e não apenas militar.',
      'O Espírito de Profecia fala também da «chuva serôdia»: um derramar final do Espírito para a conclusão da missão.',
    ],
    texts: ['Daniel 12:1', 'Apocalipse 15:1-8', 'Apocalipse 16:1-21', 'Joel 2:28-29', 'Mateus 24:14'],
    works: [dis(1809, '["At That Time"] in the Hebrew Bible and Its Role in Daniel 12:1: A Diachronic and Synchronic Study on Semantics'), egw('egw-eventos-finais', 'Eventos Finais')],
  },
  {
    id: 'segunda-vinda',
    title: 'A segunda vinda de Cristo',
    body: [
      'A vinda de Cristo é literal, pessoal, súbita e visível a todos. Os adventistas rejeitam um arrebatamento secreto: os justos mortos ressuscitam e os vivos são transformados, no mesmo acontecimento (1 Tessalonicenses 4:16-17).',
      'Os sinais indicam proximidade, mas ninguém sabe o dia nem a hora (Mateus 24:36). A esperança é bendita, ligada à missão de pregar o evangelho a todo o mundo.',
    ],
    texts: ['Mateus 24:3-44', 'Marcos 13:24-37', 'Lucas 21:25-28', 'Atos 1:9-11', '1 Tessalonicenses 4:13-18', 'Apocalipse 1:7'],
    works: [dis(76, 'The Signs of the Parousia: a Diachronic and Comparative Study of the Apocalyptic Vocabulary of Matthew 24:27-31'), dis(109, 'The Nearness and the Delay of the Parousia in the Writings of Ellen G. White'), dis(1574, 'Revelation 6:9-11: An Exegesis of the Fifth Seal in the Light of the Problem of the Eschatological Delay')],
  },
  {
    id: 'morte',
    title: 'A morte e a ressurreição',
    body: [
      'A morte é um sono sem consciência até à ressurreição; a imortalidade é um dom de Deus, dado aos salvos na vinda de Cristo. Esta posição afasta a ideia de uma alma que sobrevive separada do corpo e dá sentido pleno à ressurreição.',
    ],
    texts: ['Eclesiastes 9:5-6', 'João 11:11-14', '1 Coríntios 15:51-54', '1 Timóteo 6:15-16', 'Daniel 12:2'],
    works: [dis(148, 'Resurrection in Daniel 12 and its Contribution to the Theology of the Book of Daniel'), dis(53, 'The Nature, Function, and Purpose of the Term Sheol in the Torah, Prophets, and Writings'), lit(54373, 'The state of the dead and the destiny of the wicked (Uriah Smith)')],
  },
  {
    id: 'milenio',
    title: 'O milénio e o fim do pecado',
    body: [
      'Para os adventistas, o milénio de Apocalipse 20 acontece no céu: os salvos reinam com Cristo e participam no juízo, enquanto Satanás fica «preso» numa terra desolada, sem ninguém a quem enganar. No fim, os ímpios ressuscitam, Satanás volta a enganar, e o fogo de Deus destrói o pecado e os pecadores. Entendem este fim como extinção e não como tormento eterno.',
      'Distinguem-se assim do pré-milenarismo dispensacionalista (arrebatamento seguido de milénio na terra), do pós-milenarismo e do amilenarismo.',
    ],
    texts: ['Apocalipse 20:1-15', '1 Coríntios 6:2-3', 'Malaquias 4:1', 'Jeremias 4:23-26', 'Romanos 6:23'],
    works: [dis(58, 'An Investigation of Dispensational Premillennialism: an Analysis and Evaluation of the Eschatology of John F. Walvoord'), dis(82, "Faith and Works in Ellen G. White's Doctrine of the Last Judgment")],
  },
  {
    id: 'nova-terra',
    title: 'A nova terra',
    body: [
      'A história termina com a recriação da terra: sem morte, sem dor e com Deus a habitar com o seu povo. A esperança adventista não é fugir da terra, é vê-la restaurada.',
    ],
    texts: ['2 Pedro 3:10-13', 'Isaías 65:17-25', 'Apocalipse 21:1-7', 'Apocalipse 22:1-5', 'Mateus 5:5'],
    works: [],
  },
];

export interface Source {
  label: string;
  href: string;
  note: string;
}

export interface Reading {
  title: string;
  note: string;
}

/** Where the discussion goes on: other readings inside and outside the church. */
const VIEWS: Reading[] = [
  { title: 'Dentro da igreja', note: 'Há debate sobre o juízo investigativo, sobre se o 666 e a identificação do anticristo devem ser ditos como a tradição os diz, e sobre o peso de Ellen G. White. Há também quem leia partes de Daniel e do Apocalipse de forma mais ligada ao seu tempo, e outros que defendem a leitura tradicional com firmeza.' },
  { title: 'Fora da igreja', note: 'O dispensacionalismo espera um arrebatamento antes da tribulação, um milénio na terra e um papel para Israel; o pós-milenarismo espera o milénio antes da volta; o amilenarismo lê os mil anos como o tempo da igreja. A biblioteca guarda uma análise adventista crítica do dispensacionalismo (dissertação 58).' },
];

const SOURCES: Source[] = [
  { label: 'Seventh-day Adventist eschatology (Wikipedia, CC BY-SA 4.0)', href: 'https://en.wikipedia.org/wiki/Seventh-day_Adventist_eschatology', note: 'Base do esquema desta página, reescrito por nós.' },
  { label: 'As 28 crenças fundamentais (adventist.org)', href: 'https://www.adventist.org/beliefs/', note: 'Crenças 24 a 28 e as suas referências bíblicas.' },
];

export const ESCHATOLOGY = { intro: INTRO, topics: TOPIC_LIST, views: VIEWS, sources: SOURCES, kind: 'Escatologia', viewsTitle: 'Outras leituras', beliefs: 'Crenças 24 a 28' };
