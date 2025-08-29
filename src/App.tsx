import "./styles/main.css";
import { useRealtimeSession } from "./hooks/useRealtimeSession";
import { SettingPanel } from "./components/SettingPanel";
import { ChatPanel } from "./components/ChatPanel";

function App() {
  const { started, status, messages, start, stop } = useRealtimeSession();
  return (
    <div className="layout">
      <SettingPanel started={started} status={status} onStart={start} onStop={stop} />
      <ChatPanel messages={messages} />
    </div>
  );
}

export default App;
