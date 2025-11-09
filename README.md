# User Request - Job Application & Career Management Platform

A modern, full-stack web application designed to help job seekers streamline their application process and manage their career development effectively.

**Design Reference**: The original project is available at [Figma Design](https://www.figma.com/design/keXJiZFIPNJ2rHUMFxIlSR/User-Request)

## Overview

**User Request** is a comprehensive job search and career management tool built with React and TypeScript. It provides an intuitive interface for managing resumes, tracking applications, generating cover letters, and monitoring personal development—all in one place.

## Features

- **📋 Resume Management** - Upload, store, and manage multiple resume versions
- **💼 Job Postings** - Search, browse, and track job opportunities
- **✍️ Cover Letter Generator** - AI-assisted cover letter creation tailored to specific roles
- **📊 Application Tracker** - Monitor the status of all job applications with detailed insights
- **💬 Feedback System** - Collect and review feedback on your applications
- **🔑 Token Manager** - Securely manage API tokens for integrated services
- **📈 Personal Development** - Track skill development and professional growth
- **🎯 Dashboard** - Central hub with application statistics and quick actions
- **🔐 Secure Authentication** - User authentication powered by Supabase
- **📱 Responsive Design** - Works seamlessly on desktop, tablet, and mobile devices

## Tech Stack

### Frontend
- **React 18.3** - Modern UI library
- **TypeScript** - Static type checking for better code quality
- **Vite 6.3.5** - Fast build tool and dev server with SWC compilation
- **Tailwind CSS** - Utility-first CSS framework
- **Radix UI** - Accessible, unstyled component primitives (30+ components)

### Backend & Services
- **Supabase v2** - Backend as a Service (authentication, database, real-time updates)

### Key Libraries
- **React Hook Form** - Efficient form state management
- **Recharts** - Data visualization and charts
- **Lucide React** - Beautiful icon library
- **Sonner** - Toast notifications
- **PDF Parse** - PDF document processing
- **Hono** - Lightweight web framework
- **React Resizable Panels** - Draggable, resizable UI panels
- **Embla Carousel** - Carousel/slider component

## Getting Started

### Prerequisites
- Node.js 16+ and npm/yarn
- Supabase account and project (optional, for backend features)

### Installation

1. **Install dependencies**
   ```bash
   npm i
   ```

2. **Set up environment variables** (optional for backend)
   Create a `.env` file in the root directory with your Supabase credentials:
   ```
   VITE_SUPABASE_URL=your_supabase_url
   VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```

3. **Start the development server**
   ```bash
   npm run dev
   ```
   The application will automatically open at `http://localhost:3000`

## Available Scripts

- `npm run dev` - Start development server with hot reload (port 3000)
- `npm run build` - Build for production
- `npm run preview` - Preview production build locally

## Project Structure

```
src/
├── components/
│   ├── ApplicationTracker.tsx      # Job application tracking interface
│   ├── AuthPage.tsx                # Authentication (login/signup)
│   ├── CoverLetterGenerator.tsx    # AI-powered cover letter creation
│   ├── Dashboard.tsx               # Main dashboard with statistics
│   ├── FeedbackPage.tsx            # Application feedback management
│   ├── JobPostings.tsx             # Job search and postings
│   ├── PersonalDevelopment.tsx     # Skill tracking and development
│   ├── ResumeManager.tsx           # Resume upload and management
│   ├── SkillAnalysis.tsx           # Skill analysis and insights
│   ├── TokenManager.tsx            # API token management
│   ├── Sidebar.tsx                 # Navigation sidebar
│   ├── ui/                         # Reusable UI component library (45+ components)
│   └── figma/                      # Figma design integration utilities
├── utils/
│   └── supabase/
│       ├── client.ts               # Supabase client initialization
│       └── info.tsx                # Supabase configuration
├── App.tsx                         # Main application component with routing
├── main.tsx                        # React entry point
├── index.css                       # Global styles
├── styles/                         # Additional style files
├── guidelines/                     # Design guidelines
└── assets/                         # Images and static resources
```

## Authentication

User Request uses **Supabase Authentication** for secure user management:

- Email/password authentication
- Secure session handling
- User profile management
- Password recovery

## Development

### Component Architecture
- TypeScript for type safety throughout the codebase
- React Hooks for efficient state management
- Tailwind CSS for responsive styling
- Radix UI for accessible, composable components

### Code Quality
- ESNext target for modern JavaScript features
- SWC-based compilation for ultra-fast builds
- TypeScript strict mode enabled

### Design System
Comprehensive Figma-to-code integration with 45+ pre-built UI components in the `components/ui/` directory, ensuring design consistency across the application.

## Building for Production

Create an optimized production build:

```bash
npm run build
```

The build output will be in the `build/` directory.

## Deployment

The application can be deployed to:
- **Vercel** - Recommended for Vite projects
- **Netlify** - Static hosting with serverless functions
- **Docker** - Containerized deployment
- **Traditional hosting** - Any Node.js or static hosting solution

Configure environment variables in your deployment platform for Supabase integration.

## Support & Contributing

For issues, questions, or contributions, please refer to the repository.

## License

This project is built with React, Tailwind CSS, Radix UI, and Supabase.

---

**Ready to streamline your job search?** Get started by running `npm i` and `npm run dev`. Good luck! 🚀