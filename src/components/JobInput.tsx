import { useState } from "react";
import { Page } from "../App";
import { projectId } from "../utils/supabase/info";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "./ui/tabs";
import {
  Sparkles,
  LinkIcon,
  CheckCircle2,
  FolderOpen,
} from "lucide-react";
import { toast } from "sonner@2.0.3";

const API_BASE = `https://${projectId}.supabase.co/functions/v1/make-server-75d54f75`;

interface JobInputProps {
  session: any;
  onNavigate: (page: Page) => void;
}

export function JobInput({
  session,
  onNavigate,
}: JobInputProps) {
  const [company, setCompany] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [extractedJob, setExtractedJob] = useState<any>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const token = session.access_token;
      const response = await fetch(`${API_BASE}/parse-job`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          company,
          title,
          description,
          url,
        }),
      });

      const data = await response.json();

      if (data.error) {
        toast.error(data.error);
        return;
      }

      setExtractedJob(data.job);
      toast.success("Job posting saved successfully!", {
        description: "View it in the Job Postings page",
        action: {
          label: "View All Jobs",
          onClick: () => onNavigate("job-postings"),
        },
      });
    } catch (error) {
      console.error("Job parsing error:", error);
      toast.error("Failed to parse job posting");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setCompany("");
    setTitle("");
    setDescription("");
    setUrl("");
    setExtractedJob(null);
  };

  return (
    <div className="p-8">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-gray-900 mb-2">
            Add Job Posting
          </h1>
          <p className="text-gray-600">
            Input job details to analyze requirements and match
            skills
          </p>
        </div>

        <Card className="p-6 mb-6">
          <Tabs defaultValue="paste">
            <TabsList className="mb-6">
              <TabsTrigger value="paste">
                Paste Job Description
              </TabsTrigger>
              <TabsTrigger value="url">
                Enter Job URL
              </TabsTrigger>
            </TabsList>

            <TabsContent value="paste">
              <form
                onSubmit={handleSubmit}
                className="space-y-4"
              >
                <div>
                  <label className="block text-gray-700 mb-2">
                    Company Name
                  </label>
                  <Input
                    placeholder="e.g., Google"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <label className="block text-gray-700 mb-2">
                    Job Title
                  </label>
                  <Input
                    placeholder="e.g., Senior Frontend Developer"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <label className="block text-gray-700 mb-2">
                    Job Description
                  </label>
                  <Textarea
                    placeholder="Paste the full job description here..."
                    value={description}
                    onChange={(e) =>
                      setDescription(e.target.value)
                    }
                    rows={12}
                    required
                  />
                </div>

                <div className="flex gap-3">
                  <Button type="submit" disabled={loading}>
                    <Sparkles className="size-4 mr-2" />
                    {loading
                      ? "Saving..."
                      : "Save & Analyze Job"}
                  </Button>
                  {extractedJob && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleReset}
                    >
                      Add Another
                    </Button>
                  )}
                </div>
              </form>
            </TabsContent>

            <TabsContent value="url">
              <form
                onSubmit={handleSubmit}
                className="space-y-4"
              >
                <div>
                  <label className="block text-gray-700 mb-2">
                    Job URL
                  </label>
                  <div className="flex gap-2">
                    <Input
                      type="url"
                      placeholder="https://linkedin.com/jobs/..."
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                      required
                    />
                    <Button type="submit" disabled={loading}>
                      <LinkIcon className="size-4 mr-2" />
                      Fetch
                    </Button>
                  </div>
                  <p className="text-gray-500 mt-2">
                    Supports LinkedIn, Indeed, and other job
                    boards
                  </p>
                </div>

                {url && (
                  <>
                    <div>
                      <label className="block text-gray-700 mb-2">
                        Company Name
                      </label>
                      <Input
                        placeholder="Auto-filled from URL"
                        value={company}
                        onChange={(e) =>
                          setCompany(e.target.value)
                        }
                      />
                    </div>

                    <div>
                      <label className="block text-gray-700 mb-2">
                        Job Title
                      </label>
                      <Input
                        placeholder="Auto-filled from URL"
                        value={title}
                        onChange={(e) =>
                          setTitle(e.target.value)
                        }
                      />
                    </div>
                  </>
                )}
              </form>
            </TabsContent>
          </Tabs>
        </Card>

        {extractedJob && (
          <Card className="p-6 border-green-200 bg-green-50/50">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                <CheckCircle2 className="size-5 text-green-600" />
              </div>
              <div>
                <h3 className="text-gray-900">
                  Job Posting Saved!
                </h3>
                <p className="text-gray-600">
                  Successfully saved and analyzed job
                  requirements
                </p>
              </div>
            </div>

            <div className="space-y-4 pt-4 border-t border-gray-200">
              <div>
                <p className="text-gray-600 mb-2">Company</p>
                <p className="text-gray-900">
                  {extractedJob.company}
                </p>
              </div>

              <div>
                <p className="text-gray-600 mb-2">Position</p>
                <p className="text-gray-900">
                  {extractedJob.title}
                </p>
              </div>

              <div>
                <p className="text-gray-600 mb-2">
                  Required Skills
                </p>
                <div className="flex flex-wrap gap-2">
                  {extractedJob.requiredSkills?.map(
                    (skill: string, idx: number) => (
                      <span
                        key={idx}
                        className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full border border-blue-200"
                      >
                        {skill}
                      </span>
                    ),
                  )}
                </div>
              </div>

              <div className="pt-4 flex flex-wrap gap-3">
                <Button
                  onClick={() => onNavigate("job-postings")}
                >
                  <FolderOpen className="size-4 mr-2" />
                  View All Jobs
                </Button>
                <Button
                  variant="outline"
                  onClick={() => onNavigate("skill-analysis")}
                >
                  Analyze Skill Match
                </Button>
                <Button
                  variant="outline"
                  onClick={() => onNavigate("cover-letter")}
                >
                  Generate Cover Letter
                </Button>
              </div>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}