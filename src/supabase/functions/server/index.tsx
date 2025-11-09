import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import { createClient } from "npm:@supabase/supabase-js@2";
import { Buffer } from "node:buffer";
import * as kv from "./kv_store.tsx";

const app = new Hono();

// Configure CORS to allow requests from the frontend
app.use(
  "*",
  cors({
    origin: "*",
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
    credentials: true,
  }),
);
app.use("*", logger(console.log));

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

// Initialize storage bucket
const bucketName = "make-75d54f75-resumes";
const initBucket = async () => {
  const { data: buckets } =
    await supabase.storage.listBuckets();
  const bucketExists = buckets?.some(
    (bucket) => bucket.name === bucketName,
  );
  if (!bucketExists) {
    await supabase.storage.createBucket(bucketName, {
      public: false,
    });
    console.log("Created storage bucket:", bucketName);
  }
};
initBucket();

// Helper to verify user authorization
async function verifyUser(request: Request) {
  const authHeader = request.headers.get("Authorization");

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    console.error(
      "Missing or invalid authorization header:",
      authHeader,
    );
    throw new Error("Missing authorization header");
  }

  const accessToken = authHeader.split(" ")[1];

  if (!accessToken || accessToken === "undefined") {
    console.error("Invalid access token:", accessToken);
    throw new Error("Invalid access token");
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser(accessToken);

  if (error) {
    console.error("Auth verification error:", error);
    throw new Error("Authentication failed");
  }

  if (!user?.id) {
    console.error("No user ID found in token");
    throw new Error("Unauthorized");
  }

  return user.id;
}

// Signup route - creates user with initial tokens
app.post("/make-server-75d54f75/signup", async (c) => {
  try {
    const { email, password, name } = await c.req.json();

    console.log("Signup request received for:", email);

    const { data, error } =
      await supabase.auth.admin.createUser({
        email,
        password,
        user_metadata: { name },
        // Automatically confirm the user's email since an email server hasn't been configured
        email_confirm: true,
      });

    if (error) {
      console.error(
        "Supabase auth.admin.createUser error:",
        error,
      );

      // Handle duplicate email error
      if (
        error.message.includes("already been registered") ||
        error.code === "email_exists"
      ) {
        return c.json(
          {
            error:
              "An account with this email already exists. Please sign in instead.",
          },
          409,
        );
      }

      throw error;
    }

    if (!data?.user?.id) {
      console.error("No user ID returned from createUser");
      throw new Error(
        "User creation failed - no user ID returned",
      );
    }

    console.log("User created successfully:", data.user.id);

    // Initialize user profile with 100 free tokens
    await kv.set(`user:${data.user.id}`, {
      id: data.user.id,
      email,
      name,
      tokens: 100,
      createdAt: Date.now(),
    });

    console.log("User profile initialized with 100 tokens");

    return c.json({ success: true, user: data.user });
  } catch (error) {
    console.error("Signup error:", error);
    return c.json(
      {
        error:
          error instanceof Error
            ? error.message
            : String(error),
      },
      400,
    );
  }
});

// Get user profile and token balance
app.get("/make-server-75d54f75/profile", async (c) => {
  try {
    const userId = await verifyUser(c.req.raw);
    const profile = await kv.get(`user:${userId}`);
    return c.json(profile || { tokens: 0 });
  } catch (error) {
    console.log("Profile fetch error:", error);
    return c.json({ error: String(error) }, 401);
  }
});

