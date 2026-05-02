/**
 * Archive page
 *
 * Personal library of every saved study card. Cards are searchable by
 * title or subject. Each card opens the dedicated Study page.
 */

import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search, FileText, BookOpen, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { AppLayout } from "@/components/layout/AppLayout";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/integrations/supabase/client";

interface Card {
  id: string;
  title: string;
  subject: string | null;
  progress: number;
  created_at: string;
}

export default function Archive() {
  const { user } = useAuth();
  const [cards, setCards] = useState<Card[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    void loadCards();
  }, [user]);

  const loadCards = async () => {
    if (!user) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("summaries")
      .select("id, title, subject, progress, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    if (error) toast.error("تعذر تحميل البطاقات");
    setCards(data ?? []);
    setLoading(false);
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("summaries").delete().eq("id", id);
    if (error) {
      toast.error("تعذر الحذف");
      return;
    }
    setCards((prev) => prev.filter((c) => c.id !== id));
    toast.success("تم حذف البطاقة");
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return cards;
    return cards.filter(
      (c) => c.title.toLowerCase().includes(q) || (c.subject ?? "").toLowerCase().includes(q)
    );
  }, [cards, query]);

  return (
    <AppLayout>
      <div className="container mx-auto max-w-6xl px-4 py-10">
        <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold">أرشيف البطاقات</h1>
            <p className="text-sm text-muted-foreground">
              مكتبتك الشخصية لكل ما لخصته جاهز للمراجعة
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث في البطاقات..."
              className="pr-9"
            />
          </div>
        </div>

        {loading ? (
          <p className="py-20 text-center text-muted-foreground">يتم التحميل...</p>
        ) : filtered.length === 0 ? (
          <EmptyArchive />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((card) => (
              <div
                key={card.id}
                className="group relative flex flex-col rounded-2xl border border-border/60 bg-card p-5 transition-all hover:border-primary/40 hover:shadow-soft"
              >
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <FileText className="h-5 w-5" />
                  </div>
                  <button
                    onClick={() => handleDelete(card.id)}
                    className="text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100"
                    aria-label="حذف"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <Link to={`/study/${card.id}`} className="flex-1">
                  <h3 className="line-clamp-2 font-semibold">{card.title}</h3>
                  {card.subject && (
                    <p className="mt-1 text-xs text-muted-foreground">{card.subject}</p>
                  )}
                </Link>
                <div className="mt-4 space-y-1.5">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>التقدم</span>
                    <span>{card.progress}%</span>
                  </div>
                  <Progress value={card.progress} className="h-1.5" />
                </div>
                <p className="mt-3 text-[11px] text-muted-foreground">
                  {new Date(card.created_at).toLocaleDateString("ar")}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

function EmptyArchive() {
  return (
    <div className="rounded-2xl border border-dashed border-border/60 py-16 text-center">
      <BookOpen className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
      <h3 className="text-lg font-semibold">لا توجد بطاقات بعد</h3>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
        افتح المختبر، لخص اول محتوى لك واحفظه ليظهر هنا.
      </p>
      <Button asChild className="mt-4">
        <Link to="/lab">الذهاب الى المختبر</Link>
      </Button>
    </div>
  );
}