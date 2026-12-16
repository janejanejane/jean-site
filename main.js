const DATA_URL = "./public/website-resume.json";
const INTRO_FALLBACK = "Front-end focused developer who builds maintainable interfaces and enjoys helping teams deliver reliable features thoughtfully.";

const LEVEL_BASE = { Beginner: 25, Intermediate: 55, Advanced: 75, Expert: 95 };
const TECH_WEIGHT = 3;
const PROOF_WEIGHT = 2;
const TECH_CAP = 15;
const PROOF_CAP = 10;

const TOOL_TERMS = ["Git", "GitHub", "GitLab", "Bitbucket", "JIRA", "Confluence", "Trello", "Vagrant", "Salt", "Google Analytics", "Excel", "WinSCP", "WAMP", "TortoiseSVN", "LESS", "npm"];

const SKILL_GROUPS = [
    { name: "Programming Languages", terms: ["JavaScript", "TypeScript", "PHP", "Ruby", "jQuery", "Java"] },
    { name: "Web Development", terms: ["React", "Vue", "Angular", "Node.js", "Express", "RoR", "REST", "SCSS", "CSS", "d3.js", "Statamic", "Pardot", "SalesForce", "WordPress", "Spring Boot", "LESS"] },
    { name: "Databases", terms: ["PostgreSQL", "MongoDB", "MySQL", "SQL", "Sequelize", "SSRS"] },
    { name: "Tools & Workflow", terms: TOOL_TERMS, kind: "tools" }
];

const statusEl = document.getElementById("status");

function element(tag, className, value) {
    const node = document.createElement(tag);
    if (className) {
        node.className = className;
    }
    if (value !== undefined && value !== null) {
        node.textContent = value;
    }
    return node;
}

function setText(id, value) {
    const node = document.getElementById(id);
    if (node && value) {
        node.textContent = value;
    }
}

function externalLink(value, url) {
    const link = element("a", "", value);
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    return link;
}

function chipList(items, modifier = "") {
    const list = element("ul", modifier ? `chips ${modifier}` : "chips");
    items.filter(Boolean).forEach((item) => list.append(element("li", "chip", item)));
    return list;
}

function shorten(value, limit = 170) {
    const clean = String(value).replace(/\s+/g, " ").trim();
    if (clean.length <= limit) {
        return clean;
    }
    const cut = clean.slice(0, limit);
    const boundary = cut.lastIndexOf(" ");
    return `${cut.slice(0, boundary > limit / 2 ? boundary : limit)}…`;
}

function matches(value, terms) {
    const text = String(value).toLowerCase();
    return terms.some((term) => text.includes(String(term).toLowerCase()));
}

function collectSkillEvidence(work) {
    const technologies = new Set();
    const tools = new Set();
    const proof = [];

    work.forEach((job) => {
        const projects = Array.isArray(job.projects) ? job.projects : [];
        const jobTechnologies = [
            ...(Array.isArray(job.technologies) ? job.technologies : []),
            ...projects.flatMap((project) => Array.isArray(project.technologies) ? project.technologies : [])
        ];
        jobTechnologies.forEach((value) => {
            if (matches(value, TOOL_TERMS)) {
                tools.add(value);
            } else {
                technologies.add(value);
            }
        });

        const jobProof = [
            ...(Array.isArray(job.achievements) ? job.achievements : []),
            ...(Array.isArray(job.highlights) ? job.highlights : []),
            ...projects.flatMap((project) => [
                ...(Array.isArray(project.achievements) ? project.achievements : []),
                ...(Array.isArray(project.highlights) ? project.highlights : [])
            ])
        ];
        jobProof.filter(Boolean).forEach((text) => proof.push({ text, technologies: jobTechnologies }));
    });

    return { technologies: [...technologies], tools: [...tools], proof };
}

function computeSkillScore(group, skills, evidence) {
    const skill = skills.find((item) => item.name === group.name);
    const level = (skill && skill.level) || "Not specified";
    const base = LEVEL_BASE[skill && skill.level] ?? 40;
    const source = group.kind === "tools" ? evidence.tools : evidence.technologies;
    const matchedItems = source.filter((value) => matches(value, group.terms));
    const matchedProof = evidence.proof.filter((item) => (
        matches(item.text, group.terms) || item.technologies.some((value) => matches(value, group.terms))
    ));

    const techBoost = Math.min(matchedItems.length * TECH_WEIGHT, TECH_CAP);
    const proofBoost = Math.min(matchedProof.length * PROOF_WEIGHT, PROOF_CAP);
    const score = Math.min(100, base + techBoost + proofBoost);

    return { name: group.name, level, base, matchedItems, matchedProof, techBoost, proofBoost, score };
}

