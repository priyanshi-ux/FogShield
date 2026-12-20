import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Speech from "expo-speech";
import {
  AssistantConversationTurn,
  explainTopic,
  getApiErrorMessage,
  isOfflineOnlyError,
  isSettingsNotHydratedError,
} from "../../src/services/api";
import { readOfflineCacheAsync, saveOfflineCacheAsync } from "../../src/services/offlineCache";
import { useAppSettings } from "../../src/context/AppSettingsContext";

interface ChatTurn extends AssistantConversationTurn {
  id: string;
  timestampIso: string;
  sources: string[];
  responseMode: "rule-based" | "generated";
  providerNote?: string;
  fromCache?: boolean;
}

interface WebSpeechRecognition {
  lang: string;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechWindow = Window & {
  SpeechRecognition?: new () => WebSpeechRecognition;
  webkitSpeechRecognition?: new () => WebSpeechRecognition;
};

const SUGGESTIONS = [
  { en: "What do the visibility levels mean?", hi: "दृश्यता के स्तरों का क्या अर्थ है?", topic: "visibility levels" },
  { en: "Are these official IMD alerts?", hi: "क्या ये आधिकारिक IMD चेतावनियां हैं?", topic: "IMD alerts" },
  { en: "What does Replay show?", hi: "Replay में क्या दिखाया जाता है?", topic: "historical Replay cases" },
  { en: "How is my journey data stored?", hi: "मेरी यात्रा का डेटा कैसे सहेजा जाता है?", topic: "privacy and data storage" },
] as const;

const getFollowUps = (domain: string, isHi: boolean): string[] => {
  const prompts: Record<string, { en: string[]; hi: string[] }> = {
    visibility: {
      en: ["Is this an official warning?", "Where can I check current IMD alerts?"],
      hi: ["क्या यह आधिकारिक चेतावनी है?", "ताज़ा IMD चेतावनियां कहां देखें?"],
    },
    imd: {
      en: ["How do I check my corridor?", "What does FogShield show instead?"],
      hi: ["अपने मार्ग की जानकारी कैसे देखें?", "FogShield इसके बजाय क्या दिखाता है?"],
    },
    morth: {
      en: ["Which years are missing?", "Are these figures verified?"],
      hi: ["कौन से वर्ष उपलब्ध नहीं हैं?", "क्या ये आंकड़े सत्यापित हैं?"],
    },
    highways: {
      en: ["Are these exact accident locations?", "Which corridors are included?"],
      hi: ["क्या ये सटीक दुर्घटना स्थल हैं?", "कौन से मार्ग शामिल हैं?"],
    },
    replay: {
      en: ["Are these live incidents?", "How are the case studies verified?"],
      hi: ["क्या ये लाइव घटनाएं हैं?", "इन मामलों का सत्यापन कैसे हुआ?"],
    },
    privacy: {
      en: ["How can I clear saved data?", "Are journeys listed online?"],
      hi: ["सहेजा डेटा कैसे मिटाएं?", "क्या यात्राएं ऑनलाइन दिखाई जाती हैं?"],
    },
    emergency: {
      en: ["What is the NHAI helpline?", "Can FogShield contact emergency services?"],
      hi: ["NHAI हेल्पलाइन क्या है?", "क्या FogShield आपातकालीन सेवाओं को बुला सकता है?"],
    },
    competitors: {
      en: ["Which official services should I check?", "Does FogShield replace navigation?"],
      hi: ["कौन सी आधिकारिक सेवाएं देखें?", "क्या FogShield नेविगेशन का विकल्प है?"],
    },
    ml: {
      en: ["Are crash predictions available?", "Why are model metrics withheld?"],
      hi: ["क्या दुर्घटना की भविष्यवाणी उपलब्ध है?", "मॉडल मेट्रिक्स क्यों नहीं दिए गए?"],
    },
    unsupported: {
      en: ["Tell me about visibility", "How do official alerts work?"],
      hi: ["दृश्यता के बारे में बताएं", "आधिकारिक चेतावनियां कैसे देखें?"],
    },
    greeting: {
      en: ["What does visibility mean?", "Can I check IMD warnings?"],
      hi: ["दृश्यता का क्या अर्थ है?", "क्या मैं IMD चेतावनियां देख सकता हूँ?"],
    },
  };
  return (prompts[domain] || prompts.unsupported)[isHi ? "hi" : "en"];
};

const getSpeechConstructor = () => {
  if (Platform.OS !== "web" || typeof window === "undefined") return undefined;
  const speechWindow = window as SpeechWindow;
  return speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
};

export function AssistantScreen() {
  const { colors, fontScale, settings } = useAppSettings();
  const insets = useSafeAreaInsets();
  const isHi = settings.language === "hi";
  const [question, setQuestion] = useState("");
  const [history, setHistory] = useState<ChatTurn[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingQuestion, setPendingQuestion] = useState("");
  const [lastFailedQuestion, setLastFailedQuestion] = useState("");
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [voiceMessage, setVoiceMessage] = useState("");
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const recognitionRef = useRef<WebSpeechRecognition | null>(null);
  const aliveRef = useRef(true);

  useEffect(() => {
    aliveRef.current = true;
    void (async () => {
      const current = await readOfflineCacheAsync<ChatTurn[]>("assistant_history_v6");
      const legacy = current?.data ? null : await readOfflineCacheAsync<ChatTurn[]>("assistant_history_v5");
      const cached = current?.data ? current : legacy;
      if (aliveRef.current && cached?.data?.length) {
        const turns = cached.data.map((turn) => ({
          ...turn,
          responseMode: turn.responseMode || "rule-based",
          sources: Array.isArray(turn.sources) ? turn.sources : [],
        }));
        setHistory(current?.data ? turns : turns.reverse());
      }
    })();
    return () => {
      aliveRef.current = false;
      recognitionRef.current?.stop();
      Speech.stop();
    };
  }, []);

  const persistHistory = async (next: ChatTurn[]) => {
    setHistory(next);
    await saveOfflineCacheAsync("assistant_history_v6", next.slice(-30), 1440);
  };

  const onAsk = async (overrideQuestion?: string) => {
    const text = (overrideQuestion ?? question).trim();
    if (!text || loading) return;
    setQuestion("");
    setPendingQuestion(text);
    setLastFailedQuestion(text);
    setLoading(true);
    setError(null);
    setVoiceMessage("");
    const cacheKey = `assistant_topic_${settings.language}_${text.toLowerCase()}`;
    const conversation: AssistantConversationTurn[] = history.slice(-6).map(
      ({ question: previousQuestion, answer, domain }) => ({
        question: previousQuestion,
        answer: answer.slice(0, 2000),
        domain,
      })
    );

    try {
      const res = await explainTopic(text, settings.language, conversation);
      const turn: ChatTurn = {
        id: `${Date.now()}`,
        question: text,
        domain: String(res.domain || "general"),
        answer: String(res.explanation || ""),
        sources: Array.isArray(res.sources) ? res.sources : [],
        responseMode: res.response_mode === "generated" ? "generated" : "rule-based",
        providerNote: typeof res.provider_note === "string" ? res.provider_note : undefined,
        timestampIso: res.confidence?.last_update || new Date().toISOString(),
      };
      await saveOfflineCacheAsync(cacheKey, turn, 1440, turn.timestampIso);
      await persistHistory([...history, turn]);
      setLastFailedQuestion("");
    } catch (e: unknown) {
      if (isOfflineOnlyError(e) || isSettingsNotHydratedError(e)) {
        const cached = await readOfflineCacheAsync<ChatTurn>(cacheKey);
        if (cached?.data) {
          const cachedTurn: ChatTurn = {
            ...cached.data,
            id: `${Date.now()}`,
            fromCache: true,
            timestampIso: cached.sourceTimestampIso,
            responseMode: "rule-based",
          };
          await persistHistory([...history, cachedTurn]);
          setLastFailedQuestion("");
          setError(isHi ? "ऑफ़लाइन कैश से जवाब दिखाया गया है।" : "Showing a saved answer because the app is offline.");
        } else {
          setError(getApiErrorMessage(e, settings.language));
        }
      } else {
        setError(getApiErrorMessage(e, settings.language));
      }
    } finally {
      setLoading(false);
      setPendingQuestion("");
    }
  };

  const onVoiceInput = () => {
    if (Platform.OS !== "web") {
      inputRef.current?.focus();
      setVoiceMessage(
        isHi
          ? "यदि उपलब्ध हो, तो डिवाइस कीबोर्ड पर माइक्रोफ़ोन दबाकर बोलें।"
          : "Use your keyboard’s microphone to dictate, if available."
      );
      return;
    }
    const SpeechRecognition = getSpeechConstructor();
    if (!SpeechRecognition) {
      setVoiceMessage(
        isHi
          ? "इस डिवाइस पर वॉइस इनपुट उपलब्ध नहीं है। आप टाइप कर सकते हैं।"
          : "Voice input is not supported on this device. You can type your question."
      );
      return;
    }
    try {
      const recognition = new SpeechRecognition();
      recognition.lang = isHi ? "hi-IN" : "en-IN";
      recognition.interimResults = false;
      recognition.onresult = (event) => {
        const transcript = event.results[0]?.[0]?.transcript;
        if (transcript) setQuestion((current) => `${current}${current ? " " : ""}${transcript}`);
      };
      recognition.onerror = () => setVoiceMessage(isHi ? "आवाज़ समझ नहीं आई। फिर कोशिश करें।" : "Voice input failed. Please try again.");
      recognition.onend = () => {
        recognitionRef.current = null;
      };
      recognitionRef.current = recognition;
      setVoiceMessage(isHi ? "सुन रहा हूँ..." : "Listening...");
      recognition.start();
    } catch (e: unknown) {
      setVoiceMessage(e instanceof Error ? e.message : isHi ? "वॉइस इनपुट शुरू नहीं हो सका।" : "Could not start voice input.");
    }
  };

  const onToggleSpeak = (turn: ChatTurn) => {
    if (!settings.speechPermissionOptIn) {
      setError(isHi ? "सेटिंग्स में आवाज़ की अनुमति सक्षम करें।" : "Enable speech in Settings & Privacy first.");
      return;
    }
    if (speakingId === turn.id) {
      Speech.stop();
      setSpeakingId(null);
      return;
    }
    Speech.stop();
    setSpeakingId(turn.id);
    Speech.speak(turn.answer, {
      language: isHi ? "hi-IN" : "en-IN",
      onDone: () => setSpeakingId(null),
      onStopped: () => setSpeakingId(null),
      onError: () => {
        setSpeakingId(null);
        setError(isHi ? "आवाज़ में जवाब नहीं चल सका।" : "Could not play this answer aloud.");
      },
    });
  };

  const startNewConversation = async () => {
    setError(null);
    setQuestion("");
    setLastFailedQuestion("");
    setPendingQuestion("");
    await persistHistory([]);
  };

  const openSource = async (url: string) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (!supported) throw new Error(isHi ? "यह स्रोत लिंक नहीं खुल सका।" : "This source link cannot be opened.");
      await Linking.openURL(url);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : isHi ? "स्रोत लिंक नहीं खुल सका।" : "Could not open the source link.");
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.bg }]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View style={[styles.intro, { borderBottomColor: colors.border }]}>
        <View style={styles.introText}>
          <Text style={[styles.title, { color: colors.text, fontSize: 21 * fontScale }]}>
            {isHi ? "आपका FogShield सहायक" : "Your FogShield assistant"}
          </Text>
          <Text style={{ color: colors.textMuted, fontSize: 12 * fontScale }}>
            {isHi ? "हिंदी, Hinglish और English में पूछें" : "Ask in English, Hindi, or Hinglish"}
          </Text>
        </View>
        {history.length > 0 ? (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={isHi ? "नई बातचीत शुरू करें" : "Start a new conversation"}
            onPress={() => void startNewConversation()}
            style={[styles.newChatButton, { borderColor: colors.border }]}
          >
            <Text style={{ color: colors.accent, fontWeight: "700", fontSize: 11 * fontScale }}>
              {isHi ? "नई चैट" : "New chat"}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.messages}
        contentContainerStyle={styles.messageContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
      >
        {history.length === 0 ? (
          <View style={[styles.welcome, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={{ color: colors.text, fontSize: 15 * fontScale, fontWeight: "700" }}>
              {isHi ? "नमस्ते! आज मैं किस तरह मदद करूँ?" : "Hi! What can I help you with today?"}
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 12 * fontScale, marginTop: 6, lineHeight: 18 }}>
              {isHi
                ? "कोहरा, आधिकारिक चेतावनियों, मार्गों, पुराने मामलों या गोपनीयता के बारे में पूछें।"
                : "Ask about fog, official alerts, routes, historical cases, or privacy."}
            </Text>
          </View>
        ) : null}

        {history.map((turn) => (
          <View key={turn.id}>
            <View style={styles.userRow}>
              <View style={[styles.userBubble, { backgroundColor: colors.accent }]}>
                <Text style={[styles.userText, { color: colors.onAccent, fontSize: 14 * fontScale }]}>{turn.question}</Text>
              </View>
            </View>
            <View style={styles.assistantRow}>
              <View style={[styles.assistantBubble, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={{ color: colors.text, fontSize: 14 * fontScale, lineHeight: 21 }}>{turn.answer}</Text>
                <View style={styles.metaRow}>
                  <Text style={[styles.modeLabel, { color: colors.accent, fontSize: 11 * fontScale }]}>
                    {turn.responseMode === "generated"
                      ? isHi ? "स्थानीय मॉडल से जनरेट किया" : "Generated by local model"
                      : isHi ? "स्रोत-आधारित नियम जवाब" : "Grounded rule-based answer"}
                    {turn.fromCache ? " · cached" : ""}
                  </Text>
                  <TouchableOpacity accessibilityRole="button" onPress={() => onToggleSpeak(turn)}>
                    <Text style={{ color: colors.accent, fontWeight: "700", fontSize: 12 * fontScale }}>
                      {speakingId === turn.id ? (isHi ? "रोकें" : "Stop") : (isHi ? "सुनें" : "Listen")}
                    </Text>
                  </TouchableOpacity>
                </View>
                {turn.providerNote ? (
                  <Text style={{ color: colors.textMuted, fontSize: 11 * fontScale, marginTop: 4 }}>{turn.providerNote}</Text>
                ) : null}
                {turn.sources.map((source) => (
                  <TouchableOpacity
                    key={source}
                    accessibilityRole="link"
                    onPress={() => void openSource(source)}
                    style={styles.sourceLink}
                  >
                    <Text style={{ color: colors.accent, fontSize: 12 * fontScale, textDecorationLine: "underline" }}>
                      {source.replace(/^https?:\/\//, "")}
                    </Text>
                  </TouchableOpacity>
                ))}
                {history[history.length - 1]?.id === turn.id ? (
                  <View style={styles.followUps}>
                    {getFollowUps(turn.domain || "unsupported", isHi).map((followUp) => (
                      <TouchableOpacity
                        key={followUp}
                        accessibilityRole="button"
                        style={[styles.followUp, { borderColor: colors.border }]}
                        onPress={() => void onAsk(followUp)}
                      >
                        <Text style={{ color: colors.accent, fontSize: 11 * fontScale }}>{followUp}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : null}
              </View>
            </View>
          </View>
        ))}

        {loading ? (
          <View>
            <View style={styles.userRow}>
              <View style={[styles.userBubble, { backgroundColor: colors.accent }]}>
                <Text style={[styles.userText, { color: colors.onAccent }]}>{pendingQuestion}</Text>
              </View>
            </View>
            <View style={[styles.typingBubble, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <ActivityIndicator size="small" color={colors.accent} />
              <Text style={{ color: colors.textMuted, fontSize: 12 * fontScale, marginLeft: 8 }}>
                {isHi ? "जवाब खोज रहा हूँ..." : "Looking that up..."}
              </Text>
            </View>
          </View>
        ) : null}

        {error ? (
          <View style={[styles.errorBox, { backgroundColor: colors.surface, borderColor: colors.danger }]}>
            <Text style={{ color: colors.danger, fontSize: 12 * fontScale, flex: 1 }}>{error}</Text>
            {lastFailedQuestion ? (
              <TouchableOpacity onPress={() => void onAsk(lastFailedQuestion)}>
                <Text style={{ color: colors.accent, fontWeight: "700" }}>{isHi ? "फिर कोशिश करें" : "Retry"}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        {history.length < 2 && !loading ? (
          <View style={styles.suggestions}>
            <Text style={{ color: colors.textMuted, fontSize: 11 * fontScale, marginBottom: 8 }}>
              {isHi ? "शुरू करने के लिए पूछें" : "Try asking"}
            </Text>
            {SUGGESTIONS.map((suggestion) => (
              <TouchableOpacity
                key={suggestion.topic}
                accessibilityRole="button"
                style={[styles.suggestion, { borderColor: colors.border, backgroundColor: colors.surface }]}
                onPress={() => void onAsk(isHi ? suggestion.hi : suggestion.en)}
              >
                <Text style={{ color: colors.text, fontSize: 12 * fontScale }}>{isHi ? suggestion.hi : suggestion.en}</Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}
      </ScrollView>

      {voiceMessage ? (
        <Text accessibilityLiveRegion="polite" style={{ color: colors.textMuted, fontSize: 11 * fontScale, paddingHorizontal: 14 }}>
          {voiceMessage}
        </Text>
      ) : null}
      <View style={[styles.composer, {
        backgroundColor: colors.surfaceAlt,
        borderTopColor: colors.border,
        paddingBottom: Math.max(insets.bottom, 8),
      }]}>
        <View style={styles.inputWrap}>
            <TextInput
              ref={inputRef}
              accessibilityLabel={isHi ? "सहायक से सवाल पूछें" : "Ask the assistant"}
              accessibilityHint={isHi ? "हिंदी, Hinglish या English में लिखें" : "Type in English, Hindi, or Hinglish"}
              style={[styles.input, { backgroundColor: colors.surface, color: colors.text, borderColor: colors.border, fontSize: 14 * fontScale }]}
              value={question}
              onChangeText={setQuestion}
              placeholder={isHi ? "अपना सवाल लिखें..." : "Message FogShield..."}
              placeholderTextColor={colors.textMuted}
              multiline
              maxLength={300}
              accessibilityValue={{ text: `${question.length} of 300` }}
              returnKeyType="send"
              onSubmitEditing={() => void onAsk()}
              blurOnSubmit={false}
            />
            <Text style={{ color: colors.textMuted, fontSize: 10 * fontScale, textAlign: "right", marginTop: 2 }}>
              {question.length}/300
            </Text>
          </View>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={isHi ? "आवाज़ से सवाल पूछें" : "Ask with voice"}
          style={[styles.iconButton, { borderColor: colors.border }]}
          onPress={onVoiceInput}
        >
          <Text style={{ color: colors.accent, fontSize: 18 }}>🎙</Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={isHi ? "सवाल भेजें" : "Send message"}
          style={[styles.sendButton, { backgroundColor: colors.accent, opacity: loading || !question.trim() ? 0.55 : 1 }]}
          onPress={() => void onAsk()}
          disabled={loading || !question.trim()}
        >
          <Text style={[styles.sendText, { color: colors.onAccent }]}>↑</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  intro: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10, borderBottomWidth: 1, flexDirection: "row", alignItems: "center", gap: 8 },
  introText: { flex: 1 },
  newChatButton: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 7 },
  title: { fontWeight: "800", marginBottom: 2 },
  messages: { flex: 1 },
  messageContent: { padding: 14, paddingBottom: 18 },
  welcome: { borderWidth: 1, borderRadius: 16, padding: 14, marginBottom: 16, alignSelf: "flex-start", maxWidth: "90%" },
  userRow: { alignItems: "flex-end", marginBottom: 7 },
  userBubble: { maxWidth: "88%", paddingHorizontal: 13, paddingVertical: 10, borderRadius: 16, borderBottomRightRadius: 5 },
  userText: { fontWeight: "600", lineHeight: 20 },
  assistantRow: { alignItems: "flex-start", marginBottom: 14 },
  assistantBubble: { maxWidth: "94%", borderWidth: 1, paddingHorizontal: 13, paddingVertical: 11, borderRadius: 16, borderBottomLeftRadius: 5 },
  metaRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12, marginTop: 9, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "#64748B" },
  modeLabel: { fontWeight: "700", flex: 1 },
  sourceLink: { marginTop: 7, alignSelf: "flex-start" },
  followUps: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 9 },
  followUp: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 9, paddingVertical: 6 },
  typingBubble: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", padding: 12, borderWidth: 1, borderRadius: 14 },
  errorBox: { borderWidth: 1, borderRadius: 10, padding: 10, marginTop: 8, flexDirection: "row", alignItems: "center", gap: 8 },
  suggestions: { marginTop: 8 },
  suggestion: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, marginBottom: 7, alignSelf: "flex-start", maxWidth: "96%" },
  composer: { flexDirection: "row", alignItems: "flex-end", gap: 7, paddingHorizontal: 10, paddingTop: 10, borderTopWidth: 1 },
  inputWrap: { flex: 1 },
  input: { minHeight: 44, maxHeight: 110, borderWidth: 1, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10 },
  iconButton: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", borderWidth: 1, backgroundColor: "transparent" },
  sendButton: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  sendText: { fontSize: 23, fontWeight: "800", marginTop: -2 },
});

export default AssistantScreen;
