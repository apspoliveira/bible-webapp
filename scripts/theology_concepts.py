"""Sub-topics of the theology index: key concepts (English and Portuguese words or phrases, lower case) per sub-topic.

(id, label, parent topic, terms). A work belongs to a sub-topic when a term is in its title or when the terms are frequent in its
whole text compared with the rest of the collection (see build_theology_index.py).
"""

SUBTOPICS = [
    # a Bíblia
    ("inspiracao", "Inspiração e autoridade da Escritura", "biblia", ["inspiration", "inspired", "inspiração", "inspirada", "inspirado", "sola scriptura", "infallible", "inerrancy", "authority of scripture", "word of god", "palavra de deus"]),
    ("hermeneutica", "Hermenêutica e interpretação", "biblia", ["hermeneutics", "hermeneutic", "hermenêutica", "exegesis", "exegese", "interpretation", "interpretação", "historical-critical", "higher criticism", "typology", "tipologia"]),
    ("canon", "Cânon e apócrifos", "biblia", ["canon", "canonical", "apocrypha", "apócrifos", "pseudepigrapha", "deuterocanonical", "dead sea scrolls"]),
    ("textos-traducoes", "Texto, manuscritos e traduções", "biblia", ["manuscripts", "manuscritos", "septuagint", "textual criticism", "translation", "tradução", "traduções", "vulgate", "masoretic", "textus receptus"]),
    ("arqueologia", "Arqueologia e mundo bíblico", "biblia", ["archaeology", "archaeological", "excavations", "arqueologia", "ancient near east", "assyria", "egyptian", "babylonian"]),
    # Deus
    ("trindade", "Trindade e divindade", "deus", ["trinity", "trinitarian", "godhead", "trindade", "divindade", "three persons", "arianism", "nicene"]),
    ("cristologia", "Cristo: pessoa e obra", "deus", ["incarnation", "deity of christ", "christology", "encarnação", "son of god", "filho de deus", "messiah", "messias", "son of man", "filho do homem", "human nature of christ", "natureza humana de cristo"]),
    ("espirito-santo", "O Espírito Santo", "deus", ["holy spirit", "espírito santo", "pentecost", "pentecostes", "latter rain", "chuva serôdia", "baptism of the spirit", "gifts of the spirit", "paraclete"]),
    ("criacao", "Criação e origens", "deus", ["creation", "creator", "criação", "criador", "evolution", "evolução", "genesis", "gênesis", "flood", "dilúvio", "creationism", "six days"]),
    ("grande-conflito", "O grande conflito", "deus", ["great controversy", "grande conflito", "cosmic conflict", "theodicy", "teodiceia", "satan", "lucifer", "satanás", "origin of evil", "origem do mal", "war in heaven"]),
    ("anjos", "Anjos e seres celestiais", "deus", ["angels", "angel", "anjos", "anjo", "guardian angels", "cherubim", "seraphim", "ministering spirits", "demons", "demónios", "demônios"]),
    # salvação
    ("graca-fe", "Graça e fé", "salvacao", ["grace", "graça", "faith", "fé", "saving faith", "by grace", "sola fide", "gift of god"]),
    ("justificacao", "Justificação pela fé", "salvacao", ["justification", "justified", "justificação", "justificados", "imputed righteousness", "righteousness by faith", "justiça de cristo", "christ's righteousness", "reckoned righteous"]),
    ("santificacao", "Santificação e santidade", "salvacao", ["sanctification", "santificação", "holiness", "santidade", "perfection", "perfeição", "overcoming", "victory over sin", "perfect obedience"]),
    ("expiacao", "Expiação e cruz", "salvacao", ["atonement", "expiação", "the cross", "a cruz", "crucifixion", "crucificação", "blood of christ", "sangue de cristo", "substitution", "substituição", "propitiation", "ransom"]),
    ("conversao", "Conversão e novo nascimento", "salvacao", ["conversion", "conversão", "repentance", "arrependimento", "new birth", "born again", "novo nascimento", "regeneration", "regeneração", "confession of sin"]),
    ("fe-e-obras", "Fé e obras, lei e graça", "salvacao", ["faith and works", "fé e obras", "legalism", "legalismo", "antinomianism", "covenant", "aliança", "old covenant", "new covenant", "novo pacto", "dispensation"]),
    ("predestinacao", "Predestinação e livre-arbítrio", "salvacao", ["predestination", "predestinação", "free will", "livre-arbítrio", "calvinism", "calvinismo", "arminian", "arminius", "election", "eleição", "foreknowledge", "prevenient grace"]),
    # sábado
    ("sabado-fundamentos", "O sábado: significado e prática", "sabado", ["sabbath", "sábado", "sabbath rest", "seventh day", "sétimo dia", "sabbath keeping", "guardar o sábado", "sabbath school"]),
    ("lei-de-deus", "A lei de Deus e os dez mandamentos", "sabado", ["ten commandments", "decalogue", "dez mandamentos", "decálogo", "law of god", "lei de deus", "moral law", "lei moral", "commandments", "mandamentos"]),
    ("domingo-historia", "Domingo e a história do culto", "sabado", ["sunday", "domingo", "first day of the week", "primeiro dia da semana", "sunday law", "lei dominical", "constantine", "constantino", "lord's day", "dia do senhor", "change of the sabbath"]),
    # santuário
    ("santuario-celeste", "O santuário celestial", "santuario", ["heavenly sanctuary", "santuário celestial", "santuário celeste", "sanctuary in heaven", "true tabernacle", "heavenly temple", "most holy place", "santíssimo", "holy place", "lugar santo"]),
    ("dia-expiacao", "Dia da Expiação", "santuario", ["day of atonement", "yom kippur", "dia da expiação", "cleansing of the sanctuary", "purificação do santuário", "scapegoat", "azazel", "bode expiatório", "leviticus 16"]),
    ("juizo-investigativo", "Juízo investigativo e 1844", "santuario", ["investigative judgment", "juízo investigativo", "pre-advent judgment", "1844", "hour of his judgment", "hora do seu juízo", "books of record", "livros do juízo", "2300 days", "2300 dias"]),
    ("sacerdocio", "Sacerdócio e mediação de Cristo", "santuario", ["high priest", "priesthood", "sumo sacerdote", "sacerdócio", "intercession", "intercessão", "mediator", "mediador", "advocate", "advogado"]),
    ("tabernaculo", "Tabernáculo, templo e serviços", "santuario", ["tabernacle", "tabernáculo", "solomon's temple", "templo de salomão", "ark of the covenant", "arca da aliança", "sacrifices", "sacrifícios", "levitical", "levítico", "showbread", "cerimonial"]),
    # profecia
    ("daniel", "O livro de Daniel", "profecia", ["daniel", "nebuchadnezzar", "nabucodonosor", "belshazzar", "belsazar", "darius", "king of the north", "rei do norte", "little horn", "pequeno chifre", "ram and goat"]),
    ("apocalipse", "O livro do Apocalipse", "profecia", ["revelation", "apocalypse", "apocalipse", "seven seals", "sete selos", "seven trumpets", "sete trombetas", "seven churches", "sete igrejas", "two witnesses", "duas testemunhas", "patmos", "lamb"]),
    ("periodos-profeticos", "Períodos proféticos (dia-ano)", "profecia", ["day-year", "dia-ano", "year-day", "1260", "2300", "seventy weeks", "setenta semanas", "70 weeks", "time, times", "prophetic periods", "períodos proféticos", "538", "1798"]),
    ("besta-marca", "A besta, a marca e o anticristo", "profecia", ["beast", "besta", "mark of the beast", "marca da besta", "antichrist", "anticristo", "666", "man of sin", "homem do pecado", "papacy", "papado", "image of the beast"]),
    ("tres-anjos", "Os três anjos e Babilónia", "profecia", ["three angels", "três anjos", "babylon", "babilónia", "babilônia", "everlasting gospel", "evangelho eterno", "fallen is babylon", "come out of her"]),
    ("metodos-profeticos", "Métodos de interpretação profética", "profecia", ["historicism", "historicist", "historicismo", "preterism", "preterismo", "futurism", "futurismo", "dispensationalism", "dispensacionalismo", "idealism", "apocalyptic", "apocalíptica", "prophetic interpretation"]),
    # escatologia
    ("segunda-vinda", "A segunda vinda de Cristo", "escatologia", ["second coming", "second advent", "segunda vinda", "parousia", "his coming", "advent", "rapture", "arrebatamento", "coming of christ", "vinda de cristo", "soon return"]),
    ("milenio", "O milénio", "escatologia", ["millennium", "milénio", "milênio", "millennial", "thousand years", "mil anos", "premillennial", "postmillennial", "amillennial", "satan bound", "second resurrection"]),
    ("estado-dos-mortos", "Estado dos mortos e imortalidade", "escatologia", ["state of the dead", "estado dos mortos", "soul sleep", "immortality", "imortalidade", "sleep of death", "conditional immortality", "immortal soul", "alma imortal", "sheol", "hades"]),
    ("ressurreicao", "Ressurreição", "escatologia", ["resurrection", "ressurreição", "first resurrection", "primeira ressurreição", "raised from the dead", "ressuscitar", "resurrected"]),
    ("destino-impios", "Inferno e destino dos ímpios", "escatologia", ["hell", "hellfire", "inferno", "annihilation", "aniquilação", "annihilationism", "lake of fire", "lago de fogo", "eternal punishment", "castigo eterno", "gehenna", "geena", "second death", "segunda morte"]),
    ("nova-terra", "Nova terra e Nova Jerusalém", "escatologia", ["new earth", "nova terra", "new jerusalem", "nova jerusalém", "new heaven", "novo céu", "eternity", "eternidade", "paradise", "paraíso", "eden restored", "everlasting kingdom"]),
    ("sinais-do-fim", "Sinais do fim e tempo de angústia", "escatologia", ["signs of the times", "sinais dos tempos", "time of trouble", "tempo de angústia", "close of probation", "fim da graça", "seven last plagues", "sete últimas pragas", "armageddon", "armagedom", "last days", "últimos dias", "end time", "tempo do fim", "final events", "eventos finais"]),
    ("espiritismo", "Espiritismo e engano final", "escatologia", ["spiritualism", "spiritism", "espiritismo", "spirits of devils", "necromancy", "necromancia", "séance", "spirit mediums", "medium", "satanic deception", "engano"]),
    # igreja
    ("remanescente", "O remanescente", "igreja", ["remnant", "remanescente", "remnant church", "igreja remanescente", "last-day church", "commandments of god and the faith of jesus"]),
    ("batismo-ceia", "Batismo, ceia e lava-pés", "igreja", ["baptism", "baptized", "batismo", "batizados", "lord's supper", "ceia do senhor", "communion", "comunhão", "foot washing", "lava-pés", "ordinances", "ordenanças", "rebaptism"]),
    ("dons-espirituais", "Dons espirituais e dom de profecia", "igreja", ["spiritual gifts", "dons espirituais", "gift of prophecy", "dom de profecia", "spirit of prophecy", "espírito de profecia", "tongues", "línguas", "prophetic gift", "visions"]),
    ("missao-evangelismo", "Missão e evangelismo", "igreja", ["mission", "missionary", "missão", "missionário", "evangelism", "evangelismo", "gospel commission", "great commission", "grande comissão", "church planting", "missiology", "missiologia", "witnessing", "unreached"]),
    ("ministerio", "Ministério, pastores e liderança", "igreja", ["pastor", "pastors", "pastores", "ministry", "ministério", "leadership", "liderança", "elder", "ancião", "deacon", "diácono", "ordination", "ordenação", "preaching", "pregação", "sermon"]),
    ("organizacao-unidade", "Organização e unidade da igreja", "igreja", ["church organization", "organização da igreja", "general conference", "conferência geral", "unity", "unidade", "church order", "authority", "autoridade", "denomination", "denominação", "church discipline", "disciplina"]),
    ("culto", "Culto e adoração", "igreja", ["worship", "adoração", "culto", "liturgy", "liturgia", "hymn", "hino", "congregation", "congregação", "offering", "ofertório", "praise", "louvor"]),
    # história
    ("miller-1844", "William Miller e o grande desapontamento", "historia", ["william miller", "millerite", "milerita", "great disappointment", "grande desapontamento", "october 22", "22 de outubro", "midnight cry", "clamor da meia-noite", "advent movement", "movimento adventista"]),
    ("pioneiros", "Pioneiros adventistas", "historia", ["james white", "joseph bates", "j. n. andrews", "uriah smith", "pioneers", "pioneiros", "battle creek", "early adventists", "adventistas pioneiros", "john loughborough", "hiram edson"]),
    ("1888-justica", "1888 e a justiça pela fé", "historia", ["1888", "minneapolis", "waggoner", "a. t. jones", "alonzo jones", "loud cry", "grande clamor", "righteousness by faith", "justiça pela fé"]),
    ("reforma", "A Reforma e os reformadores", "historia", ["reformation", "reforma", "reformers", "reformadores", "martin luther", "lutero", "calvin", "calvino", "wycliffe", "huss", "zwingli", "waldenses", "valdenses", "wesley"]),
    ("igreja-primitiva", "Igreja primitiva e pais da igreja", "historia", ["early church", "igreja primitiva", "church fathers", "pais da igreja", "apostolic fathers", "pais apostólicos", "augustine", "agostinho", "tertullian", "tertuliano", "council of nicaea", "concílio de niceia", "constantine"]),
    ("controversia-egw", "Estudos sobre Ellen G. White", "historia", ["plagiarism", "plágio", "visions of ellen", "inspiration of ellen", "white estate", "sources of ellen"]),
    # vida
    ("saude", "Saúde e temperança", "vida", ["health", "saúde", "diet", "regime", "vegetarian", "vegetariano", "temperance", "temperança", "disease", "doença", "healing", "cura", "water cure", "hidroterapia", "tobacco", "alcohol", "álcool", "exercise"]),
    ("familia", "Família, casamento e filhos", "vida", ["family", "família", "marriage", "casamento", "husband", "marido", "wife", "esposa", "parents", "pais e filhos", "children", "filhos", "crianças", "divorce", "divórcio", "home", "lar cristão", "courtship", "namoro"]),
    ("educacao", "Educação cristã", "vida", ["education", "educação", "school", "escola", "teachers", "professores", "students", "alunos", "college", "colégio", "curriculum", "christian education", "educação cristã"]),
    ("mordomia", "Mordomia e dízimos", "vida", ["stewardship", "mordomia", "tithe", "tithing", "dízimo", "dízimos", "offerings", "ofertas", "benevolence", "benevolência", "possessions", "bens", "money", "dinheiro", "systematic benevolence"]),
    ("oracao-devocao", "Oração e vida devocional", "vida", ["prayer", "oração", "praying", "orar", "devotion", "devoção", "devotional", "devocional", "meditation", "meditação", "quiet time", "fasting", "jejum", "bible study", "estudo da bíblia", "communion with god"]),
    ("etica-sociedade", "Ética, moral e sociedade", "vida", ["ethics", "ética", "morality", "moral", "social justice", "justiça social", "poverty", "pobreza", "slavery", "escravatura", "war", "guerra", "politics", "política", "religious liberty", "liberdade religiosa", "church and state", "igreja e estado"]),
    ("juventude", "Juventude e vida cristã diária", "vida", ["youth", "juventude", "young people", "jovens", "young men", "young women", "adolescents", "adolescentes", "character", "caráter", "temptation", "tentação", "habits", "hábitos", "amusements", "diversões"]),
    ("sofrimento-esperanca", "Sofrimento, esperança e conforto", "vida", ["suffering", "sofrimento", "trial", "provação", "comfort", "conforto", "hope", "esperança", "affliction", "aflição", "grief", "luto", "problem of evil", "problema do mal", "trials"]),
]
