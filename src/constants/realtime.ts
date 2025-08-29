export const DEFAULTS = {
  RESPONSE_MODEL: "gpt-realtime",
  TRANSCRIBE_MODEL: "gpt-4o-transcribe",
  MODALITIES: ["audio", "text"] as const,
  VAD_TYPE: "server_vad",
};

export const EVENTS = {
  VAD_SPEECH_STARTED: "input_audio_buffer.speech_started",
  IN_TRANS_DELTA: "conversation.item.input_audio_transcription.delta",
  IN_TRANS_COMPLETED: "conversation.item.input_audio_transcription.completed",
  RESPONSE_CREATE: "response.create",
  RESP_CREATED: "response.created",
  RESP_TEXT_DELTA: "response.text.delta",
  RESP_TEXT_DONE: "response.text.done",
  RESP_AUDIO_TRANS_DELTA: "response.audio_transcript.delta",
  RESP_AUDIO_TRANS_DONE: "response.audio_transcript.done",
} as const;

export const VOICES = ["alloy", "ash", "ballad", "coral", "echo", "sage", "shimmer", "verse", "cedar", "marin"] as const;

export const LINKS = {
  API_KEYS: "https://platform.openai.com/settings/organization/api-keys",
} as const;

export const MESSAGES = {
  MISSING_API_KEY: (link = LINKS.API_KEYS) => `Please enter your OpenAI API Key. You can obtain one from ${link}`,
} as const;

export type Voice = (typeof VOICES)[number];
export type Modality = (typeof DEFAULTS.MODALITIES)[number];
