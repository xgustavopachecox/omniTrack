import { GoogleGenAI } from '@google/genai';
import { NextResponse } from 'next/server';

export const HIGH_DEMAND_ERROR_MESSAGE =
  'Os servidores da IA estão com alta demanda momentânea ou limite de requisições atingido. Por favor, aguarde alguns segundos e tente novamente.';

export const PRIMARY_GEMINI_MODEL = 'gemini-2.5-flash';

export const DEFAULT_FALLBACK_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-3-flash-preview',
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
];

let cachedDiscoveredModels: { models: string[]; fetchedAt: number } | null = null;
const MODEL_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hora

export function isGeminiHighDemandError(error: any): boolean {
  if (!error) return false;
  const status = error.status || error.code || error.statusCode;
  if (
    status === 503 ||
    status === 429 ||
    status === 'UNAVAILABLE' ||
    status === 'RESOURCE_EXHAUSTED'
  ) {
    return true;
  }
  const msg = String(error.message || '').toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('429') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('rate limit') ||
    msg.includes('quota') ||
    msg.includes('resource_exhausted') ||
    msg.includes('resource exhausted') ||
    msg.includes('spikes in demand') ||
    msg.includes('temporarily') ||
    msg.includes('try again later')
  );
}

export function isModelNotFoundError(error: any): boolean {
  if (!error) return false;
  const status = error.status || error.code || error.statusCode;
  if (status === 404 || status === 'NOT_FOUND') return true;
  const msg = String(error.message || '').toLowerCase();
  return (
    msg.includes('404') ||
    msg.includes('not_found') ||
    msg.includes('not found') ||
    msg.includes('no longer available') ||
    msg.includes('is not supported')
  );
}

/**
 * Descobre dinamicamente modelos disponíveis na conta do usuário via ai.models.list()
 * caso os modelos estáticos retornem 404 NOT_FOUND.
 */
async function discoverAvailableGeminiModels(ai: GoogleGenAI): Promise<string[]> {
  if (
    cachedDiscoveredModels &&
    Date.now() - cachedDiscoveredModels.fetchedAt < MODEL_CACHE_TTL_MS
  ) {
    return cachedDiscoveredModels.models;
  }

  try {
    const pager = await ai.models.list();
    const discovered: string[] = [];

    for await (const model of pager) {
      const rawName = String(model?.name || '');
      const cleanName = rawName.replace(/^models\//, '').trim();
      if (!cleanName || !cleanName.startsWith('gemini-')) continue;

      // Ignora modelos especializados que não servem para JSON/texto/multimodal padrão
      const lower = cleanName.toLowerCase();
      if (
        lower.includes('embedding') ||
        lower.includes('tts') ||
        lower.includes('audio') ||
        lower.includes('image-generation') ||
        lower.includes('imagen') ||
        lower.includes('veo') ||
        lower.includes('robotics') ||
        lower.includes('computer-use') ||
        lower.includes('live')
      ) {
        continue;
      }

      const actions = Array.isArray(model?.supportedActions)
        ? model.supportedActions
        : [];
      if (actions.length > 0 && !actions.includes('generateContent')) {
        continue;
      }

      discovered.push(cleanName);
    }

    // Prioriza modelos "flash" mais recentes
    const sorted = discovered.sort((a, b) => {
      const aFlash = a.includes('flash') ? 1 : 0;
      const bFlash = b.includes('flash') ? 1 : 0;
      if (aFlash !== bFlash) return bFlash - aFlash;
      return b.localeCompare(a);
    });

    cachedDiscoveredModels = {
      models: sorted.slice(0, 6),
      fetchedAt: Date.now(),
    };
    return cachedDiscoveredModels.models;
  } catch (err) {
    console.warn('[Gemini AI] Falha ao listar modelos disponíveis dinamicamente:', err);
    return [];
  }
}

/**
 * Limpa blocos markdown ```json ... ``` e extrai o objeto/array JSON válido
 * retornado pelo Gemini para nunca quebrar com SyntaxError 500 inesperado.
 */
export function parseGeminiJson<T = any>(rawText: string): T {
  const cleaned = (rawText || '')
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .trim();

  if (!cleaned) {
    throw new Error('A IA retornou uma resposta vazia.');
  }

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      const candidate = cleaned.slice(firstBrace, lastBrace + 1);
      return JSON.parse(candidate) as T;
    }

    const firstBracket = cleaned.indexOf('[');
    const lastBracket = cleaned.lastIndexOf(']');
    if (firstBracket !== -1 && lastBracket > firstBracket) {
      const candidate = cleaned.slice(firstBracket, lastBracket + 1);
      return JSON.parse(candidate) as T;
    }

    throw new Error('Não foi possível interpretar o formato JSON retornado pela IA.');
  }
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export interface GenerateContentRetryOptions {
  model?: string;
  contents: any;
  config?: any;
  fallbackModels?: string[];
  maxRetriesPerModel?: number;
  initialDelayMs?: number;
}