// Upload resume
app.post("/make-server-75d54f75/upload-resume", async (c) => {
  try {
    const userId = await verifyUser(c.req.raw);
    const formData = await c.req.formData();
    const file = formData.get("file") as File;
    const fileName = formData.get("fileName") as string;

    if (!file) {
      return c.json({ error: "No file provided" }, 400);
    }

    const resumeId = crypto.randomUUID();
    const filePath = `${userId}/${resumeId}`;

    // Upload to Supabase Storage
    const fileBuffer = await file.arrayBuffer();
    const { error: uploadError } = await supabase.storage
      .from(bucketName)
      .upload(filePath, fileBuffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) throw uploadError;

    // Use OpenAI to parse resume
    const openaiKey = Deno.env.get("OPENAI_API_KEY");
    if (!openaiKey) {
      throw new Error("OpenAI API key not configured");
    }

    console.log("Parsing resume with OpenAI...");
    console.log("File type:", file.type);

    let openaiResponse;

    try {
      if (file.type === "application/pdf") {
        // For PDF files, use pdf-parse library to extract text
        console.log("Processing PDF with pdf-parse library...");
        
        // Import pdf-parse
        const pdfParse = (await import("npm:pdf-parse@1.1.1")).default;
        
        // Parse PDF to extract text
        const pdfData = await pdfParse(Buffer.from(fileBuffer));
        const resumeText = pdfData.text;
        
        console.log("Extracted text from PDF, length:", resumeText.length);
        console.log("PDF pages:", pdfData.numpages);

        if (!resumeText || resumeText.length < 50) {
          throw new Error(
            "Insufficient text extracted from PDF file. The PDF might be image-based or corrupted."
          );
        }

        // Use text completion API instead of vision API for PDFs
        openaiResponse = await fetch(
          "https://api.openai.com/v1/chat/completions",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${openaiKey}`,
            },
            body: JSON.stringify({
              model: "gpt-4o-mini",
              messages: [
                {
                  role: "system",
                  content:
                    "You are an expert resume parser. Extract ALL information comprehensively from resume text. Be thorough and precise.",
                },
                {
                  role: "user",
                  content: `Parse this resume and extract ALL information into a JSON object.

CRITICAL REQUIREMENTS:

1. PERSONAL INFO:
   - name: Extract EXACT full name from the top of resume
   - email: Extract complete email address
   - phone: Extract phone number

2. SKILLS (MOST IMPORTANT - Extract EVERYTHING):
   - Programming languages: Python, JavaScript, Java, C++, etc.
   - Frameworks/Libraries: React, Angular, Vue, Django, Flask, Spring, etc.
   - Technologies: Docker, Kubernetes, AWS, Azure, Git, etc.
   - Databases: MySQL, PostgreSQL, MongoDB, Redis, etc.
   - Tools: VS Code, IntelliJ, Postman, Jira, etc.
   - Soft skills: Leadership, Communication, Teamwork, etc.
   - ANY other skill mentioned anywhere in the resume
   - Include skills from experience descriptions, projects, certifications

3. EXPERIENCE:
   - Extract ALL work experience entries with title, company, duration, description

4. EDUCATION:
   - Extract ALL education entries with degree, school, year

JSON structure:
{
  "name": "full name",
  "email": "email",
  "phone": "phone number",
  "skills": ["skill1", "skill2", "skill3", ...],
  "experience": [{"title": "", "company": "", "duration": "", "description": ""}],
  "education": [{"degree": "", "school": "", "year": ""}]
}

Resume Text:
${resumeText.substring(0, 8000)}

Return ONLY the JSON object.`,
                },
              ],
              temperature: 0.2,
              response_format: { type: "json_object" },
            }),
          }
        );
      } else if (
        file.type ===
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      ) {
        // For DOCX files - extract text from XML
        console.log("Processing DOCX file...");

        const decoder = new TextDecoder("utf-8", {
          fatal: false,
        });
        const rawText = decoder.decode(fileBuffer);

        // DOCX text is in word/document.xml
        const docXmlMatch = rawText.match(
          /word\/document\.xml.*?<w:t[^>]*>([^<]+)<\/w:t>/g,
        );
        let resumeText = "";
        
        if (docXmlMatch) {
          const textParts = docXmlMatch.map((m) => {
            const match = m.match(/<w:t[^>]*>([^<]+)<\/w:t>/);
            return match ? match[1] : "";
          });
          resumeText = textParts.join(" ");
        } else {
          // Fallback: extract all readable text
          resumeText = rawText
            .replace(/[^\x20-\x7E\n]/g, " ")
            .replace(/\s+/g, " ");
        }

        // Clean up the text
        resumeText = resumeText
          .replace(/\s+/g, " ")
          .replace(/\n\s*\n/g, "\n")
          .trim();

        console.log(
          "Extracted text from DOCX, length:",
          resumeText.length,
        );

        if (!resumeText || resumeText.length < 50) {
          throw new Error(
            "Insufficient text extracted from DOCX file",
          );
        }

        openaiResponse = await fetch(
          "https://api.openai.com/v1/chat/completions",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${openaiKey}`,
            },
            body: JSON.stringify({
              model: "gpt-4o-mini",
              messages: [
                {
                  role: "system",
                  content:
                    "You are an expert resume parser. Extract ALL information comprehensively from resume text. Be thorough and precise.",
                },
                {
                  role: "user",
                  content: `Parse this resume and extract ALL information into a JSON object.

CRITICAL REQUIREMENTS:

1. PERSONAL INFO:
   - name: Extract EXACT full name from the top of resume
   - email: Extract complete email address
   - phone: Extract phone number

2. SKILLS (MOST IMPORTANT - Extract EVERYTHING):
   - Programming languages: Python, JavaScript, Java, C++, etc.
   - Frameworks/Libraries: React, Angular, Vue, Django, Flask, Spring, etc.
   - Technologies: Docker, Kubernetes, AWS, Azure, Git, etc.
   - Databases: MySQL, PostgreSQL, MongoDB, Redis, etc.
   - Tools: VS Code, IntelliJ, Postman, Jira, etc.
   - Soft skills: Leadership, Communication, Teamwork, etc.
   - ANY other skill mentioned anywhere in the resume
   - Include skills from experience descriptions, projects, certifications

3. EXPERIENCE:
   - Extract ALL work experience entries with title, company, duration, description

4. EDUCATION:
   - Extract ALL education entries with degree, school, year

JSON structure:
{
  "name": "full name",
  "email": "email",
  "phone": "phone number",
  "skills": ["skill1", "skill2", "skill3", ...],
  "experience": [{"title": "", "company": "", "duration": "", "description": ""}],
  "education": [{"degree": "", "school": "", "year": ""}]
}

Resume Text:
${resumeText.substring(0, 6000)}

Return ONLY the JSON object.`,
                },
              ],
              temperature: 0.2,
              response_format: { type: "json_object" },
            }),
          }
        );
      } else {
        return c.json(
          { error: "Unsupported file type. Please upload PDF or DOCX files." },
          400
        );
      }
    } catch (error) {
      console.error("File processing error:", error);
      return c.json(
        {
          error:
            "Could not process the resume file. Please ensure it's a valid PDF or DOCX.",
        },
        400,
      );
    }

    if (!openaiResponse.ok) {
      const errorData = await openaiResponse.text();
      console.error("OpenAI API error:", errorData);
      throw new Error("Failed to parse resume with AI");
    }

    const openaiData = await openaiResponse.json();
    let responseContent = openaiData.choices[0].message.content;

    // Strip markdown code blocks if present
    responseContent = responseContent.trim();
    if (responseContent.startsWith("```")) {
      responseContent = responseContent.replace(
        /^```(?:json)?\n?/,
        "",
      );
      responseContent = responseContent.replace(/\n?```$/, "");
      responseContent = responseContent.trim();
    }

    console.log(
      "Cleaned OpenAI response:",
      responseContent.substring(0, 300),
    );
    console.log(
      "Parsed skills count:",
      JSON.parse(responseContent).skills?.length || 0,
    );
    console.log(
      "Sample skills:",
      JSON.parse(responseContent).skills?.slice(0, 5),
    );

    const parsedContent = JSON.parse(responseContent);

    const parsedResume = {
      id: resumeId,
      userId,
      fileName: fileName || file.name,
      filePath,
      name: parsedContent.name || "Unknown",
      email: parsedContent.email || "",
      phone: parsedContent.phone || "",
      skills: Array.isArray(parsedContent.skills)
        ? parsedContent.skills
        : [],
      experience: Array.isArray(parsedContent.experience)
        ? parsedContent.experience
        : [],
      education: Array.isArray(parsedContent.education)
        ? parsedContent.education
        : [],
      uploadedAt: Date.now(),
    };

    await kv.set(`resume:${userId}:${resumeId}`, parsedResume);

    console.log(
      "Resume parsed successfully:",
      parsedResume.name,
    );
    return c.json({ success: true, resume: parsedResume });
  } catch (error) {
    console.error("Resume upload error:", error);
    return c.json({ error: String(error) }, 500);
  }
});

