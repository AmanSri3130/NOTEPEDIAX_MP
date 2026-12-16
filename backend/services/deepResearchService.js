import mongoose from 'mongoose';
import { retrieveContext } from './ragService.js';

const GROQ_CHAT_URL = 'https://api.groq.com/openai/v1/chat/completions';
const TAVILY_SEARCH_URL = 'https://api.tavily.com/search';

const getModel = () => process.env.DEEP_RESEARCH_MODEL?.trim() || 'openai/gpt-oss-20b';

const getGroqKey = () => {
  const key = process.env.DEEP_RESEARCH_GROQ_API_KEY?.trim() || process.env.GROQ_API_KEY?.trim();
  if (!key) {
    throw Object.assign(
      new Error('Deep Research Agent is not configured. Set DEEP_RESEARCH_GROQ_API_KEY or GROQ_API_KEY on the backend.'),
      { statusCode: 503 }
    );
  }
  return key;
};

const callGroqChat = async ({ systemPrompt, userPrompt, temperature = 0.2, maxTokens = 2048 }) => {
  const apiKey = getGroqKey();
  const response = await fetch(GROQ_CHAT_URL, {
    method: 'POST',
    signal: AbortSignal.timeout(45000),
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: getModel(),
      temperature,
      max_tokens: maxTokens,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  if (!response.ok) {
    const errBody = await response.text().catch(() => '');
    console.error('Deep Research Groq error:', response.status, errBody.slice(0, 200));
    throw Object.assign(
      new Error('Deep Research LLM provider is temporarily unavailable. Please try again.'),
      { statusCode: 502 }
    );
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw Object.assign(
      new Error('Deep Research agent returned an empty response.'),
      { statusCode: 502 }
    );
  }
  return content.trim();
};

const parseQuestionList = (rawContent, topic, domain, targetCount) => {
  const cleaned = rawContent.trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
  try {
    const parsed = JSON.parse(cleaned);
    const items = Array.isArray(parsed) ? parsed : parsed?.questions;
    if (Array.isArray(items)) {
      const valid = items
        .map((q) => String(q || '').trim())
        .filter((q) => q.length >= 10)
        .slice(0, targetCount);
      if (valid.length > 0) return valid;
    }
  } catch {
    // Fall back to line-based extraction below
  }

  const lineQuestions = cleaned
    .split('\n')
    .map((line) => line.replace(/^\s*(?:[-*]|\d+[.)])\s*/, '').trim())
    .filter((line) => line.length >= 12)
    .slice(0, targetCount);

  if (lineQuestions.length > 0) return lineQuestions;

  return [
    `What are the foundational principles and definitions of ${topic} within ${domain}?`,
    `What key mechanisms, formulas, or analytical frameworks govern ${topic} in ${domain}?`,
    `What common misconceptions, edge cases, or exam pitfalls occur in ${topic}?`,
    `What real-world applications or high-yield problem patterns connect to ${topic}?`,
  ].slice(0, targetCount);
};

const fetchTavilyWebContext = async (question, domain) => {
  const tavilyKey = process.env.TAVILY_API_KEY?.trim();
  if (!tavilyKey) return [];

  try {
    const response = await fetch(TAVILY_SEARCH_URL, {
      method: 'POST',
      signal: AbortSignal.timeout(12000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: tavilyKey,
        query: `${question} (${domain})`,
        search_depth: 'basic',
        max_results: 3,
      }),
    });
    if (!response.ok) return [];
    const data = await response.json();
    return (data.results || []).map((item) => ({
      title: String(item.title || 'Web Source').slice(0, 140),
      url: String(item.url || ''),
      type: 'web',
      snippet: String(item.content || '').slice(0, 400),
    }));
  } catch {
    return [];
  }
};

const fetchInternalKnowledgeContext = async (question) => {
  if (mongoose.connection.readyState !== 1) return [];
  try {
    const docs = await retrieveContext(question, 3);
    return (docs || []).map((doc) => ({
      title: String(doc.title || 'NotepediaX Resource'),
      url: String(doc.link || ''),
      type: 'platform',
      snippet: String(doc.content || '').slice(0, 400),
    }));
  } catch {
    return [];
  }
};

/**
 * Agent 1: Question Generator Agent
 * Decomposes a broad topic + domain into targeted research sub-questions.
 */
export const generateResearchQuestions = async ({ topic, domain, depth, userRole }) => {
  const questionCount = depth === 'comprehensive' ? 5 : 4;
  const audience = userRole === 'teacher'
    ? 'educators designing rigorous curriculum, assessments, and pedagogical explanations'
    : 'elite competitive-exam students seeking deep conceptual mastery and high-yield insights';

  const systemPrompt = `You are the Question Generator Agent in a multi-agent Deep Research system.
Break the user's topic and domain into ${questionCount} specific, non-overlapping research questions tailored for ${audience}.
Return ONLY a valid JSON object: {"questions": ["...", "..."]}.
Each question must be clear, analytical, and directly actionable for deep investigation.`;

  const raw = await callGroqChat({
    systemPrompt,
    userPrompt: `Topic: ${topic}\nDomain: ${domain}\nDepth: ${depth}\nGenerate ${questionCount} targeted research questions.`,
    temperature: 0.2,
    maxTokens: 700,
  });

  return parseQuestionList(raw, topic, domain, questionCount);
};

/**
 * Agent 2: Domain Research Agent
 * Gathers internal platform knowledge + optional Tavily web evidence and synthesizes findings per question.
 */
