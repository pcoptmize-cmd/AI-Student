/**
 * Planner page
 *
 * Lets the student describe an upcoming exam in plain Arabic. The AI
 * builds a day-by-day study plan that is persisted to study_plans and
 * displayed as a friendly visual timeline. The redesigned layout uses
 * a sticky generator panel on top of an animated timeline so the user
 * always has clear next steps and a sense of progress.
 */

import { useEffect, useState, type FormEvent } from "react";
import {
  Sparkles,
  Calendar as CalendarIcon,
  Loader2,
  Trash2,
  CheckCircle2,
  Circle,
  ListChecks,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AppLayout } from "@/components/layout/AppLayout";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

interface PlanDay {
  date: string;
  title: string;
  tasks: string[];
}

interface StudyPlan {
  id: string;
  title: string;
  prompt: string | null;
  plan_data: PlanDay[];
  created_at: string;
}

/** Pre-filled examples that help the user kick-start a useful plan. */
const PROMPT_EXAMPLES: string[] = [
  "عندي امتحان رياضيات بعد 5 أيام، أحتاج خطة مراجعة شاملة لكل الفصول.",
  "أمتحان أحياء الفصل الأول بعد أسبوع، 6 فصول وعندي ساعتين يوميا.",
  "أحضر لشهادة TOEFL بعد 3 أسابيع، أركز على الاستماع والكتابة.",
];