// Get user's resumes
app.get("/make-server-75d54f75/resumes", async (c) => {
  try {
    const userId = await verifyUser(c.req.raw);
    const resumes = await kv.getByPrefix(`resume:${userId}:`);
    return c.json(resumes || []);
  } catch (error) {
    console.log("Resumes fetch error:", error);
    return c.json({ error: String(error) }, 401);
  }
});

// Delete resume
app.delete("/make-server-75d54f75/resume/:id", async (c) => {
  try {
    const userId = await verifyUser(c.req.raw);
    const resumeId = c.req.param("id");

    const resume = await kv.get(`resume:${userId}:${resumeId}`);
    if (resume && resume.filePath) {
      await supabase.storage
        .from(bucketName)
        .remove([resume.filePath]);
    }

    await kv.del(`resume:${userId}:${resumeId}`);
    return c.json({ success: true });
  } catch (error) {
    console.log("Resume delete error:", error);
    return c.json({ error: String(error) }, 500);
  }
});

// Parse job posting
app.post("/make-server-75d54f75/parse-job", async (c) => {
  try {
    const userId = await verifyUser(c.req.raw);
    const { company, title, description, url } =
      await c.req.json();

    const jobId = crypto.randomUUID();

    // Use OpenAI to extract required skills from job description
    const openaiKey = Deno.env.get("OPENAI_API_KEY");
    if (!openaiKey) {
      throw new Error("OpenAI API key not configured");
    }

    console.log("Extracting skills from job posting with OpenAI...");

    let requiredSkills: string[] = [];

    try {
      const openaiResponse = await fetch(
        "https://api.openai.com/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${openaiKey}`,
          },
          body: JSON.stringify({
            model: "gpt-4o-mini",
            messages: [
              {
                role: "system",
                content:
                  "You are an expert job posting analyzer. Extract ALL required skills, technologies, and qualifications from job descriptions. Be comprehensive and precise.",
              },
              {
                role: "user",
                content: `Analyze this job posting and extract ALL required skills and qualifications into a JSON array.

CRITICAL REQUIREMENTS:

Extract ALL of the following types of skills:
1. Programming languages (e.g., Python, JavaScript, Java, C++, TypeScript, Go, Ruby, etc.)
2. Frameworks and libraries (e.g., React, Angular, Vue, Django, Flask, Spring, Node.js, etc.)
3. Technologies and tools (e.g., Docker, Kubernetes, Git, CI/CD, Jenkins, etc.)
4. Cloud platforms (e.g., AWS, Azure, GCP, Heroku, etc.)
5. Databases (e.g., MySQL, PostgreSQL, MongoDB, Redis, etc.)
6. Development practices (e.g., Agile, Scrum, TDD, etc.)
7. Soft skills (e.g., Leadership, Communication, Teamwork, Problem-solving, etc.)
8. Certifications or degrees mentioned
9. Domain knowledge (e.g., Machine Learning, DevOps, Security, etc.)
10. Any other specific requirement mentioned

Job Details:
Company: ${company}
Title: ${title}
Description: ${description}

Return ONLY a JSON object with this structure:
{
  "requiredSkills": ["skill1", "skill2", "skill3", ...]
}

Be thorough - extract EVERY skill, technology, tool, and qualification mentioned or implied in the job description.`,
              },
            ],
            temperature: 0.2,
            response_format: { type: "json_object" },
          }),
        }
      );

      if (!openaiResponse.ok) {
        const errorData = await openaiResponse.text();
        console.error("OpenAI API error during skill extraction:", errorData);
        throw new Error("Failed to extract skills with AI");
      }

      const openaiData = await openaiResponse.json();
      let responseContent = openaiData.choices[0].message.content;

      // Strip markdown code blocks if present
      responseContent = responseContent.trim();
      if (responseContent.startsWith("```")) {
        responseContent = responseContent.replace(
          /^```(?:json)?\n?/,
          "",
        );
        responseContent = responseContent.replace(/\n?```$/, "");
        responseContent = responseContent.trim();
      }

      console.log("AI skill extraction response:", responseContent.substring(0, 300));

      const parsedContent = JSON.parse(responseContent);
      requiredSkills = Array.isArray(parsedContent.requiredSkills)
        ? parsedContent.requiredSkills
        : [];

      console.log(`Extracted ${requiredSkills.length} skills from job posting`);
      console.log("Sample skills:", requiredSkills.slice(0, 10));
    } catch (error) {
      console.error("Skill extraction error:", error);
      // Fallback to empty array if extraction fails
      requiredSkills = [];
      console.log("Using empty skills array as fallback");
    }

    const jobData = {
      id: jobId,
      userId,
      company,
      title,
      description,
      url,
      requiredSkills,
      createdAt: Date.now(),
    };

    // Get user's most recent resume to calculate skill match immediately
    console.log("Checking for user's resume to calculate immediate skill match...");
    const resumes = await kv.getByPrefix(`resume:${userId}:`);
    
    if (resumes && resumes.length > 0) {
      // Get the most recent resume
      const latestResume = resumes.sort((a: any, b: any) => 
        (b.uploadedAt || b.createdAt || 0) - (a.uploadedAt || a.createdAt || 0)
      )[0];
      
      console.log(`Found resume ${latestResume.id}, calculating skill match...`);
      
      // Calculate skill match immediately
      const resumeSkills = latestResume.skills || [];
      
      const matchingSkills = resumeSkills.filter(
        (skill: string) =>
          requiredSkills.some(
            (req: string) =>
              req.toLowerCase() === skill.toLowerCase(),
          ),
      );

      const missingSkills = requiredSkills.filter(
        (req: string) =>
          !resumeSkills.some(
            (skill: string) =>
              skill.toLowerCase() === req.toLowerCase(),
          ),
      );

      const matchPercentage =
        requiredSkills.length > 0
          ? Math.round(
              (matchingSkills.length / requiredSkills.length) *
                100,
            )
          : 0;

      // Generate AI explanation for the match quality
      let matchExplanation = "";
      let matchQuality = "";
      
      if (matchPercentage >= 70) {
        matchQuality = "strong";
      } else if (matchPercentage >= 50) {
        matchQuality = "fair";
      } else {
        matchQuality = "weak";
      }

      // Only call OpenAI if we have a valid API key (we already checked above)
      try {
        console.log(`Generating AI explanation for ${matchQuality} match (${matchPercentage}%)...`);
        
        const openaiResponse = await fetch(
          "https://api.openai.com/v1/chat/completions",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${openaiKey}`,
            },
            body: JSON.stringify({
              model: "gpt-4o-mini",
              messages: [
                {
                  role: "system",
                  content: "Career advisor. Give concise, honest job fit analysis in 2 sentences max.",
                },
                {
                  role: "user",
                  content: `${title} at ${company}. Match: ${matchPercentage}% (${matchingSkills.length}/${requiredSkills.length} skills). ${matchQuality === "strong" ? "Why strong match?" : matchQuality === "fair" ? "How do gaps impact fit?" : "Why weak? Be constructive."}`,
                },
              ],
              temperature: 0.5,
              max_tokens: 100,
            }),
          }
        );

        if (openaiResponse.ok) {
          const openaiData = await openaiResponse.json();
          matchExplanation = openaiData.choices[0].message.content.trim();
          console.log("AI explanation generated successfully");
        } else {
          console.error("OpenAI API error:", await openaiResponse.text());
          matchExplanation = generateDefaultExplanation(matchQuality, matchPercentage, matchingSkills, missingSkills);
        }
      } catch (error) {
        console.error("Error generating AI explanation:", error);
        matchExplanation = generateDefaultExplanation(matchQuality, matchPercentage, matchingSkills, missingSkills);
      }

      const advice = missingSkills.length > 0 
        ? `Consider learning: ${missingSkills.slice(0, 3).join(", ")}. Check out resources on Coursera or YouTube.`
        : "You meet all the key requirements for this position.";

      // Add analysis data to job
      jobData.matchPercentage = matchPercentage;
      jobData.matchingSkills = matchingSkills;
      jobData.missingSkills = missingSkills;
      jobData.matchQuality = matchQuality;
      jobData.matchExplanation = matchExplanation;
      jobData.advice = advice;
      jobData.analyzedResumeId = latestResume.id;
      jobData.analyzedAt = Date.now();
      
      console.log(`Skill match calculated: ${matchPercentage}% (${matchingSkills.length}/${requiredSkills.length} skills matched)`);
    } else {
      console.log("No resume found - skill match will be calculated when resume is uploaded");
    }

    await kv.set(`job:${userId}:${jobId}`, jobData);

    return c.json({ success: true, job: jobData });
  } catch (error) {
    console.log("Job parsing error:", error);
    return c.json({ error: String(error) }, 500);
  }
});

// Get all job postings for a user
app.get("/make-server-75d54f75/jobs", async (c) => {
  try {
    const userId = await verifyUser(c.req.raw);
    const jobs = await kv.getByPrefix(`job:${userId}:`);
    
    // Sort by createdAt descending (newest first)
    const sortedJobs = jobs.sort((a: any, b: any) => 
      (b.createdAt || 0) - (a.createdAt || 0)
    );
    
    // Log analysis data status
    const jobsWithAnalysis = sortedJobs.filter((j: any) => j.matchPercentage !== undefined);
    console.log(`Returning ${sortedJobs.length} jobs, ${jobsWithAnalysis.length} have cached analysis`);
    if (jobsWithAnalysis.length > 0) {
      console.log('Sample job with analysis:', {
        id: jobsWithAnalysis[0].id,
        company: jobsWithAnalysis[0].company,
        matchPercentage: jobsWithAnalysis[0].matchPercentage,
        analyzedResumeId: jobsWithAnalysis[0].analyzedResumeId
      });
    }
    
    return c.json(sortedJobs);
  } catch (error) {
    console.log("Jobs list error:", error);
    return c.json({ error: String(error) }, 500);
  }
});

// Delete a job posting
app.delete("/make-server-75d54f75/job/:jobId", async (c) => {
  try {
    const userId = await verifyUser(c.req.raw);
    const jobId = c.req.param("jobId");
    
    const job = await kv.get(`job:${userId}:${jobId}`);
    if (!job) {
      return c.json({ error: "Job not found" }, 404);
    }
    
    await kv.del(`job:${userId}:${jobId}`);
    return c.json({ success: true });
  } catch (error) {
    console.log("Job delete error:", error);
    return c.json({ error: String(error) }, 500);
  }
});

// Analyze skill match
app.post("/make-server-75d54f75/analyze-match", async (c) => {
  try {
    const userId = await verifyUser(c.req.raw);
    const { resumeId, jobId, forceRecalculate } = await c.req.json();

    const resume = await kv.get(`resume:${userId}:${resumeId}`);
    const job = await kv.get(`job:${userId}:${jobId}`);

    if (!resume || !job) {
      return c.json({ error: "Resume or job not found" }, 404);
    }

    // DETAILED LOGGING: Check what's actually in the job object from KV
    console.log(`\n========== ANALYZE-MATCH REQUEST ==========`);
    console.log(`Job ID: ${jobId}`);
    console.log(`Resume ID: ${resumeId}`);
    console.log(`Force Recalculate: ${forceRecalculate}`);
    console.log(`Job from KV store:`, {
      analyzedResumeId: job.analyzedResumeId,
      matchPercentage: job.matchPercentage,
      hasMatchingSkills: !!job.matchingSkills,
      hasMissingSkills: !!job.missingSkills,
      hasMatchExplanation: !!job.matchExplanation,
    });
    console.log(`Cache check: analyzedResumeId (${job.analyzedResumeId}) === resumeId (${resumeId})? ${job.analyzedResumeId === resumeId}`);
    console.log(`Cache check: matchPercentage !== undefined? ${job.matchPercentage !== undefined}`);
    console.log(`Will use cache? ${!forceRecalculate && job.analyzedResumeId === resumeId && job.matchPercentage !== undefined}`);
    console.log(`==========================================\n`);

    // Check if we have cached analysis for this resume
    if (!forceRecalculate && job.analyzedResumeId === resumeId && job.matchPercentage !== undefined) {
      console.log(`✅ USING CACHED ANALYSIS - No OpenAI call!`);
      return c.json({
        matchPercentage: job.matchPercentage,
        matchingSkills: job.matchingSkills || [],
        missingSkills: job.missingSkills || [],
        matchQuality: job.matchQuality || "",
        matchExplanation: job.matchExplanation || "",
        advice: job.advice || "",
        cached: true,
      });
    }

    console.log(`🔄 CALCULATING FRESH ANALYSIS - Will call OpenAI...`);

    const resumeSkills = resume.skills || [];
    const requiredSkills = job.requiredSkills || [];

    const matchingSkills = resumeSkills.filter(
      (skill: string) =>
        requiredSkills.some(
          (req: string) =>
            req.toLowerCase() === skill.toLowerCase(),
        ),
    );

    const missingSkills = requiredSkills.filter(
      (req: string) =>
        !resumeSkills.some(
          (skill: string) =>
            skill.toLowerCase() === req.toLowerCase(),
        ),
    );

    const matchPercentage =
      requiredSkills.length > 0
        ? Math.round(
            (matchingSkills.length / requiredSkills.length) *
              100,
          )
        : 0;

    // Generate AI explanation for the match quality
    let matchExplanation = "";
    let matchQuality = "";
    
    if (matchPercentage >= 70) {
      matchQuality = "strong";
    } else if (matchPercentage >= 50) {
      matchQuality = "fair";
    } else {
      matchQuality = "weak";
    }

    const openaiKey = Deno.env.get("OPENAI_API_KEY");
    if (openaiKey) {
      try {
        console.log(`Generating AI explanation for ${matchQuality} match (${matchPercentage}%)...`);
        
        const openaiResponse = await fetch(
          "https://api.openai.com/v1/chat/completions",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${openaiKey}`,
            },
            body: JSON.stringify({
              model: "gpt-4o-mini",
              messages: [
                {
                  role: "system",
                  content: "Career advisor. Give concise, honest job fit analysis in 2 sentences max.",
                },
                {
                  role: "user",
                  content: `${job.title} at ${job.company}. Match: ${matchPercentage}% (${matchingSkills.length}/${requiredSkills.length} skills). ${matchQuality === "strong" ? "Why strong match?" : matchQuality === "fair" ? "How do gaps impact fit?" : "Why weak? Be constructive."}`,
                },
              ],
              temperature: 0.5,
              max_tokens: 100,
            }),
          }
        );

        if (openaiResponse.ok) {
          const openaiData = await openaiResponse.json();
          matchExplanation = openaiData.choices[0].message.content.trim();
          console.log("AI explanation generated successfully");
        } else {
          console.error("OpenAI API error:", await openaiResponse.text());
          // Fallback to default explanation
          matchExplanation = generateDefaultExplanation(matchQuality, matchPercentage, matchingSkills, missingSkills);
        }
      } catch (error) {
        console.error("Error generating AI explanation:", error);
        // Fallback to default explanation
        matchExplanation = generateDefaultExplanation(matchQuality, matchPercentage, matchingSkills, missingSkills);
      }
    } else {
      // No OpenAI key, use default explanation
      matchExplanation = generateDefaultExplanation(matchQuality, matchPercentage, matchingSkills, missingSkills);
    }

    const advice = `Consider learning: ${missingSkills.slice(0, 3).join(", ")}. Check out resources on Coursera or YouTube.`;

    const analysis = {
      matchPercentage,
      matchingSkills,
      missingSkills,
      matchQuality,
      matchExplanation,
      advice,
    };

    // Save analysis results to the job record
    const updatedJob = {
      ...job,
      matchPercentage,
      matchingSkills,
      missingSkills,
      matchQuality,
      matchExplanation,
      advice,
      analyzedResumeId: resumeId,
      analyzedAt: Date.now(),
    };

    await kv.set(`job:${userId}:${jobId}`, updatedJob);
    console.log(`Analysis saved to job record for job ${jobId}`);

    return c.json(analysis);
  } catch (error) {
    console.log("Match analysis error:", error);
    return c.json({ error: String(error) }, 500);
  }
});

