/**
 * Application root
 *
 * Wraps the routing tree with the React Query, tooltip and authentication
 * providers, and registers every public and protected route.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HashRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/context/AuthContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import Home from "./pages/Home";
import AuthPage from "./pages/auth/Auth";
import Lab from "./pages/Lab";
import Archive from "./pages/Archive";
import Study from "./pages/Study";
import Planner from "./pages/Planner";
import Faq from "./pages/Faq";
import NotFound from "./pages/NotFound";
import Contact from "./pages/Contact";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <HashRouter>
           <AuthProvider>
             <Routes>
               {/* Public routes */}
               <Route path="/" element={<Home />} />
               <Route path="/auth" element={<AuthPage />} />
               <Route path="/faq" element={<Faq />} />
               <Route path="/contact" element={<Contact />} />

               {/* Protected routes */}
               <Route
                 path="/lab"
                 element={
                   <ProtectedRoute>
                     <Lab />
                   </ProtectedRoute>
                 }
               />
               <Route
                 path="/archive"
                 element={
                   <ProtectedRoute>
                     <Archive />
                   </ProtectedRoute>
                 }
               />
               <Route
                 path="/study/:id"
                 element={
                   <ProtectedRoute>
                     <Study />
                   </ProtectedRoute>
                 }
               />
               <Route
                 path="/planner"
                 element={
                   <ProtectedRoute>
                     <Planner />
                   </ProtectedRoute>
                 }
               />

               {/* Catch-all */}
               <Route path="*" element={<NotFound />} />
             </Routes>
           </AuthProvider>
        </HashRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
