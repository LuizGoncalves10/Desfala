import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const MAX_TEXT_LENGTH = 30;

function localTtsPlugin(): Plugin {
  return {
    name: 'desfala-local-tts',
    configureServer(server) {
      server.middlewares.use('/api/tts', async (req, res) => {
        if (req.method !== 'GET') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'Método não permitido.' }));
          return;
        }

        const parsedUrl = new URL(req.url ?? '/', 'http://localhost');
        const text = (parsedUrl.searchParams.get('text') ?? '').trim();

        if (!text) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'Digite uma frase primeiro.' }));
          return;
        }

        if (text.length > MAX_TEXT_LENGTH) {
          res.statusCode = 400;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              error: `Máximo de ${MAX_TEXT_LENGTH} caracteres.`,
            })
          );
          return;
        }

        const ttsUrl = new URL('https://translate.google.com/translate_tts');
        ttsUrl.searchParams.set('ie', 'UTF-8');
        ttsUrl.searchParams.set('client', 'tw-ob');
        ttsUrl.searchParams.set('tl', 'pt-BR');
        ttsUrl.searchParams.set('q', text);

        try {
          const upstream = await fetch(ttsUrl.toString(), {
            headers: {
              'User-Agent': 'Mozilla/5.0',
              Referer: 'https://translate.google.com/',
            },
            signal: AbortSignal.timeout(8000),
          });

          if (!upstream.ok) {
            res.statusCode = 502;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ error: 'Falha ao gerar a voz agora.' }));
            return;
          }

          const audioBytes = Buffer.from(await upstream.arrayBuffer());
          res.statusCode = 200;
          res.setHeader('Content-Type', 'audio/mpeg');
          res.setHeader('Cache-Control', 'no-store');
          res.end(audioBytes);
        } catch {
          res.statusCode = 502;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'Não foi possível gerar o áudio.' }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), localTtsPlugin()],
});
