# Transcrições de outras plataformas

Pregações e programas adventistas transcritos, fora do YouTube. Cada plataforma
tem a sua pasta, por isso a origem de cada texto fica sempre à vista.
O YouTube continua em `data/youtube/`.

```
data/media/
├── audioverse/                  https://www.audioverse.org
│   ├── catalog.json             uma entrada por gravação
│   ├── progress.json            onde parou cada língua (retoma sozinho)
│   └── transcripts/<organização>/<título>_<id>.txt
├── internet-archive/            https://archive.org (só itens com legendas)
│   ├── catalog.json
│   ├── progress.json
│   └── transcripts/<autor-ou-coleção>/<título>_<identificador>.txt
├── podcasts/                    podcasts adventistas com transcrição no feed RSS
│   ├── feeds.txt                os feeds a ler (editável; --discover acrescenta novos)
│   ├── catalog.json
│   └── transcripts/<podcast>/<título>_<id>.txt
├── 3abn/                        https://3abn.com/Series/ (transcrições dos programas)
│   ├── catalog.json
│   └── transcripts/<série>/<título>_<código do programa>.txt
└── amara/                       https://amara.org, equipa «adventist» (legendas)
    ├── catalog.json
    ├── progress.json
    └── transcripts/<projeto>/<título>_<id>-<língua>.txt
```

Cada transcrição tem uma linha `[hh:mm:ss] texto` por frase, no mesmo formato
das do YouTube.

Cada entrada de `catalog.json` regista:
- `title`;
- `speakers` (oradores);
- `source` (a igreja, ministério ou coleção que publicou);
- `series`, `language`, `date` e `duration`;
- `url` (a página na plataforma);
- `media` (o ficheiro de áudio ou vídeo; `media#t=120` começa aos 2 minutos);
- `license`;
- `transcript` (o caminho do `.txt`).

## Plataformas

| Plataforma | Transcrições | Notas |
|---|---|---|
| AudioVerse | Sim, com o tempo de cada frase, através da API pública (`graphql.audioverse.org`) | Quase todas as pregações em inglês têm transcrição. Em espanhol e português são raras. A licença habitual é Creative Commons BY-NC-ND (partilha livre sem fins comerciais, citando a fonte). |
| Internet Archive | Só nos itens que trazem legendas `.srt`/`.vtt` | São poucos, sobretudo gravações da rádio KSDA. Cada item indica a sua licença. |
| Podcasts | Sim, quando o feed RSS tem `<podcast:transcript>` (SRT/VTT gerados pelo Spotify for Creators, Buzzsprout, Spreaker, Castos, Transistor…) | `--discover` procura no diretório do iTunes os podcasts adventistas com transcrição e junta-os a `feeds.txt`. Inclui português (Minuto Escola Sabatina), espanhol (Lecciones de Escuela Sabática, Escuela Sabática Viva) e inglês. As transcrições são, na maioria, automáticas. Para pôr um podcast de parte, ponha `#` no início da sua linha. |
| 3ABN | Sim, com tempos: as transcrições revistas dos «Programs by Request» (cerca de 9 300 programas em 200 séries, incluindo o 3ABN Sabbath School Panel e o It Is Written) | Os vídeos são ficheiros `.wmv` (que o browser não reproduz e o `robots.txt` não deixa ler), por isso o ▶ abre a página da transcrição. |
| Amara | Sim: legendas com tempos dos vídeos da equipa «adventist» (Hope Channel, Mission Spotlight, United Prayer…, cerca de 1 800) | Usa a legenda em português quando publicada, senão a espanhola, senão a original (inglês). O ▶ abre o MP4 nesse segundo. |
| Novo Tempo | — | Publica os programas no YouTube; o canal está em `data/youtube/channels.txt`. |

## Descarregar e importar

```bash
# descarregar (retoma onde parou; pode ser interrompido)
python3 scripts/download_media_transcripts.py                                  # AudioVerse, podcasts, 3ABN e Amara
python3 scripts/download_media_transcripts.py --platform 3abn --platform amara
python3 scripts/download_media_transcripts.py --platform audioverse --language ENGLISH
python3 scripts/download_media_transcripts.py --platform internet-archive   # só se pedido: lento e com pouco conteúdo
python3 scripts/download_media_transcripts.py --platform podcasts --discover   # procurar podcasts novos e descarregar
python3 scripts/download_media_transcripts.py --platform audioverse --recheck   # procurar gravações novas

# juntar à biblioteca (YouTube e estas plataformas)
python3 scripts/import_youtube_transcripts.py
```

Na interface, estas transcrições aparecem junto às do YouTube:
- **Biblioteca → Vídeos e áudios**: o selector «Origem» agrupa por plataforma (YouTube, AudioVerse, 3ABN, Amara, Podcasts, Internet Archive), e por baixo de cada item aparecem a origem, os oradores, a data e a licença.
- **Escola Sabatina**: no separador «Vídeos e áudios» de cada texto e em «Vídeos e áudios que citam versículos deste dia», o ▶ abre o vídeo ou o áudio nesse segundo, e «Ver no AudioVerse», «Ver no Internet Archive» ou «Página do episódio» abre a página original.
