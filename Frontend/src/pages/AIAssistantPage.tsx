import {
  Bot,
  Info,
  Loader2,
  MessageSquarePlus,
  Send,
  Sparkles,
  Trash2,
  // Zap,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  deleteAIConversation,
  fetchAIConversationById,
  fetchAIConversations,
  fetchAIUsage,
  sendAIChatMessage,
  type AIUsageSummary,
} from '../api/ai.api';
import { ApiError } from '../api/client';
import { AIInsightsStudio } from '../components/ai/AIInsightsStudio';
import { FormAlert } from '../components/common/FormAlert';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import type { AIConversationSummary } from '../types/api.types';
import { /* formatPercent, */ formatShortDate } from '../utils/formatters';

interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  model?: string;
}

const STARTER_PROMPTS = [
  'How much did I spend this month compared to my income?',
  'Which spending category is growing fastest right now?',
  'Are any of my active monthly budgets close to their threshold?',
  'Give me 3 practical ways to boost my monthly savings rate.',
];

const DISCLAIMER_TEXT =
  'AI-generated insights are for informational purposes only and do not constitute guaranteed financial advice.';

function FormattedAssistantText({ content }: { content: string }) {
  const lines = content.split(/\r?\n/);
  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-zinc-800">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;
        const bulletMatch = /^[-*•]\s+(.*)$/.exec(trimmed);
        if (bulletMatch) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
              <span>{bulletMatch[1]}</span>
            </div>
          );
        }
        return <p key={i}>{line}</p>;
      })}
    </div>
  );
}