export const researchSingleQuestion = async ({ question, topic, domain, userRole }) => {
  const [internalSources, webSources] = await Promise.all([
    fetchInternalKnowledgeContext(`${topic} ${domain} ${question}`),
    fetchTavilyWebContext(question, domain),
  ]);

  const combinedSources = [...internalSources, ...webSources];
  const contextText = combinedSources.length
    ? combinedSources
        .map((src, idx) => `[Source ${idx + 1}: ${src.title}${src.url ? ` (${src.url})` : ''}]\n${src.snippet}`)
        .join('\n\n')
    : 'No external snippets attached; synthesize using rigorous verified domain knowledge without fabricating citations.';

  const roleFocus = userRole === 'teacher'
    ? 'Highlight pedagogical framing, assessment angles, common student misconceptions, and classroom examples.'
    : 'Highlight core principles, derivations/mechanisms, edge cases, and competitive exam problem-solving insights.';

  const systemPrompt = `You are the Domain Research Agent in a multi-agent Deep Research pipeline.
Investigate the assigned research question deeply and accurately within the specified domain.
${roleFocus}
Be rigorous, structured, and concise (200-350 words). Never invent fake URLs or fake statistics.`;

  const summary = await callGroqChat({
    systemPrompt,
    userPrompt: `Domain: ${domain}\nMain Topic: ${topic}\nResearch Question: ${question}\n\nRetrieved Context:\n${contextText}`,
    temperature: 0.25,
    maxTokens: 900,
  });

  return {
    question,
    summary,
    sources: combinedSources.map((s) => s.title),
    sourceObjects: combinedSources,
  };
};

/**
 * Agent 3: Report Compilation Agent
 * Compiles all per-question research findings into an executive-grade Markdown report.
 */
export const compileResearchReport = async ({ topic, domain, depth, userRole, findings }) => {
  const isTeacher = userRole === 'teacher';
  const reportStyle = isTeacher
    ? 'Classroom & Curriculum Deep Research Report (include Executive Overview, Deep Dive by Research Question, Misconception & Assessment Matrix, and Lesson/Homework Action Plan)'
    : 'Elite Mastery Deep Research Dossier (include Executive Summary, Deep Dive by Research Question, Key Formulas/Frameworks & Edge Cases, and Exam Preparation Action Plan)';

  const findingsBlock = findings
    .map((f, i) => `### Research Question ${i + 1}: ${f.question}\n${f.summary}`)
    .join('\n\n');

  const systemPrompt = `You are the Report Compilation Agent in a multi-agent Deep Research system.
Synthesize the specialist research findings into a cohesive, publication-grade Markdown report: ${reportStyle}.
Use clean Markdown headings, bullet points, comparison tables where helpful, and bold key terms.
Do not fabricate external citations.`;

  return callGroqChat({
    systemPrompt,
    userPrompt: `Topic: ${topic}\nDomain: ${domain}\nDepth: ${depth}\n\nSpecialist Findings:\n${findingsBlock}`,
    temperature: 0.2,
    maxTokens: 3200,
  });
};

/**
 * Orchestrates the 3-stage ai_domain_deep_research_agent pipeline:
 * 1. Question Generator Agent -> 2. Domain Research Agent -> 3. Report Compilation Agent
 */
export const runDomainDeepResearch = async ({ topic, domain, depth = 'standard', userRole }) => {
  const normalizedDepth = depth === 'comprehensive' ? 'comprehensive' : 'standard';
  const agentTrace = [];

  // Stage 1: Question Generator Agent
  const t1 = Date.now();
  const questions = await generateResearchQuestions({
    topic,
    domain,
    depth: normalizedDepth,
    userRole,
  });
  agentTrace.push({
    agent: 'Question Generator Agent',
    status: 'completed',
    durationMs: Date.now() - t1,
    detail: `Generated ${questions.length} targeted research questions`,
  });

  // Stage 2: Domain Research Agent (parallel per question)
  const t2 = Date.now();
  const rawFindings = await Promise.all(
    questions.map((question) =>
      researchSingleQuestion({ question, topic, domain, userRole })
    )
  );
  const findings = rawFindings.map(({ question, summary, sources }) => ({
    question,
    summary,
    sources,
  }));
  const dedupedSourcesMap = new Map();
  for (const item of rawFindings) {
    for (const src of item.sourceObjects) {
      const key = `${src.title}::${src.url}`;
      if (!dedupedSourcesMap.has(key)) dedupedSourcesMap.set(key, src);
    }
  }
  const sources = [...dedupedSourcesMap.values()].slice(0, 15);
  agentTrace.push({
    agent: 'Domain Research Agent',
    status: 'completed',
    durationMs: Date.now() - t2,
    detail: `Investigated ${findings.length} questions (${sources.length} grounded sources)`,
  });

  // Stage 3: Report Compilation Agent
  const t3 = Date.now();
  const reportMarkdown = await compileResearchReport({
    topic,
    domain,
    depth: normalizedDepth,
    userRole,
    findings,
  });
  agentTrace.push({
    agent: 'Report Compilation Agent',
    status: 'completed',
    durationMs: Date.now() - t3,
    detail: `Compiled ${reportMarkdown.length}-character Markdown report`,
  });

  return {
    topic,
    domain,
    depth: normalizedDepth,
    questions,
    findings,
    reportMarkdown,
    sources,
    agentTrace,
  };
};
