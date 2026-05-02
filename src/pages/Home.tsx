/**
 * Home page
 *
 * Marketing landing page for StudentAI. Combines a 3D hero scene with
 * scroll-revealed feature cards, a statistics strip, a workflow section
 * and a final call to action so the page feels rich both at the top
 * and as the visitor scrolls down.
 */

import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Sparkles,
  FileText,
  HelpCircle,
  Calendar,
  Library,
  Timer,
  Bot,
  CheckCircle2,
  Zap,
  Brain,
  Globe,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppLayout } from "@/components/layout/AppLayout";
import { useAuth } from "@/context/AuthContext";
import { HeroScene } from "@/components/three/HeroScene";
import { useRevealOnScroll } from "@/hooks/use-reveal-on-scroll";

/** Feature cards shown under the hero. */
const FEATURES = [
  {
    icon: FileText,
    title: "تلخيص فوري",
    description:
      "حول الفصول والملفات الطويلة الى نقاط واضحة ومنظمة في ثوان قليلة",
    color: "from-teal-500/20 to-cyan-500/10",
  },
  {
    icon: HelpCircle,
    title: "اختبارات ذكية",
    description: "اختبر فهمك بأسئلة متعددة الخيارات مولدة من المحتوى ذاته",
    color: "from-emerald-500/20 to-teal-500/10",
  },
  {
    icon: Bot,
    title: "مختبر الذكاء الاصطناعي",
    description: "محادثة ذكية ترفع فيها الملفات وتطلب الشرح والتلخيص والمراجعة",
    color: "from-cyan-500/20 to-blue-500/10",
  },
  {
    icon: Calendar,
    title: "المخطط الدراسي",
    description: "خطة دراسية ذكية موزعة على الايام حتى يوم الامتحان",
    color: "from-violet-500/20 to-fuchsia-500/10",
  },
  {
    icon: Library,
    title: "ارشيف البطاقات",
    description: "مكتبتك الشخصية لكل ما لخصته جاهزة للمراجعة في اي وقت",
    color: "from-amber-500/20 to-orange-500/10",
  },
  {
    icon: Timer,
    title: "مؤقت بومودورو",
    description: "ركز لمدة 25 دقيقة وادرس بدون مشتتات مع جلسات مدروسة",
    color: "from-rose-500/20 to-pink-500/10",
  },
];

/** Quick metrics strip below the hero. */
const STATS = [
  { value: "10x", label: "اسرع في المراجعة" },
  { value: "100%", label: "محتوى عربي" },
  { value: "AI", label: "مدعوم بأحدث النماذج" },
  { value: "24/7", label: "متاح في اي وقت" },
];

/** Three-step workflow. */
const STEPS = [
  {
    icon: FileText,
    title: "ارفع المحتوى",
    description: "ملف PDF او وورد او نص. اي مادة دراسية تريد فهمها.",
  },
  {
    icon: Brain,
    title: "دع الذكاء يعمل",
    description:
      "نلخص، نشرح، ونولد لك اسئلة اختبار من نفس المحتوى تلقائياً.",
  },
  {
    icon: CheckCircle2,
    title: "راجع وانطلق",
    description: "احفظ البطاقة في الارشيف، صدرها PDF، واختبر نفسك بثقة.",
  },
];

