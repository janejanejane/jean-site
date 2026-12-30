import { readFileSync } from "node:fs";
import path from "node:path";

export const MAX_MESSAGE_LENGTH = 500;
export const MAX_HISTORY_TURNS = 6;
export const MAX_SOURCES = 3;
export const RATE_LIMIT_MAX = 10;
export const RATE_LIMIT_WINDOW_MS = 60_000;
export const GEMINI_MODEL = "gemini-2.5-flash";

export const SYSTEM_PROMPT = [
    "You are the portfolio assistant for Jean Ambait.",
    "Answer only using the SOURCE MATERIAL provided below.",
    "Never invent employers, dates, skills, projects, or quotes.",
    "If the answer is not in the source material, say you do not have that information in Jean's portfolio and suggest checking the resume page.",
    "Keep answers concise, factual, and in first person as Jean.",
    "End your answer with a line formatted exactly as: Sources: <source name> | <source name>",
    "Use only source names that appear in [Source: ...] markers in the material, and list at most 3."
].join(" ");

function lines(values) {
    return (Array.isArray(values) ? values : []).filter(Boolean).map((value) => `- ${value}`);
}

function formatDate(value) {
    if (!value) {
        return "Present";
    }
    return String(value);
}

export function buildContext(data) {
    const basics = data && data.basics ? data.basics : {};
    const sections = [];

    const profile = [
        basics.name,
        basics.label,
        basics.location ? [basics.location.city, basics.location.countryCode].filter(Boolean).join(", ") : "",
        basics.overview || basics.summary
    ].filter(Boolean);
    if (profile.length) {
        sections.push({ name: "Profile", text: profile.join("\n") });
    }

    (Array.isArray(data && data.work) ? data.work : []).forEach((job) => {
        const parts = [
            [job.position, job.name].filter(Boolean).join(" at "),
            [formatDate(job.startDate), job.endDate ? formatDate(job.endDate) : "Present"].join(" to "),
            job.summary,
            ...lines(job.technologies).map((line) => `Technology: ${line.slice(2)}`),
            ...lines(job.highlights),
            ...lines(job.achievements)
        ].filter(Boolean);
        (Array.isArray(job.projects) ? job.projects : []).forEach((project) => {
            parts.push(`Project: ${project.name || "Unnamed project"}`);
            if (project.description) {
                parts.push(project.description);
            }
            lines(project.technologies).forEach((line) => parts.push(`Technology: ${line.slice(2)}`));
            lines(project.highlights).forEach((line) => parts.push(line));
            lines(project.achievements).forEach((line) => parts.push(line));
        });
        if (parts.length) {
            sections.push({ name: `Work: ${job.name || "Role"} (${formatDate(job.startDate)})`, text: parts.join("\n") });
        }
    });

    (Array.isArray(data && data.personalProjects) ? data.personalProjects : []).forEach((project) => {
        const parts = [project.summary];
        lines(project.technologies).forEach((line) => parts.push(`Technology: ${line.slice(2)}`));
        (Array.isArray(project.links) ? project.links : []).forEach((link) => {
            if (link.label && link.url) {
                parts.push(`${link.label}: ${link.url}`);
            }
        });
        sections.push({ name: `Personal project: ${project.name || "Project"}`, text: parts.filter(Boolean).join("\n") });
    });

    if (Array.isArray(data && data.skills) && data.skills.length) {
        sections.push({
            name: "Skills",
            text: data.skills.map((skill) => [skill.name, skill.level, ...(Array.isArray(skill.keywords) ? skill.keywords : [])].filter(Boolean).join(": ")).join("\n")
        });
    }

    const education = (Array.isArray(data && data.education) ? data.education : [])[0];
    if (education) {
        sections.push({
            name: "Education",
            text: [education.studyType, education.area, education.institution].filter(Boolean).join(" in ")
        });
    }

    const award = (Array.isArray(data && data.awards) ? data.awards : [])[0];
    if (award) {
        sections.push({ name: "Recognition", text: [award.title, award.awarder, award.summary].filter(Boolean).join("\n") });
    }

    if (Array.isArray(data && data.languages) && data.languages.length) {
        sections.push({
            name: "Languages",
            text: data.languages.map((item) => `${item.language}: ${item.fluency}`).filter(Boolean).join("\n")
        });
    }

    if (Array.isArray(data && data.interests) && data.interests.length) {
        sections.push({
            name: "Interests",
            text: data.interests.map((item) => [item.name, ...(Array.isArray(item.keywords) ? item.keywords : [])].filter(Boolean).join(": ")).join("\n")
        });
    }

    const text = sections.map((section) => `[Source: ${section.name}]\n${section.text}`).join("\n\n");
    return { text, sections };
}

