const DATA_URL = "./public/website-resume.json";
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

function formatDate(value) {
    if (!value) {
        return "Present";
    }
    const [year, month] = String(value).split("-");
    if (!month) {
        return year;
    }
    const date = new Date(Number(year), Number(month) - 1, 1);
    return date.toLocaleString("en-NZ", { month: "short", year: "numeric" });
}

function formatRange(startDate, endDate) {
    return `${formatDate(startDate)} – ${endDate ? formatDate(endDate) : "Present"}`;
}

function appendList(container, label, items) {
    const values = (items || []).filter(Boolean);
    if (!values.length) {
        return;
    }
    container.append(element("p", "label", label));
    const list = element("ul");
    values.forEach((item) => list.append(element("li", "", item)));
    container.append(list);
}

function renderWork(work) {
    const list = document.getElementById("work-list");

    if (!work.length) {
        list.append(element("li", "", "No work details in the resume data."));
        return;
    }

    work.forEach((job) => {
        const item = element("li");
        const title = [job.position, job.name].filter(Boolean).join(" — ") || "Role";
        const meta = [job.location, formatRange(job.startDate, job.endDate)].filter(Boolean).join(" · ");

        const body = element("div", "details");
        if (job.description) {
            body.append(element("p", "", job.description));
        }
        if (job.summary) {
            body.append(element("p", "", job.summary));
        }

        const technologies = Array.isArray(job.technologies) ? job.technologies : [];
        if (technologies.length) {
            body.append(element("p", "", `Technologies: ${technologies.join(", ")}`));
        }

        appendList(body, "Highlights", job.highlights);
        appendList(body, "Achievements", job.achievements);

        (Array.isArray(job.projects) ? job.projects : []).forEach((project) => {
            const projectBlock = element("div", "project");
            projectBlock.append(element("p", "label", project.name || "Project"));
            if (project.description) {
                projectBlock.append(element("p", "", project.description));
            }
            const projectTech = Array.isArray(project.technologies) ? project.technologies : [];
            if (projectTech.length) {
                projectBlock.append(element("p", "", `Technologies: ${projectTech.join(", ")}`));
            }
            appendList(projectBlock, "Highlights", project.highlights);
            appendList(projectBlock, "Achievements", project.achievements);
            body.append(projectBlock);
        });

        const hasDetails = body.children.length > 0;
        if (hasDetails) {
            const details = element("details");
            const summary = element("summary");
            summary.append(element("span", "summary-title", title));
            if (meta) {
                summary.append(document.createTextNode(" "));
                summary.append(element("span", "summary-meta", `(${meta})`));
            }
            details.append(summary, body);
            item.append(details);
        } else {
            const line = element("p", "job-line");
            line.append(element("span", "summary-title", title));
            if (meta) {
                line.append(document.createTextNode(" "));
                line.append(element("span", "summary-meta", `(${meta})`));
            }
            item.append(line);
        }

        list.append(item);
    });
}

function render(data) {
    const basics = data.basics || {};
    document.getElementById("name").textContent = basics.name || "Jean Ambait";
    const location = basics.location ? [basics.location.city, basics.location.countryCode].filter(Boolean).join(", ") : "";
    document.getElementById("meta").textContent = [basics.label, location].filter(Boolean).join(" · ");
    document.title = `Resume — ${basics.name || "Jean Ambait"}`;
    renderWork(Array.isArray(data.work) ? data.work : []);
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
        const retry = element("button", "", "Try again");
        retry.type = "button";
        retry.addEventListener("click", load);
        statusEl.append(retry);
    }
}

load();