// Helper function for default explanations
function generateDefaultExplanation(quality: string, percentage: number, matching: string[], missing: string[]): string {
  if (quality === "strong") {
    return `With a ${percentage}% match, you're an excellent candidate for this position. Your strong alignment in ${matching.slice(0, 3).join(", ")} demonstrates you have the core competencies needed. ${missing.length > 0 ? `While you may want to familiarize yourself with ${missing.slice(0, 2).join(" and ")}, your existing skillset positions you well for success.` : "You meet all the key requirements."}`;
  } else if (quality === "fair") {
    return `Your ${percentage}% match indicates moderate alignment with this role. You have relevant experience in ${matching.slice(0, 2).join(" and ")}, which is valuable. However, the missing skills in ${missing.slice(0, 3).join(", ")} are likely important for this position. Consider whether you can quickly learn these or emphasize transferable skills in your application.`;
  } else {
    return `With a ${percentage}% match, there are significant gaps between your current skills and this role's requirements. You're missing critical skills like ${missing.slice(0, 3).join(", ")}, which are likely essential for day-to-day responsibilities. This position may be too much of a stretch right now, but don't be discouraged—focus on building these skills through courses or projects, and look for roles that better match your current expertise.`;
  }
}

// Generate cover letter (uses tokens)
app.post(
  "/make-server-75d54f75/generate-cover-letter",
  async (c) => {
    try {
      const userId = await verifyUser(c.req.raw);
      const { resumeId, jobId, tone } = await c.req.json();

      // Check token balance
      const profile = await kv.get(`user:${userId}`);
      if (!profile || profile.tokens < 5) {
        return c.json({ error: "Insufficient tokens" }, 402);
      }

      const resume = await kv.get(
        `resume:${userId}:${resumeId}`,
      );
      const job = await kv.get(`job:${userId}:${jobId}`);

      if (!resume || !job) {
        return c.json(
          { error: "Resume or job not found" },
          404,
        );
      }

      // Generate cover letter using OpenAI
      const openaiKey = Deno.env.get("OPENAI_API_KEY");
      if (!openaiKey) {
        return c.json({ error: "OpenAI API key not configured" }, 500);
      }

      console.log(`Generating cover letter with OpenAI for ${job.title} at ${job.company}...`);
      console.log(`Tone: ${tone}`);

      // Build resume summary for the prompt
      const skills = Array.isArray(resume.skills) ? resume.skills : [];
      const experience = Array.isArray(resume.experience) ? resume.experience : [];
      const education = Array.isArray(resume.education) ? resume.education : [];

      const resumeSummary = `
Name: ${resume.name || "Candidate"}
Email: ${resume.email || ""}
Phone: ${resume.phone || ""}

Skills: ${skills.length > 0 ? skills.join(", ") : "Not specified"}

Experience:
${experience.length > 0 
  ? experience.map((exp: any) => 
      `- ${exp.title || "Position"} at ${exp.company || "Company"} (${exp.duration || ""})\n  ${exp.description || ""}`
    ).join("\n")
  : "Not specified"
}

Education:
${education.length > 0
  ? education.map((edu: any) => 
      `- ${edu.degree || "Degree"} from ${edu.school || "School"} (${edu.year || ""})`
    ).join("\n")
  : "Not specified"
}
`.trim();

      // Build job summary for the prompt
      const requiredSkills = Array.isArray(job.requiredSkills) ? job.requiredSkills : [];
      
      const jobSummary = `
Company: ${job.company || "Company"}
Position: ${job.title || "Position"}
Required Skills: ${requiredSkills.length > 0 ? requiredSkills.join(", ") : "Not specified"}

Job Description:
${job.description || "Not specified"}
`.trim();

      // Customize system message based on tone
      let systemMessage = "";
      let toneGuidelines = "";

      if (tone === "professional" || !tone) {
        systemMessage = "You are an expert career advisor and professional cover letter writer. Write polished, formal cover letters that highlight candidate strengths while maintaining a professional tone.";
        toneGuidelines = "Use a formal, professional tone. Be respectful and polished. Avoid casual language.";
      } else if (tone === "casual") {
        systemMessage = "You are a friendly career advisor who writes personable, conversational cover letters that still maintain professionalism while being approachable.";
        toneGuidelines = "Use a friendly, conversational tone while remaining professional. Show personality and enthusiasm. Avoid being too formal.";
      } else if (tone === "ats-optimized") {
        systemMessage = "You are an ATS (Applicant Tracking System) expert who writes keyword-optimized cover letters that pass automated screening while remaining readable for humans.";
        toneGuidelines = "Optimize for ATS by naturally incorporating keywords from the job description. Use clear section headers if appropriate. Maintain readability while maximizing keyword matches.";
      } else {
        // Fallback for any unexpected tone value
        systemMessage = "You are an expert career advisor and professional cover letter writer. Write polished, formal cover letters that highlight candidate strengths while maintaining a professional tone.";
        toneGuidelines = "Use a formal, professional tone. Be respectful and polished. Avoid casual language.";
      }

      const openaiResponse = await fetch(
        "https://api.openai.com/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${openaiKey}`,
          },
          body: JSON.stringify({
            model: "gpt-4o-mini",
            messages: [
              {
                role: "system",
                content: systemMessage,
              },
              {
                role: "user",
                content: `Write a compelling cover letter for this job application.

${toneGuidelines}

RESUME:
${resumeSummary}

JOB POSTING:
${jobSummary}

Requirements:
- Write a complete, professional cover letter
- Highlight relevant skills and experience that match the job requirements
- Show genuine interest in the role and company
- Be specific about how the candidate's background fits the position
- Keep it concise (300-400 words)
- Include proper greeting and closing
- Use the candidate's name (${resume.name}) in the signature
- Do NOT include the candidate's contact information at the top (no address, email, phone)
- Start directly with the greeting

Write the cover letter now:`,
              },
            ],
            temperature: 0.7,
            max_tokens: 800,
          }),
        }
      );

      if (!openaiResponse.ok) {
        const errorData = await openaiResponse.text();
        console.error("OpenAI API error:", errorData);
        return c.json({ error: "Failed to generate cover letter with AI" }, 500);
      }

      const openaiData = await openaiResponse.json();
      const coverLetter = openaiData.choices[0].message.content.trim();

      console.log("Cover letter generated successfully, length:", coverLetter.length);

      // Deduct tokens
      profile.tokens -= 5;
      await kv.set(`user:${userId}`, profile);

      return c.json({
        success: true,
        coverLetter,
        remainingTokens: profile.tokens,
      });
    } catch (error) {
      console.error("Cover letter generation error:", error);
      return c.json({ error: String(error) }, 500);
    }
  },
);