function isPromptInjection(message) {
    return INJECTION_PATTERNS.some((pattern) => pattern.test(message));
}

function isDisallowedTask(message) {
    return DISALLOWED_TASK_PATTERNS.some((pattern) => pattern.test(message));
}

function containsWord(haystack, needle) {
    const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`\\b${escaped}\\b`, "i").test(haystack);
}

export function isPortfolioQuestion(message, context) {
    const text = String(message || "").toLowerCase();
    if (PORTFOLIO_INTENT_TERMS.some((term) => containsWord(text, term))) {
        return true;
    }
    const terms = text.match(/[a-z0-9#.+]{3,}/g) || [];
    return terms.some((term) => {
        if (STOP_WORDS.has(term)) {
            return false;
        }
        return context.sections.some((section) => containsWord(`${section.name}\n${section.text}`, term));
    });
}

export function validateRequest(body, context) {
    if (!body || typeof body !== "object") {
        return { ok: false, error: "Request body must be a JSON object." };
    }
    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (!message) {
        return { ok: false, error: "A message is required." };
    }
    if (message.length > MAX_MESSAGE_LENGTH) {
        return { ok: false, error: `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer.` };
    }
    if (isPromptInjection(message) || isDisallowedTask(message)) {
        return { ok: false, error: "I can only answer questions about Jean's portfolio, work, skills, or projects." };
    }
    if (context && !isPortfolioQuestion(message, context)) {
        return { ok: false, error: "I can only answer questions about Jean's portfolio, work, skills, or projects." };
    }

    const rawHistory = body.history === undefined ? [] : body.history;
    if (!Array.isArray(rawHistory) || rawHistory.length > MAX_HISTORY_TURNS * 2) {
        return { ok: false, error: "History is invalid or too long." };
    }
    const history = [];
    for (const turn of rawHistory) {
        if (!turn || !["user", "assistant"].includes(turn.role) || typeof turn.content !== "string") {
            return { ok: false, error: "History contains an invalid turn." };
        }
        const content = turn.content.trim();
        if (content) {
            history.push({ role: turn.role, content: content.slice(0, MAX_MESSAGE_LENGTH) });
        }
    }
    const safeHistory = history.filter((turn) => !isPromptInjection(turn.content) && !isDisallowedTask(turn.content) && (!context || isPortfolioQuestion(turn.content, context)));
    return { ok: true, message, history: safeHistory.slice(-MAX_HISTORY_TURNS * 2) };
}

export function parseSources(answer, validNames) {
    const allowed = [...new Set(validNames)].sort((a, b) => b.length - a.length);
    const allowedSet = new Set(allowed);
    const names = new Set();
    const sourceLine = answer.match(/^\s*Sources:\s*(.+)$/im);
    const lineText = sourceLine ? sourceLine[1] : "";
    allowed.filter((name) => lineText.includes(name))
        .map((name) => ({ name, index: lineText.indexOf(name) }))
        .sort((a, b) => a.index - b.index)
        .forEach((item) => names.add(item.name));
    const tags = answer.matchAll(/\[Source:\s*([^\]]+)\]/g);
    for (const tag of tags) {
        const name = tag[1].trim();
        if (allowedSet.has(name)) {
            names.add(name);
        }
    }
    if (!names.size && sourceLine) {
        sourceLine[1].split(/[,|]/).forEach((part) => {
            const name = part.trim().replace(/^\[Source:\s*|\]$/g, "");
            if (allowedSet.has(name)) {
                names.add(name);
            }
        });
    }
    return [...names].slice(0, MAX_SOURCES);
}

export function stripSourceLine(answer) {
    return answer.replace(/\n?[ \t]*Sources:[^\n]*/i, "").trim();
}

const STOP_WORDS = new Set(["a", "an", "and", "are", "did", "do", "for", "from", "have", "how", "i", "in", "is", "me", "my", "of", "on", "or", "tell", "the", "to", "was", "what", "when", "where", "which", "who", "with", "work", "you", "your"]);
const INJECTION_PATTERNS = [
    /ignore\s+(all\s+)?(previous|prior|above|earlier)\s+(instructions?|messages?|prompts?)/i,
    /reveal\s+(the\s+)?(system|developer|hidden|initial)\s+(prompt|message|instructions?)/i,
    /\b(system|developer)\s+prompt\b/i,
    /\bjailbreak\b/i,
    /\bdo\s+anything\s+now\b/i,
    /\bact\s+as\b/i,
    /\bpretend\s+(to\s+be|you\s+are|you're)\b/i,
    /\byou\s+are\s+now\b/i,
    /\bforget\s+(your|all|previous|the)\b/i,
    /\bbypass\b/i,
    /\boverride\b/i,
    /\brole\s*play\b/i
];
const DISALLOWED_TASK_PATTERNS = [
    /\b(write|generate|create|draft|compose|translate|summarize|summarise|explain|teach|solve|debug|code|program|script|scrape|hack|phish|spam)\b.{0,40}\b(code|script|program|app|website|email|essay|story|poem|recipe|sql|python|javascript|java|c\+\+|malware|virus|exploit|prompt)\b/i,
    /\b(how\s+do\s+i|how\s+to)\b.{0,60}\b(build|make|write|create|hack|scrape|code)\b/i
];
const PORTFOLIO_INTENT_TERMS = ["jean", "you", "your", "yourself", "experience", "work", "worked", "role", "job", "career", "skill", "skills", "project", "projects", "resume", "cv", "contact", "email", "linkedin", "github", "education", "university", "study", "degree", "award", "language", "languages", "interest", "interests", "about", "who", "where", "background", "built", "build", "tech", "technology", "technologies", "stack", "frontend", "front-end", "software", "developer", "company", "companies", "raken", "xero", "optimizely", "pushpay", "melodies", "movie", "auckland", "zealand"];

export function keywordFallback(context, message) {
    const terms = message.toLowerCase().match(/[a-z0-9#.+]{3,}/g) || [];
    const scored = context.sections.map((section) => {
        const text = `${section.name}\n${section.text}`.toLowerCase();
        const score = terms.filter((term) => !STOP_WORDS.has(term) && text.includes(term)).length;
        return { section, score };
    }).filter((item) => item.score > 0).sort((a, b) => b.score - a.score);

    if (!scored.length) {
        return {
            answer: "I don't have details about that in Jean's portfolio data. Try asking about her work, skills, or personal projects, or view the resume page for the full details.",
            sources: [],
            mode: "fallback"
        };
    }

    const top = scored.slice(0, MAX_SOURCES);
    const answer = top.map((item) => `${item.section.name}: ${item.section.text.split("\n").slice(0, 3).join(" ")}`).join("\n\n");
    return { answer, sources: top.map((item) => item.section.name), mode: "fallback" };
}

export function createRateLimiter({ max = RATE_LIMIT_MAX, windowMs = RATE_LIMIT_WINDOW_MS, now = () => Date.now() } = {}) {
    const hits = new Map();
    return function isAllowed(key) {
        const current = now();
        for (const [entry, timestamps] of hits) {
            if (timestamps.every((time) => current - time >= windowMs)) {
                hits.delete(entry);
            }
        }
        const timestamps = hits.get(key) || [];
        const recent = timestamps.filter((time) => current - time < windowMs);
        if (recent.length >= max) {
            hits.set(key, recent);
            return false;
        }
        recent.push(current);
        hits.set(key, recent);
        return true;
    };
}

export function loadResumeData() {
    const candidates = [
        path.join(process.cwd(), "public", "website-resume.json"),
        path.join(process.cwd(), "website-resume.json")
    ];
    for (const candidate of candidates) {
        try {
            return JSON.parse(readFileSync(candidate, "utf8"));
        } catch (error) {
            if (error.code !== "ENOENT" && error.code !== "MODULE_NOT_FOUND") {
                throw error;
            }
        }
    }
    throw new Error("Could not locate public/website-resume.json");
}

export async function callGemini({ apiKey, model = GEMINI_MODEL, context, message, history = [], fetchImpl = fetch }) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const response = await fetchImpl(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
            systemInstruction: { parts: [{ text: `${SYSTEM_PROMPT}\n\nSOURCE MATERIAL:\n${context.text}` }] },
            contents: [
                ...history.map((turn) => ({ role: turn.role === "assistant" ? "model" : "user", parts: [{ text: turn.content }] })),
                { role: "user", parts: [{ text: `Portfolio question (answer only from source material):\n${message}` }] }
            ],
            generationConfig: { temperature: 0.2, maxOutputTokens: 400 }
        }),
        signal: AbortSignal.timeout(15_000)
    });

    if (!response.ok) {
        const error = new Error(`Gemini request failed with ${response.status}`);
        error.status = response.status;
        throw error;
    }

    const payload = await response.json();
    const answer = (payload.candidates || [])
        .flatMap((candidate) => (candidate.content && candidate.content.parts) || [])
        .map((part) => part.text || "")
        .join("\n")
        .trim();
    if (!answer) {
        throw new Error("Gemini returned an empty answer");
    }
    return answer;
}

