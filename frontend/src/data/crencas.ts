/**
 * The 28 Fundamental Beliefs of the Seventh-day Adventist Church (the wording of the General Conference, 2015 revision, is at
 * https://www.adventist.org/beliefs/): number, title, one line in our own words, and the key texts taken from the references the
 * church gives for each belief. `library` points at works already in this app's library.
 */
export type LibraryKind = 'study' | 'dissertation' | 'prophecy' | 'literature';

export interface LibraryWork {
  kind: LibraryKind;
  id: string;
  title: string;
  /** Set for the works in English. */
  en?: boolean;
}

export interface Belief {
  n: number;
  title: string;
  group: string;
  summary: string;
  /** Bible references in Portuguese («João 3:16»), read by parseReference. */
  texts: string[];
  library: LibraryWork[];
}

export const BELIEF_GROUPS = ['Deus', 'O ser humano', 'A salvação', 'A igreja', 'A vida cristã', 'Os últimos acontecimentos'] as const;

const jtl = (n: number, title: string): LibraryWork => ({ kind: 'study', id: `lib-en-jtl${n}`, title: `My Journey to Life ${n} – ${title}`, en: true });
const dis = (n: number, title: string): LibraryWork => ({ kind: 'dissertation', id: `dissertation-${n}`, title, en: true });
const guide = (id: string, title: string): LibraryWork => ({ kind: 'study', id: `lib-en-${id}`, title, en: true });
const lit = (n: number, title: string): LibraryWork => ({ kind: 'literature', id: `literature-gutenberg-${n}`, title, en: true });
const book = (id: string, title: string): LibraryWork => ({ kind: 'study', id, title, en: true });

