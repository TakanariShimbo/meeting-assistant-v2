import { useCallback, useMemo, useRef, useState } from "react";
import { DEFAULTS, EVENTS } from "../constants/realtime";
import { Session, type SessionConfig } from "../lib/session";

type StartParams = {
  apiKey: string;
  responseModel?: string;
  transcribeModel?: string;
  transcribeLanguage?: string;
  voice?: string;
  instructions?: string;
};

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

export function useRealtimeSession() {
  const sessionRef = useRef<Session | null>(null);
  const [started, setStarted] = useState(false);
  const [status, setStatus] = useState("");
  const [userInput, setUserInput] = useState("");
  const [assistantResponse, setAssistantResponse] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const msgSeqRef = useRef<number>(0);
  const userMsgIdRef = useRef<string | null>(null);
  const assistantMsgIdRef = useRef<string | null>(null);
  type Role = "user" | "assistant";

  const nextId = useCallback(() => String(++msgSeqRef.current), []);
  const pushMessage = useCallback((id: string, role: Role, content: string) => {
    setMessages((prev) => [...prev, { id, role, content }]);
  }, []);
  const replaceContent = useCallback((id: string, content: string) => {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, content } : m)));
  }, []);
  const appendContent = useCallback((id: string, delta: string) => {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, content: (m.content || "") + delta } : m)));
  }, []);

  const resetTexts = useCallback(() => {
    setUserInput("");
    setAssistantResponse("");
    setMessages([]);
    userMsgIdRef.current = null;
    assistantMsgIdRef.current = null;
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
        case EVENTS.VAD_SPEECH_STARTED: {
          setUserInput("");
          userMsgIdRef.current = null;
          return;
        }
        case EVENTS.ITEM_CREATED: {
          const role: Role | undefined = message?.item?.role;
          if (role === "user" || role === "assistant") {
            const id = nextId();
            if (role === "user") userMsgIdRef.current = id;
            else assistantMsgIdRef.current = id;
            pushMessage(id, role, "");
          }
          return;
        }
        case EVENTS.IN_TRANS_DELTA: {
          const delta: string = message.delta ?? "";
          setUserInput((prev) => prev + delta);
          if (userMsgIdRef.current) appendContent(userMsgIdRef.current, delta);
          return;
        }
        case EVENTS.IN_TRANS_COMPLETED: {
          const finalText: string = typeof message.transcript === "string" && message.transcript.length ? message.transcript : userInput;
          setUserInput(finalText + "\n");
          if (finalText.trim().length > 0) {
            if (userMsgIdRef.current) replaceContent(userMsgIdRef.current, finalText);
            else pushMessage(nextId(), "user", finalText);
          }
          userMsgIdRef.current = null;
          return;
        }
        case EVENTS.RESP_CREATED: {
          setAssistantResponse("");
          assistantMsgIdRef.current = null;
          return;
        }
        case EVENTS.RESP_TEXT_DELTA: {
          const delta: string = message.delta ?? "";
          setAssistantResponse((prev) => prev + delta);
          if (assistantMsgIdRef.current) appendContent(assistantMsgIdRef.current, delta);
          return;
        }
        case EVENTS.RESP_TEXT_DONE: {
          const finalText: string = typeof message?.text === "string" && message.text.length ? message.text : assistantResponse;
          if (assistantMsgIdRef.current && finalText.trim().length > 0) replaceContent(assistantMsgIdRef.current, finalText);
          return;
        }
        case EVENTS.RESP_AUDIO_TRANS_DELTA: {
          const delta: string = message.delta ?? "";
          setAssistantResponse((prev) => prev + delta);
          if (assistantMsgIdRef.current) appendContent(assistantMsgIdRef.current, delta);
          return;
        }
        case EVENTS.RESP_AUDIO_TRANS_DONE: {
          const finalText: string = typeof message.transcript === "string" && message.transcript.length ? message.transcript : assistantResponse;
          setAssistantResponse(finalText + "\n");
          if (assistantMsgIdRef.current && finalText.trim().length > 0) replaceContent(assistantMsgIdRef.current, finalText);
          return;
        }
        case EVENTS.RESPONSE_DONE: {
          assistantMsgIdRef.current = null;
          return;
        }
        default:
          return;
      }
    },
    [appendContent, nextId, replaceContent, assistantResponse, userInput, pushMessage]
  );

  const handleError = useCallback((e: any) => {
    console.error(e);
    void stop();
  }, []);

  const start = useCallback(
    async ({ apiKey, responseModel = DEFAULTS.RESPONSE_MODEL, transcribeModel = DEFAULTS.TRANSCRIBE_MODEL, transcribeLanguage, voice, instructions }: StartParams) => {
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
        input_audio_transcription:
          transcribeLanguage && transcribeLanguage.trim().length ? { model: transcribeModel, language: transcribeLanguage } : { model: transcribeModel },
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
      started,
      status,
      userInput,
      assistantResponse,
      messages,
      start,
      stop,
    }),
    [assistantResponse, started, start, status, stop, userInput, messages]
  );
}