// Create application
app.post("/make-server-75d54f75/application", async (c) => {
  try {
    const userId = await verifyUser(c.req.raw);
    const {
      company,
      title,
      jobId,
      resumeId,
      status,
      followUpDate,
    } = await c.req.json();

    const appId = crypto.randomUUID();
    const application = {
      id: appId,
      userId,
      company,
      title,
      jobId,
      resumeId,
      status: status || "applied",
      followUpDate,
      appliedDate: Date.now(),
      createdAt: Date.now(),
    };

    await kv.set(`application:${userId}:${appId}`, application);

    return c.json({ success: true, application });
  } catch (error) {
    console.log("Application creation error:", error);
    return c.json({ error: String(error) }, 500);
  }
});

// Get user's applications
app.get("/make-server-75d54f75/applications", async (c) => {
  try {
    const userId = await verifyUser(c.req.raw);
    const applications = await kv.getByPrefix(
      `application:${userId}:`,
    );
    return c.json(applications || []);
  } catch (error) {
    console.log("Applications fetch error:", error);
    return c.json({ error: String(error) }, 401);
  }
});

// Update application
app.put("/make-server-75d54f75/application/:id", async (c) => {
  try {
    const userId = await verifyUser(c.req.raw);
    const appId = c.req.param("id");
    const updates = await c.req.json();

    const existing = await kv.get(
      `application:${userId}:${appId}`,
    );
    if (!existing) {
      return c.json({ error: "Application not found" }, 404);
    }

    const updated = { ...existing, ...updates };
    await kv.set(`application:${userId}:${appId}`, updated);

    return c.json({ success: true, application: updated });
  } catch (error) {
    console.log("Application update error:", error);
    return c.json({ error: String(error) }, 500);
  }
});

