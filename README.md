# Desfala

Jogo de festa mobile-first baseado em áudio invertido. Uma pessoa grava, digita ou sorteia uma frase secreta, o app inverte o som e outra pessoa tenta imitar exatamente o áudio ao contrário para descobrir o resultado no final.

A interface foi pensada para telas de celular em altura fixa de `100dvh`, sem rolagem e sem necessidade de cadastro.

## Modos de jogo

### Gravar Voz

A primeira pessoa se afasta e grava até 20 segundos pelo microfone, confere o áudio em modo normal e reverso nas velocidades 1x ou 0.75x e já entrega o celular na tela do desafio. A segunda pessoa ouve o reverso quantas vezes quiser e grava a própria imitação.

### Digitar

A primeira pessoa digita uma palavra ou frase de até 30 caracteres e o app gera a voz em português automaticamente pela rota `/api/tts`. O restante da rodada segue o mesmo fluxo do modo voz, com a opção de revelar a frase escrita na tela final.

### Temas

Conta com 10 listas prontas e 490 itens no total. O sorteio não repete nomes até esgotar o tema escolhido e começa com a palavra oculta e o áudio normal travado até alguém tocar em Mostrar, evitando spoilers antes da rodada.

## Como funciona o resultado

Depois da imitação, a tela final exibe duas abas para o grupo ouvir e decidir fora do app quem se saiu melhor:

- Original: áudio original normal em cima e reverso em baixo
- Imitação: tentativa invertida em cima e normal em baixo

As duas abas trazem o botão para ouvir os dois áudios em sequência, controle de velocidade em 1x ou 0.75x, atalho para voltar ao início e botão para começar outra rodada.

## Temas disponíveis

| Tema | Itens | Conteúdo |
| --- | --- | --- |
| Clubes de Futebol | 60 | Brasil, Europa, Arábia Saudita, Inter Miami e mundo |
| Jogadores de Futebol | 60 | Lendas históricas e craques atuais |
| Comidas e Doces | 40 | Pratos brasileiros, fast food, culinária internacional e sobremesas |
| Países do Mundo | 50 | Países de todos os continentes |
| Marcas Famosas | 40 | Tecnologia, streaming, alimentação, moda, carros e games |
| Reino Animal | 50 | Animais selvagens, marinhos e domésticos |
| Videogames e Mobile | 50 | Clássicos e sucessos de console, PC e celular |
| Animes Famosos | 40 | Clássicos e sucessos recentes |
| Heróis Marvel e DC | 50 | 25 personagens da Marvel e 25 da DC |
| Filmes Famosos | 50 | Cinema mundial e nacional |

## Tecnologias usadas

- React, TypeScript e Vite para a interface e o empacotamento
- `lucide-react` para os ícones
- CSS puro com visual inspirado em estúdio e layout mobile-first
- Web Audio API nativa do navegador com `MediaRecorder`, `AudioBuffer` e `AnalyserNode`
- Rota `/api/tts` com middleware local no Vite durante o desenvolvimento e função serverless em `api/tts.ts` na Vercel
- Python com `edge-tts` para geração prévia dos 490 arquivos MP3 dos temas

## Privacidade e processamento de áudio

No modo Gravar Voz e nas imitações de qualquer modo, gravação, normalização de volume, inversão do áudio e cálculo da onda acontecem na memória do navegador do próprio celular. Os áudios gravados não são enviados para servidor nem salvos após sair da rodada.

Nos modos Digitar e Temas, os áudios de desafio usam o mesmo reprodutor e a mesma inversão local após o carregamento.

## Estrutura do projeto

```text
api/
  tts.ts
public/
  audio/
    animais/
    animes/
    clubes/
    comidas/
    filmes/
    herois/
    jogadores/
    jogos/
    marcas/
    paises/
scripts/
  gerar-audios.py
src/
  components/
    RoundFlow.tsx
    ui.tsx
  modes/
    text/
      TextMode.tsx
    themes/
      ThemeSelect.tsx
      ThemesMode.tsx
      themes.ts
    voice/
      VoiceMode.tsx
  App.tsx
  audio.ts
  index.css
  main.tsx
  types.ts
index.html
vite.config.ts
package.json
LICENSE
```

## Como rodar localmente

Instale as dependências e inicie o servidor de desenvolvimento:

```powershell
npm install
npm run dev
```

O app abre em `http://localhost:5173`. Para testar o microfone diretamente em celulares, use um endereço HTTPS como o link gerado no deploy.

Para validar os tipos do TypeScript e gerar a pasta de produção `dist`:

```powershell
npm run build
```

## Como gerar ou atualizar os áudios dos temas

Os 490 MP3s já estão prontos em `public/audio` e são copiados para `dist` durante o build. Caso queira adicionar itens, ajustar pronúncias em `src/modes/themes/themes.ts` ou trocar a voz, use o script Python:

```powershell
pip install edge-tts
python scripts/gerar-audios.py
```

Opções úteis:

- Gerar apenas um tema específico: `python scripts/gerar-audios.py --theme clubes`
- Regerar arquivos existentes com outra voz neural em português: `python scripts/gerar-audios.py --force --voice pt-BR-AntonioNeural`

A voz padrão do script é `pt-BR-FranciscaNeural`. Se algum arquivo falhar durante a geração, basta rodar o comando novamente para tentar apenas os que faltam.

## Deploy na Vercel

Envie o repositório para o GitHub mantendo a pasta `public/audio` e o arquivo `api/tts.ts` no commit. Ao importar o projeto na Vercel, ela geralmente detecta Vite automaticamente usando `npm run build` e pasta de saída `dist`, sem exigir variáveis de ambiente.

Observação sobre o modo Digitar: tanto `api/tts.ts` quanto o middleware local em `vite.config.ts` usam o endpoint gratuito de síntese de voz do Google Tradutor. Em produção, esse serviço pode eventualmente aplicar limites ou bloqueios a requisições vindas de servidores em nuvem.

## Licença

Consulte o arquivo `LICENSE` na raiz do repositório para detalhes sobre o uso deste projeto.
