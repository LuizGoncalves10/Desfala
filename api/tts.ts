const MAX_TEXT_LENGTH = 30;

function jsonError(message: string, status: number): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const text = (url.searchParams.get('text') ?? '').trim();

  if (!text) {
    return jsonError('Digite uma frase primeiro.', 400);
  }

  if (text.length > MAX_TEXT_LENGTH) {
    return jsonError(`Máximo de ${MAX_TEXT_LENGTH} caracteres.`, 400);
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
      return jsonError('Falha ao gerar a voz agora. Tente novamente.', 502);
    }

    const audioBuffer = await upstream.arrayBuffer();
    if (audioBuffer.byteLength < 256) {
      return jsonError('O áudio voltou vazio. Tente outra frase.', 502);
    }

    return new Response(audioBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'public, max-age=86400, s-maxage=604800',
      },
    });
  } catch {
    return jsonError('Tempo esgotado ao gerar a voz. Tente novamente.', 502);
  }
}