export function AIAssistantPage() {
  const { user } = useAuth();
  const { socket, isConnected } = useSocket();
  const currency = user?.currency || 'USD';

  const [activeTab, setActiveTab] = useState<'chat' | 'studio'>('chat');
  const [, setUsage] = useState<AIUsageSummary | null>(null);

  // Conversations & chat state
  const [conversations, setConversations] = useState<AIConversationSummary[]>([]);
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [loadingThread, setLoadingThread] = useState(false);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);

  // Composer & streaming state
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [chatError, setChatError] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const streamConvIdRef = useRef<string | null>(null);
  const expectingNewConvRef = useRef<boolean>(false);

  const refreshUsage = useCallback(async () => {
    try {
      const res = await fetchAIUsage();
      setUsage(res.data);
    } catch {
      // Usage bar is auxiliary; ignore background errors cleanly
    }
  }, []);

  const loadConversations = useCallback(async () => {
    try {
      const res = await fetchAIConversations();
      setConversations(res.data.conversations);
    } catch (err) {
      setChatError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load conversation history.'
      );
    } finally {
      setLoadingConvs(false);
    }
  }, []);

  useEffect(() => {
    void Promise.all([loadConversations(), refreshUsage()]);
  }, [loadConversations, refreshUsage]);

  // Listen for live Socket.IO streaming chunks for the active conversation
  useEffect(() => {
    if (!socket) return;

    const onChunk = (payload: { conversationId?: string; chunk?: string }) => {
      if (!payload?.chunk) return;
      if (expectingNewConvRef.current && payload.conversationId) {
        streamConvIdRef.current = payload.conversationId;
        expectingNewConvRef.current = false;
      }
      if (
        payload.conversationId &&
        streamConvIdRef.current &&
        payload.conversationId !== streamConvIdRef.current
      ) {
        return;
      }
      setStreamingText((prev) => prev + payload.chunk);
    };

    const onDone = (payload: { conversationId?: string }) => {
      if (
        payload?.conversationId &&
        streamConvIdRef.current &&
        payload.conversationId !== streamConvIdRef.current
      ) {
        return;
      }
      // Keep streamed text visible until HTTP reply reconciles into `messages`
    };

    const onStreamError = (payload: {
      conversationId?: string;
      message?: string;
    }) => {
      if (
        payload?.conversationId &&
        streamConvIdRef.current &&
        payload.conversationId !== streamConvIdRef.current
      ) {
        return;
      }
      if (payload?.message) {
        setChatError(payload.message);
      }
    };

    socket.on('ai:stream:chunk', onChunk);
    socket.on('ai:stream:done', onDone);
    socket.on('ai:stream:error', onStreamError);

    return () => {
      socket.off('ai:stream:chunk', onChunk);
      socket.off('ai:stream:done', onDone);
      socket.off('ai:stream:error', onStreamError);
    };
  }, [socket]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText]);

  const handleSelectConversation = async (id: string) => {
    if (sending) return;
    setActiveConvId(id);
    setChatError('');
    setStreamingText('');
    setLoadingThread(true);
    try {
      const res = await fetchAIConversationById(id);
      setMessages(
        res.data.conversation.messages.map((m, idx) => ({
          id: `${id}-${idx}-${m.createdAt}`,
          role: m.role,
          content: m.content,
          createdAt: m.createdAt,
        }))
      );
    } catch (err) {
      setChatError(
        err instanceof ApiError ? err.message : 'Unable to load conversation.'
      );
    } finally {
      setLoadingThread(false);
    }
  };

  const handleStartNewChat = () => {
    if (sending) return;
    setActiveConvId(null);
    setMessages([]);
    setStreamingText('');
    setChatError('');
  };

  const handleDeleteConversation = async (id: string) => {
    if (sending) return;
    setDeletingId(id);
    setChatError('');
    try {
      await deleteAIConversation(id);
      setConversations((prev) => prev.filter((c) => c._id !== id));
      if (activeConvId === id) {
        setActiveConvId(null);
        setMessages([]);
      }
    } catch (err) {
      setChatError(
        err instanceof ApiError ? err.message : 'Unable to delete conversation.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  const submitPrompt = async (rawMessage: string) => {
    const trimmed = rawMessage.trim();
    if (!trimmed || sending) return;

    setChatError('');
    setSending(true);
    setStreamingText('');
    setDraft('');

    if (activeConvId) {
      streamConvIdRef.current = activeConvId;
      expectingNewConvRef.current = false;
    } else {
      streamConvIdRef.current = null;
      expectingNewConvRef.current = true;
    }

    const optimisticUserId = `user-${Date.now()}`;
    const optimisticMsg: ChatMessageItem = {
      id: optimisticUserId,
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticMsg]);

    try {
      const res = await sendAIChatMessage({
        message: trimmed,
        ...(activeConvId ? { conversationId: activeConvId } : {}),
        streamToSocket: isConnected,
      });

      const resolvedConvId = res.data.conversationId;
      setActiveConvId(resolvedConvId);
      streamConvIdRef.current = resolvedConvId;
      expectingNewConvRef.current = false;

      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: res.data.reply,
          createdAt: new Date().toISOString(),
          model: res.data.model,
        },
      ]);
      setStreamingText('');

      void Promise.all([loadConversations(), refreshUsage()]);
    } catch (err) {
      expectingNewConvRef.current = false;
      streamConvIdRef.current = null;
      setStreamingText('');
      // Restore draft and roll back optimistic bubble on failure so user can retry easily
      setMessages((prev) => prev.filter((m) => m.id !== optimisticUserId));
      setDraft(trimmed);
      setChatError(
        err instanceof ApiError
          ? err.message
          : 'AI assistant request failed. Please try again.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitPrompt(draft);
  };

  const handleComposerKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void submitPrompt(draft);
    }
  };

  // const reqPct = usage
  //   ? Math.min(100, (usage.usedToday.requests / usage.dailyRequestLimit) * 100)
  //   : 0;

  return (
    <div className="space-y-6">
      {/* Header + Daily Quota Pill */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            AI Finance{' '}
            <span className="font-serif-italic text-emerald-950">Assistant</span>
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Ask natural-language questions about your spending, or generate structured monthly reports.
          </p>
        </div>

        {/* Temporarily hidden from UI per request
        {usage && (
          <div className="fintara-card min-w-[230px] px-4 py-3">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="inline-flex items-center gap-1 font-semibold text-zinc-700">
                <Zap className="h-3.5 w-3.5 text-emerald-600" />
                Daily AI Quota
              </span>
              <span className="font-bold text-forest tabular-nums">
                {usage.usedToday.requests} / {usage.dailyRequestLimit} reqs
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  reqPct >= 90 ? 'bg-rose-500' : 'bg-emerald-brand'
                }`}
                style={{ width: `${reqPct}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-zinc-500 tabular-nums">
              {usage.usedToday.totalTokens.toLocaleString()} /{' '}
              {usage.dailyTokenLimit.toLocaleString()} tokens ({formatPercent(reqPct, 0)})
            </p>
          </div>
        )}
        */}
      </div>

      {/* Mode Tabs + Disclaimer */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative grid grid-cols-2 rounded-full border border-zinc-200/90 bg-zinc-100/80 p-1 shadow-2xs">
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute bottom-1 left-1 top-1 w-[calc(50%-4px)] rounded-full bg-white shadow-sm ring-1 ring-zinc-200/70 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              activeTab === 'studio' ? 'translate-x-full' : 'translate-x-0'
            }`}
          />
          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors duration-200 ${
              activeTab === 'chat'
                ? 'text-forest'
                : 'text-zinc-500 hover:text-zinc-800'
            }`}
          >
            <Bot
              className={`h-3.5 w-3.5 transition-colors duration-200 ${
                activeTab === 'chat' ? 'text-emerald-700' : 'text-zinc-400'
              }`}
            />
            Conversational Q&amp;A
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('studio')}
            className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors duration-200 ${
              activeTab === 'studio'
                ? 'text-forest'
                : 'text-zinc-500 hover:text-zinc-800'
            }`}
          >
            <Sparkles
              className={`h-3.5 w-3.5 transition-colors duration-200 ${
                activeTab === 'studio' ? 'text-emerald-700' : 'text-zinc-400'
              }`}
            />
            Insights Studio
          </button>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200/80 bg-white px-3 py-1 text-[11px] text-zinc-500">
          <Info className="h-3.5 w-3.5 text-emerald-700" />
          {DISCLAIMER_TEXT}
        </span>
      </div>

      {activeTab === 'studio' ? (
        <AIInsightsStudio
          currency={currency}
          onUsageChanged={() => void refreshUsage()}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Rail: Conversation History */}
          <aside className="fintara-card flex h-[600px] flex-col p-4 lg:col-span-4">
            <button
              type="button"
              onClick={handleStartNewChat}
              disabled={sending}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-forest px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-forest-hover disabled:opacity-60"
            >
              <MessageSquarePlus className="h-4 w-4" />
              New Conversation
            </button>

            <div className="mt-4 flex items-center justify-between px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              <span>History</span>
              <span>{conversations.length}</span>
            </div>

            <div className="mt-2 flex-1 space-y-1.5 overflow-y-auto pr-1">
              {loadingConvs ? (
                <div className="flex items-center justify-center py-10 text-xs text-zinc-400">
                  <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                  Loading chats...
                </div>
              ) : conversations.length === 0 ? (
                <p className="rounded-xl border border-dashed border-zinc-200 px-3 py-6 text-center text-xs text-zinc-500">
                  No past conversations yet. Ask your first financial question to begin.
                </p>
              ) : (
                conversations.map((conv) => {
                  const selected = conv._id === activeConvId;
                  return (
                    <div
                      key={conv._id}
                      className={`group flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs transition ${
                        selected
                          ? 'bg-emerald-50 text-emerald-950 ring-1 ring-emerald-200'
                          : 'text-zinc-700 hover:bg-zinc-50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void handleSelectConversation(conv._id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate font-semibold">{conv.title}</p>
                        <p className="mt-0.5 text-[10px] text-zinc-400">
                          {formatShortDate(conv.lastMessageAt)}
                        </p>
                      </button>

                      <button
                        type="button"
                        disabled={deletingId === conv._id || sending}
                        onClick={() => void handleDeleteConversation(conv._id)}
                        title="Delete conversation"
                        className="rounded-lg p-1 text-zinc-400 opacity-70 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 disabled:opacity-40"
                      >
                        {deletingId === conv._id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </aside>

          {/* Main Chat Workspace */}
          <section className="fintara-card flex h-[600px] flex-col overflow-hidden lg:col-span-8">
            {/* Chat Header */}
            <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-forest text-white">
                  <Bot className="h-4 w-4 text-emerald-300" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-zinc-900">
                    FinTrack AI Advisor
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    Grounded in your verified {currency} ledger &amp; active budgets
                  </p>
                </div>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  isConnected
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-zinc-100 text-zinc-500'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isConnected ? 'bg-emerald-500' : 'bg-zinc-400'
                  }`}
                />
                {isConnected ? 'Streaming Live' : 'Standard Mode'}
              </span>
            </div>

            {/* Messages Thread */}
            <div className="flex-1 space-y-4 overflow-y-auto bg-mint-surface/40 p-5">
              {loadingThread ? (
                <div className="flex h-full items-center justify-center text-xs text-zinc-500">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin text-emerald-700" />
                  Loading conversation...
                </div>
              ) : messages.length === 0 && !streamingText ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-forest text-white shadow-sm">
                    <Sparkles className="h-5 w-5 text-emerald-300" />
                  </span>
                  <h2 className="mt-4 text-base font-semibold text-zinc-900">
                    Ask anything about your finances
                  </h2>
                  <p className="mt-1 max-w-md text-xs text-zinc-500">
                    Your assistant sees your monthly totals, top categories, trends, and recent transactions—never other users&apos; data.
                  </p>

                  <div className="mt-5 grid w-full max-w-xl gap-2 sm:grid-cols-2">
                    {STARTER_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void submitPrompt(prompt)}
                        className="rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-left text-xs font-medium text-zinc-700 transition hover:border-emerald-300 hover:bg-emerald-50/40 hover:text-forest"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex ${
                        msg.role === 'user' ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                          msg.role === 'user'
                            ? 'bg-forest text-sm text-white shadow-xs'
                            : 'border border-zinc-200/80 bg-white shadow-2xs'
                        }`}
                      >
                        {msg.role === 'user' ? (
                          <p className="whitespace-pre-wrap leading-relaxed">
                            {msg.content}
                          </p>
                        ) : (
                          <>
                            <FormattedAssistantText content={msg.content} />
                            {msg.model && (
                              <p className="mt-2 text-[10px] font-medium text-zinc-400">
                                Generated by {msg.model}
                              </p>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  ))}

                  {/* Live Socket Streaming Assistant Bubble */}
                  {sending && (
                    <div className="flex justify-start">
                      <div className="max-w-[85%] rounded-2xl border border-emerald-200 bg-white px-4 py-3 shadow-xs">
                        {streamingText ? (
                          <FormattedAssistantText content={streamingText} />
                        ) : (
                          <div className="flex items-center gap-2 text-xs text-zinc-500">
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-700" />
                            Analyzing your ledger...
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </>
              )}
            </div>

            {/* Composer */}
            <div className="border-t border-zinc-100 bg-white p-4">
              {chatError && (
                <div className="mb-3">
                  <FormAlert type="error" message={chatError} />
                </div>
              )}

              <form onSubmit={handleFormSubmit} className="flex items-end gap-2.5">
                <textarea
                  rows={2}
                  maxLength={2000}
                  value={draft}
                  disabled={sending}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={handleComposerKeyDown}
                  placeholder="Ask about your spending, budgets, or savings trends... (Enter to send)"
                  className="max-h-32 min-h-[48px] flex-1 resize-none rounded-2xl border border-zinc-200 bg-zinc-50/70 px-4 py-2.5 text-sm text-zinc-900 outline-none focus:border-emerald-500 focus:bg-white disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-forest px-5 text-xs font-semibold text-white transition hover:bg-forest-hover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  Send
                </button>
              </form>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
