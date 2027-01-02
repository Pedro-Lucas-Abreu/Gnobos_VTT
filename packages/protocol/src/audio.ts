// Table music, ambience and soundpad. Only the master controls it; everyone hears it.
export const AUDIO_GET = "audio:get", AUDIO_STATE = "audio:state", AUDIO_PLAY = "audio:play", AUDIO_QUEUE = "audio:queue", AUDIO_NEXT = "audio:next";
export const AUDIO_SFX = "audio:sfx", AUDIO_ADD = "audio:add", AUDIO_REMOVE = "audio:remove", AUDIO_FILE = "audio:file", AUDIO_DATA = "audio:data";
export const MUSIC = { taverna: "Taverna", estrada: "Estrada aberta", masmorra: "Masmorra", combate: "Combate", misterio: "Mistério" } as const;
export const AMBIENCE = { chuva: "Chuva", fogueira: "Fogueira", floresta: "Floresta" } as const;
export const EFFECTS = { espada: "Espada", flecha: "Flecha", explosao: "Explosão", trovao: "Trovão", porta: "Porta", sino: "Sino", moedas: "Moedas", passos: "Passos", rugido: "Rugido", magia: "Magia" } as const;
export const MAX_AUDIO_FILES = 20, MAX_AUDIO_CHARS = 7_000_000, MAX_QUEUE = 40;
export type AudioKind = "music" | "effect";
export type AudioFile = Readonly<{ id: string; name: string; kind: AudioKind }>;
export type AudioState = Readonly<{
  music: string | null; ambience: string | null; queue: readonly string[]; shuffle: boolean;
  /** Changes every time a track starts, so choosing the same one again restarts it. */
  turn: number;
  files: readonly AudioFile[];
}>;
export const SILENCE: AudioState = { music: null, ambience: null, queue: Object.keys(MUSIC), shuffle: true, turn: 0, files: [] };
export const isAudioData = (value: unknown): value is string => typeof value === "string" && value.length <= MAX_AUDIO_CHARS
  && /^data:audio\/(mpeg|mp3|ogg|wav|x-wav|wave|webm|mp4|x-m4a|m4a|aac|flac);base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
