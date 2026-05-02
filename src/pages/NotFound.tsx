import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="container mx-auto flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <h1 className="text-5xl font-extrabold">404</h1>
      <p className="mt-4 text-lg text-muted-foreground">الصفحة غير موجودة</p>
      <Button asChild className="mt-8">
        <Link to="/">العودة الى الصفحة الرئيسية</Link>
      </Button>
    </div>
  );
}