// Delete application
app.delete(
  "/make-server-75d54f75/application/:id",
  async (c) => {
    try {
      const userId = await verifyUser(c.req.raw);
      const appId = c.req.param("id");

      await kv.del(`application:${userId}:${appId}`);
      return c.json({ success: true });
    } catch (error) {
      console.log("Application delete error:", error);
      return c.json({ error: String(error) }, 500);
    }
  },
);

// Submit interview feedback and get AI recommendations
app.post(
  "/make-server-75d54f75/interview-feedback",
  async (c) => {
    try {
      const userId = await verifyUser(c.req.raw);
      const { applicationId, feedback, rating } =
        await c.req.json();

      const feedbackId = crypto.randomUUID();

      // Mock AI recommendations
      const recommendations = [
        "Improve communication clarity - practice explaining technical concepts to non-technical audiences",
        "Practice STAR method for behavioral questions",
        "Strengthen knowledge in system design - recommended resource: System Design Primer",
        "Work on confident body language and eye contact",
      ];

      const feedbackData = {
        id: feedbackId,
        userId,
        applicationId,
        feedback,
        rating,
        recommendations,
        createdAt: Date.now(),
      };

      await kv.set(
        `feedback:${userId}:${feedbackId}`,
        feedbackData,
      );

      return c.json({ success: true, recommendations });
    } catch (error) {
      console.log("Feedback submission error:", error);
      return c.json({ error: String(error) }, 500);
    }
  },
);