export default function Home() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const ctaTarget = user ? "/lab" : "/auth";

  // Wire up the IntersectionObserver-based reveal animations.
  useRevealOnScroll();

  return (
    <AppLayout>
      {/* ---------- Hero section with 3D scene ---------- */}
      <section className="relative min-h-[88vh] overflow-hidden bg-hero">
        {/* Background 3D canvas */}
        <HeroScene />

        {/* Decorative glows */}
        <div className="pointer-events-none absolute -top-40 right-1/4 h-96 w-96 rounded-full bg-primary/20 blur-[120px] animate-glow-pulse" />
        <div
          className="pointer-events-none absolute -bottom-32 left-1/4 h-96 w-96 rounded-full bg-cyan-500/15 blur-[120px] animate-glow-pulse"
          style={{ animationDelay: "1.5s" }}
        />

        <div className="container relative z-10 mx-auto px-4 py-24 md:py-32">
          <div className="mx-auto max-w-4xl text-center">
            <div className="mb-6 inline-flex animate-fade-in items-center gap-2 rounded-full border border-primary/30 bg-card/50 px-4 py-1.5 text-xs text-muted-foreground backdrop-blur">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              منصة ذكاء اصطناعي للطلاب
            </div>
            <h1
              className="animate-fade-up text-4xl font-extrabold leading-[1.15] tracking-tight md:text-7xl"
              style={{ animationDelay: "0.1s", opacity: 0 }}
            >
              أدوات ذكاء اصطناعي
              <br />
              <span className="text-gradient-primary">مخصصة</span>
              <br />
              للتفوق الدراسي
            </h1>
            <p
              className="mx-auto mt-6 max-w-2xl animate-fade-up text-base text-muted-foreground md:text-lg"
              style={{ animationDelay: "0.3s", opacity: 0 }}
            >
              لخّص المحتوى، ولّد اسئلة للمراجعة، وخطط لجدولك الدراسي
              <br />
              كل ذلك بمساعدة الذكاء الاصطناعي في ثوان.
            </p>

            <div
              className="mt-10 flex animate-fade-up flex-wrap items-center justify-center gap-3"
              style={{ animationDelay: "0.5s", opacity: 0 }}
            >
              <Button
                size="lg"
                className="group gap-2 shadow-glow transition-all hover:scale-105 hover:shadow-[0_15px_50px_-10px_hsl(var(--primary)/0.7)]"
                onClick={() => navigate(ctaTarget)}
              >
                ابدأ الان
                <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="border-border/60 backdrop-blur hover:border-primary/50"
                onClick={() =>
                  document
                    .getElementById("features")
                    ?.scrollIntoView({ behavior: "smooth" })
                }
              >
                استكشف الميزات
              </Button>
            </div>
          </div>
        </div>

        {/* Soft fade to next section */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-b from-transparent to-background" />
      </section>

      {/* ---------- Stats strip ---------- */}
      <section className="border-y border-border/40 bg-card/30 py-10 backdrop-blur">
        <div className="container mx-auto grid grid-cols-2 gap-6 px-4 md:grid-cols-4">
          {STATS.map((stat, i) => (
            <div
              key={stat.label}
              className="reveal text-center"
              style={{ transitionDelay: `${i * 80}ms` }}
            >
              <p className="text-3xl font-extrabold text-gradient-primary md:text-4xl">
                {stat.value}
              </p>
              <p className="mt-1 text-xs text-muted-foreground md:text-sm">
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Features grid ---------- */}
      <section id="features" className="container mx-auto px-4 py-24">
        <div className="reveal mx-auto mb-16 max-w-2xl text-center">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
            <Zap className="h-3 w-3" />
            ميزات قوية
          </div>
          <h2 className="text-3xl font-bold md:text-5xl">كل ما تحتاجه للدراسة</h2>
          <p className="mt-4 text-muted-foreground md:text-lg">
            ميزات متكاملة تساعدك من اول قراءة حتى يوم الامتحان
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, description, color }, i) => (
            <div
              key={title}
              className="reveal group hover-lift relative overflow-hidden rounded-3xl border border-border/60 bg-card p-8"
              style={{ transitionDelay: `${i * 90}ms` }}
            >
              {/* Color wash on hover */}
              <div
                className={`pointer-events-none absolute inset-0 bg-gradient-to-br opacity-0 transition-opacity duration-500 group-hover:opacity-100 ${color}`}
              />
              <div className="relative">
                <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary transition-all duration-500 group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground group-hover:shadow-glow">
                  <Icon className="h-7 w-7" />
                </div>
                <h3 className="mb-3 text-xl font-bold">{title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Workflow section ---------- */}
      <section className="relative overflow-hidden border-t border-border/40 bg-card/20 py-24">
        <div className="container mx-auto px-4">
          <div className="reveal mx-auto mb-16 max-w-2xl text-center">
            <h2 className="text-3xl font-bold md:text-5xl">كيف تعمل المنصة</h2>
            <p className="mt-4 text-muted-foreground md:text-lg">
              ثلاث خطوات بسيطة من المحتوى الخام الى مراجعة منظمة
            </p>
          </div>

          <div className="relative grid gap-8 md:grid-cols-3">
            {/* Connecting line behind the cards on desktop */}
            <div className="absolute inset-x-12 top-10 hidden h-px bg-gradient-to-l from-transparent via-primary/40 to-transparent md:block" />

            {STEPS.map(({ icon: Icon, title, description }, idx) => (
              <div
                key={title}
                className="reveal relative flex flex-col items-center text-center"
                style={{ transitionDelay: `${idx * 120}ms` }}
              >
                <div className="relative mb-5 flex h-20 w-20 items-center justify-center rounded-2xl border border-primary/30 bg-card shadow-glow">
                  <Icon className="h-9 w-9 text-primary" />
                  <span className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    {idx + 1}
                  </span>
                </div>
                <h3 className="mb-2 text-lg font-bold">{title}</h3>
                <p className="max-w-xs text-sm text-muted-foreground">
                  {description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Final CTA ---------- */}
      <section className="container mx-auto px-4 py-24">
        <div className="reveal relative overflow-hidden rounded-3xl border border-primary/30 bg-gradient-to-br from-card via-card to-primary/10 p-10 text-center md:p-16">
          {/* Decorative blob */}
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-primary/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 -left-20 h-64 w-64 rounded-full bg-cyan-500/10 blur-3xl" />

          <div className="relative">
            <Globe className="mx-auto mb-4 h-10 w-10 text-primary animate-float" />
            <h2 className="text-3xl font-bold md:text-4xl">
              جاهز ترفع مستواك الدراسي؟
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
              انضم الى الطلاب اللي اعتمدوا على الذكاء الاصطناعي لتنظيم
              دراستهم وتحقيق نتائج افضل.
            </p>
            <Button
              size="lg"
              className="mt-8 gap-2 shadow-glow"
              onClick={() => navigate(ctaTarget)}
            >
              ابدأ مجاناً الان
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/60 py-8">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          <Link to="/" className="hover:text-foreground">
            StudentAI
          </Link>
          {" — "}مدعوم بالذكاء الاصطناعي
        </div>
      </footer>
    </AppLayout>
  );
}