const API_BASE = "/api";

let currentAnalysis = null;
let originalMessage = "";
let latestQuestions = [];
let latestBrief = null;

const $ = (id) => document.getElementById(id);

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function showToast(message) {
    const toast = $("toast");
    toast.textContent = message;
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), 2600);
}

function showMessage(id, message) {
    const element = $(id);
    element.textContent = message;
    element.classList.remove("hidden");
}

function hideMessage(id) {
    $(id).classList.add("hidden");
}

function navigate(pageName) {
    const page = document.getElementById(`page-${pageName}`);
    if (!page) return;

    document.querySelectorAll(".page").forEach(item => {
        item.classList.remove("active");
    });

    page.classList.add("active");

    document.querySelectorAll(".nav-item").forEach(item => {
        item.classList.toggle("active", item.dataset.page === pageName);
    });

    const activeNav = document.querySelector(
        `.nav-item[data-page="${pageName}"]`
    );

    $("breadcrumb-current").textContent = activeNav
        ? activeNav.textContent.trim()
        : pageName;

    window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll("[data-page]").forEach(button => {
    button.addEventListener("click", () => {
        navigate(button.dataset.page);
    });
});

document.querySelectorAll("[data-go]").forEach(button => {
    button.addEventListener("click", () => {
        navigate(button.dataset.go);
    });
});

async function apiRequest(endpoint, body) {
    const response = await fetch(`${API_BASE}${endpoint}`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(body)
    });

    const responseText = await response.text();
    let data = {};

    try {
        data = responseText ? JSON.parse(responseText) : {};
    } catch {
        throw new Error("The server returned an unreadable response.");
    }

    if (!response.ok) {
        throw new Error(
            data.message ||
            data.error ||
            `Request failed (${response.status}).`
        );
    }

    return data;
}

function getAnalysisData(data) {
    return data?.updatedResult || data?.analysisResult || data;
}

function updateDashboard(data) {
    const summary = data?.summary || {};

    $("dashboard-readiness").textContent =
        summary.readiness !== undefined
            ? `${summary.readiness}%`
            : "—";

    $("dashboard-confirmed").textContent = summary.confirmed ?? "—";
    $("dashboard-unclear").textContent = summary.unclear ?? "—";
    $("dashboard-missing").textContent = summary.missing ?? "—";

    $("dashboard-empty").classList.add("hidden");
    $("dashboard-project").classList.remove("hidden");

    $("dashboard-project-title").textContent = "Latest client analysis";

    $("dashboard-project-message").textContent =
        originalMessage.length > 170
            ? originalMessage.substring(0, 170) + "..."
            : originalMessage;

    $("dashboard-project-status").textContent = "ANALYSED";
    $("dashboard-project-status").className = "tag tag-green";
}

function updateResults(data) {
    const summary = data?.summary || {};

    const readiness = Number(summary.readiness || 0);
    const confirmed = Number(summary.confirmed || 0);
    const unclear = Number(summary.unclear || 0);
    const missing = Number(summary.missing || 0);

    $("result-readiness").textContent = `${readiness}%`;
    $("result-confirmed").textContent = confirmed;
    $("result-unclear").textContent = unclear;
    $("result-missing").textContent = missing;

    const ring = $("readiness-ring");

    ring.style.background =
        `conic-gradient(var(--blue) ${Math.max(0, Math.min(100, readiness)) * 3.6}deg, #27354c 0deg)`;

    if (readiness >= 80) {
        $("readiness-title").textContent = "Ready to move forward";
        $("readiness-description").textContent =
            "Most project requirements have been confirmed.";
    } else if (readiness >= 40) {
        $("readiness-title").textContent = "Some decisions remain";
        $("readiness-description").textContent =
            "Review unclear and missing information before development.";
    } else {
        $("readiness-title").textContent = "More clarity needed";
        $("readiness-description").textContent =
            "Several project decisions still need client confirmation.";
    }

    renderRequirements(data?.requirements || []);
    renderContradictions(data?.contradictions || []);
}

