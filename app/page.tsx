'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { useLyzrAgentEvents } from '@/lib/lyzrAgentEvents'
import { AgentActivityPanel } from '@/components/AgentActivityPanel'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  FiHome, FiPlus, FiSearch, FiSend, FiMic, FiMicOff,
  FiMessageSquare, FiPhone, FiArrowLeft, FiClock,
  FiUser, FiAward, FiBarChart2, FiCheckCircle, FiAlertCircle,
  FiLoader, FiActivity, FiXCircle, FiPhoneOff, FiVolume2
} from 'react-icons/fi'
import {
  HiOutlineBriefcase, HiOutlineDocumentText, HiOutlineSparkles
} from 'react-icons/hi2'

// ============================================================
// Constants
// ============================================================
const TEXT_AGENT_ID = '69942bf88cbb23729e7eb4bb'
const VOICE_AGENT_ID = '69942bf8efabea4e3ef32715'
const EVAL_AGENT_ID = '69942bf96ee524a944ae3e2f'

const AGENTS_INFO = [
  { id: TEXT_AGENT_ID, name: 'Text Interview Agent', purpose: 'Conducts structured text-based job interviews' },
  { id: VOICE_AGENT_ID, name: 'Voice Interview Agent', purpose: 'Conducts voice-based interviews via WebSocket audio' },
  { id: EVAL_AGENT_ID, name: 'Interview Evaluation Agent', purpose: 'Analyzes transcripts and produces performance scorecards' },
]

// ============================================================
// Types
// ============================================================
type Screen = 'dashboard' | 'setup' | 'text-interview' | 'voice-interview' | 'review' | 'scorecard'

interface Message {
  role: 'interviewer' | 'candidate'
  content: string
  timestamp: string
  dimension?: string
}

interface EvaluationResult {
  overall_score: number
  technical_skills: { score: number; rationale: string }
  communication: { score: number; rationale: string }
  behavioral_responses: { score: number; rationale: string }
  role_fit: { score: number; rationale: string }
  adaptability: { score: number; rationale: string }
  strengths: string[]
  weaknesses: string[]
  hiring_recommendation: string
  recommendation_summary: string
}

interface Interview {
  id: string
  candidateName: string
  roleTitle: string
  jobDescription: string
  mode: 'text' | 'voice'
  status: 'in_progress' | 'completed' | 'evaluated'
  messages: Message[]
  transcript: string
  startedAt: string
  completedAt?: string
  evaluation?: EvaluationResult
  sessionId: string
  currentDimension?: string
  questionNumber?: number
  totalQuestions?: number
}

// ============================================================
// Sample Data
// ============================================================
const SAMPLE_INTERVIEWS: Interview[] = [
  {
    id: 'sample-1',
    candidateName: 'Sarah Chen',
    roleTitle: 'Senior Frontend Engineer',
    jobDescription: 'Build and maintain React applications with TypeScript',
    mode: 'text',
    status: 'evaluated',
    messages: [
      { role: 'interviewer', content: 'Welcome, Sarah. Tell me about your experience with React and TypeScript.', timestamp: '2026-02-15T10:00:00Z', dimension: 'Technical Skills' },
      { role: 'candidate', content: 'I have been working with React for over 5 years and TypeScript for 3 years. I have led the migration of a large codebase from JavaScript to TypeScript, improving type safety and reducing runtime errors by 40%.', timestamp: '2026-02-15T10:01:00Z' },
      { role: 'interviewer', content: 'Impressive. How do you approach performance optimization in React?', timestamp: '2026-02-15T10:02:00Z', dimension: 'Technical Skills' },
      { role: 'candidate', content: 'I use React DevTools profiler to identify bottlenecks, implement memoization with useMemo and useCallback, code-split with React.lazy, and optimize re-renders by structuring state carefully.', timestamp: '2026-02-15T10:03:00Z' },
    ],
    transcript: '',
    startedAt: '2026-02-15T10:00:00Z',
    completedAt: '2026-02-15T10:45:00Z',
    sessionId: 'sample-session-1',
    currentDimension: 'Conclusion',
    questionNumber: 12,
    totalQuestions: 12,
    evaluation: {
      overall_score: 87,
      technical_skills: { score: 92, rationale: 'Strong understanding of React ecosystem, TypeScript, and performance optimization. Demonstrated deep knowledge of hooks, state management, and build tools.' },
      communication: { score: 85, rationale: 'Articulate and structured responses. Could elaborate more on trade-offs in architectural decisions.' },
      behavioral_responses: { score: 82, rationale: 'Provided concrete examples from past experience. STAR method used effectively in most answers.' },
      role_fit: { score: 90, rationale: 'Excellent alignment with senior frontend role requirements. Experience with team leadership and mentoring.' },
      adaptability: { score: 86, rationale: 'Showed willingness to learn new technologies and adapt to changing requirements.' },
      strengths: ['Deep React and TypeScript expertise', 'Strong performance optimization skills', 'Leadership and mentoring experience', 'Systematic problem-solving approach'],
      weaknesses: ['Could improve communication of trade-offs', 'Limited experience with micro-frontend architectures'],
      hiring_recommendation: 'Strong Hire',
      recommendation_summary: 'Sarah demonstrates exceptional frontend engineering skills with a strong track record. Her technical depth, combined with leadership qualities, makes her an excellent candidate for the senior role.'
    }
  },
  {
    id: 'sample-2',
    candidateName: 'James Rodriguez',
    roleTitle: 'Backend Developer',
    jobDescription: 'Design and implement RESTful APIs and microservices',
    mode: 'voice',
    status: 'completed',
    messages: [
      { role: 'interviewer', content: 'Tell me about a challenging backend system you have designed.', timestamp: '2026-02-16T14:00:00Z', dimension: 'Technical Skills' },
      { role: 'candidate', content: 'I designed a real-time notification system handling 50K concurrent connections using WebSockets and Redis pub/sub for horizontal scaling.', timestamp: '2026-02-16T14:01:00Z' },
    ],
    transcript: 'Interviewer: Tell me about a challenging backend system you have designed.\nCandidate: I designed a real-time notification system handling 50K concurrent connections...',
    startedAt: '2026-02-16T14:00:00Z',
    completedAt: '2026-02-16T14:35:00Z',
    sessionId: 'sample-session-2',
    currentDimension: 'Conclusion',
    questionNumber: 10,
    totalQuestions: 10,
  },
  {
    id: 'sample-3',
    candidateName: 'Priya Sharma',
    roleTitle: 'Product Manager',
    jobDescription: 'Lead product strategy and roadmap for SaaS platform',
    mode: 'text',
    status: 'in_progress',
    messages: [
      { role: 'interviewer', content: 'Welcome, Priya. How do you prioritize features on a product roadmap?', timestamp: '2026-02-17T09:00:00Z', dimension: 'Role Fit' },
      { role: 'candidate', content: 'I use a combination of RICE scoring and stakeholder input. Revenue impact and customer feedback are key inputs to my prioritization framework.', timestamp: '2026-02-17T09:01:30Z' },
    ],
    transcript: '',
    startedAt: '2026-02-17T09:00:00Z',
    sessionId: 'sample-session-3',
    currentDimension: 'Role Fit',
    questionNumber: 3,
    totalQuestions: 15,
  }
]

// ============================================================
// Helpers
// ============================================================
function generateId(): string {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15)
}

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr)
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  } catch {
    return dateStr
  }
}

function formatTime(dateStr: string): string {
  try {
    const d = new Date(dateStr)
    return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
  } catch {
    return ''
  }
}

