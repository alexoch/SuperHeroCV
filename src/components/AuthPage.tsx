import { useState } from "react";
import { toast } from "sonner@2.0.3";
import { Sword, Sparkles } from "lucide-react";
import { supabase } from "../utils/supabase/client";
import {
  publicAnonKey,
  projectId,
} from "../utils/supabase/info";
import { Card } from "./ui/card";
import { Input } from "./ui/input";
import { Button } from "./ui/button";

const API_BASE = `https://${projectId}.supabase.co/functions/v1/make-server-75d54f75`;

interface AuthPageProps {
  onAuthSuccess: (session: any) => void;
}

export function AuthPage({ onAuthSuccess }: AuthPageProps) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (isSignUp) {
        // Sign up via server
        console.log("Starting signup for:", email);
        const response = await fetch(`${API_BASE}/signup`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${publicAnonKey}`,
          },
          body: JSON.stringify({ email, password, name }),
        });

        const data = await response.json();
        console.log("Signup response:", data);

        if (!response.ok || data.error) {
          const errorMessage = data.error || "Signup failed";

          // If user already exists, switch to sign-in mode
          if (
            errorMessage.includes("already exists") ||
            response.status === 409
          ) {
            toast.error(
              "This email is already registered. Please sign in instead.",
            );
            setIsSignUp(false);
            setLoading(false);
            return;
          }

          toast.error(errorMessage);
          setLoading(false);
          return;
        }

        toast.success(
          "Account created successfully! Logging you in...",
        );

        // Sign in after signup
        console.log("Attempting sign in after signup...");
        const { data: signInData, error: signInError } =
          await supabase.auth.signInWithPassword({
            email,
            password,
          });

        if (signInError) {
          console.error(
            "Sign in error after signup:",
            signInError,
          );
          toast.error(
            "Account created but login failed. Please try logging in manually.",
          );
          setLoading(false);
          setIsSignUp(false);
          return;
        }

        console.log("Sign in successful:", signInData);
        toast.success(
          "🎉 Account created! You received 100 free tokens!",
        );
        onAuthSuccess(signInData.session);
      } else {
        // Sign in
        console.log("Attempting sign in for:", email);
        const { data, error } =
          await supabase.auth.signInWithPassword({
            email,
            password,
          });

        if (error) {
          console.error("Sign in error:", error);
          throw error;
        }

        console.log("Sign in successful");
        toast.success("Welcome back!");
        onAuthSuccess(data.session);
      }
    } catch (error: any) {
      console.error("Auth error:", error);
      const errorMessage =
        error.message || "Authentication failed";

      if (errorMessage.includes("Invalid login credentials")) {
        toast.error(
          "Invalid email or password. Please check your credentials and try again.",
        );
      } else {
        toast.error(errorMessage);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative" style={{ zIndex: 1 }}>
      <div className="max-w-md w-full">
        {/* Logo & Header */}
        <div className="text-center mb-8 fade-in">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-primary to-secondary rounded-2xl mb-4 shadow-[0_0_30px_rgba(255,215,0,0.5)] hover:shadow-[0_0_40px_rgba(0,212,255,0.6)] transition-all">
            <Sword className="size-8 text-primary-foreground" />
          </div>
          <h1 className="cosmic-text-gradient mb-2 text-3xl font-bold">SuperHeroCV</h1>
          <p className="text-foreground/80">
            AI-Powered Resume & Cover Letter Platform
          </p>
        </div>

        {/* Auth Card */}
        <Card className="p-8 fade-in">
          <form onSubmit={handleSubmit} className="space-y-4">
            {isSignUp && (
              <div>
                <label className="block text-secondary mb-2 font-semibold">
                  Name
                </label>
                <Input
                  type="text"
                  placeholder="John Doe"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            )}

            <div>
              <label className="block text-secondary mb-2 font-semibold">
                Email
              </label>
              <Input
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="block text-secondary mb-2 font-semibold">
                Password
              </label>
              <Input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={loading}
            >
              {loading
                ? "Loading..."
                : isSignUp
                  ? "Sign Up"
                  : "Sign In"}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => setIsSignUp(!isSignUp)}
              className="text-secondary hover:text-accent underline-offset-4 hover:underline transition-colors"
            >
              {isSignUp
                ? "Already have an account? Sign in"
                : "Don't have an account? Sign up"}
            </button>
          </div>


          {isSignUp && (
            <div className="mt-6 p-4 bg-secondary/10 rounded-lg border-2 border-secondary shadow-[0_0_15px_rgba(0,212,255,0.2)]">
              <div className="flex items-center gap-2 text-secondary">
                <Sparkles className="size-5" />
                <span>Get 100 free tokens on signup!</span>
              </div>
            </div>
          )}
        </Card>

        <p className="text-center text-foreground/60 mt-6">
          Streamline your job search with AI assistance
        </p>
      </div>
    </div>
  );
}