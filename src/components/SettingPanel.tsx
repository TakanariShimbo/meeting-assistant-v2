import { useMemo, useState } from "react";
import { DEFAULTS, LINKS, VOICES } from "../constants/realtime";

type StartFn = (args: {
  apiKey: string;
  responseModel?: string;
  transcribeModel?: string;
  transcribeLanguage?: string;
  voice?: string;
  instructions?: string;
}) => Promise<void>;

type Props = {
  started: boolean;
  status: string;
  onStart: StartFn;
  onStop: () => void | Promise<void>;
};

function Field({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      <label>{label}</label>
      {children}
    </div>
  );
}

function Select({ value, onChange, options, disabled }: { value: string; onChange: (v: string) => void; options: string[]; disabled?: boolean }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
      {options.map((opt) => (
        <option key={opt} value={opt}>
          {opt}
        </option>
      ))}
    </select>
  );
}

function TextArea({
  value,
  onChange,
  rows,
  disabled,
  readOnly,
}: {
  value: string;
  onChange?: (v: string) => void;
  rows?: number;
  disabled?: boolean;
  readOnly?: boolean;
}) {
  return <textarea value={value} onChange={onChange ? (e) => onChange(e.target.value) : undefined} rows={rows} disabled={disabled} readOnly={readOnly} />;
}

function ControlButtons({ started, onStart, onStop }: { started: boolean; onStart: () => void | Promise<void>; onStop: () => void | Promise<void> }) {
  return (
    <div className="buttons-group">
      <button id="start" onClick={() => onStart()} disabled={started}>
        Start
      </button>
      <button id="stop" onClick={() => onStop()} disabled={!started}>
        Stop
      </button>
    </div>
  );
}

export function SettingPanel({ started, status, onStart, onStop }: Props) {
  const [apiKey, setApiKey] = useState("");
  const [responseModel, setResponseModel] = useState(DEFAULTS.RESPONSE_MODEL);
  const [transcribeModel, setTranscribeModel] = useState(DEFAULTS.TRANSCRIBE_MODEL);
  const [transcribeLanguage, setTranscribeLanguage] = useState<string>("ja");
  const [voice, setVoice] = useState<string>(VOICES[0]);
  const [instructions, setInstructions] = useState("");

  const disabled = useMemo(() => started, [started]);

  return (
    <aside className="panel">
      <div className="header">
        <span className="header-icon">⚙️</span>
        <span className="header-title">Settings</span>
      </div>
      <div>
        Add your{" "}
        {
          <a href={LINKS.API_KEYS} target="_blank" rel="noreferrer">
            API Key
          </a>
        }{" "}
        below and click the "Start" button.
      </div>

      <Field label="API Key">
        <input type="password" placeholder="sk-..." value={apiKey} onChange={(e) => setApiKey(e.target.value)} disabled={disabled} />
      </Field>

      <Field label="Response Model">
        <Select value={responseModel} onChange={setResponseModel} disabled={disabled} options={[DEFAULTS.RESPONSE_MODEL]} />
      </Field>

      <Field label="Transcription Model">
        <Select value={transcribeModel} onChange={setTranscribeModel} disabled={disabled} options={[DEFAULTS.TRANSCRIBE_MODEL]} />
      </Field>

      <Field label="Transcription Language">
        <select value={transcribeLanguage} onChange={(e) => setTranscribeLanguage(e.target.value)} disabled={disabled}>
          <option value="">Auto</option>
          <option value="en">English (en)</option>
          <option value="ja">Japanese (ja)</option>
        </select>
      </Field>

      <Field label="Voice">
        <Select value={voice} onChange={setVoice} disabled={disabled} options={[...VOICES]} />
      </Field>

      <Field label="Instructions">
        <TextArea rows={3} value={instructions} onChange={setInstructions} disabled={disabled} />
      </Field>

      <div className="controls-row">
        <ControlButtons
          started={started}
          onStart={async () => {
            if (!apiKey) {
              window.alert(`Please enter your OpenAI API Key. You can obtain one from ${LINKS.API_KEYS}`);
              return;
            }
            await onStart({ apiKey, responseModel, transcribeModel, transcribeLanguage: transcribeLanguage || undefined, voice, instructions });
          }}
          onStop={onStop}
        />
        <div className="status-indicator">
          <span id="status">{status}</span>
        </div>
      </div>
    </aside>
  );
}

export default SettingPanel;