function renderSkillsChart(skills, work) {
    const chart = document.getElementById("skills-chart");
    if (!chart) {
        return;
    }

    const evidence = collectSkillEvidence(work);
    const rows = SKILL_GROUPS.map((group) => computeSkillScore(group, skills, evidence));

    rows.forEach((row) => {
        const item = element("div", "skill-bar");
        item.style.margin = "12px 0";

        const head = element("div", "skill-bar__head");
        head.style.display = "flex";
        head.style.justifyContent = "space-between";
        head.style.gap = "12px";
        head.style.font = "14px/1.4 'Space Mono', monospace";
        head.append(element("span", "skill-bar__name", row.name));
        head.append(element("span", "skill-bar__value", `${row.score}%`));
        item.append(head);

        const track = element("div", "skill-bar__track");
        track.setAttribute("role", "img");
        track.setAttribute("aria-label", `${row.name}: ${row.score} percent`);
        track.style.height = "14px";
        track.style.border = "1px solid #222";
        track.style.background = "#e7e1d2";
        track.style.marginTop = "4px";

        const fill = element("div", "skill-bar__fill");
        fill.style.width = `${row.score}%`;
        fill.style.height = "100%";
        fill.style.background = "#5f7f67";
        track.append(fill);
        item.append(track);

        const itemLabel = row.name === "Tools & Workflow" ? "tools" : "tech";
        const detailNode = element("p", "skill-bar__detail", `Base ${row.base} (${row.level}) · ${itemLabel} ${row.matchedItems.length} (+${row.techBoost}) · proof ${row.matchedProof.length} (+${row.proofBoost})`);
        detailNode.style.margin = "4px 0 0";
        detailNode.style.font = "12px/1.4 'Space Mono', monospace";
        detailNode.style.color = "#444";
        item.append(detailNode);

        const itemsNode = element("p", "skill-bar__items", `${itemLabel === "tools" ? "Tools" : "Tech"}: ${row.matchedItems.join(", ") || "none"}`);
        itemsNode.style.margin = "2px 0 0";
        itemsNode.style.font = "12px/1.5 'Space Mono', monospace";
        itemsNode.style.color = "#555";
        item.append(itemsNode);

        chart.append(item);
    });

    const legend = element("div", "skills-legend");
    legend.style.marginTop = "16px";
    legend.style.paddingTop = "10px";
    legend.style.borderTop = "1px solid #999";
    legend.style.font = "12px/1.6 'Space Mono', monospace";
    legend.style.color = "#444";
    legend.append(element("p", "", `Score = base + tech/tools×${TECH_WEIGHT} (cap ${TECH_CAP}) + proof×${PROOF_WEIGHT} (cap ${PROOF_CAP}), max 100.`));
    legend.append(element("p", "", "Base = declared resume level: Beginner 25, Intermediate 55, Advanced 75, Expert 95. If a category has no level in resume data, base defaults to 40 (\"missing\")."));
    legend.append(element("p", "", "Tech/tools = distinct matching items found in work/project technologies. Proof = matching achievement/highlight mentions in work/project history."));
    Array.from(legend.children).forEach((child) => { child.style.margin = "0 0 4px"; });
    chart.append(legend);
}

function renderProjects(work) {
    const grid = document.getElementById("project-grid");
    const projects = new Map();

    work.forEach((job) => {
        (Array.isArray(job.projects) ? job.projects : []).forEach((project) => {
            if (!project.name) {
                return;
            }
            const entry = projects.get(project.name) || { technologies: [], achievements: [], company: "" };
            if (!entry.company && job.name) {
                entry.company = job.name;
            }
            (Array.isArray(project.technologies) ? project.technologies : []).forEach((technology) => {
                if (!entry.technologies.includes(technology)) {
                    entry.technologies.push(technology);
                }
            });
            (Array.isArray(project.achievements) ? project.achievements : []).forEach((achievement) => {
                if (!entry.achievements.includes(achievement)) {
                    entry.achievements.push(achievement);
                }
            });
            projects.set(project.name, entry);
        });
    });

    if (!projects.size) {
        return;
    }

    projects.forEach((entry, name) => {
        const card = element("article", "card window window--card");
        card.append(element("h3", "", name));

        if (entry.technologies.length) {
            card.append(element("p", "card__label", "Technologies"));
            card.append(chipList(entry.technologies, "chips--soft"));
        }

        const list = element("ul", "highlights");
        entry.achievements.forEach((text) => list.append(element("li", "", shorten(text, 210))));
        card.append(list);
        const inner = element("div", "window__body card__body");
        while (card.firstChild) {
            inner.append(card.firstChild);
        }
        card.append(windowBar(entry.company || name), inner);
        grid.append(card);
    });
}