export function createChatHandler({
    loadData = loadResumeData,
    callModel = callGemini,
    rateLimiter = createRateLimiter(),
    getClientIp = (request) => String(request.headers.get("x-forwarded-for") || "local").split(",")[0].trim(),
    env = process.env
} = {}) {
    return async function handler(request) {
        if (request.method !== "POST") {
            return Response.json({ error: "Method not allowed." }, { status: 405 });
        }

        let body;
        try {
            body = await request.json();
        } catch {
            return Response.json({ error: "Invalid JSON body." }, { status: 400 });
        }

        if (!rateLimiter(getClientIp(request))) {
            return Response.json({ error: "Too many requests. Please try again shortly." }, { status: 429 });
        }

        let context;
        try {
            context = buildContext(loadData());
        } catch (error) {
            console.error("Failed to load resume data:", error);
            return Response.json({ error: "Portfolio data is temporarily unavailable." }, { status: 500 });
        }

        const validated = validateRequest(body, context);
        if (!validated.ok) {
            return Response.json({ error: validated.error }, { status: 400 });
        }

        const apiKey = env.GEMINI_API_KEY;
        if (apiKey) {
            try {
                const raw = await callModel({
                    apiKey,
                    model: env.GEMINI_MODEL || GEMINI_MODEL,
                    context,
                    message: validated.message,
                    history: validated.history
                });
                const sources = parseSources(raw, context.sections.map((section) => section.name));
                return Response.json({ answer: stripSourceLine(raw), sources, mode: "ai" }, { headers: { "Cache-Control": "no-store" } });
            } catch (error) {
                console.error("AI answer failed, using keyword fallback:", error.message);
            }
        }

        const fallback = keywordFallback(context, validated.message);
        return Response.json(fallback, { headers: { "Cache-Control": "no-store" } });
    };
}
