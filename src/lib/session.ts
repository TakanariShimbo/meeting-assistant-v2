const URL_ROOT = "https://api.openai.com" as const;
const PATHS = {
  REALTIME: "/v1/realtime",
  SESSION_TOKEN: "/v1/realtime/sessions",
  TRANSCRIPTION_SESSIONS: "/v1/realtime/transcription_sessions",
} as const;

export type SessionConfig = {
  model: string;
  voice?: string;
  instructions?: string;
  modalities?: ("audio" | "text")[];
  input_audio_transcription?: { model: string };
  turn_detection?: { type: string };
  [key: string]: unknown;
};

type MessageHandler = (message: any) => void;
type ErrorHandler = (error: any) => void;

export class Session {
  private apiKey: string;
  private useSessionToken = true;
  private ms: MediaStream | null = null;
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;

  onconnectionstatechange?: (state: RTCPeerConnectionState) => void;
  ontrack?: (e: RTCTrackEvent) => void;
  onopen?: () => void;
  onmessage?: MessageHandler;
  onerror?: ErrorHandler;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async start(stream: MediaStream, sessionConfig: SessionConfig) {
    await this.startInternal(stream, sessionConfig, PATHS.SESSION_TOKEN);
  }

  async startTranscription(stream: MediaStream, sessionConfig: SessionConfig) {
    await this.startInternal(stream, sessionConfig, PATHS.TRANSCRIPTION_SESSIONS);
  }

  stop() {
    try {
      this.dc?.close();
    } catch {}
    this.dc = null;
    try {
      this.pc?.close();
    } catch {}
    this.pc = null;
    try {
      this.ms?.getTracks().forEach((t) => t.stop());
    } catch {}
    this.ms = null;
    // reset mute state
  }

  mute(muted: boolean) {
    this.pc?.getSenders().forEach((sender) => {
      if (sender.track) sender.track.enabled = !muted;
    });
  }

  private async startInternal(stream: MediaStream, sessionConfig: SessionConfig, tokenEndpoint: string) {
    this.ms = stream;
    this.pc = new RTCPeerConnection();
    this.pc.ontrack = (e) => this.ontrack?.(e);
    const [firstTrack] = stream.getTracks();
    if (firstTrack) this.pc.addTrack(firstTrack);
    this.pc.onconnectionstatechange = () => this.onconnectionstatechange?.(this.pc!.connectionState);

    this.dc = this.pc.createDataChannel("");
    this.dc.onopen = () => this.onopen?.();
    this.dc.onmessage = (e) => this.onmessage?.(JSON.parse(e.data));

    const offer = await this.pc.createOffer();
    await this.pc.setLocalDescription(offer);
    try {
      const answer = await this.signal(offer, sessionConfig, tokenEndpoint);
      await this.pc.setRemoteDescription(answer);
    } catch (e) {
      this.onerror?.(e);
    }
  }

  private async signal(offer: RTCSessionDescriptionInit, sessionConfig: SessionConfig, tokenEndpoint: string): Promise<RTCSessionDescriptionInit> {
    const realtimeUrl = `${URL_ROOT}${PATHS.REALTIME}`;
    let sdpResponse: Response;
    if (this.useSessionToken) {
      const sessionUrl = `${URL_ROOT}${tokenEndpoint}`;
      const sessionResponse = await fetch(sessionUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(sessionConfig),
      });
      if (!sessionResponse.ok) {
        throw new Error("Failed to request session token");
      }
      const sessionData = (await sessionResponse.json()) as any;
      const clientSecret = sessionData.client_secret.value as string;
      sdpResponse = await fetch(`${realtimeUrl}`, {
        method: "POST",
        body: offer.sdp ?? "",
        headers: {
          Authorization: `Bearer ${clientSecret}`,
          "Content-Type": "application/sdp",
        },
      });
      if (!sdpResponse.ok) {
        throw new Error("Failed to signal");
      }
    } else {
      const formData = new FormData();
      formData.append("session", JSON.stringify(sessionConfig));
      formData.append("sdp", offer.sdp ?? "");
      sdpResponse = await fetch(`${realtimeUrl}`, {
        method: "POST",
        body: formData,
        headers: { Authorization: `Bearer ${this.apiKey}` },
      });
      if (!sdpResponse.ok) {
        throw new Error("Failed to signal");
      }
    }
    return { type: "answer", sdp: await sdpResponse.text() };
  }

  sendMessage(message: any) {
    this.dc?.send(JSON.stringify(message));
  }
}
