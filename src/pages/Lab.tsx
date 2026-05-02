/**
 * Lab page
 *
 * The conversational workspace where students interact with the AI.
 * Supports text prompts, file attachments (PDF, Word, image), three
 * preset modes (summarize, quiz, plan) and a generic chat mode that
 * can search the web for fresh information.
 *
 * Conversations are persisted per-user in chat_messages so the user can
 * resume from any device. Generated summaries can be saved as cards in
 * the personal archive.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Send,
  Paperclip,
  Sparkles,
  FileText,
  HelpCircle,
  Calendar,
  Loader2,
  Save,
  Plus,
  MessageSquare,
  Trash2,
  Download,
  File as FileIcon,
  X,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { AppLayout } from "@/components/layout/AppLayout";
import { cn } from "@/lib/utils";
import { extractFile, type ExtractedFile } from "@/lib/file-extract";
import { exportSummaryToPdf } from "@/lib/pdf-export";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/context/AuthContext";

/** Available conversational modes. */
type Mode = "general" | "summarize" | "quiz" | "plan";

const MODE_OPTIONS: Array<{ id: Mode; label: string; icon: typeof FileText }> = [
  { id: "summarize", label: "تلخيص المحتوى", icon: FileText },
  { id: "quiz", label: "توليد اسئلة", icon: HelpCircle },
  { id: "plan", label: "خطة دراسية", icon: Calendar },
  { id: "general", label: "محادثة عامة", icon: Sparkles },
];

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  /** Optional file attached to this user message (display only). */
  attachmentName?: string;
  /** Persisted database id, when known. Allows targeted deletion. */
  dbId?: string;
}

interface Conversation {
  id: string;
  title: string;
  updated_at: string;
}

/** Local storage key for the current draft message. Per-user. */
const draftKey = (userId: string | undefined) =>
  userId ? `studentai.lab.draft.${userId}` : "studentai.lab.draft.guest";

/** Generate a short, human readable conversation id. */
function newConversationId(): string {
  return crypto.randomUUID();
}