// Purchase tokens (Stripe placeholder)
app.post("/make-server-75d54f75/purchase-tokens", async (c) => {
  try {
    const userId = await verifyUser(c.req.raw);
    const { amount } = await c.req.json();

    // In production, integrate with Stripe API here
    // const stripeKey = Deno.env.get('STRIPE_SECRET_KEY');

    const profile = await kv.get(`user:${userId}`);
    if (!profile) {
      return c.json({ error: "User profile not found" }, 404);
    }

    // Mock token purchase
    const tokensToAdd =
      amount === 5
        ? 50
        : amount === 10
          ? 120
          : amount === 20
            ? 300
            : 50;
    profile.tokens += tokensToAdd;
    await kv.set(`user:${userId}`, profile);

    return c.json({
      success: true,
      newBalance: profile.tokens,
      message: `Successfully added ${tokensToAdd} tokens!`,
    });
  } catch (error) {
    console.log("Token purchase error:", error);
    return c.json({ error: String(error) }, 500);
  }
});

// Health check endpoint to verify deployment
app.get("/make-server-75d54f75/health", (c) => {
  return c.json({ 
    status: "ok", 
    timestamp: Date.now(),
    version: "1.0.0",
    endpoints: [
      "signup", "profile", "upload-resume", "resumes", 
      "parse-job", "jobs", "analyze-match", "generate-cover-letter",
      "application", "applications", "interview-feedback",
      "purchase-tokens", "create-checkout-session", "verify-payment", "stripe-webhook"
    ]
  });
});

// Create Stripe Checkout Session
app.post("/make-server-75d54f75/create-checkout-session", async (c) => {
  try {
    const userId = await verifyUser(c.req.raw);
    const { amount, tokens } = await c.req.json();

    const stripeKey = Deno.env.get('STRIPE_SECRET_KEY');
    if (!stripeKey) {
      return c.json({ error: "Stripe not configured" }, 500);
    }

    // Import Stripe
    const Stripe = (await import('npm:stripe@17.5.0')).default;
    const stripe = new Stripe(stripeKey, {
      apiVersion: '2024-11-20.acacia',
    });

    // Get user profile
    const profile = await kv.get(`user:${userId}`);
    if (!profile) {
      return c.json({ error: "User profile not found" }, 404);
    }

    // Determine success and cancel URLs based on environment
    const baseUrl = c.req.header('origin') || 'http://localhost:3000';
    
    console.log(`Creating checkout session - Base URL: ${baseUrl}, User: ${userId}, Tokens: ${tokens}, Amount: $${amount}`);
    
    // Create Stripe Checkout Session
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'usd',
            product_data: {
              name: `${tokens} Tokens`,
              description: 'TalentMatch AI Tokens for cover letter generation',
            },
            unit_amount: amount * 100, // Stripe uses cents
          },
          quantity: 1,
        },
      ],
      mode: 'payment',
      success_url: `${baseUrl}?payment=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${baseUrl}?payment=cancelled`,
      client_reference_id: userId,
      locale: 'auto',
      metadata: {
        userId,
        tokens: tokens.toString(),
        amount: amount.toString(),
      },
    });

    console.log(`Created Stripe checkout session for user ${userId}: ${session.id}`);

    return c.json({ 
      success: true, 
      sessionId: session.id,
      url: session.url 
    });
  } catch (error) {
    console.error("Stripe checkout session creation error:", error);
    return c.json({ error: String(error) }, 500);
  }
});

