/**
 * Study page
 *
 * Distraction-free study view for a single saved card. The screen is
 * split into the summary column and an interactive quiz / pomodoro
 * column. Progress can be marked and persisted back to the card.
 */

import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Play,
  Pause,
  RotateCcw,
  Download,
  Save,
  Sparkles,
  Loader2,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Trophy,
  History,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { AppLayout } from "@/components/layout/AppLayout";
import { supabase } from "@/integrations/supabase/client";
import { exportSummaryToPdf } from "@/lib/pdf-export";
import { cn } from "@/lib/utils";

interface Card {
  id: string;
  title: string;
  subject: string | null;
  summary_content: string;
  questions: Array<{ question: string; answer: string }> | null;
  progress: number;
  /** Persisted history of every quiz attempt for this card. */
  quiz_attempts: QuizAttempt[];
}

/** Multiple-choice quiz question returned by the ai-quiz edge function. */
interface MCQ {
  question: string;
  options: string[];
  correct_index: number;
  explanation: string;
}

/** Stored summary of one completed quiz attempt. */
interface QuizAttempt {
  date: string;
  score: number;
  total: number;
}

/** Default focus length used by the Pomodoro timer (in seconds). */
const POMODORO_SECONDS = 25 * 60;

export default function Study() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [card, setCard] = useState<Card | null>(null);
  const [loading, setLoading] = useState(true);
  const [revealedIndex, setRevealedIndex] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);

  // MCQ quiz state
  const [quizCount, setQuizCount] = useState(5);
  const [quizLoading, setQuizLoading] = useState(false);
  const [quiz, setQuiz] = useState<MCQ[] | null>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);

  // Pomodoro state
  const [secondsLeft, setSecondsLeft] = useState(POMODORO_SECONDS);
  const [running, setRunning] = useState(false);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (!id) return;
    void loadCard(id);
  }, [id]);

  useEffect(() => {
    if (!running) {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
      return;
    }
    intervalRef.current = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setRunning(false);
          toast.success("انتهت جلسة التركيز، خذ استراحة");
          return POMODORO_SECONDS;
        }
        return s - 1;
      });
    }, 1000);
    return () => {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
    };
  }, [running]);

  const loadCard = async (cardId: string) => {
    setLoading(true);
    const { data, error } = await supabase
      .from("summaries")
      .select("id, title, subject, summary_content, questions, progress, quiz_attempts")
      .eq("id", cardId)
      .maybeSingle();

    if (error || !data) {
      toast.error("تعذر فتح البطاقة");
      navigate("/archive");
      return;
    }
    const questions = Array.isArray(data.questions)
      ? (data.questions as Array<{ question: string; answer: string }>)
      : [];
    const quizAttempts = Array.isArray(data.quiz_attempts)
      ? (data.quiz_attempts as unknown as QuizAttempt[])
      : [];
    setCard({ ...data, questions, quiz_attempts: quizAttempts });
    setProgress(data.progress);
    setLoading(false);
  };

  const updateProgress = async (next: number) => {
    if (!card) return;
    const clamped = Math.min(100, Math.max(0, next));
    setProgress(clamped);
    await supabase.from("summaries").update({ progress: clamped }).eq("id", card.id);
    toast.success("تم تحديث التقدم");
  };

  /** Generate a fresh MCQ quiz from the current summary content. */
  const generateQuiz = async () => {
    if (!card) return;
    setQuizLoading(true);
    setQuiz(null);
    setAnswers({});
    setSubmitted(false);
    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-quiz`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({
            text: card.summary_content,
            count: quizCount,
          }),
        }
      );
      if (response.status === 429) throw new Error("تم تجاوز الحد، حاول لاحقا");
      if (response.status === 402) throw new Error("نفد رصيد الذكاء الاصطناعي");
      if (!response.ok) throw new Error("فشل توليد الاختبار");
      const json = await response.json();
      if (!Array.isArray(json.questions) || json.questions.length === 0) {
        throw new Error("لم يتم استلام اسئلة");
      }
      setQuiz(json.questions);
      toast.success(`تم توليد ${json.questions.length} سؤال`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "حدث خطأ";
      toast.error(msg);
    } finally {
      setQuizLoading(false);
    }
  };

  /** Compute the score after submission. */
  const score =
    quiz && submitted
      ? quiz.reduce(
          (acc, q, i) => acc + (answers[i] === q.correct_index ? 1 : 0),
          0
        )
      : 0;

  /**
   * Persist the latest quiz score back to the card so the user can see
   * their progression over time. Called once when the user submits.
   */
  const saveQuizAttempt = async (correct: number, total: number) => {
    if (!card) return;
    const attempt: QuizAttempt = {
      date: new Date().toISOString(),
      score: correct,
      total,
    };
    const nextAttempts = [attempt, ...card.quiz_attempts].slice(0, 20);
    const { error } = await supabase
      .from("summaries")
      .update({ quiz_attempts: nextAttempts as unknown as never })
      .eq("id", card.id);
    if (error) {
      toast.error("تعذر حفظ النتيجة");
      return;
    }
    setCard({ ...card, quiz_attempts: nextAttempts });
    toast.success("تم حفظ النتيجة في السجل");
  };

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60).toString().padStart(2, "0");
    const sec = (s % 60).toString().padStart(2, "0");
    return `${m}:${sec}`;
  };

  if (loading) {
    return (
      <AppLayout>
        <p className="py-20 text-center text-muted-foreground">يتم التحميل...</p>
      </AppLayout>
    );
  }

  if (!card) return null;

  return (
    <AppLayout>
      <div className="container mx-auto max-w-6xl px-4 py-8">
        {/* Header */}
        <div className="mb-6 flex items-start justify-between gap-4">
          <Button variant="ghost" size="sm" onClick={() => navigate("/archive")}>
            <ArrowRight className="h-4 w-4" />
            <span className="ms-1">رجوع للأرشيف</span>
          </Button>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => exportSummaryToPdf(card.title, card.summary_content)}
              className="gap-1.5"
            >
              <Download className="h-3.5 w-3.5" />
              تصدير PDF
            </Button>
            <Button size="sm" onClick={() => updateProgress(100)} className="gap-1.5">
              <Save className="h-3.5 w-3.5" />
              تم الانتهاء
            </Button>
          </div>
        </div>

        <div className="mb-6">
          <h1 className="text-2xl font-bold">{card.title}</h1>
          {card.subject && <p className="text-sm text-muted-foreground">{card.subject}</p>}
          <div className="mt-3 flex items-center gap-3">
            <Progress value={progress} className="h-2 flex-1" />
            <span className="text-xs text-muted-foreground">{progress}%</span>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Summary column */}
          <div className="lg:col-span-2">
            <div className="rounded-2xl border border-border/60 bg-card p-6">
              <h2 className="mb-4 text-lg font-semibold">الملخص</h2>
              <div className="markdown-body text-sm">
                <ReactMarkdown>{card.summary_content}</ReactMarkdown>
              </div>
            </div>

            {/* ----- MCQ Quiz panel ----- */}
            <div className="mt-6 rounded-2xl border border-border/60 bg-card p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-lg font-semibold">
                    <Sparkles className="h-4 w-4 text-primary" />
                    اختبار من الملخص
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    اختر عدد الاسئلة ودع الذكاء الاصطناعي يولدها لك
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 rounded-lg border border-border/60 bg-background/40 p-1">
                    {[3, 5, 7, 10].map((n) => (
                      <button
                        key={n}
                        onClick={() => setQuizCount(n)}
                        disabled={quizLoading}
                        className={cn(
                          "rounded-md px-3 py-1 text-xs font-medium transition-colors",
                          quizCount === n
                            ? "bg-primary text-primary-foreground shadow-glow"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                  <Button
                    size="sm"
                    onClick={() => void generateQuiz()}
                    disabled={quizLoading}
                    className="gap-1.5"
                  >
                    {quizLoading ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        يولد الاسئلة...
                      </>
                    ) : quiz ? (
                      <>
                        <RefreshCw className="h-3.5 w-3.5" />
                        اختبار جديد
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" />
                        ولّد الاختبار
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {!quiz && !quizLoading && (
                <p className="rounded-lg border border-dashed border-border/60 py-10 text-center text-sm text-muted-foreground">
                  اضغط على "ولّد الاختبار" لانشاء اسئلة متعددة الخيارات
                </p>
              )}

              {quiz && (
                <div className="space-y-5">
                  {quiz.map((q, qi) => {
                    const selected = answers[qi];
                    return (
                      <div
                        key={qi}
                        className="rounded-xl border border-border/60 bg-background/40 p-4"
                      >
                        <p className="mb-3 font-medium">
                          <span className="me-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                            {qi + 1}
                          </span>
                          {q.question}
                        </p>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {q.options.map((opt, oi) => {
                            const isSelected = selected === oi;
                            const isCorrect = q.correct_index === oi;
                            const showState = submitted;
                            return (
                              <button
                                key={oi}
                                onClick={() => {
                                  if (submitted) return;
                                  setAnswers((prev) => ({ ...prev, [qi]: oi }));
                                }}
                                disabled={submitted}
                                className={cn(
                                  "flex items-center gap-2 rounded-lg border px-3 py-2 text-right text-sm transition-all",
                                  showState && isCorrect &&
                                    "border-emerald-500/60 bg-emerald-500/10 text-emerald-300",
                                  showState && isSelected && !isCorrect &&
                                    "border-destructive/60 bg-destructive/10 text-destructive",
                                  !showState && isSelected &&
                                    "border-primary bg-primary/10",
                                  !showState && !isSelected &&
                                    "border-border/60 hover:border-primary/40 hover:bg-secondary/40",
                                  showState && !isSelected && !isCorrect &&
                                    "border-border/40 opacity-60"
                                )}
                              >
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-current text-[10px] font-bold">
                                  {String.fromCharCode(0x0623 + oi)}
                                </span>
                                <span className="flex-1">{opt}</span>
                                {showState && isCorrect && (
                                  <CheckCircle2 className="h-4 w-4" />
                                )}
                                {showState && isSelected && !isCorrect && (
                                  <XCircle className="h-4 w-4" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                        {submitted && q.explanation && (
                          <p className="mt-3 rounded-lg bg-secondary/50 p-3 text-xs leading-relaxed text-muted-foreground">
                            <strong className="text-foreground">الشرح: </strong>
                            {q.explanation}
                          </p>
                        )}
                      </div>
                    );
                  })}

                  {!submitted ? (
                    <Button
                      className="w-full gap-2"
                      disabled={Object.keys(answers).length !== quiz.length}
                      onClick={() => {
                        setSubmitted(true);
                        const correct = quiz.reduce(
                          (acc, q, i) =>
                            acc + (answers[i] === q.correct_index ? 1 : 0),
                          0
                        );
                        const pct = Math.round((correct / quiz.length) * 100);
                        void updateProgress(Math.max(progress, pct));
                        void saveQuizAttempt(correct, quiz.length);
                      }}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      تصحيح الاختبار
                    </Button>
                  ) : (
                    <div className="rounded-xl border border-primary/40 bg-primary/5 p-4 text-center">
                      <p className="text-sm text-muted-foreground">نتيجتك</p>
                      <p className="my-1 text-3xl font-extrabold text-gradient-primary">
                        {score} / {quiz.length}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {Math.round((score / quiz.length) * 100)}% صحيحة
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* ----- Quiz history ----- */}
            {card.quiz_attempts.length > 0 && (
              <div className="mt-6 rounded-2xl border border-border/60 bg-card p-6">
                <div className="mb-4 flex items-center gap-2">
                  <History className="h-4 w-4 text-primary" />
                  <h2 className="text-lg font-semibold">سجل الاختبارات</h2>
                </div>
                <ul className="space-y-2">
                  {card.quiz_attempts.map((attempt, idx) => {
                    const pct = Math.round(
                      (attempt.score / attempt.total) * 100
                    );
                    const tone =
                      pct >= 80
                        ? "text-emerald-400"
                        : pct >= 50
                        ? "text-amber-400"
                        : "text-destructive";
                    return (
                      <li
                        key={idx}
                        className="flex items-center justify-between rounded-lg border border-border/40 bg-background/40 px-3 py-2 text-sm"
                      >
                        <span className="flex items-center gap-2 text-muted-foreground">
                          <Trophy className={cn("h-4 w-4", tone)} />
                          {new Date(attempt.date).toLocaleString("ar")}
                        </span>
                        <span className={cn("font-semibold", tone)}>
                          {attempt.score} / {attempt.total} ({pct}%)
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          {/* Side column: pomodoro + quiz */}
          <div className="space-y-6">
            <div className="rounded-2xl border border-border/60 bg-card p-6 text-center">
              <h3 className="mb-2 text-sm font-semibold text-muted-foreground">جلسة تركيز</h3>
              <p className="my-3 font-mono text-4xl font-bold text-primary">{formatTime(secondsLeft)}</p>
              <div className="flex justify-center gap-2">
                <Button size="sm" onClick={() => setRunning((r) => !r)}>
                  {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  <span className="ms-1.5">{running ? "ايقاف" : "ابدأ"}</span>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setRunning(false);
                    setSecondsLeft(POMODORO_SECONDS);
                  }}
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="rounded-2xl border border-border/60 bg-card p-6">
              <h3 className="mb-3 text-sm font-semibold text-muted-foreground">اختبر نفسك</h3>
              {(!card.questions || card.questions.length === 0) ? (
                <p className="text-xs text-muted-foreground">
                  لا توجد اسئلة محفوظة لهذه البطاقة بعد.
                </p>
              ) : (
                <ScrollArea className="h-72 pr-2">
                  <ol className="space-y-3 text-sm">
                    {card.questions.map((q, idx) => (
                      <li key={idx} className="rounded-lg border border-border/60 p-3">
                        <p className="font-medium">{idx + 1}. {q.question}</p>
                        {revealedIndex === idx ? (
                          <p className="mt-2 text-muted-foreground">{q.answer}</p>
                        ) : (
                          <button
                            onClick={() => setRevealedIndex(idx)}
                            className="mt-2 text-xs text-primary hover:underline"
                          >
                            اظهار الاجابة
                          </button>
                        )}
                      </li>
                    ))}
                  </ol>
                </ScrollArea>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}