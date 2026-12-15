# Filtros de Região para Transcrições

## Descrição

O sistema de transcrições foi melhorado para permitir filtrar canais por região/país. Agora é possível visualizar e gerenciar transcrições de forma específica por:

- **Portugal** (pt) - Canais adventistas portugueses
- **Brasil** (br) - Canais adventistas brasileiros
- **Estados Unidos** (us) - Canais adventistas dos EUA
- **Europa** (eu) - Canais adventistas europeus (excluindo Portugal)
- **Ingleses (outros)** (en) - Canais adventistas de Reino Unido, Irlanda, Austrália, etc.
- **Espanhol** (es) - Canais adventistas de língua espanhola

## Como Funciona

### Detecção Automática de Região

O sistema identifica automaticamente a região de um canal analisando:

1. **Nome do canal** - Procura por nomes de cidades, estados ou países
2. **Títulos dos vídeos** - Analisa os títulos dos vídeos para detectar idioma e referências geográficas
3. **Palavras-chave** - Identifica marcadores como "Texas", "Florida", "Paris", "Dublin", etc.

### Exemplos de Detecção

| Canal | Região | Motivo |
|-------|--------|--------|
| "San Diego 31st Street Seventh-day Adventist Church" | US | Contém "San Diego" |
| "Igreja Adventista de Braga" | PT | Contém "Braga" (cidade portuguesa) |
| "Igreja Adventista Central de São Paulo" | BR | Contém "São Paulo" (estado brasileiro) |
| "Scripture Union UK" | EN | Contém "UK" (Reino Unido) |
| "Catholic Radio France" | EU | Contém "France" (França, parte da Europa) |
| "3ABN Australia Radio" | EN | Contém "Australia" |
| "Iglesia Adventista Centro" | ES | Detectado como espanhol |

## Usando os Filtros

### Na Página de Transcrições (canais.html)

1. Acesse a página **"Vários canais ao mesmo tempo"**
2. No dropdown **"Origem do canal"**, selecione a região desejada:
   - **todas** - mostra todos os canais
   - **Portugal** - mostra apenas canais portugueses
   - **Brasil** - mostra apenas canais brasileiros
   - **Estados Unidos** - mostra apenas canais dos EUA
   - **Europa** - mostra apenas canais europeus
   - **Ingleses (outros)** - mostra canais de outras regiões de língua inglesa
   - **Espanhol** - mostra canais de língua espanhola
   - **por identificar** - mostra canais sem região definida

3. Os canais serão filtrados automaticamente
4. Você pode combinar este filtro com outros (nome, idioma, etc.)

## Estatísticas Atuais

| Região | Número de Canais |
|--------|-----------------|
| Brasil | ~4.600 |
| Ingleses (outros) | ~6.300 |
| Espanhol | ~1.500 |
| Estados Unidos | ~500 |
| Europa | ~100 |
| Portugal | ~30 |
| Não identificados | ~20 |

## Implementação Técnica

### Função `region_of()` em `manual_transcripts.py`

A função retorna um código de região baseado no nome do canal e títulos dos vídeos:

```python
def region_of(name, titles=()):
    """Retorna: "pt", "br", "us", "eu", "en", "es" ou ""."""
```

### Listas de Palavras-Chave

Três listas de palavras-chave principais:

1. **USA_WORDS** - Estados e cidades americanas
2. **EUROPE_WORDS** - Países e cidades europeias
3. **ENGLISH_OTHER_WORDS** - Austrália, Nova Zelândia, Canadá, etc.

Além das palavras-chave específicas para:
- Portugal (PORTUGAL_WORDS)
- Brasil (BRAZIL_STATES, BRAZIL_PLACES)

## Contribuindo

Se encontrar um canal com região incorreta:

1. Abra o arquivo `scripts/manual_transcripts.py`
2. Localize a função `region_of()`
3. Adicione uma palavra-chave ou regra de detecção conforme necessário
4. Teste com `python3 -c "from manual_transcripts import region_of; print(region_of('Nome do Canal'))"`

## Notas

- A detecção não é 100% precisa - alguns canais podem estar classificados incorretamente
- O sistema verifica primeiramente marcadores geográficos explícitos
- Em caso de dúvida, o canal é marcado como "por identificar" (?)
- Portugal é tratada como uma categoria separada apesar de estar na Europa
- Brasil é tratado como uma categoria separada apesar de usar português