export const BELIEFS: Belief[] = [
  { n: 1, title: 'As Escrituras Sagradas', group: 'Deus', summary: 'A Bíblia é a Palavra de Deus escrita, inspirada pelo Espírito Santo, e a norma de fé, de caráter e de doutrina.',
    texts: ['Salmos 119:105', '2 Timóteo 3:16-17', '2 Pedro 1:20-21', 'Hebreus 4:12', 'João 17:17'],
    library: [jtl(1, 'Scripture'), book('biblical-hermeneutics-pdf', 'Biblical Hermeneutics'), dis(1621, 'Trust and Doubt: Perceptions of Divine Inspiration in Seventh-day Adventist History (1880-1930)')] },
  { n: 2, title: 'A Trindade', group: 'Deus', summary: 'Um só Deus em três pessoas coeternas: Pai, Filho e Espírito Santo.',
    texts: ['Deuteronômio 6:4', 'Mateus 28:19', '2 Coríntios 13:14', 'Efésios 4:4-6', '1 Pedro 1:2'],
    library: [jtl(8, 'The Trinity')] },
  { n: 3, title: 'Deus, o Pai', group: 'Deus', summary: 'Criador, fonte e sustento de tudo, justo e santo, mas também misericordioso e amor.',
    texts: ['Gênesis 1:1', 'João 3:16', 'João 14:9', '1 João 4:8', 'Apocalipse 4:11'],
    library: [jtl(9, 'The Father')] },
  { n: 4, title: 'Deus, o Filho', group: 'Deus', summary: 'Jesus é Deus feito homem: viveu, morreu e ressuscitou por nós e intercede no céu.',
    texts: ['João 1:1-3', 'João 1:14', 'Filipenses 2:5-11', 'Colossenses 1:15-19', 'Hebreus 2:9-18'],
    library: [jtl(10, 'The Son'), book('sonship-of-christ-pdf', 'The Sonship of Christ'), dis(1631, 'Toward A Priestly Christology: A Hermeneutical Study Of Christ\'s Priesthood'), dis(1776, 'An Analysis of the Use of the Writings of Ellen G. White in the Views of Herbert Douglass and Woodrow Whidden on the Human Nature of Christ')] },
  { n: 5, title: 'Deus, o Espírito Santo', group: 'Deus', summary: 'Pessoa divina que convence, regenera, enche e guia o povo de Deus.',
    texts: ['João 14:16-18', 'João 16:7-13', 'Atos 1:8', 'Romanos 5:5', '1 Coríntios 12:7-11'],
    library: [jtl(11, 'Holy Spirit')] },
  { n: 6, title: 'A Criação', group: 'O ser humano', summary: 'Deus criou o mundo e a vida em seis dias literais e descansou no sábado.',
    texts: ['Gênesis 1:1', 'Êxodo 20:8-11', 'Salmos 33:6', 'Hebreus 11:3', 'Apocalipse 14:7'],
    library: [jtl(12, 'Creation'), book('genesis-creation-account-pdf', 'The Genesis Creation Account and Its Reverberations in the New Testament'), dis(38, 'The Literary Structure of the Genesis Creation Story'), dis(47, 'Creation in Isaiah')] },
  { n: 7, title: 'A natureza do ser humano', group: 'O ser humano', summary: 'Feitos à imagem de Deus, unidade indivisível de corpo, mente e espírito, caídos pelo pecado e dependentes de Deus.',
    texts: ['Gênesis 1:26-28', 'Gênesis 2:7', 'Salmos 8:4-8', 'Romanos 5:12', 'Salmos 51:10'],
    library: [jtl(13, 'The Nature of Humanity'), dis(170, 'Seventh-day Adventists and Original Sin: a Study of the Early Development of the Seventh-day Adventist Understanding of the Effect of Adam\'s Sin')] },
  { n: 8, title: 'O grande conflito', group: 'O ser humano', summary: 'Toda a humanidade está num conflito entre Cristo e Satanás sobre o caráter de Deus; a cruz o decide.',
    texts: ['Apocalipse 12:7-9', 'Isaías 14:12-14', 'Ezequiel 28:12-18', 'Romanos 8:19-22', 'Hebreus 1:14'],
    library: [jtl(15, 'The Great Controversy'), guide('gc-sg', 'The Great Controversy – Study Guide'), dis(42, 'Cosmic Conflict as a Hermeneutical Framework for Mission Theology in the Old Testament'), dis(41, 'A Study of Warfare Theodicy in the Writings of Ellen G. White and Gregory A. Boyd'), lit(25833, 'The Great Controversy Between Christ and Satan (Ellen G. White, 1888)')] },
  { n: 9, title: 'Vida, morte e ressurreição de Cristo', group: 'A salvação', summary: 'Pela vida perfeita e pela morte de Jesus na cruz, Deus proveu a expiação pelo pecado; a ressurreição garante a vitória.',
    texts: ['João 3:16', 'Isaías 53:4-6', '1 Coríntios 15:3-4', '2 Coríntios 5:19-21', 'Colossenses 2:15'],
    library: [jtl(2, 'Savior'), guide('da-sg', 'The Desire of Ages – Study Guide'), dis(117, 'A Comparative Study of the Concept of Atonement in the Writings of John R. W. Stott and Ellen G. White')] },
  { n: 10, title: 'A experiência da salvação', group: 'A salvação', summary: 'Salvos pela graça mediante a fé em Cristo: nova criação, justificação e adoção como filhos de Deus.',
    texts: ['Efésios 2:8-10', 'Romanos 3:21-26', 'Tito 3:3-7', 'João 3:3-8', '2 Coríntios 5:17'],
    library: [jtl(3, 'Salvation'), guide('sc-sg', 'Steps to Christ – Study Guide'), guide('fw-sg', 'Faith and Works – Study Guide'), dis(1853, 'Soteriological Perspectives in the Seventh-day Adventist Church From 1930 to 2000'), dis(82, 'Faith and Works in Ellen G. White\'s Doctrine of the Last Judgment')] },
  { n: 11, title: 'Crescendo em Cristo', group: 'A salvação', summary: 'Pelo Espírito, Cristo habita em nós e nos faz crescer em oração, estudo, serviço e vitória sobre o mal.',
    texts: ['Colossenses 2:6', '2 Coríntios 3:18', 'Filipenses 3:7-14', 'Gálatas 5:22-25', '2 Pedro 3:18'],
    library: [jtl(17, 'Growing in Christ'), guide('sl-sg', 'The Sanctified Life – Study Guide'), dis(1582, 'Union with Christ in the Writings of Ellen G. White')] },
  { n: 12, title: 'A igreja', group: 'A igreja', summary: 'A comunidade dos que confessam Jesus como Senhor e Salvador, o corpo de Cristo, chamada para adorar, ensinar e servir.',
    texts: ['Mateus 16:13-20', 'Efésios 2:19-22', 'Efésios 5:23-27', 'Colossenses 1:17-18', 'Mateus 28:19-20'],
    library: [jtl(23, 'The Church')] },
  { n: 13, title: 'O remanescente e sua missão', group: 'A igreja', summary: 'Nos últimos dias, um remanescente guarda os mandamentos e a fé de Jesus e proclama as mensagens dos três anjos.',
    texts: ['Apocalipse 12:17', 'Apocalipse 14:6-12', 'Apocalipse 18:1-4', '2 Pedro 3:10-14'],
    library: [jtl(22, 'The Remnant'), { kind: 'prophecy', id: 'egw-a-igreja-remanescente', title: 'A igreja remanescente' }, dis(100, 'The Remnant Motif in the Context of Judgment and Salvation in the Book of Jeremiah'), dis(1787, '"You Must Prophesy Again": The Mission of God\'s People in Revelation 10-14'), lit(61394, 'Life Incidents: the Great Advent Movement and the Three Angels (James White)'), lit(73721, 'Sketches of the Christian life and public labors of William Miller (James White)')] },
  { n: 14, title: 'Unidade no corpo de Cristo', group: 'A igreja', summary: 'A igreja é um só corpo, de todas as nações, línguas e povos, unida em Cristo.',
    texts: ['Romanos 12:4-5', '1 Coríntios 12:12-14', 'Efésios 4:1-6', 'Gálatas 3:27-29', 'João 17:20-23'],
    library: [jtl(24, 'Unity'), book('body-of-christ-pdf', 'The Body of Christ'), dis(1584, 'The Unity of the Church and Church Authority: a Comparative Study of the Views and Practice of Alexander Campbell and Ellen G. White')] },
  { n: 15, title: 'O batismo', group: 'A igreja', summary: 'Pelo batismo por imersão confessamos a fé em Jesus e a morte do pecado, e somos recebidos como membros da igreja.',
    texts: ['Romanos 6:1-6', 'Colossenses 2:12-13', 'Atos 2:38', 'Mateus 28:19-20'],
    library: [jtl(16, 'Baptism')] },
  { n: 16, title: 'A Ceia do Senhor', group: 'A igreja', summary: 'A Ceia é a participação nos símbolos do corpo e do sangue de Jesus, com o lava-pés, expressão de fé e de renovação.',
    texts: ['1 Coríntios 11:23-30', '1 Coríntios 10:16-17', 'Mateus 26:17-30', 'João 13:1-17', 'Apocalipse 3:20'],
    library: [jtl(26, 'The Lord\'s Supper')] },
  { n: 17, title: 'Dons e ministérios espirituais', group: 'A igreja', summary: 'Deus dá a todos os membros dons para o serviço e a edificação da igreja.',
    texts: ['Romanos 12:4-8', '1 Coríntios 12:9-11', 'Efésios 4:8-16', '1 Pedro 4:10-11'],
    library: [jtl(20, 'Spiritual Gifts')] },
  { n: 18, title: 'O dom de profecia', group: 'A igreja', summary: 'O dom de profecia é uma marca da igreja remanescente e manifestou-se no ministério de Ellen G. White, sempre sujeito à Bíblia.',
    texts: ['Joel 2:28-29', 'Atos 2:14-21', 'Hebreus 1:1-3', 'Apocalipse 12:17', 'Apocalipse 19:10'],
    library: [jtl(21, 'The Gift of Prophecy'), dis(83, 'The Development of the Seventh-day Adventist Understanding of Ellen G. White\'s Prophetic Gift, 1844-1889'), dis(1621, 'Trust and Doubt: Perceptions of Divine Inspiration in Seventh-day Adventist History (1880-1930)')] },
  { n: 19, title: 'A lei de Deus', group: 'A vida cristã', summary: 'Os Dez Mandamentos expressam o amor de Deus; guardá-los é fruto da salvação, não meio de a ganhar.',
    texts: ['Êxodo 20:1-17', 'Mateus 22:36-40', 'Mateus 5:17-20', 'João 15:7-10', '1 João 5:3'],
    library: [jtl(18, 'God\'s Law'), dis(105, 'The Spirit of the Lord and Obedience to God\'s Law: an Exegetical, Intertextual, and Theological Study of Ezekiel 36:27'), dis(1782, 'The Body of Christ and the Law: A Comparative Study of Romans 7:4 and Galatians 2:19')] },
  { n: 20, title: 'O sábado', group: 'A vida cristã', summary: 'O sétimo dia é o memorial da criação e da redenção e um sinal da santificação, dia de descanso e de comunhão.',
    texts: ['Gênesis 2:1-3', 'Êxodo 20:8-11', 'Isaías 58:13-14', 'Lucas 4:16', 'Hebreus 4:1-11'],
    library: [jtl(5, 'Sabbath'), dis(51, 'The Sabbath in the Pentateuch: an Exegetical and Theological Study'), dis(1868, 'Continuity and Development in the Eschatological Sabbath: Themes in Seventh-day Adventist Thought (1842–2020)'), lit(68714, 'History of the Sabbath and first day of the week (J. N. Andrews)'), lit(55818, 'Testimony of the Fathers of the First Three Centuries Concerning the Sabbath and First Day (J. N. Andrews)'), lit(61071, 'The Constitutional Amendment: the Sunday, the Sabbath, the Change (W. H. Littlejohn)')] },
  { n: 21, title: 'Mordomia', group: 'A vida cristã', summary: 'Tudo o que temos é de Deus: administramos tempo, talentos, bens e o corpo, e devolvemos dízimos e ofertas.',
    texts: ['Gênesis 1:26-28', '1 Crônicas 29:14', 'Malaquias 3:8-12', 'Mateus 23:23', '2 Coríntios 8:1-15'],
    library: [jtl(25, 'Stewardship'), guide('cs-sg', 'Counsels on Stewardship – Study Guide')] },
  { n: 22, title: 'Conduta cristã', group: 'A vida cristã', summary: 'Chamados a ser um povo de piedade, saúde e modéstia, que honra a Deus em tudo o que come, veste e faz.',
    texts: ['Romanos 12:1-2', '1 Coríntios 6:19-20', '1 Coríntios 10:31', 'Filipenses 4:8', '3 João 1:2'],
    library: [jtl(19, 'Christian Lifestyle'), dis(98, 'The Laws of Clean and Unclean Animals of Leviticus 11: their Nature, Theology, and Rationale (an Intertextual Study)')] },
  { n: 23, title: 'O casamento e a família', group: 'A vida cristã', summary: 'O casamento, instituído por Deus no Éden, é a união para a vida de um homem e de uma mulher no amor.',
    texts: ['Gênesis 2:18-25', 'Mateus 19:3-9', 'Efésios 5:21-33', 'Efésios 6:1-4', 'Deuteronômio 6:5-9'],
    library: [jtl(14, 'Marriage'), book('divorce-remarriage', 'Divorce and Remarriage'), guide('ah-sg', 'The Adventist Home – Study Guide')] },
  { n: 24, title: 'O ministério de Cristo no santuário celestial', group: 'Os últimos acontecimentos', summary: 'Cristo ministra como sumo sacerdote no santuário celestial; desde 1844 decorre o juízo que antecede a sua vinda.',
    texts: ['Hebreus 8:1-5', 'Hebreus 9:11-28', 'Daniel 7:9-27', 'Daniel 8:13-14', 'Apocalipse 14:6-7'],
    library: [jtl(4, 'Sanctuary'), book('secrets-of-daniel-pdf', 'Secrets of Daniel'), dis(4, 'The Doctrine of the Sanctuary in the Seventh-day Adventist Church: Three Approaches'), dis(155, 'The Sanctuary and the Three Angels\' Messages 1844-1863: Integrating Factors in the Development of Seventh-day Adventist Doctrines'), dis(1742, 'Function and Nature of the Heavenly Sanctuary/Temple and its Earthly Counterparts in the New Testament'), dis(33, 'The Heavenly Sanctuary/Temple Motif in the Hebrew Bible'), dis(120, 'An Investigation of the Chronology of Daniel 9:24-27'), lit(16878, 'Observations upon the Prophecies of Daniel, and the Apocalypse of St. John (Isaac Newton)')] },
  { n: 25, title: 'A segunda vinda de Cristo', group: 'Os últimos acontecimentos', summary: 'A volta de Cristo é literal, pessoal, visível e mundial: a esperança abençoada da igreja.',
    texts: ['Tito 2:13', 'João 14:1-3', 'Atos 1:9-11', 'Mateus 24:14', '1 Tessalonicenses 4:13-18'],
    library: [jtl(6, 'Second Coming'), guide('lde-sg', 'Last Day Events – Study Guide'), book('symposium-revelation-1', 'Symposium on Revelation – Book 1'), dis(109, 'The Nearness and the Delay of the Parousia in the Writings of Ellen G. White')] },
  { n: 26, title: 'A morte e a ressurreição', group: 'Os últimos acontecimentos', summary: 'A morte é um sono inconsciente até à ressurreição; só Deus tem a imortalidade e a dá aos salvos.',
    texts: ['Romanos 6:23', '1 Timóteo 6:15-16', 'Eclesiastes 9:5-6', 'João 11:11-14', '1 Tessalonicenses 4:13-17'],
    library: [jtl(7, 'State of the Dead'), dis(53, 'The Nature, Function, and Purpose of the Term Sheol in the Torah, Prophets, and Writings'), dis(148, 'Resurrection in Daniel 12 and its Contribution to the Theology of the Book of Daniel'), lit(54373, 'The state of the dead and the destiny of the wicked (Uriah Smith)'), lit(27197, 'Modern Spiritualism (Uriah Smith)')] },
  { n: 27, title: 'O milênio e o fim do pecado', group: 'Os últimos acontecimentos', summary: 'Durante mil anos os salvos reinam com Cristo no céu; no fim, o pecado e os pecadores são destruídos.',
    texts: ['Apocalipse 20:1-10', '1 Coríntios 6:2-3', 'Jeremias 4:23-26', 'Malaquias 4:1', 'Apocalipse 21:1-5'],
    library: [jtl(27, 'The Millennium'), dis(58, 'An Investigation of Dispensational Premillennialism: an Analysis and Evaluation of the Eschatology of John F. Walvoord')] },
  { n: 28, title: 'A nova terra', group: 'Os últimos acontecimentos', summary: 'Deus fará uma nova terra, onde habita a justiça e os salvos viverão para sempre na sua presença.',
    texts: ['2 Pedro 3:13', 'Isaías 65:17-25', 'Mateus 5:5', 'Apocalipse 21:1-7', 'Apocalipse 22:1-5'],
    library: [jtl(28, 'The New Earth')] },
];