function renderRequirements(requirements) {
    const container = $("requirements-list");

    if (!requirements.length) {
        container.innerHTML = `
            <div class="empty-state">
                <strong>No requirements found</strong>
                <p>The analysis did not return any requirements.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = requirements.map(item => {
        const status = String(item.status || "UNKNOWN").toUpperCase();

        let tagClass = "tag-blue";

        if (status === "CONFIRMED") {
            tagClass = "tag-green";
        }

        if (status === "UNCLEAR") {
            tagClass = "tag-amber";
        }

        if (status === "MISSING" || status === "CONFLICTED") {
            tagClass = "tag-red";
        }

        const quote = item.quote
            ? `<div class="requirement-quote">“${escapeHTML(item.quote)}”</div>`
            : "";

        const reason = item.reason
            ? `<div class="requirement-reason">${escapeHTML(item.reason)}</div>`
            : "";

        return `
            <article class="requirement-item">
                <div class="requirement-top">
                    <span class="requirement-title">
                        ${escapeHTML(item.title || item.id || "Requirement")}
                    </span>
                    <span class="tag ${tagClass}">
                        ${escapeHTML(status)}
                    </span>
                </div>

                <p class="requirement-description">
                    ${escapeHTML(item.description || "No description provided.")}
                </p>

                ${quote}
                ${reason}
            </article>
        `;
    }).join("");
}

function renderContradictions(contradictions) {
    const container = $("contradictions-list");

    if (!contradictions.length) {
        container.innerHTML = `
            <span class="tag tag-green">NO CONTRADICTIONS DETECTED</span>
            <p class="empty-inline">
                No conflicting statements were identified in the supplied client message.
            </p>
        `;
        return;
    }

    container.innerHTML = contradictions.map(item => `
        <div class="requirement-item">
            <div class="requirement-top">
                <strong>
                    ${escapeHTML(item.title || item.category || "Contradiction")}
                </strong>
                <span class="tag tag-red">CONFLICT</span>
            </div>

            <p class="requirement-description">
                ${escapeHTML(item.description || item.reason || "Conflicting statements detected.")}
            </p>

            ${
                item.quote
                    ? `<div class="requirement-quote">${escapeHTML(item.quote)}</div>`
                    : ""
            }
        </div>
    `).join("");
}



function renderQuestions(questions) {
    latestQuestions = questions || [];
    const container = $("questions-container");

    if (!latestQuestions.length) {
        container.innerHTML = `
            <div class="panel empty-state">
                <strong>No clarification questions available</strong>
                <p>All currently generated clarification questions have been resolved or no questions were generated.</p>
            </div>`;
        $("question-count").textContent = "0 questions";
        return;
    }

    container.innerHTML = latestQuestions.map((question, index) => {
        const options = question.codedOptions || (question.options || []).map((label, i) => ({
            code: String.fromCharCode(65 + i),
            label
        }));

        const selectedAnswer = question.clientAnswer || "";
        const selectedOption = options.find(option => option.label === selectedAnswer);
        const selectedCode = selectedOption?.code || "";
        const category = String(question.category || "").toLowerCase();

        const optionsHTML = options.map(option => `
            <option value="${escapeHTML(option.code)}"
                ${selectedCode === option.code ? "selected" : ""}>
                ${escapeHTML(option.code)} — ${escapeHTML(option.label)}
            </option>
        `).join("");

        const answerStatus = question.answerStatus || "";
        const note = answerStatus === "NEEDS_CLARIFICATION"
            ? `<div class="question-answer-note">Previous response: ${escapeHTML(selectedAnswer)} · More detail is required.</div>`
            : "";

        let detailHTML = "";

        if (category.includes("feature")) {
            detailHTML = `
                <div class="question-extra hidden" id="extra-${index}">
                    <label>List the essential features the client wants:</label>
                    <textarea class="question-detail-input"
                        id="detail-${index}"
                        rows="3"
                        placeholder="Example: Product listing, price display, contact form and mobile-friendly layout"></textarea>
                </div>`;
        } else if (category.includes("budget")) {
            detailHTML = `
                <div class="question-extra hidden" id="extra-${index}">
                    <label>Enter the approved budget amount:</label>
                    <input class="question-detail-input"
                        id="detail-${index}"
                        type="text"
                        placeholder="Example: ₹25,000">
                </div>`;
        }

        return `
            <article class="question-card">
                <div class="question-card-top">
                    <span class="question-category">QUESTION ${escapeHTML(question.number ?? index + 1)} · ${escapeHTML(question.category || "PROJECT DECISION")}</span>
                    ${answerStatus ? `<span class="tag tag-amber">NEEDS CLARIFICATION</span>` : `<span class="tag tag-blue">AWAITING ANSWER</span>`}
                </div>

                <h3>${escapeHTML(question.question || "Please clarify this project decision.")}</h3>

                <div class="question-controls">
                    <select class="question-select" data-question-index="${index}">
                        <option value="">Choose a client response</option>
                        ${optionsHTML}
                    </select>
                    <span class="answer-code" id="answer-code-${index}">${selectedCode || "—"}</span>
                </div>

                ${detailHTML}
                ${note}
            </article>
        `;
    }).join("");

    container.querySelectorAll(".question-select").forEach(select => {
        const updateDetailField = () => {
            const index = Number(select.dataset.questionIndex);
            const question = latestQuestions[index];
            const category = String(question?.category || "").toLowerCase();
            const extra = $(`extra-${index}`);

            $(`answer-code-${index}`).textContent = select.value || "—";

            if (!extra) return;

            const needsDetail =
                select.value === "A" &&
                (category.includes("feature") || category.includes("budget"));

            extra.classList.toggle("hidden", !needsDetail);
        };

        select.addEventListener("change", updateDetailField);
        updateDetailField();
    });

    $("question-count").textContent =
        `${latestQuestions.length} question${latestQuestions.length === 1 ? "" : "s"}`;
}


function renderBrief(data) {
    latestBrief = data?.brief || null;

    const brief = data?.brief || {};
    const expectationGap = data?.expectationGap || {};

    $("brief-title").textContent =
        brief.title || "Client Project Brief";

    $("brief-overview").textContent =
        brief.overview ||
        "A project brief generated from the client's supplied statements.";

    $("brief-original").textContent =
        originalMessage || "No client message available.";

    const deliverables =
        brief.deliverables || data?.deliverables || [];

    $("deliverables-list").innerHTML = deliverables.length
        ? deliverables.map(item =>
            `<li>${escapeHTML(item)}</li>`
        ).join("")
        : "<li>No confirmed deliverables returned.</li>";

    const minimum = expectationGap.minimum?.items || [];
    const expanded = expectationGap.expanded?.items || [];

    $("minimum-scope").innerHTML = minimum.length
        ? minimum.map(item =>
            `<li>${escapeHTML(item)}</li>`
        ).join("")
        : "<li>No minimum scope items available.</li>";

    $("expanded-scope").innerHTML = expanded.length
        ? expanded.map(item =>
            `<li>${escapeHTML(item)}</li>`
        ).join("")
        : "<li>No expanded scope examples available.</li>";

    const generatedText = [
        brief.title || "Client Project Brief",
        "",
        brief.overview || "",
        "",
        "Confirmed deliverables:",
        ...deliverables.map(item => "- " + item),
        "",
        "Original client request:",
        originalMessage
    ].join("\n");

    $("brief-validation-input").value = generatedText;
}

function setButtonLoading(button, loading, normalText) {
    button.disabled = loading;
    button.textContent = loading ? "Please wait..." : normalText;
}

// Character counter
$("client-message").addEventListener("input", () => {
    $("character-count").textContent =
        `${$("client-message").value.length} / 15000`;
});

// Example message
$("load-example").addEventListener("click", () => {
    $("client-message").value =
        "Build a bakery website where customers can view products, see prices and contact us. The website should work on mobile devices.";

    $("character-count").textContent =
        `${$("client-message").value.length} / 15000`;

    showToast("Example client message loaded.");
});

// Analyse client brief
$("analyse-button").addEventListener("click", async () => {
    hideMessage("analysis-error");

    const message = $("client-message").value.trim();

    if (message.length < 10) {
        showMessage(
            "analysis-error",
            "Please enter a client message with at least 10 characters."
        );
        return;
    }

    const button = $("analyse-button");

    setButtonLoading(button, true, "Analyse brief →");

    try {
        const response = await apiRequest("/analyze", { message });

        currentAnalysis = getAnalysisData(response);
        originalMessage = message;

        updateDashboard(currentAnalysis);
        updateResults(currentAnalysis);
        renderQuestions(currentAnalysis.questions || []);
        renderBrief(currentAnalysis);

        showToast("Client brief analysed successfully.");
        navigate("results");

    } catch (error) {
        showMessage("analysis-error", error.message);
    } finally {
        setButtonLoading(button, false, "Analyse brief →");
    }
});




// Merge client replies
$("merge-button").addEventListener("click", async () => {
    hideMessage("merge-error");
    hideMessage("merge-success");

    if (!originalMessage) {
        showMessage("merge-error", "Please analyse a client brief before submitting replies.");
        return;
    }

    const selections = document.querySelectorAll(".question-select");
    const replyAnswers = [];

    for (const select of selections) {
        if (!select.value) continue;

        const index = Number(select.dataset.questionIndex);
        const question = latestQuestions[index];

        if (!question) continue;

        const questionNumber = question.number ?? index + 1;
        const selectedText = select.options[select.selectedIndex].textContent.trim();
        const answerText = selectedText.replace(/^[A-Z]\s*[—–-]\s*/, "").trim();

        const category = String(question.category || "").toLowerCase();
        let finalAnswer = answerText;

        if (select.value === "A" && category.includes("feature")) {
            const details = $(`detail-${index}`)?.value.trim() || "";

            if (details.length < 10) {
                showMessage("merge-error",
                    `Question ${questionNumber}: Please list the essential features.`);
                $(`detail-${index}`)?.focus();
                return;
            }

            finalAnswer += `. Essential features: ${details}`;
        }

        if (select.value === "A" && category.includes("budget")) {
            const details = $(`detail-${index}`)?.value.trim() || "";

            if (!/(₹|rs\.?|inr|\$)\s*[\d,]+/i.test(details)) {
                showMessage("merge-error",
                    `Question ${questionNumber}: Please enter a valid budget amount, such as ₹25,000.`);
                $(`detail-${index}`)?.focus();
                return;
            }

            finalAnswer += `. Approved budget: ${details}`;
        }

        replyAnswers.push(`Q${questionNumber}: ${finalAnswer}`);
    }

    if (!replyAnswers.length) {
        showMessage("merge-error", "Please select at least one client response.");
        return;
    }

    console.log("CLIENT ANSWERS:", replyAnswers);

    const button = $("merge-button");
    setButtonLoading(button, true, "Submit client replies →");

    try {
        const response = await apiRequest("/reply/merge", {
            originalMessage,
            reply: replyAnswers.join("\n")
        });

        currentAnalysis = getAnalysisData(response);

        updateDashboard(currentAnalysis);
        updateResults(currentAnalysis);
        renderQuestions(currentAnalysis.questions || []);
        renderBrief(currentAnalysis);

        const clarificationCount =
            response.needsClarificationCount ??
            response.updatedResult?.needsClarificationCount ??
            0;

        showMessage(
            "merge-success",
            `Client replies processed successfully. ${response.matchedCount ?? replyAnswers.length} replies matched. ${clarificationCount} decisions still need clarification.`
        );

        showToast("Client replies processed.");

    } catch (error) {
        showMessage("merge-error", error.message);
    } finally {
        setButtonLoading(button, false, "Submit client replies →");
    }
});

// Validate a draft brief
$("validate-button").addEventListener("click", async () => {
    hideMessage("validation-error");
    $("validation-result").classList.add("hidden");

    if (!originalMessage) {
        showMessage(
            "validation-error",
            "Please analyse a client message first."
        );
        return;
    }

    const briefText = $("brief-validation-input").value.trim();

    if (briefText.length < 10) {
        showMessage(
            "validation-error",
            "Please enter a project brief with at least 10 characters."
        );
        return;
    }

    const button = $("validate-button");

    setButtonLoading(button, true, "Validate brief →");

    try {
        const result = await apiRequest("/brief/validate", {
            originalMessage,
            briefText
        });

        renderValidation(result);
        showToast("Brief validation completed.");

    } catch (error) {
        showMessage("validation-error", error.message);
    } finally {
        setButtonLoading(button, false, "Validate brief →");
    }
});

function renderValidation(result) {
    const container = $("validation-result");

    container.classList.remove("hidden");

    const valid = result.valid === true;
    const evidence = result.evidenceSummary || {};
    const evidenceResults = result.evidenceResults || [];

    let html = `
        <div class="requirement-top">
            <strong>
                ${valid ? "Brief validation passed" : "Brief needs attention"}
            </strong>

            <span class="tag ${valid ? "tag-green" : "tag-amber"}">
                ${valid ? "VALID" : "REVIEW REQUIRED"}
            </span>
        </div>

        <p>
            Unresolved claims:
            <strong>${escapeHTML(result.unresolvedCount ?? 0)}</strong>
        </p>

        <p>
            Verified: ${escapeHTML(evidence.verifiedCount ?? 0)}
            · Unsupported: ${escapeHTML(evidence.unsupportedCount ?? 0)}
            · Unverifiable: ${escapeHTML(evidence.unverifiableCount ?? 0)}
            · Unresolved: ${escapeHTML(evidence.unresolvedCount ?? 0)}
        </p>
    `;

    if (evidenceResults.length) {
        html += "<h4>Evidence findings</h4><ul>";

        evidenceResults.forEach(item => {
            const status =
                item.status || item.evidenceStatus || "REVIEW";

            html += `
                <li>
                    <strong>${escapeHTML(status)}</strong> —
                    ${escapeHTML(
                        item.claim ||
                        item.text ||
                        item.description ||
                        item.requirement ||
                        "Claim reviewed"
                    )}

                    ${
                        item.reason
                            ? `<br><span>${escapeHTML(item.reason)}</span>`
                            : ""
                    }
                </li>
            `;
        });

        html += "</ul>";
    }

    container.innerHTML = html;
}

// Print project brief
$("print-brief").addEventListener("click", () => {
    if (!currentAnalysis) {
        showToast("Analyse a client message before printing.");
        return;
    }

    navigate("brief");
    window.print();
});

// Check backend connection
async function checkBackend() {
    try {
        const response = await fetch(`${API_BASE}/health`);

        if (!response.ok) {
            throw new Error("Backend unavailable");
        }

        document.querySelector(".system-status").innerHTML =
            '<span class="status-dot"></span> Backend connected';

    } catch {
        document.querySelector(".system-status").innerHTML =
            '<span class="status-dot" style="background:#ff777e"></span> Backend unavailable';
    }
}

checkBackend();