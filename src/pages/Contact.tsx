import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useForm } from "react-hook-form";
import emailjs from "emailjs-com";

const ContactPage = () => {
  const { register, handleSubmit, formState: { errors }, reset } = useForm();
  const [isSending, setIsSending] = useState(false);
  const [sendSuccess, setSendSuccess] = useState(false);
  const [sendError, setSendError] = useState(null);

  // Initialize emailjs with public key from environment variables
  useEffect(() => {
    const publicKey = import.meta.env.VITE_EMAILJS_PUBLIC_KEY;
    if (publicKey) {
      emailjs.init(publicKey);
    }
  }, []);

  const onSubmit = async (data: { email: string; problem: string }) => {
    setIsSending(true);
    setSendError(null);
    try {
      const serviceId = import.meta.env.VITE_EMAILJS_SERVICE_ID;
      const templateId = import.meta.env.VITE_EMAILJS_TEMPLATE_ID;

      if (!serviceId || !templateId) {
        throw new Error("EmailJS service ID or template ID is missing");
      }

      // Send email using EmailJS
      const result = await emailjs.send(serviceId, templateId, {
        user_email: data.email,
        user_problem: data.problem,
        // You can add more fields if needed in your EmailJS template
      });

      if (result.status === 200) {
        setSendSuccess(true);
        reset();
      } else {
        throw new Error(`Failed to send email: ${result.text}`);
      }
    } catch (error) {
      console.error("EmailJS error:", error);
      setSendError(error.message || "Failed to send message. Please try again later.");
    } finally {
      setIsSending(false);
    }
  };

  if (sendSuccess) {
    return (
      <div className="flex min-h-[calc(100vh-4.5rem)] items-center justify-center bg-background px-4 py-8 sm:px-6 lg:px-8">
        <Card className="w-full max-w-md space-y-6">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-bold">
              تم إرسال رسالتك بنجاح!
            </CardTitle>
            <CardDescription>
              سنتواصل معك قريبًا عبر البريد الإلكتروني.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <Button 
              variant="outline" 
              onClick={() => window.location.href = "/"}
              className="w-full"
            >
              العودة إلى الصفحة الرئيسية
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-4.5rem)] items-center justify-center bg-background px-4 py-8 sm:px-6 lg:px-8">
      <Card className="w-full max-w-md space-y-6">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold">
            اتصل بنا
          </CardTitle>
          <CardDescription>
            إذا واجهتك أي مشكلة أو لديك أي سؤال، يرجى ملء النموذج أدناه وسنتواصل معك في أقرب وقت ممكن.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...{ onSubmit: handleSubmit(onSubmit) }}>
            <FormField
              control={register}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>البريد الإلكتروني</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="email"
                      placeholder="example@domain.com"
                      required
                    />
                  </FormControl>
                  {errors.email && (
                    <FormMessage>
                      يرجى إدخال بريد إلكتروني صحيح
                    </FormMessage>
                  )}
                </FormItem>
              )}
            />
            <FormField
              control={register}
              name="problem"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>وصف المشكلة</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      placeholder="اذكر المشكلة التي واجهتها بالتفصيل..."
                      rows={5}
                      required
                    />
                  </FormControl>
                  {errors.problem && (
                    <FormMessage>
                      يرجى وصف المشكلة
                    </FormMessage>
                  )}
                </FormItem>
              )}
            />
            <Button 
              type="submit" 
              disabled={isSending} 
              className="w-full"
            >
              {isSending ? "جاري الإرسال..." : "إرسال الرسالة"}
            </Button>
            {sendError && (
              <div className="mt-2 p-3 bg-red-50 text-red-700 rounded">
                {sendError}
              </div>
            )}
          </Form>
        </CardContent>
      </Card>
    </div>
  );
};

export default ContactPage;