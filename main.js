const DATA_URL = "./public/website-resume.json";
const INTRO_FALLBACK = "Front-end focused developer who builds maintainable interfaces and enjoys helping teams deliver reliable features thoughtfully.";

const CATEGORY_TERMS = {
    "Programming Languages": ["JavaScript", "TypeScript", "PHP", "Ruby", "jQuery"],
    "Web Development": ["React", "Vue", "Angular", "Node.js", "Express", "RoR", "REST", "SCSS", "CSS", "d3.js", "Statamic", "Pardot", "SalesForce", "WordPress"],
    "Databases": ["PostgreSQL", "MongoDB", "MySQL", "SQL", "Sequelize", "SSRS"]
};

const status = document.getElementById("status");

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

function matches(value, terms) {
    const text = String(value).toLowerCase();
    return terms.some((term) => text.includes(String(term).toLowerCase()));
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

function collectEvidence(work) {
    const technologies = new Set();
    const achievements = [];

    work.forEach((job) => {
        const projects = Array.isArray(job.projects) ? job.projects : [];
        const jobTechnologies = [
            ...(Array.isArray(job.technologies) ? job.technologies : []),
            ...projects.flatMap((project) => Array.isArray(project.technologies) ? project.technologies : [])
        ];
        jobTechnologies.forEach((technology) => technologies.add(technology));

        const jobAchievements = [
            ...(Array.isArray(job.achievements) ? job.achievements : []),
            ...projects.flatMap((project) => Array.isArray(project.achievements) ? project.achievements : [])
        ];
        jobAchievements.forEach((text) => achievements.push({ text, technologies: jobTechnologies }));
    });

    return { technologies: [...technologies], achievements };
}

function renderSkills(skills, work) {
    const grid = document.getElementById("skill-grid");
    const evidence = collectEvidence(work);

    if (!skills.length) {
        grid.append(element("p", "empty", "No skills listed in the resume data."));
        return;
    }

    skills.forEach((skill) => {
        const terms = CATEGORY_TERMS[skill.name] || skill.keywords || [];
        const tools = evidence.technologies.filter((technology) => matches(technology, terms)).slice(0, 12);
        const seen = new Set();
        const highlights = evidence.achievements
            .filter((item) => matches(item.text, terms) || item.technologies.some((technology) => matches(technology, terms)))
            .filter((item) => {
                if (seen.has(item.text)) {
                    return false;
                }
                seen.add(item.text);
                return true;
            })
            .slice(0, 2);

        const card = element("article", "card window window--card");
        const head = element("div", "card__head");
        head.append(element("h3", "", skill.name));
        if (skill.level) {
            head.append(element("span", "badge", skill.level));
        }
        card.append(head);
        card.append(element("p", "card__label", "Core skills"));
        card.append(chipList(skill.keywords || []));

        if (tools.length) {
            card.append(element("p", "card__label", "Tools used"));
            card.append(chipList(tools, "chips--soft"));
        }

        if (highlights.length) {
            card.append(element("p", "card__label", "In practice"));
            const list = element("ul", "highlights");
            highlights.forEach((item) => list.append(element("li", "", shorten(item.text))));
            card.append(list);
        }

        const inner = element("div", "window__body card__body");
        while (card.firstChild) {
            inner.append(card.firstChild);
        }
        card.append(windowBar(skill.name || "skill"), inner);
        grid.append(card);
    });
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

function wrapCard(card, title) {
    const inner = element("div", "window__body card__body");
    while (card.firstChild) {
        inner.append(card.firstChild);
    }
    card.append(windowBar(title), inner);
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
        grid.append(wrapCard(card, "education"));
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
        grid.append(wrapCard(card, "recognition"));
    }

    const languages = data.languages || [];
    if (languages.length) {
        const card = element("article", "card info-card window window--card");
        card.append(element("h3", "", "Languages"));
        const list = element("ul", "languages");
        languages.forEach((language) => list.append(element("li", "", `${language.language} — ${language.fluency}`)));
        card.append(list);
        grid.append(wrapCard(card, "languages"));
    }

    const interests = data.interests || [];
    if (interests.length) {
        const card = element("article", "card info-card window window--card");
        card.append(element("h3", "", "Outside work"));
        interests.forEach((interest) => {
            card.append(element("p", "", interest.name));
            card.append(chipList(interest.keywords || [], "chips--soft"));
        });
        grid.append(wrapCard(card, "interests"));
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

    renderSkills(data.skills || [], data.work || []);
    renderProjects(data.work || []);
    renderAbout(data);
    renderContacts(basics.profiles || []);

    status.hidden = true;
}

async function load() {
    status.replaceChildren();
    status.hidden = true;

    try {
        const response = await fetch(DATA_URL);
        if (!response.ok) {
            throw new Error(`Request failed with ${response.status}`);
        }
        render(await response.json());
    } catch (error) {
        status.hidden = false;
        status.append(document.createTextNode(`Could not load resume data (${error.message}). `));
        const retry = element("button", "retry-button", "Try again");
        retry.type = "button";
        retry.addEventListener("click", load);
        status.append(retry);
    }
}

load();
