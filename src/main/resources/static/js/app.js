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
		
		if (pageName === "approved-scope") {
		    renderApprovedScope();
		    renderScopeVersionHistory();
		}
		if (pageName === "scope-drift") {
		    refreshDriftBaseline();
		    renderDriftHistory();
		}
		if (pageName === "project-impact") {
		    refreshImpactBaseline();
		}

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
		
		// Start a fresh approval review for the new client project.
		scopeDecisions = {};
		scopeEvidenceSources = [message];

        updateDashboard(currentAnalysis);
        updateResults(currentAnalysis);
        renderQuestions(currentAnalysis.questions || []);
        renderBrief(currentAnalysis);
		renderApprovedScope();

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
        showMessage("merge-error",
            "Please analyse a client brief before submitting replies.");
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
        const selectedText =
            select.options[select.selectedIndex].textContent.trim();

        const answerText = selectedText
            .replace(/^[A-Z]\s*[—–-]\s*/, "")
            .trim();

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
        showMessage("merge-error",
            "Please select at least one client response.");
        return;
    }

    // Remove any previous Continue button
    document.getElementById("continue-to-brief")?.remove();

    console.log("CLIENT ANSWERS:", replyAnswers);

    const button = $("merge-button");
    setButtonLoading(button, true, "Submit client replies →");

    try {

        const response = await apiRequest("/reply/merge", {
            originalMessage,
            reply: replyAnswers.join("\n")
        });

        currentAnalysis = getAnalysisData(response);

        const verbatimClientReply =
            $("client-reply-source")?.value.trim() || "";

        if (verbatimClientReply) {
            scopeEvidenceSources.push(verbatimClientReply);
            $("client-reply-source").value = "";
        }

        updateDashboard(currentAnalysis);
        updateResults(currentAnalysis);
        renderQuestions(currentAnalysis.questions || []);
        renderBrief(currentAnalysis);
        renderApprovedScope();

        const clarificationCount = Number(
            response.needsClarificationCount ??
            response.updatedResult?.needsClarificationCount ??
            0
        );

        const matchedCount =
            response.matchedCount ?? replyAnswers.length;

        if (clarificationCount === 0) {

            showMessage(
                "merge-success",
                `Client replies processed successfully. ${matchedCount} replies matched. All clarification decisions are resolved.`
            );

            // Create Continue to Project Brief button
            const successBox = $("merge-success");

            const continueButton = document.createElement("button");

            continueButton.id = "continue-to-brief";
            continueButton.type = "button";
            continueButton.className = button.className;
            continueButton.style.marginTop = "16px";
            continueButton.textContent = "Continue to Project Brief →";

            continueButton.addEventListener("click", () => {
                navigate("brief");
                window.scrollTo({
                    top: 0,
                    behavior: "smooth"
                });
            });

            successBox.appendChild(continueButton);

            showToast("All clarification decisions resolved. Project brief is ready.");

        } else {

            showMessage(
                "merge-success",
                `Client replies processed successfully. ${matchedCount} replies matched. ${clarificationCount} decisions still need clarification. Please resolve the remaining questions before proceeding to the project brief.`
            );

            showToast("Client replies processed.");
        }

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


/* ==========================================
   APPROVED BASELINE AND VERSION HISTORY
========================================== */

const SCOPE_STORAGE_KEY = "briefready_scope_versions_v1";

let scopeDecisions = {};
let scopeVersions = [];
let scopeEvidenceSources = [];
let scopePreviewVersion = null;

function loadScopeVersions() {
    try {
        const saved = JSON.parse(localStorage.getItem(SCOPE_STORAGE_KEY) || "[]");
        scopeVersions = Array.isArray(saved) ? saved : [];
    } catch (error) {
        scopeVersions = [];
        showToast("Saved scope history could not be read.");
    }
}

function saveScopeVersions() {
    try {
        localStorage.setItem(
            SCOPE_STORAGE_KEY,
            JSON.stringify(scopeVersions)
        );
        return true;
    } catch (error) {
        showMessage(
            "scope-error",
            "Could not save scope history. Browser storage may be full or unavailable."
        );
        return false;
    }
}

function getScopeRequirementKey(requirement, index) {
    const identity = requirement.id ??
        requirement.title ??
        requirement.name ??
        requirement.description ??
        "requirement";

    return `${String(identity).trim()}_${index}`;
}

function isScopeQuoteVerified(quote) {
    const cleanQuote = String(quote || "").trim();

    if (!cleanQuote) return false;

    return scopeEvidenceSources.some(source =>
        String(source || "").includes(cleanQuote)
    );
}

function getScopeDecision(requirement, index) {
    return scopeDecisions[getScopeRequirementKey(requirement, index)] || {
        status: "NEEDS_CLARIFICATION",
        quote: ""
    };
}

function renderApprovedScope() {
    const container = $("approved-requirements-list");

    if (!container) return;

    const requirements = currentAnalysis?.requirements || [];

    if (!currentAnalysis || !requirements.length) {
        container.innerHTML = `
            <div class="empty-state">
                <strong>No requirements available</strong>
                <p>Analyse a client message first, then return here to review its requirements.</p>
            </div>
        `;

        $("scope-total").textContent = "0";
        $("scope-approved").textContent = "0";
        $("scope-rejected").textContent = "0";
        $("scope-clarification").textContent = "0";
        $("version-summary").textContent = "No approved requirements yet.";
        return;
    }

    let approved = 0;
    let rejected = 0;
    let clarification = 0;

    container.innerHTML = requirements.map((requirement, index) => {
        const key = getScopeRequirementKey(requirement, index);
        const decision = getScopeDecision(requirement, index);
        const quoteVerified = isScopeQuoteVerified(decision.quote);

        if (decision.status === "APPROVED") approved++;
        else if (decision.status === "REJECTED") rejected++;
        else clarification++;

        const statusLabel = {
            APPROVED: "Approved",
            REJECTED: "Rejected",
            NEEDS_CLARIFICATION: "Needs clarification"
        }[decision.status] || "Needs clarification";

        const quoteStatus = !decision.quote.trim()
            ? "Add an exact quotation from the client."
            : quoteVerified
                ? "Exact quotation verified against a recorded client message."
                : "This quotation was not found exactly in the recorded client messages.";

        const quoteClass = !decision.quote.trim()
            ? ""
            : quoteVerified ? "valid" : "invalid";

        return `
            <article class="approved-requirement" data-scope-index="${index}">
                <div class="requirement-top">
                    <h4>${escapeHTML(requirement.title || requirement.name || `Requirement ${index + 1}`)}</h4>
                    <span class="tag ${
                        decision.status === "APPROVED" ? "tag-green" :
                        decision.status === "REJECTED" ? "tag-red" : "tag-amber"
                    }">${escapeHTML(statusLabel.toUpperCase())}</span>
                </div>

                <p>${escapeHTML(requirement.description || "No description provided.")}</p>

                ${
                    requirement.quote || requirement.sourceQuote
                        ? `<p class="muted-text">Analysis evidence: ${escapeHTML(requirement.quote || requirement.sourceQuote)}</p>`
                        : ""
                }

                <label for="scope-quote-${index}">CLIENT CONFIRMATION QUOTATION</label>
                <textarea
                    id="scope-quote-${index}"
                    class="scope-quote-input"
                    data-scope-index="${index}"
                    placeholder="Paste the exact words confirmed by the client..."
                >${escapeHTML(decision.quote)}</textarea>

                <div class="approved-evidence-status ${quoteClass}" id="scope-evidence-status-${index}">
                    ${escapeHTML(quoteStatus)}
                </div>

                <div class="approved-decision-row">
                    <button type="button"
                        data-scope-decision="APPROVED"
                        data-scope-index="${index}"
                        class="${decision.status === "APPROVED" ? "selected" : ""}">
                        ✓ Approve
                    </button>

                    <button type="button"
                        data-scope-decision="REJECTED"
                        data-scope-index="${index}"
                        class="${decision.status === "REJECTED" ? "selected" : ""}">
                        ✕ Reject
                    </button>

                    <button type="button"
                        data-scope-decision="NEEDS_CLARIFICATION"
                        data-scope-index="${index}"
                        class="${decision.status === "NEEDS_CLARIFICATION" ? "selected" : ""}">
                        ? Needs clarification
                    </button>
                </div>
            </article>
        `;
    }).join("");

    $("scope-total").textContent = requirements.length;
    $("scope-approved").textContent = approved;
    $("scope-rejected").textContent = rejected;
    $("scope-clarification").textContent = clarification;

    $("version-summary").textContent =
        `${approved} approved · ${rejected} rejected · ${clarification} needing clarification. ` +
        "Only approved requirements with verified client quotations can enter a new version.";

    container.querySelectorAll(".scope-quote-input").forEach(input => {
        input.addEventListener("input", () => {
            const index = Number(input.dataset.scopeIndex);
            const requirement = requirements[index];
            if (!requirement) return;

            const key = getScopeRequirementKey(requirement, index);

            scopeDecisions[key] = {
                ...getScopeDecision(requirement, index),
                quote: input.value
            };

            const verified = isScopeQuoteVerified(input.value);
            const statusElement = $(`scope-evidence-status-${index}`);

            statusElement.textContent = !input.value.trim()
                ? "Add an exact quotation from the client."
                : verified
                    ? "Exact quotation verified against a recorded client message."
                    : "This quotation was not found exactly in the recorded client messages.";

            statusElement.className =
                `approved-evidence-status ${!input.value.trim() ? "" : verified ? "valid" : "invalid"}`;
        });
    });

    container.querySelectorAll("[data-scope-decision]").forEach(button => {
        button.addEventListener("click", () => {
            const index = Number(button.dataset.scopeIndex);
            const requirement = requirements[index];
            if (!requirement) return;

            const key = getScopeRequirementKey(requirement, index);
            const previous = getScopeDecision(requirement, index);

            scopeDecisions[key] = {
                ...previous,
                status: button.dataset.scopeDecision
            };

            renderApprovedScope();
        });
    });
}

function createScopeVersion() {
    hideMessage("scope-error");

    const requirements = currentAnalysis?.requirements || [];

    if (!requirements.length) {
        showMessage("scope-error", "Analyse a client message before creating a scope version.");
        return;
    }

    const approvedRequirements = [];

    for (let index = 0; index < requirements.length; index++) {
        const requirement = requirements[index];
        const decision = getScopeDecision(requirement, index);

        if (decision.status !== "APPROVED") continue;

        const quote = String(decision.quote || "").trim();

        if (!quote) {
            showMessage(
                "scope-error",
                `Requirement ${index + 1} is approved but has no client quotation. Add the exact quotation first.`
            );
            return;
        }

        if (!isScopeQuoteVerified(quote)) {
            showMessage(
                "scope-error",
                `The quotation for requirement ${index + 1} does not exactly match any recorded client message. Correct it before creating a version.`
            );
            return;
        }

        approvedRequirements.push({
            requirementId: requirement.id ?? null,
            title: requirement.title || requirement.name || `Requirement ${index + 1}`,
            description: requirement.description || "",
            clientQuotation: quote,
            decision: "APPROVED"
        });
    }

    if (!approvedRequirements.length) {
        showMessage("scope-error", "Approve at least one requirement before creating a version.");
        return;
    }

    const version = {
        id: `scope-${Date.now()}`,
		versionNumber: Math.max(
		    0,
		    ...scopeVersions.map(version => Number(version.versionNumber) || 0)
		) + 1,
        createdAt: new Date().toISOString(),
        note: $("version-note").value.trim(),
		sourceMessage: originalMessage,
		evidenceSources: [...scopeEvidenceSources],
		approvedRequirements
    };

    scopeVersions.unshift(version);

    if (!saveScopeVersions()) {
        scopeVersions.shift();
        return;
    }

    $("version-note").value = "";
    renderScopeVersionHistory();
    showToast(`Scope Version ${version.versionNumber} created.`);
}

function renderScopeVersionHistory() {
    const container = $("scope-version-list");
    if (!container) return;

    if (!scopeVersions.length) {
        container.innerHTML = `
            <div class="empty-state">
                <strong>No versions created</strong>
                <p>Your saved scope versions will appear here.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = scopeVersions.map(version => `
        <article class="scope-version-card">
            <div class="scope-version-top">
                <div>
                    <h4>Scope Version ${escapeHTML(version.versionNumber)}</h4>
                    <div class="scope-version-meta">
                        ${escapeHTML(new Date(version.createdAt).toLocaleString())}
                        · ${escapeHTML(version.approvedRequirements.length)} approved requirements
                    </div>
                    ${version.note ? `<p class="muted-text">${escapeHTML(version.note)}</p>` : ""}
                </div>
                <span class="tag tag-green">SAVED VERSION</span>
            </div>

            <div class="scope-version-actions">
                <button class="small-button" data-version-action="preview" data-version-id="${escapeHTML(version.id)}">View version</button>
                <button class="small-button" data-version-action="restore" data-version-id="${escapeHTML(version.id)}">Load decisions</button>
                <button class="small-button" data-version-action="download" data-version-id="${escapeHTML(version.id)}">Download JSON</button>
            </div>
        </article>
    `).join("");

    container.querySelectorAll("[data-version-action]").forEach(button => {
        button.addEventListener("click", () => {
            const version = scopeVersions.find(item =>
                item.id === button.dataset.versionId
            );

            if (!version) return;

            const action = button.dataset.versionAction;

            if (action === "preview") previewScopeVersion(version);
            if (action === "restore") restoreScopeVersion(version);
            if (action === "download") downloadScopeVersion(version);
        });
    });
}

function previewScopeVersion(version) {
    scopePreviewVersion = version;

    $("scope-preview-title").textContent =
        `Scope Version ${version.versionNumber}`;

    $("scope-preview-date").textContent =
        new Date(version.createdAt).toLocaleString();

    $("scope-preview-content").innerHTML = `
        ${version.note ? `<p>${escapeHTML(version.note)}</p>` : ""}
        <p><strong>Approved requirements: ${version.approvedRequirements.length}</strong></p>
        ${version.approvedRequirements.map(item => `
            <article class="scope-preview-item">
                <h4>${escapeHTML(item.title)}</h4>
                <p>${escapeHTML(item.description)}</p>
                <div class="scope-preview-quote">“${escapeHTML(item.clientQuotation)}”</div>
            </article>
        `).join("")}
    `;

    $("scope-version-preview").classList.remove("hidden");
    $("scope-version-preview").scrollIntoView({ behavior: "smooth" });
}


function restoreScopeVersion(version) {

    // Reconstruct the saved approved requirements if the browser was refreshed.
    if (!currentAnalysis || !currentAnalysis.requirements?.length) {

        if (!version.sourceMessage) {
            showToast("This version does not contain its original client message.");
            return;
        }

        originalMessage = version.sourceMessage;

        scopeEvidenceSources = Array.isArray(version.evidenceSources)
            ? version.evidenceSources
            : [version.sourceMessage];

        currentAnalysis = {
            requirements: version.approvedRequirements.map((item, index) => ({
                id: item.requirementId ?? `restored-${index}`,
                title: item.title,
                description: item.description,
                status: "CONFIRMED",
                quote: item.clientQuotation
            }))
        };
    }

    const requirements = currentAnalysis.requirements || [];


    const restored = {};

    version.approvedRequirements.forEach(savedItem => {
        const index = requirements.findIndex(item =>
            (item.id ?? null) === savedItem.requirementId &&
            (item.title || item.name || "") === savedItem.title
        );

        if (index >= 0) {
            const key = getScopeRequirementKey(requirements[index], index);

            restored[key] = {
                status: "APPROVED",
                quote: savedItem.clientQuotation
            };
        }
    });

    if (!Object.keys(restored).length) {
        showToast("No matching requirements were found in the current analysis.");
        return;
    }

    scopeDecisions = {
        ...scopeDecisions,
        ...restored
    };

    renderApprovedScope();
    showToast("Saved approval decisions loaded. Existing versions remain unchanged.");
}

function downloadJSONFile(filename, data) {
    const blob = new Blob(
        [JSON.stringify(data, null, 2)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
}

function downloadScopeVersion(version) {
    downloadJSONFile(
        `BriefReady-Scope-Version-${version.versionNumber}.json`,
        version
    );
}

function exportScopeBackup() {
    if (!scopeVersions.length) {
        showToast("There are no scope versions to export.");
        return;
    }

    downloadJSONFile("BriefReady-Scope-Backup.json", {
        format: "BriefReady Scope Backup",
        formatVersion: 1,
        exportedAt: new Date().toISOString(),
        versions: scopeVersions
    });

    showToast("Scope backup exported.");
}

function importScopeBackup(file) {
    const reader = new FileReader();

    reader.onload = () => {
        try {
            const backup = JSON.parse(reader.result);
            const importedVersions = Array.isArray(backup)
                ? backup
                : backup.versions;

            if (!Array.isArray(importedVersions)) {
                throw new Error("The selected file does not contain a valid versions list.");
            }

            const validVersions = importedVersions.filter(version =>
                version &&
                typeof version.id === "string" &&
                Number.isInteger(version.versionNumber) &&
                typeof version.createdAt === "string" &&
                Array.isArray(version.approvedRequirements) &&
                version.approvedRequirements.every(item =>
                    item &&
                    typeof item.title === "string" &&
                    typeof item.clientQuotation === "string" &&
                    item.clientQuotation.trim().length > 0
                )
            );

            if (!validVersions.length) {
                throw new Error("No valid scope versions were found in this backup.");
            }

            const existingIds = new Set(scopeVersions.map(item => item.id));
            const newVersions = validVersions.filter(item => !existingIds.has(item.id));

            if (!newVersions.length) {
                showToast("All versions in this backup already exist.");
                return;
            }

            const previousVersions = [...scopeVersions];
            scopeVersions = [...scopeVersions, ...newVersions]
                .sort((a, b) => b.versionNumber - a.versionNumber);

            if (!saveScopeVersions()) {
                scopeVersions = previousVersions;
                return;
            }

            renderScopeVersionHistory();
            showToast(`${newVersions.length} scope version(s) imported.`);
        } catch (error) {
            showToast(error.message || "Could not import this backup.");
        }

        $("scope-backup-file").value = "";
    };

    reader.onerror = () => {
        showToast("Could not read the selected backup file.");
        $("scope-backup-file").value = "";
    };

    reader.readAsText(file);
}

function printScopeVersion() {
    if (!scopePreviewVersion) return;

    const version = scopePreviewVersion;
    const printWindow = window.open("", "_blank");

    if (!printWindow) {
        showToast("Allow pop-ups to print this scope version.");
        return;
    }

    const items = version.approvedRequirements.map(item => `
        <article>
            <h3>${escapeHTML(item.title)}</h3>
            <p>${escapeHTML(item.description)}</p>
            <blockquote>“${escapeHTML(item.clientQuotation)}”</blockquote>
        </article>
    `).join("");

    printWindow.document.write(`
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <title>BriefReady Scope Version ${escapeHTML(version.versionNumber)}</title>
            <style>
                body { font-family: Arial, sans-serif; max-width: 850px; margin: 40px auto; padding: 0 20px; color: #172033; }
                h1 { margin-bottom: 5px; }
                .meta { color: #667085; font-size: 13px; }
                article { padding: 15px 0; border-bottom: 1px solid #ddd; }
                blockquote { margin: 12px 0; padding: 12px; background: #f4f7fb; border-left: 3px solid #239b70; }
                footer { margin-top: 25px; color: #667085; font-size: 12px; }
            </style>
        </head>
        <body>
            <h1>BriefReady — Approved Scope</h1>
            <h2>Version ${escapeHTML(version.versionNumber)}</h2>
            <p class="meta">${escapeHTML(new Date(version.createdAt).toLocaleString())}</p>
            ${version.note ? `<p>${escapeHTML(version.note)}</p>` : ""}
            ${items}
            <footer>Evidence-backed working record. This document is not a legal contract.</footer>
            <script>window.onload = () => window.print();<\/script>
        </body>
        </html>
    `);

    printWindow.document.close();
}

function initializeApprovedScope() {
    loadScopeVersions();
    renderScopeVersionHistory();

    $("refresh-scope")?.addEventListener("click", () => {
        renderApprovedScope();
        showToast("Requirements refreshed.");
    });

    $("create-scope-version")?.addEventListener("click", createScopeVersion);

    $("export-scope-backup")?.addEventListener("click", exportScopeBackup);

    $("import-scope-backup")?.addEventListener("click", () => {
        $("scope-backup-file").click();
    });

    $("scope-backup-file")?.addEventListener("change", event => {
        const file = event.target.files?.[0];
        if (file) importScopeBackup(file);
    });

    $("close-scope-preview")?.addEventListener("click", () => {
        $("scope-version-preview").classList.add("hidden");
        scopePreviewVersion = null;
    });

    $("download-scope-version")?.addEventListener("click", () => {
        if (scopePreviewVersion) downloadScopeVersion(scopePreviewVersion);
    });

    $("print-scope-version")?.addEventListener("click", printScopeVersion);
}

initializeApprovedScope();

/* ==========================================
   IMPROVEMENT 2 - SCOPE DRIFT RADAR
   ========================================== */

const DRIFT_STORAGE_KEY = "briefready_scope_drift_v1";

let driftBaseline = null;
let driftResults = [];
let driftHistory = [];

function loadDriftHistory() {
    try {
        driftHistory = JSON.parse(
            localStorage.getItem(DRIFT_STORAGE_KEY) || "[]"
        );

        if (!Array.isArray(driftHistory)) {
            driftHistory = [];
        }
    } catch (error) {
        driftHistory = [];
    }
}

function saveDriftHistory() {
    localStorage.setItem(
        DRIFT_STORAGE_KEY,
        JSON.stringify(driftHistory)
    );
}

function getLatestDriftBaseline() {
    if (typeof scopeVersions === "undefined" ||
        !Array.isArray(scopeVersions) ||
        scopeVersions.length === 0) {
        return null;
    }

    const versions = [...scopeVersions].sort(
        (a, b) => Number(b.versionNumber || 0) -
                  Number(a.versionNumber || 0)
    );

    return versions[0];
}

function getDriftRequirementText(item) {
    if (typeof item === "string") {
        return item;
    }

    return String(
        item?.title ||
        item?.requirement ||
        item?.requirementText ||
        item?.text ||
        item?.description ||
        item?.statement ||
        ""
    ).trim();
}

function getDriftRequirements(version) {
    if (!version) return [];

    const items = version.approvedRequirements ||
                  version.requirements ||
                  [];

    if (!Array.isArray(items)) return [];

    return items.map((item, index) => ({
        id: item.id || item.requirementId || `baseline-${index}`,
        text: getDriftRequirementText(item),
        quote: item.quote || item.evidenceQuote ||
               item.clientQuotation || ""
    })).filter(item => item.text);
}

function refreshDriftBaseline() {
    const version = getLatestDriftBaseline();
    driftBaseline = version;

    const name = document.getElementById("drift-baseline-name");
    const count = document.getElementById("drift-baseline-count");

    if (!version) {
        name.textContent = "No approved version available";
        count.textContent = "Create an approved scope version first";
        return;
    }

    const requirements = getDriftRequirements(version);

    name.textContent =
        `Scope Version ${version.versionNumber || "Unknown"}`;

    count.textContent =
        `${requirements.length} approved requirements`;
}

function driftNormalize(value) {
    return String(value || "")
        .toLowerCase()
        .replace(/[’']/g, "")
        .replace(/[^a-z0-9\s-]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

const DRIFT_STOP_WORDS = new Set([
    "the", "a", "an", "and", "or", "to", "of", "for",
    "in", "on", "with", "should", "must", "will",
    "would", "could", "can", "be", "is", "are",
    "our", "we", "they", "it", "this", "that",
    "please", "want", "need", "website", "project"
]);

function driftTokens(value) {
    return driftNormalize(value)
        .split(" ")
        .filter(word =>
            word.length > 2 && !DRIFT_STOP_WORDS.has(word)
        );
}

function driftSimilarity(first, second) {
    const a = new Set(driftTokens(first));
    const b = new Set(driftTokens(second));

    if (!a.size || !b.size) return 0;

    let matches = 0;

    a.forEach(word => {
        if (b.has(word)) matches++;
    });

    return matches / Math.max(a.size, b.size);
}

function splitDriftSentences(message) {
    return String(message || "")
        .replace(/\n+/g, ". ")
        .split(/[.!?]+/)
        .map(sentence => sentence.trim())
        .filter(sentence => sentence.length > 5);
}

function findBestDriftMatch(sentence, requirements) {
    let best = null;
    let bestScore = 0;

    requirements.forEach(requirement => {
        const score = driftSimilarity(
            sentence,
            requirement.text
        );

        if (score > bestScore) {
            bestScore = score;
            best = requirement;
        }
    });

    return bestScore >= 0.18
        ? { requirement: best, score: bestScore }
        : null;
}

function detectDriftType(sentence, match) {
    const text = driftNormalize(sentence);

    const removalPattern =
        /\b(remove|delete|drop|cancel|no longer need|do not need|dont need|stop|exclude|take out)\b/;

    const replacementPattern =
        /\b(instead of|replace|change from|switch from|rather than)\b/;

    const conflictPattern =
        /\b(no|not|never|without|disable|dont|do not|cannot|cant)\b/;

    const changePattern =
        /\b(change|modify|update|replace|increase|decrease|reduce|expand|upgrade|switch|add)\b/;

    if (removalPattern.test(text)) return "REMOVED";

    if (replacementPattern.test(text)) return "CHANGED";

    if (match && conflictPattern.test(text)) return "CONFLICTING";

    if (match && changePattern.test(text)) return "CHANGED";

    if (match) return "NO_CHANGE";

    return "ADDED";
}

function isNonScopeDriftSentence(sentence) {
    const text = driftNormalize(sentence).trim();

    const conversationalPatterns = [
        /^thank(s| you)?( for the update)?$/,
        /^thank you for (the update|your response|your reply)$/,
        /^we are happy with the current project discussion$/,
        /^we are happy with (the update|your response|the discussion)$/,
        /^looks good$/,
        /^sounds good$/,
        /^understood$/,
        /^noted$/,
        /^okay$/,
        /^ok$/,
        /^great$/,
        /^fine$/,
        /^we agree$/,
        /^we are satisfied$/,
        /^no further changes$/,
        /^no changes required$/
    ];

    return conversationalPatterns.some(pattern => pattern.test(text));
}

function analyzeScopeDrift(message) {
    const requirements = getDriftRequirements(driftBaseline);
    const sentences = splitDriftSentences(message);

    const results = [];

	sentences.forEach(sentence => {

	    if (isNonScopeDriftSentence(sentence)) {
	        return;
	    }

	    const match = findBestDriftMatch(sentence, requirements);
        const type = detectDriftType(sentence, match);
		
		// Ignore sentences that do not indicate a scope change
		       if (type === "NO_CHANGE") {
		           return;
		       }

        results.push({
            id: `drift-${Date.now()}-${results.length}`,
            type,
            oldRequirement: match?.requirement?.text || "",
            newQuotation: sentence,
            reason: getDriftReason(type, match),
            status: "PENDING",
            baselineVersion: driftBaseline.versionNumber || 1
        });
    });

    return results;
}

function getDriftReason(type, match) {
    switch (type) {
        case "ADDED":
            return "This statement does not closely match an existing approved requirement. It may introduce additional scope.";

        case "REMOVED":
            return "The message contains explicit removal language. Verify which approved requirement the client intends to remove.";

        case "CHANGED":
            return "The message appears to request a modification or replacement. Review the old and new wording.";

        case "CONFLICTING":
            return "The message may contradict an existing approved requirement. Confirm the client's intended decision.";

        default:
            return "Possible scope change detected.";
    }
}

function escapeDriftHTML(value) {
    return String(value || "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function renderDriftResults() {
    const panel = document.getElementById("drift-results-panel");
    const empty = document.getElementById("drift-empty-state");
    const list = document.getElementById("drift-results-list");

    if (!driftResults.length) {
        panel.hidden = true;
        empty.hidden = false;
        return;
    }

    panel.hidden = false;
    empty.hidden = true;

    const counts = {
        ADDED: 0,
        CHANGED: 0,
        REMOVED: 0,
        CONFLICTING: 0
    };

    driftResults.forEach(item => counts[item.type]++);

    document.getElementById("drift-added-count").textContent =
        counts.ADDED;

    document.getElementById("drift-changed-count").textContent =
        counts.CHANGED;

    document.getElementById("drift-removed-count").textContent =
        counts.REMOVED;

    document.getElementById("drift-conflict-count").textContent =
        counts.CONFLICTING;

    document.getElementById("drift-result-count").textContent =
        `${driftResults.length} possible changes`;

    list.innerHTML = driftResults.map(item => `
        <div class="drift-result-card">
            <div class="drift-result-top">
                <span class="drift-type ${item.type.toLowerCase()}">
                    ${escapeDriftHTML(item.type)}
                </span>

                <span class="drift-review-status">
                    ${escapeDriftHTML(item.status)}
                </span>
            </div>

            <h4>
                ${escapeDriftHTML(item.type)}
                ${item.oldRequirement
                    ? " — Existing requirement matched"
                    : " — New possible requirement"}
            </h4>

            ${item.oldRequirement ? `
                <div class="drift-evidence">
                    <small>Approved baseline requirement</small>
                    <p>${escapeDriftHTML(item.oldRequirement)}</p>
                </div>
            ` : ""}

            <div class="drift-evidence">
                <small>New client quotation</small>
                <p>${escapeDriftHTML(item.newQuotation)}</p>
            </div>

            <div class="drift-evidence">
                <small>Why this was detected</small>
                <p>${escapeDriftHTML(item.reason)}</p>
            </div>

            <div class="drift-result-actions">
                <button
                    class="accept"
                    data-drift-action="ACCEPTED"
                    data-drift-id="${escapeDriftHTML(item.id)}"
                    ${item.status !== "PENDING" ? "disabled" : ""}
                >
                    Accept finding
                </button>

                <button
                    class="reject"
                    data-drift-action="REJECTED"
                    data-drift-id="${escapeDriftHTML(item.id)}"
                    ${item.status !== "PENDING" ? "disabled" : ""}
                >
                    Reject finding
                </button>
            </div>
        </div>
    `).join("");
}

function saveDriftComparison(message) {
    const record = {
        id: `comparison-${Date.now()}`,
        baselineVersion: driftBaseline.versionNumber || 1,
        message,
        results: JSON.parse(JSON.stringify(driftResults)),
        createdAt: new Date().toISOString()
    };

    driftHistory.unshift(record);

    if (driftHistory.length > 30) {
        driftHistory = driftHistory.slice(0, 30);
    }

    saveDriftHistory();
    renderDriftHistory();
}

function renderDriftHistory() {
    const container = document.getElementById("drift-history-list");

    if (!container) return;

    if (!driftHistory.length) {
        container.innerHTML = "<p>No comparisons yet.</p>";
        return;
    }

    container.innerHTML = driftHistory.map(record => `
        <div class="drift-history-item">
            <strong>
                Comparison against Scope Version
                ${escapeDriftHTML(record.baselineVersion)}
            </strong>
            <span>
                ${new Date(record.createdAt).toLocaleString()}
                · ${record.results.length} possible changes
            </span>
        </div>
    `).join("");
}

function initializeScopeDrift() {
    loadDriftHistory();
    refreshDriftBaseline();
    renderDriftHistory();

    const input = document.getElementById("drift-client-message");
    const counter = document.getElementById("drift-input-count");
    const runButton = document.getElementById("run-drift-analysis");
    const refreshButton = document.getElementById("drift-refresh-baseline");
    const list = document.getElementById("drift-results-list");

    if (!input || !runButton || !refreshButton || !list) {
        return;
    }

    input.addEventListener("input", () => {
        counter.textContent = `${input.value.length} characters`;
    });

    refreshButton.addEventListener("click", () => {
        refreshDriftBaseline();

        const error = document.getElementById("drift-error");
        error.textContent = driftBaseline
            ? "Baseline refreshed from your latest saved scope version."
            : "No saved approved scope version found.";
    });

    runButton.addEventListener("click", () => {
        const error = document.getElementById("drift-error");
        const message = input.value.trim();

        error.textContent = "";

        if (!driftBaseline) {
            refreshDriftBaseline();
        }

        if (!driftBaseline) {
            error.textContent =
                "Create an approved scope version before comparing messages.";
            return;
        }

        if (!message) {
            error.textContent =
                "Please enter a new client message first.";
            return;
        }

        if (message.length < 10) {
            error.textContent =
                "Please enter a more complete client message.";
            return;
        }

        driftResults = analyzeScopeDrift(message);

        renderDriftResults();
        saveDriftComparison(message);
    });

    list.addEventListener("click", event => {
        const button = event.target.closest("[data-drift-action]");

        if (!button) return;

        const id = button.dataset.driftId;
        const action = button.dataset.driftAction;

        const result = driftResults.find(item => item.id === id);

        if (!result || result.status !== "PENDING") return;

        result.status = action;

        renderDriftResults();

        const latestRecord = driftHistory[0];

        if (latestRecord &&
            latestRecord.message === input.value.trim()) {
            latestRecord.results =
                JSON.parse(JSON.stringify(driftResults));

            saveDriftHistory();
        }
    });
}

initializeScopeDrift();

/* ==========================================
   IMPROVEMENT 3 - PROJECT IMPACT ANALYZER
   ========================================== */

const IMPACT_DEPENDENCY_MAP = [

    {
        id: "DEP-01",
        feature: "Online payment",
        keywords: ["online payment", "payment gateway", "pay online", "card payment"],
        pages: ["Checkout page", "Order confirmation page"],
        deliverables: ["Payment integration", "Payment failure handling", "Transaction status handling"],
        decisions: ["Which payment provider will be used?", "Which payment methods are required?", "How will refunds be handled?"],
        expansion: "Payment integration, testing and transaction handling may extend the original scope."
    },
    {
        id: "DEP-02",
        feature: "Shopping cart",
        keywords: ["shopping cart", "cart", "add to cart"],
        pages: ["Product listing page", "Cart page", "Checkout page"],
        deliverables: ["Cart management", "Quantity updates", "Cart persistence"],
        decisions: ["Can customers change quantities?", "Should carts persist after closing the browser?"],
        expansion: "A shopping cart introduces additional state management and order workflow."
    },
    {
        id: "DEP-03",
        feature: "Online ordering",
        keywords: ["online ordering", "place orders", "online order", "order online"],
        pages: ["Product listing page", "Order form", "Order confirmation page"],
        deliverables: ["Order submission workflow", "Order records", "Order confirmation"],
        decisions: ["Can customers order without an account?", "How will orders reach the business?", "Can orders be cancelled?"],
        expansion: "An order-management workflow may be required beyond a simple product catalogue."
    },
    {
        id: "DEP-04",
        feature: "User login",
        keywords: ["login", "log in", "sign in", "user account", "authentication"],
        pages: ["Login page", "Registration page", "Account page"],
        deliverables: ["Authentication", "Password handling", "Session management"],
        decisions: ["Is registration required?", "Are user roles needed?", "What happens when a password is forgotten?"],
        expansion: "User accounts introduce authentication, account management and security work."
    },
    {
        id: "DEP-05",
        feature: "User registration",
        keywords: ["registration", "register", "sign up", "create account"],
        pages: ["Registration page", "Login page", "Account page"],
        deliverables: ["Registration form", "Input validation", "Account creation workflow"],
        decisions: ["Is email verification required?", "Which fields must customers provide?"],
        expansion: "Registration adds account creation and validation requirements."
    },
    {
        id: "DEP-06",
        feature: "Product catalogue",
        keywords: ["product catalogue", "product catalog", "product listing", "products", "cakes", "pastries"],
        pages: ["Product listing page", "Product detail page"],
        deliverables: ["Product data structure", "Product images", "Category display"],
        decisions: ["Who adds products?", "Are categories and filters required?", "How frequently do prices change?"],
        expansion: "A catalogue may require product administration and content management."
    },
    {
        id: "DEP-07",
        feature: "Product search",
        keywords: ["product search", "search products", "search bar", "search functionality"],
        pages: ["Search results page", "Product listing page"],
        deliverables: ["Search interface", "Search logic", "Empty search results handling"],
        decisions: ["Which fields should be searchable?", "Is filtering also required?"],
        expansion: "Search introduces additional interface and search-processing functionality."
    },
    {
        id: "DEP-08",
        feature: "Product filters",
        keywords: ["product filter", "filters", "filter products", "sorting"],
        pages: ["Product listing page", "Search results page"],
        deliverables: ["Filter controls", "Sorting logic", "Filter state management"],
        decisions: ["Which filters are needed?", "Can multiple filters be combined?"],
        expansion: "Filtering and sorting add catalogue interaction complexity."
    },
    {
        id: "DEP-09",
        feature: "WhatsApp contact",
        keywords: ["whatsapp", "whatsapp contact", "whatsapp button"],
        pages: ["Home page", "Contact section", "Product detail page"],
        deliverables: ["WhatsApp contact link", "Pre-filled message if required"],
        decisions: ["Which WhatsApp number should be used?", "Should messages include product details?"],
        expansion: "WhatsApp integration may require additional contact entry points and message formatting."
    },
    {
        id: "DEP-10",
        feature: "Contact form",
        keywords: ["contact form", "contact us", "enquiry form", "inquiry form"],
        pages: ["Contact page", "Contact section"],
        deliverables: ["Form validation", "Message delivery", "Spam handling"],
        decisions: ["Where should enquiries be delivered?", "Which fields are mandatory?"],
        expansion: "A contact form requires message processing and delivery handling."
    },
    {
        id: "DEP-11",
        feature: "Email notifications",
        keywords: ["email notification", "email notifications", "confirmation email", "send email"],
        pages: ["Order confirmation page", "Account page"],
        deliverables: ["Email templates", "Email delivery integration", "Delivery failure handling"],
        decisions: ["Which events trigger emails?", "Which sender address will be used?"],
        expansion: "Automated emails may require an email service and additional templates."
    },
    {
        id: "DEP-12",
        feature: "Admin dashboard",
        keywords: ["admin dashboard", "admin panel", "management dashboard"],
        pages: ["Admin dashboard", "Management pages"],
        deliverables: ["Admin interface", "Administrative access controls", "Management workflows"],
        decisions: ["Who can access the dashboard?", "Which records can administrators edit?"],
        expansion: "Administration introduces additional screens, permissions and management functionality."
    },
    {
        id: "DEP-13",
        feature: "Inventory management",
        keywords: ["inventory", "stock management", "stock tracking", "stock levels"],
        pages: ["Inventory page", "Product management page"],
        deliverables: ["Stock records", "Stock update workflow", "Availability status"],
        decisions: ["Who updates stock?", "Should stock update after an order?"],
        expansion: "Inventory management adds data tracking and stock-update workflows."
    },
    {
        id: "DEP-14",
        feature: "Order tracking",
        keywords: ["order tracking", "track order", "order status"],
        pages: ["Order tracking page", "Customer account page"],
        deliverables: ["Order status workflow", "Tracking interface", "Status update mechanism"],
        decisions: ["Which order statuses are required?", "Who updates order status?"],
        expansion: "Order tracking requires status management and customer-facing updates."
    },
    {
        id: "DEP-15",
        feature: "Delivery management",
        keywords: ["delivery management", "home delivery", "delivery option", "delivery address"],
        pages: ["Checkout page", "Delivery details page"],
        deliverables: ["Delivery information capture", "Delivery workflow", "Delivery options"],
        decisions: ["Which locations are served?", "Are delivery charges applicable?", "Who manages deliveries?"],
        expansion: "Delivery may introduce location rules, delivery fees and fulfilment workflows."
    },
    {
        id: "DEP-16",
        feature: "Appointment booking",
        keywords: ["appointment booking", "book appointment", "booking system", "schedule appointment"],
        pages: ["Booking page", "Availability page", "Confirmation page"],
        deliverables: ["Booking workflow", "Availability management", "Booking confirmation"],
        decisions: ["What time slots are available?", "Can customers reschedule?"],
        expansion: "Booking requires availability and scheduling functionality."
    },
    {
        id: "DEP-17",
        feature: "Reviews and ratings",
        keywords: ["reviews", "ratings", "customer feedback", "product reviews"],
        pages: ["Product detail page", "Reviews section"],
        deliverables: ["Review submission", "Rating display", "Review moderation"],
        decisions: ["Can anyone submit a review?", "Do reviews need approval?"],
        expansion: "Reviews introduce user-generated content and moderation requirements."
    },
    {
        id: "DEP-18",
        feature: "Image gallery",
        keywords: ["image gallery", "photo gallery", "gallery", "multiple images"],
        pages: ["Gallery page", "Product detail page"],
        deliverables: ["Image display", "Image organisation", "Responsive gallery"],
        decisions: ["Who provides images?", "How many images are required?"],
        expansion: "A gallery adds image organisation and presentation work."
    },
    {
        id: "DEP-19",
        feature: "Blog or articles",
        keywords: ["blog", "articles", "news section", "blog posts"],
        pages: ["Blog listing page", "Article detail page"],
        deliverables: ["Article layout", "Content publishing workflow", "Article navigation"],
        decisions: ["Who writes articles?", "Is an admin publishing interface needed?"],
        expansion: "Publishing content may require additional layouts and content management."
    },
    {
        id: "DEP-20",
        feature: "Multi-language support",
        keywords: ["multi language", "multilingual", "multiple languages", "language selection"],
        pages: ["All customer-facing pages", "Language selection interface"],
        deliverables: ["Translation structure", "Language switching", "Localised content"],
        decisions: ["Which languages are required?", "Who supplies translations?"],
        expansion: "Multiple languages may affect every page, content field and navigation element."
    },
    {
        id: "DEP-21",
        feature: "Mobile responsive design",
        keywords: ["mobile responsive", "mobile phones", "mobile friendly", "responsive design"],
        pages: ["All website pages"],
        deliverables: ["Responsive layouts", "Mobile navigation", "Device testing"],
        decisions: ["Which device sizes must be supported?", "Are any mobile-specific interactions needed?"],
        expansion: "Responsive behaviour may require layout changes and additional device testing."
    },
    {
        id: "DEP-22",
        feature: "Website analytics",
        keywords: ["analytics", "website analytics", "visitor tracking", "traffic tracking"],
        pages: ["Analytics dashboard", "Website tracking integration"],
        deliverables: ["Analytics integration", "Event tracking", "Privacy configuration"],
        decisions: ["Which events should be tracked?", "Is a consent mechanism required?"],
        expansion: "Analytics may introduce tracking setup, privacy decisions and reporting."
    },
    {
        id: "DEP-23",
        feature: "SEO",
        keywords: ["seo", "search engine optimisation", "search engine optimization", "meta tags"],
        pages: ["All public pages", "Search engine previews"],
        deliverables: ["Page metadata", "Search-friendly URLs", "Sitemap"],
        decisions: ["Who provides page descriptions?", "Which search terms are important?"],
        expansion: "SEO work may extend page structure, metadata and content requirements."
    },
    {
        id: "DEP-24",
        feature: "File upload",
        keywords: ["file upload", "upload documents", "upload image", "document upload"],
        pages: ["Upload form", "User account page"],
        deliverables: ["Upload interface", "File validation", "File storage handling"],
        decisions: ["Which file types are allowed?", "What are the size limits?", "Who can access uploaded files?"],
        expansion: "File upload introduces validation, storage and access-control considerations."
    },
    {
        id: "DEP-25",
        feature: "Password recovery",
        keywords: ["password recovery", "forgot password", "reset password"],
        pages: ["Forgot password page", "Password reset page"],
        deliverables: ["Recovery workflow", "Verification mechanism", "Password reset handling"],
        decisions: ["Will recovery use email or another method?", "How long should reset links remain valid?"],
        expansion: "Password recovery adds authentication and verification workflows."
    }
];

function refreshImpactBaseline() {
    const element = document.getElementById("impact-baseline-name");
    if (!element) return;

    const baseline = getLatestDriftBaseline();

    element.textContent = baseline
        ? `Scope Version ${baseline.versionNumber || "Unknown"}`
        : "No approved scope version found";
}

function impactEscapeHTML(value) {
    return String(value || "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function findImpactRules(message) {
    const normalized = driftNormalize(message);

    return IMPACT_DEPENDENCY_MAP.filter(rule =>
        rule.keywords.some(keyword =>
            normalized.includes(driftNormalize(keyword))
        )
    );
}


function renderImpactItems(containerId, items, ruleName) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (!items || items.length === 0) {
        container.classList.remove("impact-node-grid");
        container.innerHTML = `
            <div class="impact-empty-node">
                No related impact identified.
            </div>
        `;
        return;
    }

    container.classList.add("impact-node-grid");
    container.__impactItems = items;

    container.innerHTML = items.map((item, index) => {
        const title = typeof item === "string"
            ? item
            : item.title || item.name || item.feature || item.label || "Impact item";

        const icon = containerId.includes("affected")
            ? "◈"
            : containerId.includes("deliverables")
                ? "▣"
                : containerId.includes("decisions")
                    ? "?"
                    : "↗";

        return `
            <button type="button"
                class="impact-map-node"
                data-impact-index="${index}">
                <span class="impact-node-icon">${icon}</span>
                <span class="impact-node-title">${impactEscapeHTML(title)}</span>
                <span class="impact-node-hint">View details ↗</span>
            </button>
        `;
    }).join("");

    container.onclick = function(event) {
        const node = event.target.closest(".impact-map-node");
        if (!node) return;

        const index = Number(node.dataset.impactIndex);
        const item = container.__impactItems[index];
        if (item === undefined) return;

        const title = typeof item === "string"
            ? item
            : item.title || item.name || item.feature || item.label || "Impact details";

        const description = typeof item === "string"
            ? "This item was identified as a possible project impact."
            : item.description || item.reason || item.details || item.impact ||
              "This item is derived from the documented dependency map.";

        const extraDetails = typeof item === "object" && item
            ? [
                item.deliverable,
                item.decision,
                item.expansion,
                item.explanation
            ].filter(Boolean)
            : [];

			showImpactNodeDetails(
			    title,
			    description,
			    ruleName || "Matched dependency",
			    extraDetails
			);
    };
}


function showImpactNodeDetails(title, description, ruleName, extraDetails = []) {
    const rules = window.activeImpactRules || [];

    // Find the dependency rule responsible for this node.
    const matchedRule = rules.find(rule => {
        return Object.values(rule).some(value => {
            if (!Array.isArray(value)) return false;

            return value.some(entry => {
                const text = typeof entry === "string"
                    ? entry
                    : entry?.title || entry?.name || entry?.feature || entry?.label;

                return text && text.toLowerCase() === title.toLowerCase();
            });
        });
    });

    let actualRuleName = matchedRule?.feature ||
                         matchedRule?.name ||
                         matchedRule?.id ||
                         ruleName;

    let actualDescription = description;

    if (matchedRule) {
        actualDescription =
            matchedRule.description ||
            matchedRule.explanation ||
            matchedRule.reason ||
            `This impact is linked to the ${actualRuleName} dependency. Adding or changing this feature may require related implementation work.`;
    }

    let modal = document.getElementById("impact-node-modal");

    if (!modal) {
        modal = document.createElement("div");
        modal.id = "impact-node-modal";
        modal.className = "impact-node-modal";

        modal.innerHTML = `
            <div class="impact-node-dialog" role="dialog"
                 aria-modal="true" aria-labelledby="impact-modal-title">
                <button type="button" class="impact-modal-close"
                    aria-label="Close details">&times;</button>
                <span class="impact-modal-eyebrow">POSSIBLE PROJECT IMPACT</span>
                <h2 id="impact-modal-title"></h2>
                <p class="impact-modal-description"></p>
                <div class="impact-modal-rule"></div>
                <div class="impact-modal-rule-label">MATCHED DEPENDENCY</div>
                <div class="impact-modal-rule-name"></div>
                <div class="impact-modal-extra"></div>
                <div class="impact-modal-disclaimer">
                    Possible technical implication only. This is not a
                    client-confirmed requirement.
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        modal.addEventListener("click", event => {
            if (event.target === modal ||
                event.target.closest(".impact-modal-close")) {
                modal.classList.remove("visible");
            }
        });

        document.addEventListener("keydown", event => {
            if (event.key === "Escape") {
                modal.classList.remove("visible");
            }
        });
    }

    modal.querySelector("#impact-modal-title").textContent = title;
    modal.querySelector(".impact-modal-description").textContent =
        actualDescription;

    modal.querySelector(".impact-modal-rule-name").textContent =
        actualRuleName || "Dependency rule not identified";

    const extra = modal.querySelector(".impact-modal-extra");

    const details = [
        ...extraDetails,
        matchedRule?.expansion,
        matchedRule?.unresolvedDecisions
    ].flat().filter(Boolean);

    extra.innerHTML = details.map(detail => {
        const value = typeof detail === "string"
            ? detail
            : detail.title || detail.name || JSON.stringify(detail);

        return `<div class="impact-modal-extra-item">
            ${impactEscapeHTML(value)}
        </div>`;
    }).join("");

    modal.classList.add("visible");
}



function runProjectImpactAnalysis(message) {
    const matchedRules = findImpactRules(message);
	window.activeImpactRules = matchedRules;

    const unique = values =>
        [...new Set(values)];

    const pages = unique(matchedRules.flatMap(rule => rule.pages));
    const deliverables = unique(matchedRules.flatMap(rule => rule.deliverables));
    const decisions = unique(matchedRules.flatMap(rule => rule.decisions));
    const expansions = unique(matchedRules.map(rule => rule.expansion));

    const ruleCount = document.getElementById("impact-rule-count");
    ruleCount.textContent = `${matchedRules.length} dependency rules matched`;

    renderImpactItems("impact-affected-list", pages);
    renderImpactItems("impact-deliverables-list", deliverables);
    renderImpactItems("impact-decisions-list", decisions);
    renderImpactItems("impact-expansion-list", expansions);

    const rulesContainer = document.getElementById("impact-rules-list");

    if (!matchedRules.length) {
        rulesContainer.innerHTML = `
            <div class="impact-rule-card">
                <strong>No matching dependency rule</strong>
                <p>
                    The current dependency map did not identify a matching
                    feature. This does not mean the change has no impact.
                    Review it manually.
                </p>
            </div>
        `;
    } else {
        rulesContainer.innerHTML = matchedRules.map(rule => `
            <div class="impact-rule-card">
                <strong>
                    ${impactEscapeHTML(rule.id)} —
                    ${impactEscapeHTML(rule.feature)}
                </strong>
                <p>
                    Triggered by matching:
                    ${impactEscapeHTML(
                        rule.keywords.filter(keyword =>
                            driftNormalize(message).includes(
                                driftNormalize(keyword)
                            )
                        ).join(", ")
                    )}
                </p>
                <p>${impactEscapeHTML(rule.expansion)}</p>
            </div>
        `).join("");
    }

    document.getElementById("impact-results-panel").hidden = false;
    document.getElementById("impact-empty-state").hidden = true;
}

function initializeProjectImpact() {
    const input = document.getElementById("impact-change-input");
    const button = document.getElementById("run-impact-analysis");
    const refresh = document.getElementById("impact-refresh-baseline");

    if (!input || !button || !refresh) return;

    refreshImpactBaseline();

    input.addEventListener("input", () => {
        document.getElementById("impact-input-count").textContent =
            `${input.value.length} characters`;
    });

    refresh.addEventListener("click", () => {
        refreshImpactBaseline();
    });

    button.addEventListener("click", () => {
        const message = input.value.trim();
        const error = document.getElementById("impact-error");

        error.textContent = "";

        if (!message) {
            error.textContent = "Enter a requirement or scope change first.";
            return;
        }

        if (message.length < 5) {
            error.textContent = "Please enter a more descriptive requirement.";
            return;
        }

        runProjectImpactAnalysis(message);
    });
}

initializeProjectImpact();

/* ==========================================
   BRIEFREADY FINAL PROJECT REPORT
========================================== */

function generateFinalProjectReport() {
    const message = document.getElementById("final-report-message");

    const getText = (selector) => {
        const element = document.querySelector(selector);
        if (!element) return "No information recorded.";

        return (element.innerText || element.textContent || "").trim()
            || "No information recorded.";
    };

    const getStoredData = (key) => {
        try {
            const value = localStorage.getItem(key);
            return value ? JSON.parse(value) : null;
        } catch (error) {
            return null;
        }
    };

    const escapeHTML = (value) => {
        return String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    };

    // Collect the existing module information.
    const dashboard = getText("#page-dashboard");
    const analysis = getText("#page-results");
    const clarification = getText("#page-clarification");
    const brief = getText("#page-brief");
    const approvedScope = getText("#page-approved-scope");
    const scopeDrift = getText("#page-scope-drift");
    const projectImpact = getText("#page-project-impact");

    // Collect saved scope and drift records.
    const scopeVersions =
        getStoredData("briefready_scope_versions_v1");

    const driftFindings =
        getStoredData("briefready_scope_drift_v1");

    const generatedAt = new Date().toLocaleString();

    const sections = [
        {
            title: "01. Executive Summary",
            content: dashboard
        },
        {
            title: "02. Original Requirement Analysis",
            content: analysis
        },
        {
            title: "03. Client Clarifications",
            content: clarification
        },
        {
            title: "04. Project Brief",
            content: brief
        },
        {
            title: "05. Evidence-Based Approved Scope",
            content: approvedScope
        },
        {
            title: "06. Approved Scope Versions",
            content: scopeVersions
                ? JSON.stringify(scopeVersions, null, 2)
                : "No saved scope versions found."
        },
        {
            title: "07. Scope Drift Analysis",
            content: scopeDrift
        },
        {
            title: "08. Scope Drift Records",
            content: driftFindings
                ? JSON.stringify(driftFindings, null, 2)
                : "No saved drift records found."
        },
        {
            title: "09. Project Impact Analysis",
            content: projectImpact
        }
    ];

    const sectionHTML = sections.map(section => `
        <section class="report-section">
            <h2>${escapeHTML(section.title)}</h2>
            <pre>${escapeHTML(section.content)}</pre>
        </section>
    `).join("");

    const reportHTML = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <title>BriefReady - Final Project Report</title>



		<style>
		    @page {
		        size: A4;
		        margin: 16mm 18mm 22mm 18mm;
		    }

		    * {
		        box-sizing: border-box;
		    }

		    body {
		        width: 100%;
		        margin: 0;
		        padding: 0;
		        font-family: Arial, Helvetica, sans-serif;
		        font-size: 12px;
		        line-height: 1.65;
		        color: #263247;
		    }

		    .cover {
		        height: 240mm;
		        display: flex;
		        flex-direction: column;
		        justify-content: center;
		        align-items: center;
		        text-align: center;
		        page-break-after: always;
		    }

		    .cover h1 {
		        font-size: 34px;
		        color: #2563eb;
		        margin: 0 0 12px;
		    }

		    .cover h2 {
		        font-size: 19px;
		        color: #172554;
		        margin: 0;
		    }

		    .cover p {
		        font-size: 12px;
		        color: #64748b;
		        margin-top: 12px;
		    }

		    .report-section {
		        width: 100%;
		        margin: 0 0 22px;
		        padding: 0;
		    }

		    .report-section h2 {
		        font-size: 17px;
		        color: #1d4ed8;
		        margin: 0 0 12px;
		        padding-bottom: 7px;
		        border-bottom: 1px solid #dbeafe;
		        page-break-after: avoid;
		    }

		    .report-section pre {
		        width: 100%;
		        margin: 0;
		        padding: 0;
		        white-space: pre-wrap;
		        overflow-wrap: anywhere;
		        font-family: Arial, Helvetica, sans-serif;
		        font-size: 12px;
		        line-height: 1.65;
		        color: #334155;
		    }

		    /* Footer stays inside the page footer area */
		    .footer {
		        position: fixed;
		        bottom: 0;
		        left: 0;
		        right: 0;
		        width: 100%;
		        padding-top: 6px;
		        border-top: 1px solid #cbd5e1;
		        background: #ffffff;
		        color: #64748b;
		        font-size: 9px;
		        text-align: center;
		    }

		    .print-note {
		        display: none;
		    }

		    @media print {
		        body {
		            print-color-adjust: exact;
		            -webkit-print-color-adjust: exact;
		        }
		    }
		</style>


    </head>

    <body>
        <div class="print-note">
            Choose "Save as PDF" in the print destination
            to download your BriefReady report.
        </div>

        <div class="cover">
            <h1>BRIEFREADY</h1>
            <h2>FINAL PROJECT REQUIREMENTS & SCOPE REPORT</h2>
            <p>Evidence-Based Project Scope Protection</p>
            <p>Generated: ${escapeHTML(generatedAt)}</p>
        </div>

        ${sectionHTML}


		<div class="footer">
		    BRIEFREADY &nbsp; | &nbsp;
		    Application is created by: Aryan Chaudhary
		    &nbsp; | &nbsp;
		    Confidential Project Report
		</div>


        <script>
            window.onload = function() {
                setTimeout(function() {
                    window.print();
                }, 700);
            };
        <\/script>
    </body>
    </html>`;

    const reportWindow = window.open("", "_blank");

    if (!reportWindow) {
        if (message) {
            message.textContent =
                "Please allow pop-ups to generate your PDF report.";
        }
        return;
    }

    reportWindow.document.open();
    reportWindow.document.write(reportHTML);
    reportWindow.document.close();

    if (message) {
        message.textContent =
            "Your final report is ready. Choose Save as PDF in the print window.";
    }
}

// Attach the report generator.
document.addEventListener("DOMContentLoaded", function() {
    const button = document.getElementById("generate-final-report");

    if (button) {
        button.addEventListener("click", generateFinalProjectReport);
    }
});
