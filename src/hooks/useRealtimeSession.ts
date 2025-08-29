import { useCallback, useMemo, useRef, useState } from "react";
import { DEFAULTS, EVENTS } from "../constants/realtime";
import { Session, type SessionConfig } from "../lib/session";

type StartParams = {
  apiKey: string;
  responseModel?: string;
  transcribeModel?: string;
  voice?: string;
  instructions?: string;
};

export function useRealtimeSession() {
  const sessionRef = useRef<Session | null>(null);
  const [started, setStarted] = useState(false);
  const [status, setStatus] = useState("");
  const [userInput, setUserInput] = useState("");
  const [assistantResponse, setAssistantResponse] = useState("");

  const resetTexts = useCallback(() => {
    setUserInput("");
    setAssistantResponse("");
  }, []);

  const handleTrack = useCallback((e: RTCTrackEvent) => {
    const audio = new Audio();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    audio.srcObject = (e as any).streams?.[0] ?? null;
    audio.play().catch(() => {});
  }, []);

  const handleOpen = useCallback(() => {
    const message = {
      type: EVENTS.RESPONSE_CREATE,
      response: { modalities: DEFAULTS.MODALITIES },
    };
    sessionRef.current?.sendMessage(message);
  }, []);

  const handleMessage = useCallback(
    (message: any) => {
      switch (message.type) {
        case EVENTS.VAD_SPEECH_STARTED:
          setUserInput("");
          break;
        case EVENTS.IN_TRANS_DELTA:
          setUserInput((prev) => prev + (message.delta ?? ""));
          break;
        case EVENTS.IN_TRANS_COMPLETED: {
          const finalText = typeof message.transcript === "string" && message.transcript.length ? message.transcript : userInput;
          setUserInput(finalText + "\n");
          break;
        }
        case EVENTS.RESP_CREATED:
          setAssistantResponse("");
          break;
        case EVENTS.RESP_TEXT_DELTA:
          setAssistantResponse((prev) => prev + (message.delta ?? ""));
          break;
        case EVENTS.RESP_TEXT_DONE:
          break;
        case EVENTS.RESP_AUDIO_TRANS_DELTA:
          setAssistantResponse((prev) => prev + (message.delta ?? ""));
          break;
        case EVENTS.RESP_AUDIO_TRANS_DONE: {
          const finalText = typeof message.transcript === "string" && message.transcript.length ? message.transcript : assistantResponse;
          setAssistantResponse(finalText + "\n");
          break;
        }
        default:
          break;
      }
    },
    [assistantResponse, userInput]
  );

  const handleError = useCallback((e: any) => {
    console.error(e);
    void stop();
  }, []);

  const start = useCallback(
    async ({ apiKey, responseModel = DEFAULTS.RESPONSE_MODEL, transcribeModel = DEFAULTS.TRANSCRIBE_MODEL, voice, instructions }: StartParams) => {
      if (!apiKey) throw new Error("Missing API key");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setStarted(true);
      resetTexts();
      const session = new Session(apiKey);
      sessionRef.current = session;
      session.onconnectionstatechange = (s) => setStatus(s);
      session.ontrack = handleTrack;
      session.onopen = handleOpen;
      session.onmessage = handleMessage;
      session.onerror = handleError;
      const sessionConfig: SessionConfig = {
        model: responseModel,
        voice,
        instructions: instructions || undefined,
        modalities: [...DEFAULTS.MODALITIES],
        input_audio_transcription: { model: transcribeModel },
        turn_detection: { type: DEFAULTS.VAD_TYPE },
      };
      await session.start(stream, sessionConfig);
    },
    [handleError, handleMessage, handleOpen, handleTrack, resetTexts]
  );

  const stop = useCallback(async () => {
    setStarted(false);
    setStatus("");
    try {
      sessionRef.current?.stop();
    } finally {
      sessionRef.current = null;
    }
  }, []);

  return useMemo(
    () => ({
      // state
      started,
      status,
      userInput,
      assistantResponse,
      // actions
      start,
      stop,
    }),
    [assistantResponse, started, start, status, stop, userInput]
  );
}