function windowBar(title) {
    const bar = element("div", "window__titlebar window__titlebar--small");
    bar.append(element("span", "window__title", title));
    const controls = element("div", "window__controls", "");
    controls.setAttribute("aria-hidden", "true");
    controls.append(element("span"), element("span"), element("span"));
    bar.append(controls);
    return bar;
}

function cardBody(card) {
    const inner = element("div", "window__body card__body");
    while (card.firstChild) {
        inner.append(card.firstChild);
    }
    card.append(inner);
    return card;
}

function renderAbout(data) {
    const grid = document.getElementById("about-grid");
    const education = (data.education || [])[0];

    if (education) {
        const card = element("article", "card info-card window window--card");
        card.append(element("h3", "", "Education"));
        card.append(element("p", "", [education.studyType, education.area].filter(Boolean).join(" in ")));
        const school = element("p", "");
        school.append(education.url
            ? externalLink(education.institution || education.url, education.url)
            : document.createTextNode(education.institution || ""));
        card.append(school);
        grid.append(cardBody(card));
    }

    const award = (data.awards || [])[0];
    if (award) {
        const card = element("article", "card info-card window window--card");
        card.append(element("h3", "", "Recognition"));
        const title = element("p", "");
        title.append(award.url
            ? externalLink(award.title || "Award", award.url)
            : document.createTextNode(award.title || "Award"));
        card.append(title);
        if (award.awarder) {
            card.append(element("p", "", award.awarder));
        }
        if (award.summary) {
            card.append(element("p", "", shorten(award.summary, 220)));
        }
        grid.append(cardBody(card));
    }

    const languages = data.languages || [];
    if (languages.length) {
        const card = element("article", "card info-card window window--card");
        card.append(element("h3", "", "Languages"));
        const list = element("ul", "languages");
        languages.forEach((language) => list.append(element("li", "", `${language.language} — ${language.fluency}`)));
        card.append(list);
        grid.append(cardBody(card));
    }

    const interests = data.interests || [];
    if (interests.length) {
        const card = element("article", "card info-card window window--card");
        card.append(element("h3", "", "Outside work"));
        interests.forEach((interest) => {
            card.append(element("p", "", interest.name));
            card.append(chipList(interest.keywords || [], "chips--soft"));
        });
        grid.append(cardBody(card));
    }

    if (!grid.children.length) {
        grid.append(element("p", "empty", "No additional details in the resume data."));
    }
}

function renderContacts(profiles) {
    const list = document.getElementById("contact-links");

    profiles.forEach((profile) => {
        if (!profile.url) {
            return;
        }
        const label = `${profile.network || "Profile"}${profile.username ? ` · ${profile.username}` : ""}`;
        const link = externalLink(label, profile.url);
        link.className = "contact-link";
        const item = element("li", "");
        item.append(link);
        list.append(item);
    });

    if (!list.children.length) {
        list.append(element("li", "", "No profile links in the resume data."));
    }
}

function render(data) {
    const basics = data.basics || {};
    const name = basics.name || "Jean Ambait";
    const label = basics.label || "Software Developer";
    const location = basics.location || {};

    document.title = `${name} — ${label}`;
    setText("hero-title", name);
    setText("hero-lead", basics.overview || basics.summary || INTRO_FALLBACK);
    setText("hero-meta", [label, location.city && `${location.city}, ${location.countryCode || ""}`.trim()].filter(Boolean).join(" · "));
    document.getElementById("year").textContent = String(new Date().getFullYear());

    renderSkillsChart(data.skills || [], data.work || []);
    renderProjects(data.work || []);
    renderAbout(data);
    renderContacts(basics.profiles || []);

    statusEl.hidden = true;
}

async function load() {
    statusEl.replaceChildren();
    statusEl.hidden = true;

    try {
        const response = await fetch(DATA_URL);
        if (!response.ok) {
            throw new Error(`Request failed with ${response.status}`);
        }
        render(await response.json());
    } catch (error) {
        statusEl.hidden = false;
        statusEl.append(document.createTextNode(`Could not load resume data (${error.message}). `));
        const retry = element("button", "retry-button", "Try again");
        retry.type = "button";
        retry.addEventListener("click", load);
        statusEl.append(retry);
    }
}

load();
