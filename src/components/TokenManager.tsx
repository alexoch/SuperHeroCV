import { useState, useEffect } from 'react';
import { toast } from 'sonner@2.0.3';
import { projectId } from '../utils/supabase/info';
import { Card } from './ui/card';
import { Button } from './ui/button';
import { Sparkles, Zap, Crown, Coins, Check, RefreshCw } from 'lucide-react';
import forestBackground from "figma:asset/361db553b72e5497a6985188e2d8f54574bc3e69.png";

const API_BASE = `https://${projectId}.supabase.co/functions/v1/make-server-75d54f75`;

interface TokenManagerProps {
  session: any;
}

export function TokenManager({ session }: TokenManagerProps) {
  const [tokenBalance, setTokenBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState(false);

  useEffect(() => {
    loadProfile();
    checkPaymentStatus();
  }, []);

  const loadProfile = async () => {
    try {
      const token = session.access_token;
      const response = await fetch(`${API_BASE}/profile`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      setTokenBalance(data.tokens || 0);
    } catch (error) {
      console.error('Profile load error:', error);
    } finally {
      setLoading(false);
    }
  };

  const checkPaymentStatus = async () => {
    // Check URL for payment success or cancellation
    const urlParams = new URLSearchParams(window.location.search);
    const paymentStatus = urlParams.get('payment');
    const sessionId = urlParams.get('session_id');

    if (paymentStatus === 'success' && sessionId) {
      console.log('Payment success detected, verifying session:', sessionId);
      // Verify the payment and credit tokens
      try {
        const token = session.access_token;
        const response = await fetch(`${API_BASE}/verify-payment`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ sessionId })
        });

        console.log('Verify payment response status:', response.status);
        const data = await response.json();
        console.log('Verify payment data:', data);

        if (data.success) {
          toast.success(data.message || 'Tokens added successfully!');
          setTokenBalance(data.newBalance);
          // Reload profile to ensure we have the latest balance
          await loadProfile();
        } else {
          console.error('Payment verification failed:', data);
          toast.error(data.error || 'Payment verification failed');
        }
      } catch (error) {
        console.error('Payment verification error:', error);
        toast.error('Failed to verify payment');
      }

      // Clean up URL
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (paymentStatus === 'cancelled') {
      toast.info('Payment cancelled');
      // Clean up URL
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  };

  const handlePurchase = async (amount: number, tokens: number) => {
    if (purchasing) return;

    try {
      setPurchasing(true);
      const token = session.access_token;
      
      console.log('Creating checkout session for:', { amount, tokens });
      
      // Create Stripe checkout session
      const response = await fetch(`${API_BASE}/create-checkout-session`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ amount, tokens })
      });

      console.log('Checkout session response status:', response.status);
      
      const data = await response.json();
      console.log('Checkout session data:', data);

      if (data.error) {
        console.error('Checkout error:', data.error);
        toast.error(data.error);
        setPurchasing(false);
        return;
      }

      if (data.url) {
        console.log('Redirecting to Stripe checkout:', data.url);
        toast.loading('Redirecting to Stripe checkout...');
        // Redirect to Stripe Checkout - use window.top to break out of iframe
        if (window.top) {
          window.top.location.href = data.url;
        } else {
          window.location.href = data.url;
        }
      } else {
        console.error('No checkout URL received:', data);
        toast.error('Failed to create checkout session');
        setPurchasing(false);
      }
    } catch (error) {
      console.error('Purchase error:', error);
      toast.error('Failed to initiate purchase');
      setPurchasing(false);
    }
  };

  const tokenPackages = [
    {
      name: 'Starter',
      amount: 5,
      tokens: 50,
      icon: Sparkles,
      color: 'blue',
      popular: false
    },
    {
      name: 'Professional',
      amount: 10,
      tokens: 120,
      icon: Zap,
      color: 'indigo',
      popular: true,
      savings: '20% bonus'
    },
    {
      name: 'Premium',
      amount: 20,
      tokens: 300,
      icon: Crown,
      color: 'purple',
      popular: false,
      savings: '50% bonus'
    }
  ];

  if (loading) {
    return (
      <div className="relative min-h-screen">
        {/* Background Image */}
        <div 
          className="fixed inset-0 opacity-35 pointer-events-none z-0"
          style={{
            backgroundImage: `url(${forestBackground})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat'
          }}
        />
        <div className="p-8 relative z-10">
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-card rounded w-1/4"></div>
            <div className="grid grid-cols-3 gap-6">
              <div className="h-64 bg-card rounded"></div>
              <div className="h-64 bg-card rounded"></div>
              <div className="h-64 bg-card rounded"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen">
      {/* Background Image */}
      <div 
        className="fixed inset-0 opacity-35 pointer-events-none z-0"
        style={{
          backgroundImage: `url(${forestBackground})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat'
        }}
      />
      <div className="p-8 fade-in relative z-10">
        <div className="max-w-6xl mx-auto">
        <div className="text-center mb-12 p-8 rounded-2xl" style={{backgroundColor: 'rgba(10, 14, 39, 0.85)', backdropFilter: 'blur(8px)'}}>
          <div className="inline-block mb-8">
            <h1 className="text-primary mb-2 text-4xl font-bold" style={{textShadow: '0 2px 10px rgba(0, 0, 0, 0.9), 0 0 25px rgba(255, 215, 0, 0.5)'}}>Token Management</h1>
            <p className="text-secondary text-lg font-semibold" style={{textShadow: '0 1px 8px rgba(0, 0, 0, 0.9), 0 0 20px rgba(0, 212, 255, 0.4)'}}>Manage your token balance and purchase more</p>
          </div>

          <div className="inline-flex items-center gap-4 px-10 py-6 rounded-3xl border-2 border-primary glow-gold shadow-[0_0_30px_rgba(255,215,0,0.2)] hover:shadow-[0_0_40px_rgba(255,215,0,0.3)] transition-all duration-300" style={{backgroundColor: 'rgba(255, 215, 0, 0.15)'}}>
            <div className="relative">
              <div className="absolute inset-0 bg-primary/30 rounded-2xl blur-xl animate-pulse"></div>
              <Coins className="size-12 text-primary relative animate-bounce" style={{animationDuration: '2s'}} />
            </div>
            <div className="text-left">
              <p className="text-muted-foreground text-sm font-semibold tracking-wide">CURRENT BALANCE</p>
              <div className="flex items-baseline gap-2">
                <p className="text-primary font-bold text-4xl">{tokenBalance}</p>
                <p className="text-muted-foreground font-semibold">Tokens</p>
              </div>
              {tokenBalance < 5 && (
                <p className="text-destructive text-xs mt-1 font-semibold">⚠️ Low balance - purchase more to continue</p>
              )}
            </div>
          </div>
          
          <Button 
            variant="outline" 
            size="sm"
            onClick={loadProfile}
            className="gap-2 mt-4"
          >
            <RefreshCw className="size-4" />
            Refresh Balance
          </Button>
        </div>

        {/* Token Usage Info */}
        <Card className="p-8 mb-8 border-2 border-accent hover:shadow-[0_0_25px_rgba(107,154,255,0.2)] transition-all" style={{backgroundColor: 'rgba(10, 14, 39, 0.8)', backdropFilter: 'blur(8px)'}}>
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-accent rounded-lg flex items-center justify-center">
              <Sparkles className="size-6 text-background" />
            </div>
            <h3 className="text-foreground text-2xl font-bold">Token Costs</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="flex items-center gap-4 p-5 bg-secondary/10 rounded-xl border-l-4 border-secondary hover:bg-secondary/15 transition-all">
              <div className="w-14 h-14 bg-gradient-to-br from-secondary to-secondary/80 rounded-lg flex items-center justify-center text-background font-bold text-2xl shadow-[0_0_15px_rgba(0,212,255,0.2)]">
                5
              </div>
              <div className="flex-1">
                <p className="text-foreground font-bold text-base">Cover Letter</p>
                <p className="text-muted-foreground text-sm">AI generation</p>
              </div>
            </div>
            <div className="flex items-center gap-4 p-5 bg-primary/10 rounded-xl border-l-4 border-primary hover:bg-primary/15 transition-all">
              <div className="w-14 h-14 bg-gradient-to-br from-primary to-primary/80 rounded-lg flex items-center justify-center text-primary-foreground font-bold text-2xl shadow-[0_0_15px_rgba(255,215,0,0.2)]">
                0
              </div>
              <div className="flex-1">
                <p className="text-foreground font-bold text-base">Skill Analysis</p>
                <p className="text-secondary text-sm font-semibold">🎁 Free</p>
              </div>
            </div>
            <div className="flex items-center gap-4 p-5 bg-accent/10 rounded-xl border-l-4 border-accent hover:bg-accent/15 transition-all">
              <div className="w-14 h-14 bg-gradient-to-br from-accent to-accent/80 rounded-lg flex items-center justify-center text-accent-foreground font-bold text-2xl shadow-[0_0_15px_rgba(107,154,255,0.2)]">
                0
              </div>
              <div className="flex-1">
                <p className="text-foreground font-bold text-base">Resume Upload</p>
                <p className="text-secondary text-sm font-semibold">🎁 Free</p>
              </div>
            </div>
          </div>
        </Card>

        {/* Pricing Packages */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {tokenPackages.map((pkg) => {
            const Icon = pkg.icon;
            const isPopular = pkg.popular;

            return (
              <Card
                key={pkg.name}
                className={`relative p-6 border-2 transition-all duration-300 hover:translate-y-[-4px] ${
                  isPopular
                    ? 'border-primary glow-gold shadow-[0_0_30px_rgba(255,215,0,0.3)] scale-105 hover:shadow-[0_0_40px_rgba(255,215,0,0.5)]'
                    : 'border-border hover:border-secondary hover:shadow-[0_0_20px_rgba(0,212,255,0.3)]'
                }`}
                style={isPopular ? {background: 'linear-gradient(135deg, rgba(10, 14, 39, 0.9), rgba(42, 42, 94, 0.85))'} : {background: 'linear-gradient(135deg, rgba(10, 14, 39, 0.85), rgba(26, 26, 62, 0.8))'}}
              >
                {isPopular && (
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1 text-primary-foreground rounded-full text-sm font-bold animate-pulse" style={{background: 'linear-gradient(to right, #ffd700, #00d4ff)'}}>
                    ⭐ Most Popular
                  </div>
                )}

                <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-4 mx-auto transition-all ${
                  isPopular
                    ? 'glow-intense animate-bounce'
                    : 'group-hover:glow-intense'
                }`}
                style={{background: isPopular ? 'linear-gradient(to bottom right, #00d4ff, #6b9aff)' : 'linear-gradient(to bottom right, rgba(0, 212, 255, 0.5), rgba(107, 154, 255, 0.5))'}}>
                  <Icon className="size-8 text-background" />
                </div>

                <h3 className="text-foreground text-center mb-2 text-xl font-bold">{pkg.name}</h3>

                <div className="text-center mb-6">
                  <span className="text-primary text-4xl font-bold">${pkg.amount}</span>
                  <p className="text-muted-foreground mt-1">{pkg.tokens} tokens</p>
                  {pkg.savings && (
                    <p className="text-secondary mt-2 font-semibold text-sm">{pkg.savings}</p>
                  )}
                </div>

                <ul className="space-y-3 mb-6">
                  <li className="flex items-center gap-2 text-foreground text-sm">
                    <Check className="size-4 text-secondary flex-shrink-0" />
                    <span>{Math.floor(pkg.tokens / 5)} cover letters</span>
                  </li>
                  <li className="flex items-center gap-2 text-foreground text-sm">
                    <Check className="size-4 text-secondary flex-shrink-0" />
                    <span>Unlimited skill analysis</span>
                  </li>
                  <li className="flex items-center gap-2 text-foreground text-sm">
                    <Check className="size-4 text-secondary flex-shrink-0" />
                    <span>Resume storage</span>
                  </li>
                </ul>

                <Button
                  onClick={() => handlePurchase(pkg.amount, pkg.tokens)}
                  className="w-full font-semibold"
                  variant={isPopular ? 'default' : 'outline'}
                  disabled={purchasing}
                >
                  {purchasing ? 'Processing...' : 'Purchase'}
                </Button>
              </Card>
            );
          })}
        </div>

        {/* Stripe Notice */}
        <Card className="p-6 border-2 border-secondary" style={{backgroundColor: 'rgba(10, 14, 39, 0.85)', backdropFilter: 'blur(8px)'}}>
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 bg-secondary rounded-lg flex items-center justify-center flex-shrink-0 glow-cyan">
              <Sparkles className="size-6 text-background" />
            </div>
            <div>
              <h3 className="text-foreground mb-2 font-semibold text-lg">Secure Payment Processing</h3>
              <p className="text-muted-foreground leading-relaxed">
                Payments are securely processed by Stripe. You'll be redirected to Stripe's checkout page
                to complete your purchase. Tokens are automatically added to your account after successful payment.
                This is a sandbox environment using Stripe test mode.
              </p>
            </div>
          </div>
        </Card>
        </div>
      </div>
    </div>
  );
}