/**
 * Executa ai.models.generateContent com retry exponencial para erros 503/429,
 * fallback automático entre modelos ativos do Gemini e descoberta dinâmica via ListModels se necessário.
 */
export async function generateContentWithRetry(
  ai: GoogleGenAI,
  options: GenerateContentRetryOptions
) {
  const envModel = process.env.GEMINI_MODEL?.trim();
  const primaryModel = envModel || options.model || PRIMARY_GEMINI_MODEL;

  const customFallbacks = options.fallbackModels || DEFAULT_FALLBACK_MODELS;
  const candidateModels = Array.from(
    new Set([primaryModel, ...customFallbacks])
  ).filter((m) => m && !m.startsWith('gemini-1.5'));

  const maxRetries = options.maxRetriesPerModel ?? 2;
  const initialDelay = options.initialDelayMs ?? 1000;

  let lastError: any = null;
  let lastHighDemandError: any = null;

  const tryModelsList = async (modelsToTry: string[]) => {
    for (let mIdx = 0; mIdx < modelsToTry.length; mIdx++) {
      const currentModel = modelsToTry[mIdx];

      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
          const response = await ai.models.generateContent({
            model: currentModel,
            contents: options.contents,
            config: options.config,
          });
          return response;
        } catch (err: any) {
          lastError = err;
          const isTransient = isGeminiHighDemandError(err);
          const isNotFound = isModelNotFoundError(err);

          if (isTransient) {
            lastHighDemandError = err;
          }

          console.warn(
            `[Gemini AI] Falha na chamada com modelo "${currentModel}" (tentativa ${attempt + 1}/${maxRetries + 1}):`,
            err?.message || err
          );

          if (isNotFound) {
            break;
          }

          if (isTransient && attempt < maxRetries) {
            const pauseMs = Math.round(
              initialDelay * Math.pow(1.5, attempt) + Math.random() * 350
            );
            await delay(pauseMs);
            continue;
          }

          if (!isTransient && !isNotFound) {
            throw err;
          }
        }
      }
    }
    return null;
  };

  // 1ª fase: tenta a cadeia principal de modelos ativos
  const primaryResult = await tryModelsList(candidateModels);
  if (primaryResult) return primaryResult;

  // 2ª fase: se falhou com 404 em todos e não foi apenas 503/429, descobre modelos ativos na chave via ListModels
  if (!lastHighDemandError && isModelNotFoundError(lastError)) {
    const discovered = await discoverAvailableGeminiModels(ai);
    const untried = discovered.filter((m) => !candidateModels.includes(m));
    if (untried.length > 0) {
      const discoveredResult = await tryModelsList(untried);
      if (discoveredResult) return discoveredResult;
    }
  }

  // Prioriza retornar o erro de alta demanda/cota (503/429) em vez de mascará-lo com um 404 de fallback
  throw lastHighDemandError || lastError;
}

export function handleGeminiApiError(error: any, defaultErrorMessage: string) {
  if (isGeminiHighDemandError(error)) {
    return NextResponse.json(
      {
        error: HIGH_DEMAND_ERROR_MESSAGE,
        details:
          error?.message || 'Servidores do Gemini com alta demanda temporária.',
        status: 503,
        code: 'UNAVAILABLE',
        isHighDemand: true,
      },
      { status: 503 }
    );
  }

  const status =
    typeof error?.status === 'number' &&
    error.status >= 400 &&
    error.status < 600
      ? error.status
      : 500;

  return NextResponse.json(
    {
      error: defaultErrorMessage,
      details: error?.message || String(error),
      status,
      code: error?.code,
    },
    { status }
  );
}
