import { useState, useEffect } from 'react';
import { toast } from 'sonner@2.0.3';
import { projectId } from '../utils/supabase/info';
import { Card } from './ui/card';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { MessageSquare, Star, Lightbulb, TrendingUp } from 'lucide-react';
import forestBackground from "figma:asset/361db553b72e5497a6985188e2d8f54574bc3e69.png";

const API_BASE = `https://${projectId}.supabase.co/functions/v1/make-server-75d54f75`;

interface FeedbackPageProps {
  session: any;
}

export function FeedbackPage({ session }: FeedbackPageProps) {
  const [applications, setApplications] = useState<any[]>([]);
  const [selectedApp, setSelectedApp] = useState('');
  const [feedback, setFeedback] = useState('');
  const [rating, setRating] = useState('3');
  const [recommendations, setRecommendations] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadApplications();
  }, []);

  const loadApplications = async () => {
    try {
      const token = session.access_token;
      const response = await fetch(`${API_BASE}/applications`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      const interviewApps = Array.isArray(data) 
        ? data.filter((app: any) => app.status === 'interview' || app.status === 'rejected' || app.status === 'offer')
        : [];
      setApplications(interviewApps);
    } catch (error) {
      console.error('Applications load error:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedApp || !feedback) {
      toast.error('Please select an application and provide feedback');
      return;
    }

    setLoading(true);
    try {
      const token = session.access_token;
      const response = await fetch(`${API_BASE}/interview-feedback`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          applicationId: selectedApp,
          feedback,
          rating: parseInt(rating)
        })
      });

      const data = await response.json();

      if (data.error) {
        toast.error(data.error);
        return;
      }

      setRecommendations(data.recommendations || []);
      toast.success('Feedback submitted! AI recommendations generated.');
    } catch (error) {
      console.error('Feedback submission error:', error);
      toast.error('Failed to submit feedback');
    } finally {
      setLoading(false);
    }
  };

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
        <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="page-title mb-2">Interview Feedback</h1>
          <p className="page-subtitle">Get AI-powered improvement suggestions</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left Column - Feedback Form */}
          <div className="space-y-6">
            <Card className="p-6 border-2 border-border">
              <div className="flex items-center gap-2 mb-6">
                <MessageSquare className="size-5 text-accent" />
                <h3 className="text-foreground">Submit Feedback</h3>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-muted-foreground mb-2">Select Interview</label>
                  <Select value={selectedApp} onValueChange={setSelectedApp}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose an application" />
                    </SelectTrigger>
                    <SelectContent>
                      {applications.length === 0 ? (
                        <div className="px-2 py-6 text-center text-muted-foreground">
                          <p className="mb-2">No interview applications found</p>
                          <p className="text-muted-foreground">Update application status to "Interview", "Offer", or "Rejected"</p>
                        </div>
                      ) : (
                        applications.map((app) => (
                          <SelectItem key={app.id} value={app.id}>
                            {app.company} - {app.title} ({app.status})
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                  {applications.length === 0 && (
                    <p className="text-muted-foreground mt-2">
                      Only applications with "Interview", "Offer", or "Rejected" status appear here
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-muted-foreground mb-2">How did it go?</label>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setRating(num.toString())}
                        className={`flex-1 p-3 rounded-lg border-2 transition-all ${
                          rating === num.toString()
                            ? 'border-accent bg-accent/10'
                            : 'border-border hover:border-muted-foreground'
                        }`}
                      >
                        <Star className={`size-6 mx-auto ${
                          rating === num.toString() ? 'fill-accent text-accent' : 'text-muted-foreground'
                        }`} />
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-muted-foreground mb-2">
                    Interview Experience & Notes
                  </label>
                  <Textarea
                    placeholder="Share your experience... What went well? What could be improved? Any challenging questions?"
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    rows={10}
                    required
                  />
                </div>

                <Button type="submit" disabled={loading} className="w-full hover:shadow-[0_0_20px_rgba(0,212,255,0.3)]">
                  <Lightbulb className="size-4 mr-2" />
                  {loading ? 'Analyzing...' : 'Get AI Recommendations'}
                </Button>
              </form>
            </Card>
          </div>

          {/* Right Column - Recommendations */}
          <div className="space-y-6">
            <Card className="p-6 border-2 border-border">
              <div className="flex items-center gap-2 mb-6">
                <TrendingUp className="size-5 text-secondary" />
                <h3 className="text-foreground">AI Recommendations</h3>
              </div>

              {recommendations.length === 0 ? (
                <div className="text-center py-12">
                  <Lightbulb className="size-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">Submit feedback to receive personalized recommendations</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {recommendations.map((rec, idx) => (
                    <div
                      key={idx}
                      className="p-4 bg-accent/10 rounded-lg border-2 border-accent glow-cyan"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 bg-accent rounded-full flex items-center justify-center flex-shrink-0">
                          <span className="text-white">{idx + 1}</span>
                        </div>
                        <p className="text-foreground flex-1">{rec}</p>
                      </div>
                    </div>
                  ))}

                  <div className="pt-4 border-t border-border">
                    <h4 className="text-foreground mb-3">Recommended Resources</h4>
                    <div className="space-y-2">
                      <a
                        href="https://www.coursera.org/specializations/communication-skills"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block p-3 bg-white rounded-lg border border-border hover:border-accent transition-colors"
                      >
                        <p className="text-accent hover:underline">
                          Communication Skills Specialization - Coursera
                        </p>
                      </a>
                      <a
                        href="https://www.youtube.com/results?search_query=behavioral+interview+STAR+method"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block p-3 bg-white rounded-lg border border-border hover:border-accent transition-colors"
                      >
                        <p className="text-accent hover:underline">
                          STAR Method Interview Guides - YouTube
                        </p>
                      </a>
                      <a
                        href="https://www.coursera.org/learn/system-design-interview"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block p-3 bg-white rounded-lg border border-border hover:border-accent transition-colors"
                      >
                        <p className="text-accent hover:underline">
                          System Design Interview Guide - Coursera
                        </p>
                      </a>
                    </div>
                  </div>
                </div>
              )}
            </Card>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
}