function getStatusColor(status: string): string {
  switch (status) {
    case 'in_progress': return 'bg-amber-900/40 text-amber-300 border-amber-700/50'
    case 'completed': return 'bg-blue-900/40 text-blue-300 border-blue-700/50'
    case 'evaluated': return 'bg-emerald-900/40 text-emerald-300 border-emerald-700/50'
    default: return 'bg-muted text-muted-foreground'
  }
}

function getRecommendationColor(rec: string): string {
  switch (rec) {
    case 'Strong Hire': return 'bg-emerald-900/50 text-emerald-300 border-emerald-600/50'
    case 'Hire': return 'bg-blue-900/50 text-blue-300 border-blue-600/50'
    case 'Consider': return 'bg-amber-900/50 text-amber-300 border-amber-600/50'
    case 'Do Not Hire': return 'bg-red-900/50 text-red-300 border-red-600/50'
    default: return 'bg-muted text-muted-foreground'
  }
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

// ============================================================
// Sub-components
// ============================================================
function SidebarNav({ screen, onNavigate, interviews, onSelectInterview }: {
  screen: Screen
  onNavigate: (s: Screen) => void
  interviews: Interview[]
  onSelectInterview: (iv: Interview) => void
}) {
  const navItems = [
    { id: 'dashboard' as Screen, label: 'Dashboard', icon: FiHome },
    { id: 'setup' as Screen, label: 'New Interview', icon: FiPlus },
  ]

  return (
    <div className="w-64 bg-card border-r border-border flex flex-col h-full shrink-0">
      <div className="p-6 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-accent/20 flex items-center justify-center">
            <HiOutlineBriefcase className="w-5 h-5 text-accent" />
          </div>
          <div>
            <h1 className="font-serif text-lg font-bold tracking-wide text-foreground">Interviewer Pro</h1>
            <p className="text-xs text-muted-foreground">AI-Powered Interviews</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon
          const isActive = screen === item.id || (item.id === 'dashboard' && ['review', 'scorecard', 'text-interview', 'voice-interview'].includes(screen))
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all duration-200 ${isActive ? 'bg-accent/20 text-accent' : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'}`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          )
        })}

        <Separator className="my-4" />

        <p className="px-4 text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Recent</p>
        <div className="space-y-1">
          {interviews.slice(0, 5).map((iv) => (
            <button
              key={iv.id}
              onClick={() => onSelectInterview(iv)}
              className="w-full flex items-center gap-2 px-4 py-2 rounded-lg text-xs text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-all"
            >
              {iv.mode === 'text' ? <FiMessageSquare className="w-3 h-3 shrink-0" /> : <FiPhone className="w-3 h-3 shrink-0" />}
              <span className="truncate">{iv.candidateName}</span>
            </button>
          ))}
        </div>
      </nav>

      <div className="p-4 border-t border-border">
        <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-2">Agents</p>
        <div className="space-y-1.5">
          {AGENTS_INFO.map((agent) => (
            <div key={agent.id} className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
              <span className="text-[10px] text-muted-foreground truncate">{agent.name}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function StatCard({ label, value, icon: Icon }: { label: string; value: string | number; icon: React.ComponentType<{ className?: string }> }) {
  return (
    <Card className="bg-card border-border">
      <CardContent className="p-4 flex items-center gap-4">
        <div className="w-10 h-10 rounded-lg bg-accent/15 flex items-center justify-center shrink-0">
          <Icon className="w-5 h-5 text-accent" />
        </div>
        <div>
          <p className="text-2xl font-serif font-bold text-foreground">{value}</p>
          <p className="text-xs text-muted-foreground">{label}</p>
        </div>
      </CardContent>
    </Card>
  )
}

function InterviewCard({ interview, onClick }: { interview: Interview; onClick: () => void }) {
  return (
    <Card className="bg-card border-border hover:border-accent/40 transition-all duration-200 cursor-pointer group" onClick={onClick}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-2">
            {interview.mode === 'text' ? (
              <FiMessageSquare className="w-4 h-4 text-muted-foreground" />
            ) : (
              <FiPhone className="w-4 h-4 text-muted-foreground" />
            )}
            <Badge variant="outline" className={`text-[10px] px-2 py-0 ${getStatusColor(interview.status)}`}>
              {interview.status === 'in_progress' ? 'In Progress' : interview.status === 'completed' ? 'Completed' : 'Evaluated'}
            </Badge>
          </div>
          {interview.evaluation && (
            <div className="text-right">
              <span className="text-xl font-serif font-bold text-accent">{interview.evaluation.overall_score}</span>
              <span className="text-xs text-muted-foreground">/100</span>
            </div>
          )}
        </div>
        <h3 className="font-serif font-semibold text-foreground mb-1 tracking-wide group-hover:text-accent transition-colors">{interview.candidateName}</h3>
        <p className="text-sm text-muted-foreground mb-3">{interview.roleTitle}</p>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <FiClock className="w-3 h-3" />
          <span>{formatDate(interview.startedAt)}</span>
        </div>
      </CardContent>
    </Card>
  )
}

function ScoreGauge({ score }: { score: number }) {
  const circumference = 2 * Math.PI * 54
  const offset = circumference - (score / 100) * circumference
  const color = score >= 80 ? '#10b981' : score >= 60 ? '#3b82f6' : score >= 40 ? '#f59e0b' : '#ef4444'

  return (
    <div className="relative w-36 h-36 mx-auto">
      <svg className="w-36 h-36 -rotate-90" viewBox="0 0 120 120">
        <circle cx="60" cy="60" r="54" fill="none" stroke="hsl(20 18% 16%)" strokeWidth="8" />
        <circle cx="60" cy="60" r="54" fill="none" stroke={color} strokeWidth="8" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={offset} className="transition-all duration-1000" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-serif font-bold text-foreground">{score}</span>
        <span className="text-xs text-muted-foreground">out of 100</span>
      </div>
    </div>
  )
}

function DimensionCard({ label, score, rationale, icon: Icon }: {
  label: string
  score: number
  rationale: string
  icon: React.ComponentType<{ className?: string }>
}) {
  const color = score >= 80 ? 'text-emerald-400' : score >= 60 ? 'text-blue-400' : score >= 40 ? 'text-amber-400' : 'text-red-400'
  return (
    <Card className="bg-card border-border">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Icon className="w-4 h-4 text-accent" />
            <span className="text-sm font-serif font-semibold tracking-wide text-foreground">{label}</span>
          </div>
          <span className={`text-lg font-bold ${color}`}>{score}</span>
        </div>
        <Progress value={score} className="h-2" />
        <p className="text-xs text-muted-foreground leading-relaxed">{rationale}</p>
      </CardContent>
    </Card>
  )
}

function AudioVisualizer({ isActive }: { isActive: boolean }) {
  const bars = [1, 2, 3, 4, 5, 6, 7, 8, 9]
  return (
    <div className="flex items-end justify-center gap-1.5 h-20">
      {bars.map((bar) => (
        <div
          key={bar}
          className={`w-2 rounded-full transition-all duration-200 ${isActive ? 'bg-accent' : 'bg-muted'}`}
          style={{
            height: isActive ? `${16 + Math.abs(Math.sin(bar * 0.8)) * 48}px` : '12px',
            animation: isActive ? `pulse ${0.5 + bar * 0.08}s ease-in-out infinite alternate` : 'none',
          }}
        />
      ))}
    </div>
  )
}

// ============================================================
// Main Page Component
// ============================================================
export default function Page() {
  // Navigation
  const [screen, setScreen] = useState<Screen>('dashboard')
  const [transitioning, setTransitioning] = useState(false)

  // Data
  const [interviews, setInterviews] = useState<Interview[]>([])
  const [activeInterviewId, setActiveInterviewId] = useState<string | null>(null)
  const [showSampleData, setShowSampleData] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')

  // Setup form
  const [setupForm, setSetupForm] = useState({ candidateName: '', roleTitle: '', jobDescription: '', mode: 'text' as 'text' | 'voice' })

  // Text interview state
  const [inputMessage, setInputMessage] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [chatError, setChatError] = useState<string | null>(null)
  const chatEndRef = useRef<HTMLDivElement>(null)

  // Voice interview state
  const [voiceConnected, setVoiceConnected] = useState(false)
  const [voiceConnecting, setVoiceConnecting] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const isMutedRef = useRef(false)
  const [voiceTranscript, setVoiceTranscript] = useState<Array<{ role: string; text: string }>>([])
  const [voiceError, setVoiceError] = useState<string | null>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const processorRef = useRef<ScriptProcessorNode | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const nextPlayTimeRef = useRef(0)
  const sampleRateRef = useRef(24000)

  // Evaluation state
  const [isEvaluating, setIsEvaluating] = useState(false)
  const [evalError, setEvalError] = useState<string | null>(null)

  // Agent activity
  const [agentSessionId, setAgentSessionId] = useState<string | null>(null)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [showActivityPanel, setShowActivityPanel] = useState(false)
  const agentActivity = useLyzrAgentEvents(agentSessionId)

  // Derived
  const activeInterview = interviews.find(iv => iv.id === activeInterviewId) ?? null
  const displayInterviews = showSampleData ? [...SAMPLE_INTERVIEWS, ...interviews] : interviews
  const filteredInterviews = displayInterviews.filter(iv => {
    const matchesSearch = !searchQuery || iv.candidateName.toLowerCase().includes(searchQuery.toLowerCase()) || iv.roleTitle.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesStatus = statusFilter === 'all' || iv.status === statusFilter
    return matchesSearch && matchesStatus
  })

  // Stats
  const totalCount = displayInterviews.length
  const pendingCount = displayInterviews.filter(iv => iv.status === 'completed').length
  const avgScore = (() => {
    const evaluated = displayInterviews.filter(iv => iv.evaluation)
    if (evaluated.length === 0) return 0
    return Math.round(evaluated.reduce((s, iv) => s + (iv.evaluation?.overall_score ?? 0), 0) / evaluated.length)
  })()

  // Persist to localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('ai-interviewer-interviews')
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed)) setInterviews(parsed)
      }
    } catch { /* ignore */ }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem('ai-interviewer-interviews', JSON.stringify(interviews))
    } catch { /* ignore */ }
  }, [interviews])

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [activeInterview?.messages])

  // Screen transition
  const navigateTo = useCallback((nextScreen: Screen) => {
    setTransitioning(true)
    setTimeout(() => {
      setScreen(nextScreen)
      setTransitioning(false)
    }, 150)
  }, [])

  // ============================================================
  // Interview lifecycle
  // ============================================================
  const startInterview = useCallback(async () => {
    const sessionId = 'session_' + generateId()
    const newInterview: Interview = {
      id: generateId(),
      candidateName: setupForm.candidateName,
      roleTitle: setupForm.roleTitle,
      jobDescription: setupForm.jobDescription,
      mode: setupForm.mode,
      status: 'in_progress',
      messages: [],
      transcript: '',
      startedAt: new Date().toISOString(),
      sessionId,
      currentDimension: 'Introduction',
      questionNumber: 0,
      totalQuestions: 15,
    }

    setInterviews(prev => [newInterview, ...prev])
    setActiveInterviewId(newInterview.id)
    setAgentSessionId(sessionId)

    if (setupForm.mode === 'text') {
      navigateTo('text-interview')
      setIsSending(true)
      setChatError(null)
      agentActivity.setProcessing(true)
      setActiveAgentId(TEXT_AGENT_ID)
      try {
        const initMsg = `Start a job interview for the role of "${setupForm.roleTitle}". The candidate is "${setupForm.candidateName}". Job description: ${setupForm.jobDescription}. Begin with an introduction and first question.`
        const result = await callAIAgent(initMsg, TEXT_AGENT_ID, { session_id: sessionId })
        if (result?.success) {
          const agentResponse = result?.response?.result
          const interviewerMessage = agentResponse?.message || result?.response?.message || 'Welcome! Let us begin the interview.'
          const currentDimension = agentResponse?.current_dimension || 'Introduction'
          const questionNumber = agentResponse?.question_number ?? 1
          const totalQuestions = agentResponse?.total_questions ?? 15

          const msg: Message = {
            role: 'interviewer',
            content: interviewerMessage,
            timestamp: new Date().toISOString(),
            dimension: currentDimension,
          }
          setInterviews(prev => prev.map(iv => iv.id === newInterview.id ? {
            ...iv,
            messages: [...iv.messages, msg],
            currentDimension,
            questionNumber,
            totalQuestions,
          } : iv))
          if (result?.session_id) setAgentSessionId(result.session_id)
        } else {
          setChatError(result?.error || 'Failed to start interview. Please try again.')
        }
      } catch {
        setChatError('Network error. Please check your connection and try again.')
      } finally {
        setIsSending(false)
        agentActivity.setProcessing(false)
      }
    } else {
      navigateTo('voice-interview')
    }
    setSetupForm({ candidateName: '', roleTitle: '', jobDescription: '', mode: 'text' })
  }, [setupForm, navigateTo, agentActivity])

  // Send text message
  const sendMessage = useCallback(async () => {
    if (!inputMessage.trim() || !activeInterview || isSending) return

    const userMsg: Message = {
      role: 'candidate',
      content: inputMessage.trim(),
      timestamp: new Date().toISOString(),
    }

    const currentId = activeInterview.id
    setInterviews(prev => prev.map(iv => iv.id === currentId ? {
      ...iv,
      messages: [...iv.messages, userMsg],
    } : iv))

    const msgText = inputMessage.trim()
    setInputMessage('')
    setIsSending(true)
    setChatError(null)
    agentActivity.setProcessing(true)
    setActiveAgentId(TEXT_AGENT_ID)

    try {
      const result = await callAIAgent(msgText, TEXT_AGENT_ID, { session_id: activeInterview.sessionId })
      if (result?.success) {
        const agentResponse = result?.response?.result
        const interviewerMessage = agentResponse?.message || result?.response?.message || ''
        const currentDimension = agentResponse?.current_dimension || activeInterview.currentDimension || 'General'
        const questionNumber = agentResponse?.question_number ?? (activeInterview.questionNumber ?? 0)
        const totalQuestions = agentResponse?.total_questions ?? (activeInterview.totalQuestions ?? 15)
        const isComplete = agentResponse?.is_complete === true

        const botMsg: Message = {
          role: 'interviewer',
          content: interviewerMessage,
          timestamp: new Date().toISOString(),
          dimension: currentDimension,
        }

        setInterviews(prev => prev.map(iv => iv.id === currentId ? {
          ...iv,
          messages: [...iv.messages, botMsg],
          currentDimension,
          questionNumber,
          totalQuestions,
          status: isComplete ? 'completed' : 'in_progress',
          completedAt: isComplete ? new Date().toISOString() : iv.completedAt,
        } : iv))

        if (result?.session_id) setAgentSessionId(result.session_id)

        if (isComplete) {
          setTimeout(() => navigateTo('review'), 1500)
        }
      } else {
        setChatError(result?.error || 'Failed to send message. Try again.')
      }
    } catch {
      setChatError('Network error. Please check your connection.')
    } finally {
      setIsSending(false)
      agentActivity.setProcessing(false)
    }
  }, [inputMessage, activeInterview, isSending, agentActivity, navigateTo])

  // End text interview manually
  const endTextInterview = useCallback(() => {
    if (!activeInterview) return
    setInterviews(prev => prev.map(iv => iv.id === activeInterview.id ? {
      ...iv,
      status: 'completed',
      completedAt: new Date().toISOString(),
    } : iv))
    navigateTo('review')
  }, [activeInterview, navigateTo])

  // ============================================================
  // Voice interview
  // ============================================================
  const activeInterviewRef = useRef(activeInterview)
  useEffect(() => {
    activeInterviewRef.current = activeInterview
  }, [activeInterview])

  const startVoiceSession = useCallback(async () => {
    const currentInterview = activeInterviewRef.current
    if (!currentInterview) return
    setVoiceConnecting(true)
    setVoiceError(null)
    setVoiceTranscript([])
    nextPlayTimeRef.current = 0

    try {
      const res = await fetch('https://voice-sip.studio.lyzr.ai/session/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId: VOICE_AGENT_ID }),
      })

      if (!res.ok) {
        throw new Error('Failed to start voice session: ' + res.status)
      }

      const data = await res.json()
      const wsUrl = data?.wsUrl
      const sampleRate = data?.audioConfig?.sampleRate || 24000
      sampleRateRef.current = sampleRate

      if (!wsUrl) throw new Error('No WebSocket URL returned from server')

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { sampleRate, channelCount: 1, echoCancellation: true, noiseSuppression: true }
      })
      streamRef.current = stream

      const audioCtx = new AudioContext({ sampleRate })
      audioContextRef.current = audioCtx
      const source = audioCtx.createMediaStreamSource(stream)
      const processor = audioCtx.createScriptProcessor(4096, 1, 1)
      processorRef.current = processor

      const silentGain = audioCtx.createGain()
      silentGain.gain.value = 0
      silentGain.connect(audioCtx.destination)
      source.connect(processor)
      processor.connect(silentGain)

      const ws = new WebSocket(wsUrl)
      wsRef.current = ws

      ws.onopen = () => {
        setVoiceConnected(true)
        setVoiceConnecting(false)
      }

      processor.onaudioprocess = (e) => {
        if (isMutedRef.current) return
        if (!ws || ws.readyState !== WebSocket.OPEN) return
        const inputData = e.inputBuffer.getChannelData(0)
        const pcm16 = new Int16Array(inputData.length)
        for (let i = 0; i < inputData.length; i++) {
          const s = Math.max(-1, Math.min(1, inputData[i]))
          pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF
        }
        const uint8 = new Uint8Array(pcm16.buffer)
        let binary = ''
        for (let i = 0; i < uint8.length; i++) {
          binary += String.fromCharCode(uint8[i])
        }
        const base64 = btoa(binary)
        ws.send(JSON.stringify({ type: 'audio', audio: base64, sampleRate }))
      }

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data)

          if (msg.type === 'audio' && msg.audio) {
            const raw = atob(msg.audio)
            const bytes = new Uint8Array(raw.length)
            for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
            const pcm16 = new Int16Array(bytes.buffer)
            const float32 = new Float32Array(pcm16.length)
            for (let i = 0; i < pcm16.length; i++) {
              float32[i] = pcm16[i] / 32768.0
            }

            if (audioContextRef.current) {
              const buffer = audioContextRef.current.createBuffer(1, float32.length, sampleRate)
              buffer.getChannelData(0).set(float32)
              const sourceNode = audioContextRef.current.createBufferSource()
              sourceNode.buffer = buffer
              sourceNode.connect(audioContextRef.current.destination)
              const now = audioContextRef.current.currentTime
              const startTime = Math.max(now, nextPlayTimeRef.current)
              sourceNode.start(startTime)
              nextPlayTimeRef.current = startTime + buffer.duration
            }
          }

          if (msg.type === 'transcript') {
            const role = msg.role === 'user' ? 'candidate' : 'interviewer'
            const text = msg.text || msg.transcript || ''
            if (text.trim()) {
              setVoiceTranscript(prev => [...prev, { role, text }])
              const iv = activeInterviewRef.current
              if (iv) {
                const vmsg: Message = {
                  role: role as 'interviewer' | 'candidate',
                  content: text,
                  timestamp: new Date().toISOString(),
                }
                setInterviews(prev => prev.map(item => item.id === iv.id ? {
                  ...item,
                  messages: [...item.messages, vmsg],
                  transcript: item.transcript + '\n' + (role === 'interviewer' ? 'Interviewer' : 'Candidate') + ': ' + text,
                } : item))
              }
            }
          }

          if (msg.type === 'error') {
            setVoiceError(msg.message || 'Voice error occurred')
          }
        } catch { /* ignore parse errors */ }
      }

      ws.onerror = () => {
        setVoiceError('WebSocket connection error')
        setVoiceConnected(false)
        setVoiceConnecting(false)
      }

      ws.onclose = () => {
        setVoiceConnected(false)
        setVoiceConnecting(false)
      }

    } catch (err) {
      setVoiceError(err instanceof Error ? err.message : 'Failed to start voice session')
      setVoiceConnecting(false)
    }
  }, [])

  const endVoiceSession = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close()
      wsRef.current = null
    }
    if (processorRef.current) {
      processorRef.current.disconnect()
      processorRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop())
      streamRef.current = null
    }
    if (audioContextRef.current) {
      audioContextRef.current.close()
      audioContextRef.current = null
    }
    nextPlayTimeRef.current = 0
    setVoiceConnected(false)
    setVoiceConnecting(false)

    if (activeInterview) {
      setInterviews(prev => prev.map(iv => iv.id === activeInterview.id ? {
        ...iv,
        status: 'completed',
        completedAt: new Date().toISOString(),
      } : iv))
    }
    navigateTo('review')
  }, [activeInterview, navigateTo])

  const toggleMute = useCallback(() => {
    setIsMuted(prev => {
      const next = !prev
      isMutedRef.current = next
      return next
    })
  }, [])

  // Cleanup voice on unmount
  useEffect(() => {
    return () => {
      if (wsRef.current) wsRef.current.close()
      if (processorRef.current) processorRef.current.disconnect()
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop())
      if (audioContextRef.current) audioContextRef.current.close()
    }
  }, [])

  // ============================================================
  // Evaluation
  // ============================================================
  const evaluateInterview = useCallback(async () => {
    if (!activeInterview) return
    setIsEvaluating(true)
    setEvalError(null)
    agentActivity.setProcessing(true)
    setActiveAgentId(EVAL_AGENT_ID)

    try {
      const transcript = Array.isArray(activeInterview.messages) ? activeInterview.messages.map(m =>
        (m.role === 'interviewer' ? 'Interviewer' : 'Candidate') + ': ' + m.content
      ).join('\n\n') : ''

      const prompt = 'Evaluate this job interview transcript for the role of "' + activeInterview.roleTitle + '".\n\nJob Description: ' + activeInterview.jobDescription + '\n\nCandidate: ' + activeInterview.candidateName + '\n\n--- TRANSCRIPT ---\n' + transcript + '\n--- END TRANSCRIPT ---\n\nProvide a comprehensive evaluation with scores for each dimension.'

      const result = await callAIAgent(prompt, EVAL_AGENT_ID)
      const currentId = activeInterview.id

      if (result?.success) {
        const evalData = result?.response?.result
        const evaluation: EvaluationResult = {
          overall_score: evalData?.overall_score ?? 0,
          technical_skills: evalData?.technical_skills ?? { score: 0, rationale: '' },
          communication: evalData?.communication ?? { score: 0, rationale: '' },
          behavioral_responses: evalData?.behavioral_responses ?? { score: 0, rationale: '' },
          role_fit: evalData?.role_fit ?? { score: 0, rationale: '' },
          adaptability: evalData?.adaptability ?? { score: 0, rationale: '' },
          strengths: Array.isArray(evalData?.strengths) ? evalData.strengths : [],
          weaknesses: Array.isArray(evalData?.weaknesses) ? evalData.weaknesses : [],
          hiring_recommendation: evalData?.hiring_recommendation ?? 'Consider',
          recommendation_summary: evalData?.recommendation_summary ?? '',
        }

        setInterviews(prev => prev.map(iv => iv.id === currentId ? {
          ...iv,
          status: 'evaluated' as const,
          evaluation,
        } : iv))

        if (result?.session_id) setAgentSessionId(result.session_id)
        navigateTo('scorecard')
      } else {
        setEvalError(result?.error || 'Evaluation failed. Please try again.')
      }
    } catch {
      setEvalError('Network error during evaluation. Please try again.')
    } finally {
      setIsEvaluating(false)
      agentActivity.setProcessing(false)
    }
  }, [activeInterview, agentActivity, navigateTo])

  // ============================================================
  // RENDER
  // ============================================================
  return (
    <div className="flex h-screen bg-background text-foreground overflow-hidden">
      <SidebarNav
        screen={screen}
        onNavigate={(s) => {
          if (s === 'dashboard') setActiveInterviewId(null)
          navigateTo(s)
        }}
        interviews={displayInterviews}
        onSelectInterview={(iv) => {
          setActiveInterviewId(iv.id)
          setAgentSessionId(iv.sessionId)
          if (iv.status === 'in_progress') {
            navigateTo(iv.mode === 'text' ? 'text-interview' : 'voice-interview')
          } else if (iv.status === 'evaluated') {
            navigateTo('scorecard')
          } else {
            navigateTo('review')
          }
        }}
      />

      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top header */}
        <header className="h-14 border-b border-border bg-card flex items-center justify-between px-6 shrink-0">
          <div className="flex items-center gap-3">
            {!['dashboard', 'setup'].includes(screen) && (
              <Button variant="ghost" size="sm" onClick={() => navigateTo('dashboard')} className="text-muted-foreground hover:text-foreground">
                <FiArrowLeft className="w-4 h-4 mr-1" /> Back
              </Button>
            )}
            <h2 className="font-serif text-sm font-semibold tracking-wide text-foreground">
              {screen === 'dashboard' && 'Dashboard'}
              {screen === 'setup' && 'New Interview'}
              {screen === 'text-interview' && 'Text Interview'}
              {screen === 'voice-interview' && 'Voice Interview'}
              {screen === 'review' && 'Interview Review'}
              {screen === 'scorecard' && 'Evaluation Scorecard'}
            </h2>
          </div>
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" onClick={() => setShowActivityPanel(!showActivityPanel)} className="text-muted-foreground hover:text-foreground">
              <FiActivity className="w-4 h-4 mr-1" /> Activity
            </Button>
            <div className="flex items-center gap-2">
              <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer select-none">Sample Data</Label>
              <Switch id="sample-toggle" checked={showSampleData} onCheckedChange={setShowSampleData} />
            </div>
          </div>
        </header>

        <div className="flex-1 flex overflow-hidden">
          <div className={`flex-1 overflow-y-auto transition-opacity duration-150 ${transitioning ? 'opacity-0' : 'opacity-100'}`}>

            {/* ===== DASHBOARD ===== */}
            {screen === 'dashboard' && (
              <div className="p-6 space-y-6 max-w-6xl mx-auto">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <StatCard label="Total Interviews" value={totalCount} icon={FiBarChart2} />
                  <StatCard label="Pending Evaluation" value={pendingCount} icon={FiClock} />
                  <StatCard label="Average Score" value={avgScore > 0 ? avgScore : '--'} icon={FiAward} />
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input placeholder="Search candidates or roles..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-10 bg-card border-border" />
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    {['all', 'in_progress', 'completed', 'evaluated'].map(s => (
                      <Button key={s} variant={statusFilter === s ? 'default' : 'outline'} size="sm" onClick={() => setStatusFilter(s)} className="text-xs">
                        {s === 'all' ? 'All' : s === 'in_progress' ? 'In Progress' : s === 'completed' ? 'Completed' : 'Evaluated'}
                      </Button>
                    ))}
                  </div>
                </div>

                <div className="flex justify-between items-center">
                  <h3 className="font-serif text-lg font-semibold tracking-wide">Interviews</h3>
                  <Button onClick={() => navigateTo('setup')} className="bg-accent hover:bg-accent/90 text-accent-foreground">
                    <FiPlus className="w-4 h-4 mr-2" /> New Interview
                  </Button>
                </div>

                {filteredInterviews.length === 0 ? (
                  <Card className="bg-card border-border">
                    <CardContent className="py-16 text-center">
                      <HiOutlineDocumentText className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                      <h3 className="font-serif text-lg font-semibold mb-2 text-foreground">No interviews yet</h3>
                      <p className="text-sm text-muted-foreground mb-6 leading-relaxed">Start your first AI-powered interview to see results here.</p>
                      <Button onClick={() => navigateTo('setup')} className="bg-accent hover:bg-accent/90 text-accent-foreground">
                        <FiPlus className="w-4 h-4 mr-2" /> Start First Interview
                      </Button>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredInterviews.map((iv) => (
                      <InterviewCard
                        key={iv.id}
                        interview={iv}
                        onClick={() => {
                          setActiveInterviewId(iv.id)
                          setAgentSessionId(iv.sessionId)
                          if (iv.status === 'in_progress') {
                            navigateTo(iv.mode === 'text' ? 'text-interview' : 'voice-interview')
                          } else if (iv.status === 'evaluated') {
                            navigateTo('scorecard')
                          } else {
                            navigateTo('review')
                          }
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ===== SETUP ===== */}
            {screen === 'setup' && (
              <div className="p-6 flex items-start justify-center min-h-full pt-12">
                <Card className="w-full max-w-lg bg-card border-border">
                  <CardHeader className="text-center">
                    <div className="w-14 h-14 rounded-xl bg-accent/15 flex items-center justify-center mx-auto mb-3">
                      <HiOutlineSparkles className="w-7 h-7 text-accent" />
                    </div>
                    <CardTitle className="font-serif text-xl tracking-wide">New Interview</CardTitle>
                    <CardDescription className="leading-relaxed">Configure the interview details and choose your preferred mode</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    <div className="space-y-2">
                      <Label htmlFor="candidateName" className="text-sm font-medium">Candidate Name</Label>
                      <Input id="candidateName" placeholder="Enter candidate full name" value={setupForm.candidateName} onChange={(e) => setSetupForm(prev => ({ ...prev, candidateName: e.target.value }))} className="bg-background border-border" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="roleTitle" className="text-sm font-medium">Role Title</Label>
                      <Input id="roleTitle" placeholder="e.g. Senior Frontend Engineer" value={setupForm.roleTitle} onChange={(e) => setSetupForm(prev => ({ ...prev, roleTitle: e.target.value }))} className="bg-background border-border" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="jobDesc" className="text-sm font-medium">Job Description</Label>
                      <Textarea id="jobDesc" placeholder="Describe the role responsibilities, requirements, and qualifications..." value={setupForm.jobDescription} onChange={(e) => setSetupForm(prev => ({ ...prev, jobDescription: e.target.value }))} className="bg-background border-border min-h-[120px]" rows={5} />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-sm font-medium">Interview Mode</Label>
                      <Tabs value={setupForm.mode} onValueChange={(v) => setSetupForm(prev => ({ ...prev, mode: v as 'text' | 'voice' }))}>
                        <TabsList className="w-full">
                          <TabsTrigger value="text" className="flex-1 gap-2">
                            <FiMessageSquare className="w-4 h-4" /> Text Interview
                          </TabsTrigger>
                          <TabsTrigger value="voice" className="flex-1 gap-2">
                            <FiMic className="w-4 h-4" /> Voice Interview
                          </TabsTrigger>
                        </TabsList>
                      </Tabs>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {setupForm.mode === 'text' ? 'Text-based interview with structured questions and typed responses.' : 'Voice-based interview using real-time audio communication.'}
                      </p>
                    </div>
                    <Button onClick={startInterview} disabled={!setupForm.candidateName.trim() || !setupForm.roleTitle.trim() || !setupForm.jobDescription.trim()} className="w-full bg-accent hover:bg-accent/90 text-accent-foreground py-3">
                      {setupForm.mode === 'text' ? (<><FiMessageSquare className="w-4 h-4 mr-2" /> Start Text Interview</>) : (<><FiMic className="w-4 h-4 mr-2" /> Start Voice Interview</>)}
                    </Button>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* ===== TEXT INTERVIEW ===== */}
            {screen === 'text-interview' && activeInterview && (
              <div className="flex flex-col h-full">
                <div className="px-6 py-3 border-b border-border bg-card shrink-0">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-3">
                      <FiUser className="w-4 h-4 text-muted-foreground" />
                      <span className="text-sm font-medium text-foreground">{activeInterview.candidateName}</span>
                      <span className="text-xs text-muted-foreground">for {activeInterview.roleTitle}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge variant="outline" className="text-xs bg-accent/10 text-accent border-accent/30">
                        {activeInterview.currentDimension || 'Introduction'}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        Q{activeInterview.questionNumber ?? 0}/{activeInterview.totalQuestions ?? 15}
                      </span>
                    </div>
                  </div>
                  <Progress value={((activeInterview.questionNumber ?? 0) / (activeInterview.totalQuestions ?? 15)) * 100} className="h-1.5" />
                </div>

                <ScrollArea className="flex-1 px-6">
                  <div className="py-4 space-y-4 max-w-3xl mx-auto">
                    {Array.isArray(activeInterview.messages) && activeInterview.messages.map((msg, idx) => (
                      <div key={idx} className={`flex ${msg.role === 'candidate' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[80%] rounded-2xl px-4 py-3 ${msg.role === 'interviewer' ? 'bg-accent/15 text-foreground rounded-bl-sm' : 'bg-muted text-foreground rounded-br-sm'}`}>
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            {msg.role === 'interviewer' ? (<HiOutlineBriefcase className="w-3 h-3 text-accent" />) : (<FiUser className="w-3 h-3 text-muted-foreground" />)}
                            <span className="text-[10px] font-medium text-muted-foreground">{msg.role === 'interviewer' ? 'Interviewer' : 'You'}</span>
                            {msg.dimension && (<Badge variant="outline" className="text-[9px] px-1.5 py-0 h-4 border-accent/30 text-accent">{msg.dimension}</Badge>)}
                            <span className="text-[10px] text-muted-foreground ml-auto">{formatTime(msg.timestamp)}</span>
                          </div>
                          <div className="text-sm leading-relaxed">{renderMarkdown(msg.content)}</div>
                        </div>
                      </div>
                    ))}

                    {isSending && (
                      <div className="flex justify-start">
                        <div className="bg-accent/15 rounded-2xl rounded-bl-sm px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-2 h-2 bg-accent rounded-full animate-bounce" />
                            <div className="w-2 h-2 bg-accent rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                            <div className="w-2 h-2 bg-accent rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                          </div>
                        </div>
                      </div>
                    )}

                    {chatError && (
                      <div className="flex items-center gap-2 p-3 rounded-lg bg-red-900/20 border border-red-800/30 text-red-300 text-sm">
                        <FiAlertCircle className="w-4 h-4 shrink-0" />
                        <span>{chatError}</span>
                        <Button variant="ghost" size="sm" onClick={() => setChatError(null)} className="ml-auto text-red-300 hover:text-red-200">Dismiss</Button>
                      </div>
                    )}
                    <div ref={chatEndRef} />
                  </div>
                </ScrollArea>

                <div className="px-6 py-4 border-t border-border bg-card shrink-0">
                  <div className="flex gap-3 max-w-3xl mx-auto">
                    <Input placeholder="Type your response..." value={inputMessage} onChange={(e) => setInputMessage(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() } }} disabled={isSending || activeInterview.status !== 'in_progress'} className="flex-1 bg-background border-border" />
                    <Button onClick={sendMessage} disabled={!inputMessage.trim() || isSending || activeInterview.status !== 'in_progress'} className="bg-accent hover:bg-accent/90 text-accent-foreground">
                      {isSending ? <FiLoader className="w-4 h-4 animate-spin" /> : <FiSend className="w-4 h-4" />}
                    </Button>
                    <Button variant="outline" onClick={endTextInterview} className="text-muted-foreground border-border hover:text-foreground">
                      End Interview
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* ===== VOICE INTERVIEW ===== */}
            {screen === 'voice-interview' && activeInterview && (
              <div className="flex flex-col h-full items-center">
                <div className="w-full px-6 py-3 border-b border-border bg-card shrink-0">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <FiUser className="w-4 h-4 text-muted-foreground" />
                      <span className="text-sm font-medium text-foreground">{activeInterview.candidateName}</span>
                      <span className="text-xs text-muted-foreground">for {activeInterview.roleTitle}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${voiceConnected ? 'bg-emerald-500 animate-pulse' : voiceConnecting ? 'bg-amber-500 animate-pulse' : 'bg-red-500'}`} />
                      <span className="text-xs text-muted-foreground">
                        {voiceConnected ? 'Connected' : voiceConnecting ? 'Connecting...' : 'Disconnected'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex-1 flex flex-col items-center justify-center gap-8 p-6 w-full max-w-lg">
                  <AudioVisualizer isActive={voiceConnected && !isMuted} />

                  <div className="relative">
                    {!voiceConnected && !voiceConnecting ? (
                      <button onClick={startVoiceSession} className="w-24 h-24 rounded-full bg-accent flex items-center justify-center text-accent-foreground shadow-lg shadow-accent/25 hover:shadow-accent/40 transition-all duration-300 hover:scale-105">
                        <FiPhone className="w-8 h-8" />
                      </button>
                    ) : voiceConnecting ? (
                      <div className="w-24 h-24 rounded-full bg-muted flex items-center justify-center">
                        <FiLoader className="w-8 h-8 text-muted-foreground animate-spin" />
                      </div>
                    ) : (
                      <button onClick={toggleMute} className={`w-24 h-24 rounded-full flex items-center justify-center shadow-lg transition-all duration-300 ${isMuted ? 'bg-red-900/50 text-red-300 shadow-red-500/20' : 'bg-accent text-accent-foreground shadow-accent/25'}`}>
                        {isMuted ? <FiMicOff className="w-8 h-8" /> : <FiMic className="w-8 h-8" />}
                      </button>
                    )}
                  </div>

                  <p className="text-sm text-muted-foreground text-center">
                    {!voiceConnected && !voiceConnecting && 'Tap to start voice interview'}
                    {voiceConnecting && 'Establishing connection...'}
                    {voiceConnected && !isMuted && 'Listening... Speak clearly'}
                    {voiceConnected && isMuted && 'Microphone muted. Tap to unmute.'}
                  </p>

                  {voiceError && (
                    <div className="w-full flex items-center gap-2 p-3 rounded-lg bg-red-900/20 border border-red-800/30 text-red-300 text-sm">
                      <FiAlertCircle className="w-4 h-4 shrink-0" />
                      <span>{voiceError}</span>
                    </div>
                  )}

                  {voiceConnected && (
                    <Button variant="outline" onClick={endVoiceSession} className="text-red-400 border-red-800/30 hover:bg-red-900/20 hover:text-red-300">
                      <FiPhoneOff className="w-4 h-4 mr-2" /> End Interview
                    </Button>
                  )}
                </div>

                <div className="w-full border-t border-border bg-card shrink-0">
                  <div className="px-6 py-2 flex items-center gap-2 border-b border-border">
                    <FiVolume2 className="w-3 h-3 text-muted-foreground" />
                    <span className="text-xs font-medium text-muted-foreground">Live Transcript</span>
                  </div>
                  <ScrollArea className="h-48 px-6 py-2">
                    {voiceTranscript.length === 0 ? (
                      <p className="text-xs text-muted-foreground text-center py-4">Transcript will appear here as the conversation progresses...</p>
                    ) : (
                      <div className="space-y-2">
                        {voiceTranscript.map((t, i) => (
                          <div key={i} className="text-sm leading-relaxed">
                            <span className={`font-medium ${t.role === 'interviewer' ? 'text-accent' : 'text-foreground'}`}>
                              {t.role === 'interviewer' ? 'Interviewer' : 'You'}:
                            </span>{' '}
                            <span className="text-muted-foreground">{t.text}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </ScrollArea>
                </div>
              </div>
            )}

            {/* ===== REVIEW ===== */}
            {screen === 'review' && activeInterview && (
              <div className="p-6 max-w-5xl mx-auto space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <Card className="bg-card border-border lg:col-span-1">
                    <CardHeader>
                      <CardTitle className="font-serif text-base tracking-wide">Interview Details</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div>
                        <Label className="text-xs text-muted-foreground">Candidate</Label>
                        <p className="text-sm font-medium text-foreground">{activeInterview.candidateName}</p>
                      </div>
                      <div>
                        <Label className="text-xs text-muted-foreground">Role</Label>
                        <p className="text-sm font-medium text-foreground">{activeInterview.roleTitle}</p>
                      </div>
                      <div>
                        <Label className="text-xs text-muted-foreground">Date</Label>
                        <p className="text-sm text-foreground">{formatDate(activeInterview.startedAt)}</p>
                      </div>
                      {activeInterview.completedAt && (
                        <div>
                          <Label className="text-xs text-muted-foreground">Duration</Label>
                          <p className="text-sm text-foreground">
                            {(() => {
                              try {
                                const ms = new Date(activeInterview.completedAt).getTime() - new Date(activeInterview.startedAt).getTime()
                                const mins = Math.round(ms / 60000)
                                return mins + ' minutes'
                              } catch { return 'N/A' }
                            })()}
                          </p>
                        </div>
                      )}
                      <div>
                        <Label className="text-xs text-muted-foreground">Mode</Label>
                        <div className="flex items-center gap-2 mt-1">
                          {activeInterview.mode === 'text' ? <FiMessageSquare className="w-4 h-4 text-muted-foreground" /> : <FiPhone className="w-4 h-4 text-muted-foreground" />}
                          <span className="text-sm text-foreground capitalize">{activeInterview.mode}</span>
                        </div>
                      </div>
                      <div>
                        <Label className="text-xs text-muted-foreground">Status</Label>
                        <div className="mt-1">
                          <Badge variant="outline" className={`text-xs ${getStatusColor(activeInterview.status)}`}>
                            {activeInterview.status === 'in_progress' ? 'In Progress' : activeInterview.status === 'completed' ? 'Completed' : 'Evaluated'}
                          </Badge>
                        </div>
                      </div>
                      <Separator />
                      {activeInterview.status === 'completed' && (
                        <div className="space-y-3">
                          <Button onClick={evaluateInterview} disabled={isEvaluating} className="w-full bg-accent hover:bg-accent/90 text-accent-foreground">
                            {isEvaluating ? (<><FiLoader className="w-4 h-4 mr-2 animate-spin" /> Evaluating...</>) : (<><FiAward className="w-4 h-4 mr-2" /> Evaluate Interview</>)}
                          </Button>
                          {evalError && (
                            <div className="flex items-start gap-2 p-3 rounded-lg bg-red-900/20 border border-red-800/30 text-red-300 text-xs">
                              <FiAlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                              <div>
                                <p>{evalError}</p>
                                <button onClick={evaluateInterview} className="text-red-300 hover:text-red-200 underline text-xs mt-1">Retry</button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                      {activeInterview.status === 'evaluated' && (
                        <Button onClick={() => navigateTo('scorecard')} className="w-full bg-accent hover:bg-accent/90 text-accent-foreground">
                          <FiBarChart2 className="w-4 h-4 mr-2" /> View Scorecard
                        </Button>
                      )}
                    </CardContent>
                  </Card>

                  <Card className="bg-card border-border lg:col-span-2">
                    <CardHeader>
                      <CardTitle className="font-serif text-base tracking-wide">Interview Transcript</CardTitle>
                      <CardDescription>{Array.isArray(activeInterview.messages) ? activeInterview.messages.length : 0} messages</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <ScrollArea className="h-[500px] pr-4">
                        <div className="space-y-4">
                          {Array.isArray(activeInterview.messages) && activeInterview.messages.length > 0 ? (
                            activeInterview.messages.map((msg, idx) => (
                              <div key={idx} className="flex gap-3">
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${msg.role === 'interviewer' ? 'bg-accent/15' : 'bg-muted'}`}>
                                  {msg.role === 'interviewer' ? (<HiOutlineBriefcase className="w-4 h-4 text-accent" />) : (<FiUser className="w-4 h-4 text-muted-foreground" />)}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                                    <span className="text-xs font-medium text-foreground">{msg.role === 'interviewer' ? 'Interviewer' : activeInterview.candidateName}</span>
                                    {msg.dimension && (<Badge variant="outline" className="text-[9px] px-1.5 py-0 h-4 border-accent/30 text-accent">{msg.dimension}</Badge>)}
                                    <span className="text-[10px] text-muted-foreground">{formatTime(msg.timestamp)}</span>
                                  </div>
                                  <div className="text-sm text-muted-foreground leading-relaxed">{renderMarkdown(msg.content)}</div>
                                </div>
                              </div>
                            ))
                          ) : (
                            <p className="text-sm text-muted-foreground text-center py-8">No messages recorded</p>
                          )}
                        </div>
                      </ScrollArea>
                    </CardContent>
                  </Card>
                </div>

                {isEvaluating && (
                  <Card className="bg-card border-border">
                    <CardContent className="py-8 text-center space-y-4">
                      <FiLoader className="w-8 h-8 mx-auto text-accent animate-spin" />
                      <div>
                        <h3 className="font-serif text-base font-semibold text-foreground">Evaluating Responses</h3>
                        <p className="text-sm text-muted-foreground leading-relaxed">Analyzing interview transcript across multiple dimensions...</p>
                      </div>
                      <div className="flex justify-center gap-6 text-xs text-muted-foreground flex-wrap">
                        <span>Technical Skills</span>
                        <span>Communication</span>
                        <span>Behavioral</span>
                        <span>Role Fit</span>
                        <span>Adaptability</span>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}

            {/* ===== SCORECARD ===== */}
            {screen === 'scorecard' && activeInterview?.evaluation && (
              <div className="p-6 max-w-5xl mx-auto space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <Card className="bg-card border-border">
                    <CardContent className="py-8 text-center">
                      <h3 className="font-serif text-sm font-medium tracking-wide text-muted-foreground mb-4">Overall Score</h3>
                      <ScoreGauge score={activeInterview.evaluation.overall_score} />
                      <div className="mt-4">
                        <p className="text-sm text-foreground font-medium">{activeInterview.candidateName}</p>
                        <p className="text-xs text-muted-foreground">{activeInterview.roleTitle}</p>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="bg-card border-border flex flex-col justify-center">
                    <CardContent className="py-8 text-center space-y-4">
                      <h3 className="font-serif text-sm font-medium tracking-wide text-muted-foreground">Hiring Recommendation</h3>
                      <div>
                        <Badge className={`text-lg px-6 py-2 ${getRecommendationColor(activeInterview.evaluation.hiring_recommendation)}`}>
                          {activeInterview.evaluation.hiring_recommendation}
                        </Badge>
                      </div>
                      <div className="text-sm text-muted-foreground leading-relaxed px-4">
                        {renderMarkdown(activeInterview.evaluation.recommendation_summary)}
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <h3 className="font-serif text-lg font-semibold tracking-wide text-foreground">Dimension Scores</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <DimensionCard label="Technical Skills" score={activeInterview.evaluation.technical_skills?.score ?? 0} rationale={activeInterview.evaluation.technical_skills?.rationale ?? ''} icon={FiBarChart2} />
                  <DimensionCard label="Communication" score={activeInterview.evaluation.communication?.score ?? 0} rationale={activeInterview.evaluation.communication?.rationale ?? ''} icon={FiMessageSquare} />
                  <DimensionCard label="Behavioral" score={activeInterview.evaluation.behavioral_responses?.score ?? 0} rationale={activeInterview.evaluation.behavioral_responses?.rationale ?? ''} icon={FiUser} />
                  <DimensionCard label="Role Fit" score={activeInterview.evaluation.role_fit?.score ?? 0} rationale={activeInterview.evaluation.role_fit?.rationale ?? ''} icon={HiOutlineBriefcase} />
                  <DimensionCard label="Adaptability" score={activeInterview.evaluation.adaptability?.score ?? 0} rationale={activeInterview.evaluation.adaptability?.rationale ?? ''} icon={FiActivity} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <Card className="bg-card border-border">
                    <CardHeader>
                      <CardTitle className="font-serif text-base tracking-wide flex items-center gap-2">
                        <FiCheckCircle className="w-4 h-4 text-emerald-400" /> Strengths
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ul className="space-y-2">
                        {Array.isArray(activeInterview.evaluation.strengths) && activeInterview.evaluation.strengths.length > 0 ? (
                          activeInterview.evaluation.strengths.map((s, i) => (
                            <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground leading-relaxed">
                              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-2 shrink-0" />
                              {s}
                            </li>
                          ))
                        ) : (
                          <li className="text-sm text-muted-foreground">No strengths data available</li>
                        )}
                      </ul>
                    </CardContent>
                  </Card>

                  <Card className="bg-card border-border">
                    <CardHeader>
                      <CardTitle className="font-serif text-base tracking-wide flex items-center gap-2">
                        <FiXCircle className="w-4 h-4 text-amber-400" /> Areas for Improvement
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ul className="space-y-2">
                        {Array.isArray(activeInterview.evaluation.weaknesses) && activeInterview.evaluation.weaknesses.length > 0 ? (
                          activeInterview.evaluation.weaknesses.map((w, i) => (
                            <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground leading-relaxed">
                              <div className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-2 shrink-0" />
                              {w}
                            </li>
                          ))
                        ) : (
                          <li className="text-sm text-muted-foreground">No improvement areas identified</li>
                        )}
                      </ul>
                    </CardContent>
                  </Card>
                </div>

                <div className="flex justify-center gap-4 pt-4">
                  <Button variant="outline" onClick={() => navigateTo('review')} className="border-border text-muted-foreground hover:text-foreground">
                    <FiArrowLeft className="w-4 h-4 mr-2" /> Back to Review
                  </Button>
                  <Button onClick={() => { setActiveInterviewId(null); navigateTo('dashboard') }} className="bg-accent hover:bg-accent/90 text-accent-foreground">
                    <FiHome className="w-4 h-4 mr-2" /> Back to Dashboard
                  </Button>
                </div>
              </div>
            )}

            {/* Scorecard with no evaluation */}
            {screen === 'scorecard' && activeInterview && !activeInterview.evaluation && (
              <div className="p-6 flex items-center justify-center min-h-full">
                <Card className="bg-card border-border max-w-md">
                  <CardContent className="py-12 text-center space-y-4">
                    <FiAward className="w-12 h-12 mx-auto text-muted-foreground" />
                    <h3 className="font-serif text-lg font-semibold text-foreground">No Evaluation Available</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">This interview has not been evaluated yet. Go to the review screen to run an evaluation.</p>
                    <Button onClick={() => navigateTo('review')} className="bg-accent hover:bg-accent/90 text-accent-foreground">
                      <FiArrowLeft className="w-4 h-4 mr-2" /> Go to Review
                    </Button>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* No interview selected on review/scorecard */}
            {(screen === 'review' || screen === 'scorecard') && !activeInterview && (
              <div className="p-6 flex items-center justify-center min-h-full">
                <Card className="bg-card border-border max-w-md">
                  <CardContent className="py-12 text-center space-y-4">
                    <HiOutlineDocumentText className="w-12 h-12 mx-auto text-muted-foreground" />
                    <h3 className="font-serif text-lg font-semibold text-foreground">No Interview Selected</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">Select an interview from the dashboard to view its details.</p>
                    <Button onClick={() => navigateTo('dashboard')} className="bg-accent hover:bg-accent/90 text-accent-foreground">
                      <FiHome className="w-4 h-4 mr-2" /> Go to Dashboard
                    </Button>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>

          {/* Agent Activity Panel */}
          {showActivityPanel && (
            <div className="w-80 border-l border-border shrink-0 overflow-hidden">
              <AgentActivityPanel
                isConnected={agentActivity.isConnected}
                events={agentActivity.events}
                thinkingEvents={agentActivity.thinkingEvents}
                lastThinkingMessage={agentActivity.lastThinkingMessage}
                activeAgentId={activeAgentId}
                activeAgentName={AGENTS_INFO.find(a => a.id === activeAgentId)?.name ?? agentActivity.activeAgentName}
                isProcessing={agentActivity.isProcessing}
                className="h-full"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