export default function Planner() {
  const { user } = useAuth();
  const [prompt, setPrompt] = useState("");
  const [plans, setPlans] = useState<StudyPlan[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) return;
    void loadPlans();
  }, [user]);

  const loadPlans = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("study_plans")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    if (data) {
      setPlans(
        data.map((p) => ({
          ...p,
          plan_data: Array.isArray(p.plan_data) ? (p.plan_data as unknown as PlanDay[]) : [],
        }))
      );
    }
  };

  /**
   * Calls the AI chat function in plan mode and asks for a JSON-friendly
   * day-by-day breakdown. The response is parsed loosely from any code
   * block the model returns.
   */
  const generatePlan = async (event: FormEvent) => {
    event.preventDefault();
    if (!prompt.trim() || !user) return;
    setLoading(true);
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
            mode: "plan",
            messages: [
              {
                role: "user",
                content:
                  `${prompt}\n\n` +
                  `اعطني خطة مفصلة ومرتبة بصيغة JSON فقط داخل كتلة كود json. ` +
                  `لكل يوم اكتب هدفا واضحا في حقل title، وقائمة مهام محددة وقابلة للقياس في tasks. ` +
                  `الصيغة: [{"date":"YYYY-MM-DD","title":"عنوان اليوم","tasks":["مهمة 1","مهمة 2"]}]. ` +
                  `لا تكتب أي شرح خارج كتلة الكود.`,
              },
            ],
          }),
        }
      );
      if (!response.ok || !response.body) throw new Error("فشل الاتصال");

      // Aggregate the streamed response.
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let raw = "";
      let buffer = "";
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
            if (delta) raw += delta;
          } catch {
            buffer = line + "\n" + buffer;
            break;
          }
        }
      }

      // Extract the JSON payload from the markdown code block.
      const match = raw.match(/```json\s*([\s\S]*?)```/i) ?? raw.match(/(\[[\s\S]*\])/);
      let days: PlanDay[] = [];
      if (match) {
        try {
          days = JSON.parse(match[1]);
        } catch {
          days = [];
        }
      }

      const title = prompt.slice(0, 60);
      const planRow = {
        user_id: user.id,
        title,
        prompt,
        plan_data: (days.length > 0
          ? days
          : [{ date: "", title: "خطة", tasks: [raw] }]) as unknown as never,
      };
      const { data, error } = await supabase
        .from("study_plans")
        .insert(planRow)
        .select()
        .single();
      if (error) throw error;

      setPlans((prev) => [
        {
          ...data,
          plan_data: Array.isArray(data.plan_data) ? (data.plan_data as unknown as PlanDay[]) : [],
        },
        ...prev,
      ]);
      setPrompt("");
      toast.success("تم انشاء الخطة");
    } catch (err) {
      console.error(err);
      toast.error("تعذر انشاء الخطة");
    } finally {
      setLoading(false);
    }
  };

  const deletePlan = async (id: string) => {
    await supabase.from("study_plans").delete().eq("id", id);
    setPlans((prev) => prev.filter((p) => p.id !== id));
  };

  return (
    <AppLayout>
      <div className="bg-hero">
        <div className="container mx-auto max-w-5xl px-4 py-10 sm:py-14">
          {/* ---------- Header ---------- */}
          <div className="mb-8 text-center">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-card/50 px-4 py-1.5 text-xs text-muted-foreground backdrop-blur">
              <CalendarIcon className="h-3.5 w-3.5 text-primary" />
              المخطط الدراسي الذكي
            </div>
            <h1 className="text-3xl font-extrabold md:text-4xl">
              خطة مراجعة مصممة <span className="text-gradient-primary">خصيصا لك</span>
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-sm text-muted-foreground">
              اكتب بطريقتك ما الذي ستذاكره وكم وقتا لديك. سنحوّله لخطة يومية واضحة.
            </p>
          </div>

          {/* ---------- Prompt panel ---------- */}
          <form
            onSubmit={generatePlan}
            className="mb-10 rounded-2xl border border-border/60 bg-card/80 p-5 shadow-soft backdrop-blur"
          >
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
              <Wand2 className="h-4 w-4 text-primary" />
              صف أهدافك الدراسية
            </div>
            <Textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="مثال: عندي امتحان حاسوب بعد 7 أيام، 4 فصول وعندي ساعتين كل مساء..."
              rows={4}
              className="bg-background/60"
            />
            <div className="mt-3 flex flex-wrap gap-2">
              {PROMPT_EXAMPLES.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => setPrompt(example)}
                  className="rounded-full border border-border/60 bg-background/40 px-3 py-1 text-[11px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                >
                  {example.length > 60 ? example.slice(0, 60) + "..." : example}
                </button>
              ))}
            </div>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[11px] text-muted-foreground">
                نصيحة: كلما كان وصفك أوضح، كانت الخطة أدق.
              </p>
              <Button
                type="submit"
                disabled={loading || !prompt.trim()}
                className="gap-2 shadow-glow"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                توليد الخطة
              </Button>
            </div>
          </form>

          {/* ---------- Plans timeline ---------- */}
          {plans.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border/60 py-20 text-center">
              <CalendarIcon className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
              <h3 className="text-lg font-semibold">لا توجد خطط بعد</h3>
              <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
                ابدأ بتوليد خطتك الأولى وستظهر هنا كجدول زمني تفاعلي.
              </p>
            </div>
          ) : (
            <div className="space-y-8">
              {plans.map((plan) => (
                <PlanCard
                  key={plan.id}
                  plan={plan}
                  onDelete={() => void deletePlan(plan.id)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}

/**
 * Single plan card. Renders the day-by-day breakdown as an animated
 * vertical timeline with completion checkboxes stored locally.
 */
function PlanCard({
  plan,
  onDelete,
}: {
  plan: StudyPlan;
  onDelete: () => void;
}) {
  // Locally remember which tasks the user marked as done. We persist
  // the state in localStorage so it survives reloads without needing a
  // schema change. The key is per-plan.
  const storageKey = `studentai.plan.${plan.id}.done`;
  const [done, setDone] = useState<Record<string, boolean>>(() => {
    if (typeof window === "undefined") return {};
    try {
      return JSON.parse(window.localStorage.getItem(storageKey) || "{}");
    } catch {
      return {};
    }
  });

  const toggleTask = (key: string) => {
    setDone((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  // Compute completion percentage so we can display a friendly progress bar.
  const totalTasks = plan.plan_data.reduce(
    (acc, day) => acc + (day.tasks?.length ?? 0),
    0
  );
  const doneCount = Object.values(done).filter(Boolean).length;
  const pct = totalTasks > 0 ? Math.round((doneCount / totalTasks) * 100) : 0;

  return (
    <div className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-soft">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/60 bg-gradient-to-l from-primary/10 to-transparent p-5">
        <div>
          <h3 className="text-lg font-bold">{plan.title}</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {new Date(plan.created_at).toLocaleDateString("ar")} · {plan.plan_data.length}{" "}
            يوم · {totalTasks} مهمة
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden text-right sm:block">
            <p className="text-xs text-muted-foreground">الإنجاز</p>
            <p className="text-sm font-bold text-primary">{pct}%</p>
          </div>
          <button
            onClick={onDelete}
            className="text-muted-foreground hover:text-destructive"
            aria-label="حذف الخطة"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 w-full bg-secondary/50">
        <div
          className="h-full bg-gradient-primary transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Timeline */}
      <ol className="relative space-y-4 p-5 sm:p-6">
        {/* Vertical line */}
        <span className="absolute bottom-6 right-9 top-6 w-px bg-border" aria-hidden />
        {plan.plan_data.map((day, idx) => (
          <li key={idx} className="relative flex gap-4 pe-2">
            {/* Day index bubble */}
            <div className="z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground shadow-glow">
              {idx + 1}
            </div>
            <div className="flex-1 rounded-xl border border-border/60 bg-background/40 p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                {day.title && <p className="font-semibold">{day.title}</p>}
                {day.date && (
                  <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] text-muted-foreground">
                    {day.date}
                  </span>
                )}
              </div>
              {day.tasks && day.tasks.length > 0 && (
                <ul className="space-y-1.5 text-sm">
                  {day.tasks.map((task, i) => {
                    const key = `${idx}:${i}`;
                    const isDone = !!done[key];
                    return (
                      <li key={i}>
                        <button
                          onClick={() => toggleTask(key)}
                          className={cn(
                            "flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-right transition-colors hover:bg-secondary/40",
                            isDone && "opacity-60"
                          )}
                        >
                          {isDone ? (
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                          ) : (
                            <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                          )}
                          <span className={cn(isDone && "line-through")}>
                            {task}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              {(!day.tasks || day.tasks.length === 0) && (
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  <ListChecks className="h-3.5 w-3.5" />
                  لا توجد مهام لهذا اليوم.
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}