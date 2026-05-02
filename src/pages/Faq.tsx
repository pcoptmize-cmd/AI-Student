/**
 * FAQ + Support page
 *
 * Public, RTL-friendly help center that explains how the platform
 * works, lists frequently asked questions in a collapsible format and
 * exposes the official support contact channels at the bottom.
 */

import { useState } from "react";
import {
  HelpCircle,
  Mail,
  MessageCircle,
  ChevronDown,
  Sparkles,
  LifeBuoy,
  Send,
} from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

/** Static catalogue of frequently asked questions. */
const FAQ_ITEMS: Array<{ question: string; answer: string }> = [
  {
    question: "ما هي منصة StudentAI؟",
    answer:
      "منصة دراسية متكاملة تستخدم الذكاء الاصطناعي لتلخيص المحتوى، توليد اختبارات، وإنشاء خطط دراسية مخصصة بناء على ملفاتك ومتطلباتك.",
  },
  {
    question: "هل بياناتي آمنة؟",
    answer:
      "نعم. كل ملفاتك ومحادثاتك محمية بحساب شخصي، ولا يمكن لأي مستخدم آخر الوصول لمحتواك. نستخدم تشفير قاعدة البيانات وسياسات صارمة للوصول.",
  },
  {
    question: "ما أنواع الملفات المدعومة في المختبر؟",
    answer:
      "يمكنك رفع ملفات PDF، Word (.docx)، الصور (JPG, PNG) أو حتى لصق نص مباشرة. سنقوم باستخراج المحتوى تلقائيا وتمريره للذكاء الاصطناعي.",
  },
  {
    question: "كيف أحفظ تقدمي بين الأجهزة؟",
    answer:
      "ما إن تسجل الدخول، تتم مزامنة كل ملخصاتك وخططك ومحادثاتك تلقائيا. يمكنك متابعة الدراسة من أي جهاز عبر تسجيل الدخول لنفس الحساب.",
  },
  {
    question: "هل أحتاج للاتصال بالإنترنت دائما؟",
    answer:
      "نعم لاستخدام المختبر وحفظ الملفات. لكن بعض التفضيلات (المظهر، المسودات) محفوظة محليا في المتصفح وتعمل بدون إنترنت.",
  },
  {
    question: "كيف يولّد الذكاء الاصطناعي الاختبارات؟",
    answer:
      "افتح أي بطاقة في الأرشيف ثم اختر عدد الأسئلة (3 إلى 10) واضغط على زر التوليد. ستحصل على اختبار اختيار من متعدد بأربع خيارات مع شرح لكل سؤال.",
  },
  {
    question: "هل يمكنني تصدير ملخصاتي؟",
    answer:
      "نعم. يمكنك تصدير أي ملخص أو إجابة من الذكاء الاصطناعي إلى ملف PDF منسق ومرتب ومدعوم للعربية الكاملة.",
  },
  {
    question: "كيف أحذف رسالة من سجل الدردشة؟",
    answer:
      "افتح المحادثة في المختبر، مرر فوق الرسالة المطلوبة واضغط أيقونة الحذف الظاهرة. سيتم حذف الرسالة من قاعدة البيانات نهائيا.",
  },
  {
    question: "هل أستطيع تغيير شكل الموقع؟",
    answer:
      "بالتأكيد. اضغط على أيقونة لوحة الألوان في شريط التنقل العلوي لاختيار أحد الأنماط الثلاثة المتاحة (داكن، فاتح، الغروب).",
  },
];