export default function Lab() {
  const { user } = useAuth();
  const [conversationId, setConversationId] = useState<string>(() => newConversationId());
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<Mode>("summarize");
  const [attachment, setAttachment] = useState<ExtractedFile | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [showHistoryMobile, setShowHistoryMobile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  /** Auto scroll to bottom when new content arrives. */
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  /** Load the list of past conversations for the sidebar. */
  useEffect(() => {
    if (!user) return;
    void loadConversationList();
  }, [user]);

  /** Restore draft text for the current user when the page mounts. */
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(draftKey(user?.id));
      if (saved) setInput(saved);
    } catch {
      /* ignore storage errors */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  /** Persist the draft as the user types (debounced through React state). */
  useEffect(() => {
    try {
      if (input) window.localStorage.setItem(draftKey(user?.id), input);
      else window.localStorage.removeItem(draftKey(user?.id));
    } catch {
      /* ignore */
    }
  }, [input, user?.id]);

  const loadConversationList = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("chat_messages")
      .select("conversation_id, content, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(200);

    if (!data) return;
    const map = new Map<string, Conversation>();
    for (const row of data) {
      if (!map.has(row.conversation_id)) {
        map.set(row.conversation_id, {
          id: row.conversation_id,
          title:
            (row.content || "")
              .replace(/^\[ملف:[^\]]+\]\s*/, "")
              .slice(0, 40) || "محادثة",
          updated_at: row.created_at,
        });
      }
    }
    setConversations(Array.from(map.values()));
  };

  /** Load the messages of a conversation when the user picks it. */
  const openConversation = async (id: string) => {
    setConversationId(id);
    setShowHistoryMobile(false);
    if (!user) return;
    const { data } = await supabase
      .from("chat_messages")
      .select("id, role, content")
      .eq("user_id", user.id)
      .eq("conversation_id", id)
      .order("created_at", { ascending: true });
    if (data) {
      setMessages(
        data
          .filter((m) => m.role === "user" || m.role === "assistant")
          .map((m) => {
            const match = m.content.match(/^\[ملف:([^\]]+)\]\s*([\s\S]*)$/);
            return {
              id: m.id,
              role: m.role as "user" | "assistant",
              content: match ? match[2] : m.content,
              attachmentName: match ? match[1] : undefined,
              dbId: m.id,
            };
          })
      );
    }
  };

  const startNewChat = () => {
    setConversationId(newConversationId());
    setMessages([]);
    setAttachment(null);
    setShowHistoryMobile(false);
  };

  /**
   * Persist a single message to the chat_messages table and return the
   * generated row id so the UI can later remove it from the database
   * when the user requests deletion.
   */
  const persistMessage = async (
    role: "user" | "assistant",
    content: string
  ): Promise<string | null> => {
    if (!user) return null;
    const { data, error } = await supabase
      .from("chat_messages")
      .insert({
        user_id: user.id,
        conversation_id: conversationId,
        role,
        content,
      })
      .select("id")
      .single();
    if (error) {
      console.error("Failed to persist message", error);
      return null;
    }
    return data.id;
  };

  /**
   * Delete one message from both the local state and the chat_messages
   * table. The message id used here is the row id (`dbId`).
   */
  const deleteMessage = async (clientId: string, dbId: string | undefined) => {
    setMessages((prev) => prev.filter((m) => m.id !== clientId));
    if (dbId && user) {
      const { error } = await supabase
        .from("chat_messages")
        .delete()
        .eq("id", dbId)
        .eq("user_id", user.id);
      if (error) {
        toast.error("تعذر الحذف من السحابة");
        return;
      }
    }
    toast.success("تم الحذف");
  };

  /**
   * Delete the entire conversation (all messages in this conversation_id).
   */
  const deleteFullConversation = async () => {
    if (!user || !conversationId) return;
    if (!window.confirm("هل أنت متأكد من حذف الدردشة كاملة؟ لا يمكن التراجع عن هذا.")) return;
    try {
      const { error } = await supabase
        .from("chat_messages")
        .delete()
        .eq("conversation_id", conversationId)
        .eq("user_id", user.id);
      if (error) {
        toast.error("تعذر حذف الدردشة");
        return;
      }
      setMessages([]);
      await loadConversationList();
      startNewChat();
      toast.success("تم حذف الدردشة كاملة");
    } catch (err) {
      console.error(err);
      toast.error("حدث خطأ أثناء حذف الدردشة");
    }
  };

  /** Handle file selection: extract content based on type. */
  const handleFile = async (file: File) => {
    setIsExtracting(true);
    try {
      const extracted = await extractFile(file);
      setAttachment(extracted);
      toast.success(`تم تحميل: ${file.name}`);
    } catch (err) {
      console.error(err);
      toast.error("تعذر قراءة الملف");
    } finally {
      setIsExtracting(false);
    }
  };

  /** Send the current input + attachment to the AI. */
  const sendMessage = async () => {
    if ((!input.trim() && !attachment) || isStreaming) return;

    // The visible message keeps only what the user actually typed plus a
    // small file chip. The full extracted text is sent to the model as a
    // separate hidden payload so the chat stays clean and readable.
    const visibleText = input.trim() || (attachment ? "" : "");
    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: visibleText,
      attachmentName: attachment?.name,
    };

    // Build the payload sent to the model: include extracted text from
    // PDF/Word documents, and let images flow through the multimodal
    // attachment field.
    let payloadText = input.trim();
    if (attachment?.kind === "text" && attachment.text) {
      const intro = payloadText || "حلل هذا الملف ولخصه";
      payloadText = `${intro}\n\n--- محتوى الملف (${attachment.name}) ---\n${attachment.text}`;
    } else if (attachment?.kind === "image" && !payloadText) {
      payloadText = "حلل هذه الصورة";
    }

    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInput("");
    try {
      window.localStorage.removeItem(draftKey(user?.id));
    } catch {
      /* ignore */
    }
    setIsStreaming(true);

    // Persist the visible content so the conversation list shows a clean
    // title; the file marker lets us re-render the chip on reload.
    const persistedVisible = attachment
      ? `[ملف:${attachment.name}] ${visibleText}`.trim()
      : visibleText;
    void persistMessage("user", persistedVisible).then((id) => {
      if (id) {
        setMessages((prev) =>
          prev.map((m) => (m.id === userMessage.id ? { ...m, dbId: id } : m))
        );
      }
    });

    // Placeholder assistant message that we will fill as tokens stream in.
    const assistantId = crypto.randomUUID();
    setMessages((prev) => [...prev, { id: assistantId, role: "assistant", content: "" }]);

    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-chat`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            mode,
            messages: nextMessages.map((m, idx) => ({
              role: m.role,
              // Replace the latest user message with the full payload so
              // the model receives the extracted document text.
              content:
                idx === nextMessages.length - 1 && m.role === "user"
                  ? payloadText
                  : m.content,
            })),
            attachment:
              attachment?.kind === "image" && attachment.base64
                ? {
                    name: attachment.name,
                    mimeType: attachment.mimeType,
                    data: attachment.base64,
                  }
                : undefined,
          }),
        }
      );

      if (response.status === 429) throw new Error("تم تجاوز الحد، حاول لاحقا");
      if (response.status === 402) throw new Error("نفد رصيد الذكاء الاصطناعي");
      if (!response.ok || !response.body) throw new Error("فشل الاتصال");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let assistantSoFar = "";
      let done = false;

      while (!done) {
        const { value, done: streamDone } = await reader.read();
        if (streamDone) break;
        buffer += decoder.decode(value, { stream: true });

        let nl: number;
        while ((nl = buffer.indexOf("\n")) !== -1) {
          let line = buffer.slice(0, nl);
          buffer = buffer.slice(nl + 1);
          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (!line.startsWith("data: ")) continue;
          const payload = line.slice(6).trim();
          if (payload === "[DONE]") {
            done = true;
            break;
          }
          try {
            const parsed = JSON.parse(payload);
            const delta = parsed.choices?.[0]?.delta?.content;
            if (delta) {
              assistantSoFar += delta;
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, content: assistantSoFar } : m))
              );
            }
          } catch {
            // Re-buffer partial line to wait for the rest of the chunk.
            buffer = line + "\n" + buffer;
            break;
          }
        }
      }

      if (assistantSoFar) {
        void persistMessage("assistant", assistantSoFar).then((id) => {
          if (id) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, dbId: id } : m
              )
            );
          }
        });
        void loadConversationList();
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "حدث خطأ";
      toast.error(message);
      setMessages((prev) => prev.filter((m) => m.id !== assistantId));
    } finally {
      setIsStreaming(false);
      setAttachment(null);
    }
  };

  /** Save the latest assistant reply as a study card. */
  const saveAsCard = async (message: ChatMessage) => {
    if (!user) return;
    if (!message.content?.trim()) {
      toast.error("لا يوجد محتوى للحفظ");
      return;
    }
    setIsSaving(true);
    try {
      // Use the previous user message as the source/title context.
      const idx = messages.findIndex((m) => m.id === message.id);
      const sourceMsg = idx > 0 ? messages[idx - 1] : null;
      const titleFromContent = message.content
        .split("\n")
        .find((l) => l.trim().length > 0)
        ?.replace(/^#+\s*/, "")
        .slice(0, 60);
      const title =
        titleFromContent ||
        sourceMsg?.attachmentName ||
        sourceMsg?.content?.split("\n")[0].slice(0, 60) ||
        "بطاقة جديدة";

      const { error } = await supabase.from("summaries").insert({
        user_id: user.id,
        title,
        subject: mode === "quiz" ? "اختبار" : mode === "plan" ? "خطة" : "ملخص",
        source_text:
          sourceMsg?.attachmentName ??
          sourceMsg?.content ??
          null,
        summary_content: message.content,
      });
      if (error) throw error;
      toast.success("تم حفظ البطاقة في الارشيف");
    } catch (err) {
      console.error(err);
      const msg = err instanceof Error ? err.message : "تعذر حفظ البطاقة";
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const isEmpty = messages.length === 0;

  return (
    <AppLayout>
      <div className="container mx-auto grid h-[calc(100vh-4rem)] grid-cols-12 gap-3 px-2 py-3 sm:gap-4 sm:px-4 sm:py-4">
        {/* ----- Sidebar: conversation history (desktop) ----- */}
        <aside className="col-span-12 hidden md:col-span-3 md:block">
          <ConversationList
            conversations={conversations}
            currentId={conversationId}
            onOpen={openConversation}
            onNew={startNewChat}
            onDelete={() => void loadConversationList()}
          />
        </aside>

        {/* ----- Sidebar drawer (mobile only) ----- */}
        {showHistoryMobile && (
          <div className="fixed inset-0 z-40 bg-background/80 backdrop-blur md:hidden" onClick={() => setShowHistoryMobile(false)}>
            <div
              className="absolute inset-y-0 right-0 w-72 max-w-[85vw] border-s border-border/60 bg-card p-3 shadow-soft"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-semibold">المحادثات</span>
                <button
                  onClick={() => setShowHistoryMobile(false)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ConversationList
                conversations={conversations}
                currentId={conversationId}
                onOpen={openConversation}
                onNew={startNewChat}
                onDelete={() => void loadConversationList()}
              />
            </div>
          </div>
        )}

        {/* ----- Main chat column ----- */}
        <section className="col-span-12 flex min-h-0 flex-col md:col-span-9">
          <div className="mb-3 flex items-center justify-between gap-2">
            <Button
              variant="outline"
              size="sm"
              className="md:hidden"
              onClick={() => setShowHistoryMobile(true)}
            >
              <MessageSquare className="h-4 w-4" />
            </Button>
            <div className="flex-1 text-center">
              <h1 className="text-lg font-bold sm:text-xl">مختبر الذكاء الاصطناعي</h1>
              <p className="hidden text-xs text-muted-foreground sm:block">
                اكتب أو ارفع ملفك واختر ما تريد فعله
              </p>
            </div>
            {!isEmpty && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void deleteFullConversation()}
                className="text-destructive hover:text-destructive hover:bg-destructive/10"
                title="حذف الدردشة كاملة"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
            {/* Spacer to keep the title centered on mobile. */}
            <div className="w-9 md:hidden" />
          </div>

          {/* Messages area: scrolls independently so the composer stays put. */}
          <div
            ref={scrollRef}
            className="min-h-0 flex-1 overflow-y-auto rounded-2xl border border-border/60 bg-card/30 p-3 sm:p-4"
          >
            {isEmpty ? (
              <EmptyState />
            ) : (
              <div className="mx-auto max-w-3xl space-y-4">
                {messages.map((m) => (
                  <MessageBubble
                    key={m.id}
                    message={m}
                    onSave={() => saveAsCard(m)}
                    onExport={() =>
                      void exportSummaryToPdf("ملخص StudentAI", m.content)
                    }
                    onDelete={() => void deleteMessage(m.id, m.dbId)}
                    saving={isSaving}
                  />
                ))}
                {isStreaming && (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    يكتب الذكاء الاصطناعي...
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Composer: pinned to the bottom of the chat column. */}
          <div className="mt-3 shrink-0 space-y-2">
            {/* Mode selector */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              {MODE_OPTIONS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setMode(id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                    mode === id
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border/60 bg-card/50 text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>

            {(attachment || isExtracting) && (
              <div className="flex items-center justify-between rounded-lg border border-primary/40 bg-primary/5 px-3 py-2 text-xs">
                <span className="flex items-center gap-2 text-foreground">
                  {isExtracting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                      جاري قراءة الملف...
                    </>
                  ) : (
                    <>
                      <FileIcon className="h-3.5 w-3.5 text-primary" />
                      {attachment?.name}
                    </>
                  )}
                </span>
                {attachment && !isExtracting && (
                  <button
                    onClick={() => setAttachment(null)}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}

            <div className="flex items-end gap-2 rounded-2xl border border-border/60 bg-card p-2 shadow-soft">
              <Button
                size="icon"
                variant="ghost"
                onClick={() => fileInputRef.current?.click()}
                disabled={isStreaming}
              >
                <Paperclip className="h-4 w-4" />
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,image/*"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFile(file);
                  e.target.value = "";
                }}
              />
              <Textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="اكتب محتوى هنا، او ارفق ملفا للتحليل..."
                rows={1}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void sendMessage();
                  }
                }}
                /* Cap the height so very long messages scroll inside the
                   composer instead of pushing the layout downward. */
                className="max-h-[180px] min-h-[44px] resize-none overflow-y-auto border-0 bg-transparent focus-visible:ring-0"
              />
              <Button
                size="icon"
                onClick={() => void sendMessage()}
                disabled={isStreaming || (!input.trim() && !attachment)}
              >
                {isStreaming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
            </div>
            <p className="text-center text-[11px] text-muted-foreground">
              اضغط Enter للارسال، Shift+Enter لسطر جديد. يدعم PDF و Word والصور.
            </p>
          </div>
        </section>
      </div>
    </AppLayout>
  );
}

/** Empty state shown when there are no messages yet. */
function EmptyState() {
  return (
    <div className="flex h-full flex-col items-center justify-center text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <Sparkles className="h-7 w-7" />
      </div>
      <h2 className="text-lg font-semibold">كيف يمكنني مساعدتك اليوم؟</h2>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        اكتب محتواك او ارفق ملفا، ثم اختر العملية المطلوبة من الخيارات اسفل.
      </p>
    </div>
  );
}

/** Single message bubble. Assistant bubbles render markdown. */
function MessageBubble({
  message,
  onSave,
  onExport,
  onDelete,
  saving,
}: {
  message: ChatMessage;
  onSave: () => void;
  onExport: () => void;
  onDelete: () => void;
  saving: boolean;
}) {
  const isUser = message.role === "user";
  return (
    <div className={cn("group flex", isUser ? "justify-start" : "justify-end")}>
      <div
        className={cn(
          "relative max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-soft",
          isUser ? "bg-primary text-primary-foreground" : "bg-card border border-border/60"
        )}
      >
        {/* Per-message delete control. Hidden until the bubble is hovered. */}
        <button
          onClick={onDelete}
          aria-label="حذف الرسالة"
          className={cn(
            "absolute -top-2 left-2 hidden h-6 w-6 items-center justify-center rounded-full border bg-background text-muted-foreground shadow-soft transition-colors hover:text-destructive group-hover:flex"
          )}
        >
          <Trash2 className="h-3 w-3" />
        </button>

        {isUser ? (
          <div className="space-y-2">
            {message.attachmentName && (
              <div className="flex items-center gap-2 rounded-lg bg-primary-foreground/15 px-2.5 py-1.5 text-xs">
                <FileIcon className="h-3.5 w-3.5" />
                <span className="truncate">{message.attachmentName}</span>
              </div>
            )}
            {message.content && (
              <p className="whitespace-pre-wrap">{message.content}</p>
            )}
          </div>
        ) : (
          <>
            <div className="markdown-body text-sm">
              {message.content ? (
                <ReactMarkdown>{message.content}</ReactMarkdown>
              ) : (
                <span className="text-muted-foreground">...</span>
              )}
            </div>
            {message.content && (
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border/60 pt-2">
                <Button size="sm" variant="ghost" className="h-7 gap-1.5 text-xs" onClick={onSave} disabled={saving}>
                  <Save className="h-3 w-3" /> حفظ كبطاقة
                </Button>
                <Button size="sm" variant="ghost" className="h-7 gap-1.5 text-xs" onClick={onExport}>
                  <Download className="h-3 w-3" /> تصدير PDF
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/**
 * Conversation history list. Extracted as its own component so it can be
 * rendered in both the desktop sidebar and the mobile drawer.
 */
function ConversationList({
  conversations,
  currentId,
  onOpen,
  onNew,
  onDelete,
}: {
  conversations: Conversation[];
  currentId: string;
  onOpen: (id: string) => void;
  onNew: () => void;
  onDelete: () => void;
}) {
  const { user } = useAuth();

  const deleteConversation = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) return;
    if (!window.confirm("هل تريد حذف هذه المحادثة؟")) return;
    try {
      const { error } = await supabase
        .from("chat_messages")
        .delete()
        .eq("conversation_id", id)
        .eq("user_id", user.id);
      if (error) {
        toast.error("تعذر حذف المحادثة");
        return;
      }
      toast.success("تم حذف المحادثة");
      onDelete();
    } catch (err) {
      console.error(err);
      toast.error("حدث خطأ أثناء الحذف");
    }
  };

  return (
    <div className="flex h-full flex-col rounded-2xl border border-border/60 bg-card/50 p-3">
      <Button
        variant="default"
        size="sm"
        className="mb-3 w-full justify-start gap-2"
        onClick={onNew}
      >
        <Plus className="h-4 w-4" />
        محادثة جديدة
      </Button>
      <ScrollArea className="flex-1 pr-2">
        <div className="space-y-1">
          {conversations.length === 0 && (
            <p className="px-2 py-6 text-center text-xs text-muted-foreground">
              سجل محادثاتك سيظهر هنا
            </p>
          )}
          {conversations.map((conv) => (
            <div
              key={conv.id}
              className={cn(
                "group flex w-full items-center gap-2 rounded-lg px-3 py-2 text-right text-sm transition-colors",
                conv.id === currentId
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:bg-secondary/60"
              )}
            >
              <button
                onClick={() => onOpen(conv.id)}
                className="flex flex-1 items-center gap-2 text-right"
              >
                <MessageSquare className="h-4 w-4 shrink-0" />
                <span className="truncate">{conv.title}</span>
              </button>
              <button
                onClick={(e) => void deleteConversation(conv.id, e)}
                className="hidden h-6 w-6 items-center justify-center rounded text-destructive/70 hover:text-destructive hover:bg-destructive/10 group-hover:flex"
                title="حذف المحادثة"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}