// Verify payment and add tokens
app.post("/make-server-75d54f75/verify-payment", async (c) => {
  try {
    const userId = await verifyUser(c.req.raw);
    const { sessionId } = await c.req.json();

    console.log(`\n========== VERIFY PAYMENT REQUEST ==========`);
    console.log(`User ID: ${userId}`);
    console.log(`Session ID: ${sessionId}`);

    const stripeKey = Deno.env.get('STRIPE_SECRET_KEY');
    if (!stripeKey) {
      console.error('STRIPE_SECRET_KEY not configured');
      return c.json({ error: "Stripe not configured" }, 500);
    }

    // Import Stripe
    const Stripe = (await import('npm:stripe@17.5.0')).default;
    const stripe = new Stripe(stripeKey, {
      apiVersion: '2024-11-20.acacia',
    });

    // Retrieve the checkout session
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    console.log(`Retrieved Stripe session:`, {
      id: session.id,
      payment_status: session.payment_status,
      metadata_userId: session.metadata?.userId,
      metadata_tokens: session.metadata?.tokens,
      metadata_amount: session.metadata?.amount,
    });

    // Verify the session belongs to this user
    if (session.metadata?.userId !== userId) {
      console.error(`Session user mismatch: ${session.metadata?.userId} !== ${userId}`);
      return c.json({ error: "Session does not belong to this user" }, 403);
    }

    // Check if payment was successful
    if (session.payment_status !== 'paid') {
      console.error(`Payment not completed: ${session.payment_status}`);
      return c.json({ error: "Payment not completed" }, 400);
    }

    // Check if tokens were already credited (prevent double-crediting)
    const paymentRecord = await kv.get(`payment:${sessionId}`);
    if (paymentRecord) {
      console.log(`Payment ${sessionId} already processed, returning existing data`);
      return c.json({ 
        success: true, 
        alreadyProcessed: true,
        tokens: parseInt(session.metadata?.tokens || '0'),
        message: "Payment already processed"
      });
    }

    // Get user profile and add tokens
    const profile = await kv.get(`user:${userId}`);
    if (!profile) {
      console.error(`User profile not found for user: ${userId}`);
      return c.json({ error: "User profile not found" }, 404);
    }

    console.log(`Current token balance: ${profile.tokens}`);

    const tokensToAdd = parseInt(session.metadata?.tokens || '0');
    const oldBalance = profile.tokens;
    profile.tokens += tokensToAdd;
    
    console.log(`Adding ${tokensToAdd} tokens. Old balance: ${oldBalance}, New balance: ${profile.tokens}`);
    
    await kv.set(`user:${userId}`, profile);
    console.log(`Updated user profile in KV store`);

    // Record the payment to prevent double-crediting
    await kv.set(`payment:${sessionId}`, {
      sessionId,
      userId,
      tokens: tokensToAdd,
      amount: parseFloat(session.metadata?.amount || '0'),
      processedAt: Date.now(),
    });

    console.log(`Successfully added ${tokensToAdd} tokens to user ${userId}. New balance: ${profile.tokens}`);
    console.log(`========== VERIFY PAYMENT COMPLETE ==========\n`);

    return c.json({
      success: true,
      tokens: tokensToAdd,
      newBalance: profile.tokens,
      message: `Successfully added ${tokensToAdd} tokens!`,
    });
  } catch (error) {
    console.error("Payment verification error:", error);
    return c.json({ error: String(error) }, 500);
  }
});

// Get cached skill gaps
app.get("/make-server-75d54f75/skill-gaps", async (c) => {
  try {
    const userId = await verifyUser(c.req.raw);
    const skillGapsData = await kv.get(`skill-gaps:${userId}`);
    
    if (!skillGapsData) {
      return c.json({ cached: false, data: null });
    }
    
    console.log(`Returning cached skill gaps for user ${userId}, calculated at ${new Date(skillGapsData.calculatedAt).toISOString()}`);
    return c.json({ 
      cached: true, 
      data: skillGapsData 
    });
  } catch (error) {
    console.error("Skill gaps retrieval error:", error);
    return c.json({ error: String(error) }, 500);
  }
});

// Save skill gaps
app.post("/make-server-75d54f75/skill-gaps", async (c) => {
  try {
    const userId = await verifyUser(c.req.raw);
    const body = await c.req.json();
    const { skillGaps, totalJobs } = body;
    
    const skillGapsData = {
      skillGaps,
      totalJobs,
      calculatedAt: Date.now(),
      resumeId: body.resumeId // Track which resume was used
    };
    
    await kv.set(`skill-gaps:${userId}`, skillGapsData);
    
    console.log(`Saved skill gaps for user ${userId}: ${skillGaps.length} skills across ${totalJobs} jobs`);
    return c.json({ success: true, data: skillGapsData });
  } catch (error) {
    console.error("Skill gaps save error:", error);
    return c.json({ error: String(error) }, 500);
  }
});

// Stripe webhook handler (optional but recommended for production)
app.post("/make-server-75d54f75/stripe-webhook", async (c) => {
  try {
    const stripeKey = Deno.env.get('STRIPE_SECRET_KEY');
    if (!stripeKey) {
      return c.json({ error: "Stripe not configured" }, 500);
    }

    const Stripe = (await import('npm:stripe@17.5.0')).default;
    const stripe = new Stripe(stripeKey, {
      apiVersion: '2024-11-20.acacia',
    });

    const sig = c.req.header('stripe-signature');
    const webhookSecret = Deno.env.get('STRIPE_WEBHOOK_SECRET');
    
    if (!sig || !webhookSecret) {
      return c.text('Webhook signature or secret missing', 400);
    }

    const body = await c.req.text();
    let event;

    try {
      event = stripe.webhooks.constructEvent(body, sig, webhookSecret);
    } catch (err) {
      console.error(`Webhook signature verification failed: ${err}`);
      return c.text(`Webhook Error: ${err}`, 400);
    }

    // Handle the checkout.session.completed event
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object;
      
      // Check if already processed
      const paymentRecord = await kv.get(`payment:${session.id}`);
      if (paymentRecord) {
        console.log(`Webhook: Payment ${session.id} already processed`);
        return c.json({ received: true });
      }

      const userId = session.metadata?.userId;
      const tokensToAdd = parseInt(session.metadata?.tokens || '0');

      if (userId && tokensToAdd > 0) {
        const profile = await kv.get(`user:${userId}`);
        if (profile) {
          profile.tokens += tokensToAdd;
          await kv.set(`user:${userId}`, profile);
          
          await kv.set(`payment:${session.id}`, {
            sessionId: session.id,
            userId,
            tokens: tokensToAdd,
            amount: parseFloat(session.metadata?.amount || '0'),
            processedAt: Date.now(),
          });

          console.log(`Webhook: Added ${tokensToAdd} tokens to user ${userId}`);
        }
      }
    }

    return c.json({ received: true });
  } catch (error) {
    console.error("Webhook handler error:", error);
    return c.text('Webhook handler failed', 400);
  }
});

Deno.serve(app.fetch);