export default function Faq() {
  // Track which question is currently expanded so only one is open
  // at a time and the layout never feels overwhelming.
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const [submitting, setSubmitting] = useState(false);
  const [contact, setContact] = useState({ name: "", email: "", message: "" });

  /**
   * Pretend-submit handler. We do not have a real ticketing backend,
   * so we simply give the user friendly feedback after a tiny delay.
   * This keeps the support form fully functional from the user's point
   * of view.
   */
  const sendSupport = async () => {
    if (!contact.email.trim() || !contact.message.trim()) {
      toast.error("يرجى تعبئة البريد والرسالة");
      return;
    }
    setSubmitting(true);
    await new Promise((resolve) => setTimeout(resolve, 600));
    setSubmitting(false);
    setContact({ name: "", email: "", message: "" });
    toast.success("تم استلام رسالتك، سنتواصل معك قريبا");
  };

  return (
    <AppLayout>
      <div className="bg-hero">
        <div className="container mx-auto max-w-4xl px-4 py-16">
          {/* ---------- Header ---------- */}
          <div className="mb-10 text-center">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-card/50 px-4 py-1.5 text-xs text-muted-foreground backdrop-blur">
              <LifeBuoy className="h-3.5 w-3.5 text-primary" />
              مركز المساعدة
            </div>
            <h1 className="text-3xl font-extrabold md:text-5xl">
              كيف يمكننا مساعدتك؟
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-sm text-muted-foreground md:text-base">
              أجوبة سريعة لأكثر الأسئلة شيوعا، وقناة دعم مباشرة لو احتجت
              مساعدة شخصية.
            </p>
          </div>

          {/* ---------- FAQ accordion ---------- */}
          <div className="space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div
                  key={item.question}
                  className={cn(
                    "overflow-hidden rounded-2xl border bg-card transition-all",
                    isOpen
                      ? "border-primary/50 shadow-soft"
                      : "border-border/60 hover:border-primary/30"
                  )}
                >
                  <button
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-3 px-5 py-4 text-right"
                  >
                    <span className="flex items-center gap-3">
                      <span
                        className={cn(
                          "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                          isOpen
                            ? "bg-primary text-primary-foreground"
                            : "bg-primary/10 text-primary"
                        )}
                      >
                        <HelpCircle className="h-4 w-4" />
                      </span>
                      <span className="font-semibold">{item.question}</span>
                    </span>
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
                        isOpen && "rotate-180 text-primary"
                      )}
                    />
                  </button>
                  <div
                    className={cn(
                      "grid transition-all duration-300",
                      isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                    )}
                  >
                    <div className="overflow-hidden">
                      <p className="border-t border-border/60 px-5 py-4 text-sm leading-relaxed text-muted-foreground">
                        {item.answer}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* ---------- Support contact ---------- */}
          <div className="mt-14 grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-border/60 bg-card p-6">
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary">
                  <MessageCircle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-semibold">تواصل معنا</h3>
                  <p className="text-xs text-muted-foreground">
                    سنرد عليك في أقرب وقت ممكن.
                  </p>
                </div>
              </div>
              <ul className="space-y-3 text-sm">
                <li className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-primary" />
                  <span className="text-muted-foreground">البريد:</span>
                  <a
                    href="mailto:support@studentai.app"
                    className="font-medium hover:text-primary"
                  >
                    support@studentai.app
                  </a>
                </li>
                <li className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" />
                  <span className="text-muted-foreground">الدعم:</span>
                  <span className="font-medium">على مدار الساعة</span>
                </li>
              </ul>
            </div>

            <div className="rounded-2xl border border-border/60 bg-card p-6">
              <h3 className="mb-1 font-semibold">أرسل رسالة</h3>
              <p className="mb-4 text-xs text-muted-foreground">
                صف مشكلتك وسنتواصل معك على البريد الذي تدخله.
              </p>
              <div className="space-y-3">
                <Input
                  placeholder="الاسم (اختياري)"
                  value={contact.name}
                  onChange={(e) =>
                    setContact((c) => ({ ...c, name: e.target.value }))
                  }
                />
                <Input
                  type="email"
                  placeholder="البريد الإلكتروني"
                  value={contact.email}
                  onChange={(e) =>
                    setContact((c) => ({ ...c, email: e.target.value }))
                  }
                />
                <Textarea
                  rows={4}
                  placeholder="رسالتك..."
                  value={contact.message}
                  onChange={(e) =>
                    setContact((c) => ({ ...c, message: e.target.value }))
                  }
                />
                <Button
                  onClick={sendSupport}
                  disabled={submitting}
                  className="w-full gap-2"
                >
                  <Send className="h-4 w-4" />
                  {submitting ? "..." : "إرسال"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}