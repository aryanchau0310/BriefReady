
const BriefReadyAnalysis = (() => {

    let currentResult = null;
    let currentFilter = "ALL";

    const $ = id => document.getElementById(id);

    const escapeHTML = value =>
        BriefReadyEvidence.escapeHTML(value ?? "");

    function normalizeStatus(status) {
        const value = String(status || "").toUpperCase();

        if (value.includes("CONFIRMED")) return "CONFIRMED";
        if (value.includes("UNCLEAR")) return "UNCLEAR";
        if (value.includes("CONTRADICTION")) return "CONTRADICTION";
        return "MISSING";
    }

    function statusClass(status) {
        return {
            CONFIRMED: "status-confirmed",
            UNCLEAR: "status-unclear",
            MISSING: "status-missing",
            CONTRADICTION: "status-contradiction"
        }[normalizeStatus(status)];
    }

    function getRequirements() {
        return currentResult?.requirements || [];
    }

    function getSummary() {
        return currentResult?.summary || {};
    }

    function renderMetrics() {
        const summary = getSummary();
        const requirements = getRequirements();

        const confirmed = summary.confirmed ??
            requirements.filter(r =>
                normalizeStatus(r.status) === "CONFIRMED"
            ).length;

        const unclear = summary.unclear ??
            requirements.filter(r =>
                normalizeStatus(r.status) === "UNCLEAR"
            ).length;

        const missing = summary.missing ??
            requirements.filter(r =>
                normalizeStatus(r.status) === "MISSING"
            ).length;

        const readiness = Number(summary.readiness ?? 0);

        setText(["readinessScore", "readinessValue"], `${readiness}%`);
        setText(["confirmedCount"], confirmed);
        setText(["unclearCount"], unclear);
        setText(["missingCount"], missing);

        const progress = $("readinessProgress");

        if (progress) {
            progress.style.width = `${Math.max(0, Math.min(100, readiness))}%`;
        }

        const total = $("totalRequirements");

        if (total) {
            total.textContent = requirements.length;
        }
    }

    function setText(ids, value) {
        if (!Array.isArray(ids)) ids = [ids];

        ids.forEach(id => {
            const element = $(id);

            if (element) {
                element.textContent = value;
            }
        });
    }

    function renderRequirementList() {
        const container =
            $("requirementList") ||
            $("requirementsList") ||
            $("requirementsContainer");

        if (!container) return;

        const requirements = getRequirements();

        const filtered = currentFilter === "ALL"
            ? requirements
            : requirements.filter(r =>
                normalizeStatus(r.status) === currentFilter
            );

        if (!filtered.length) {
            container.innerHTML =
                '<div class="empty-state">No requirements in this category.</div>';
            return;
        }

        container.innerHTML = filtered.map((r, index) => {
            const status = normalizeStatus(r.status);

            return `
                <div class="requirement-item"
                     data-requirement-id="${escapeHTML(r.id ?? index)}"
                     tabindex="0"
                     role="button">

                    <div class="requirement-meta">
                        <span class="status-pill ${statusClass(status)}">
                            ${status}
                        </span>

                        <span class="requirement-source">
                            ${getQuote(r) ? "SOURCE AVAILABLE" : "NO SOURCE"}
                        </span>
                    </div>

                    <div class="requirement-title">
                        ${escapeHTML(r.title || r.name || "Untitled requirement")}
                    </div>

                    <div class="requirement-description">
                        ${escapeHTML(r.description || "")}
                    </div>

                    ${
                        r.reason
                            ? `<div class="requirement-reason">
                                ${escapeHTML(r.reason)}
                               </div>`
                            : ""
                    }
                </div>
            `;
        }).join("");

        container.querySelectorAll(".requirement-item").forEach(item => {
            const activate = () => {
                const id = item.dataset.requirementId;

                const requirement = requirements.find((r, index) =>
                    String(r.id ?? index) === id
                );

                if (requirement) {
                    showEvidence(requirement);
                }

                container.querySelectorAll(".requirement-item")
                    .forEach(element => element.classList.remove("selected"));

                item.classList.add("selected");
            };

            item.addEventListener("click", activate);

            item.addEventListener("keydown", event => {
                if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    activate();
                }
            });
        });
    }

    function getQuote(requirement) {
        return requirement.quote ||
            requirement.sourceQuote ||
            requirement.evidence ||
            "";
    }

    function showEvidence(requirement) {
        const source = currentResult?.originalMessage ||
            currentResult?.sourceMessage ||
            "";

        const target =
            $("sourceText") ||
            $("evidenceSource") ||
            $("sourceEvidence");

        if (!target) return;

        BriefReadyEvidence.render(source, requirement, target);

        const quoteTarget = $("selectedEvidenceQuote");

        if (quoteTarget) {
            quoteTarget.textContent = getQuote(requirement) ||
                "No exact source quote was provided.";
        }

        const titleTarget = $("selectedEvidenceTitle");

        if (titleTarget) {
            titleTarget.textContent =
                requirement.title || "Selected requirement";
        }
    }

    function renderInterpretations() {
        const container =
            $("interpretationsContainer") ||
            $("readingsContainer") ||
            $("twoReadingsContainer");

        if (!container) return;

        const readings = currentResult?.interpretations || [];

        if (!readings.length) {
            container.innerHTML =
                '<div class="empty-state">No ambiguous phrases were identified.</div>';
            return;
        }

        container.innerHTML = readings.map(item => {
            const interpretations = item.interpretations || [];

            return `
                <div class="insight-card">
                    <h4>${escapeHTML(item.phrase || "Ambiguous phrase")}</h4>

                    ${interpretations.map((option, index) => {
                        const description = typeof option === "string"
                            ? option
                            : option.description || option.text || "";

                        return `
                            <div class="reading-option">
                                <div class="reading-number">
                                    Possible reading ${index + 1}
                                </div>
                                <p>${escapeHTML(description)}</p>
                            </div>
                        `;
                    }).join("")}

                    <span class="possibility-note">
                        POSSIBILITIES — NOT CONFIRMED
                    </span>
                </div>
            `;
        }).join("");
    }

    function renderContradictions() {
        const container =
            $("contradictionsContainer") ||
            $("contradictionsList");

        if (!container) return;

        const contradictions = currentResult?.contradictions || [];

        if (!contradictions.length) {
            container.innerHTML =
                '<div class="empty-state">No contradictions detected in the supplied messages.</div>';
            return;
        }

        container.innerHTML = contradictions.map(item => `
            <div class="contradiction-card">
                <h4>${escapeHTML(item.title || "Conflicting information")}</h4>

                <p>${escapeHTML(item.reason || item.description || "")}</p>

                <div class="contradiction-quotes">
                    <div class="contradiction-quote">
                        <strong>Statement A:</strong>
                        ${escapeHTML(item.quoteA || "Not supplied")}
                    </div>

                    <div class="contradiction-quote">
                        <strong>Statement B:</strong>
                        ${escapeHTML(item.quoteB || "Not supplied")}
                    </div>
                </div>

                <span class="possibility-note">
                    MANUAL REVIEW REQUIRED
                </span>
            </div>
        `).join("");
    }

    function renderExpectationGap() {
        const container =
            $("expectationGapContainer") ||
            $("expectationGap");

        if (!container) return;

        const gap = currentResult?.expectationGap;

        if (!gap) {
            container.innerHTML =
                '<div class="empty-state">Expectation comparison is not available.</div>';
            return;
        }

        container.innerHTML = `
            <div class="gap-comparison">

                <div class="gap-side gap-minimum">
                    <h4>Minimum interpretation</h4>
                    <p>
                        ${escapeHTML(
                            gap.minimum?.description ||
                            gap.minimum ||
                            "Not available"
                        )}
                    </p>
                </div>

                <div class="gap-side gap-expanded">
                    <h4>Expanded interpretation</h4>
                    <p>
                        ${escapeHTML(
                            gap.expanded?.description ||
                            gap.expanded ||
                            "Not available"
                        )}
                    </p>
                </div>

            </div>

            <div class="illustrative-note">
                ${escapeHTML(
                    gap.note ||
                    "Illustrative possibilities only. These are not client-confirmed scope."
                )}
            </div>
        `;
    }

    function renderQuestions() {
        const container =
            $("questionsContainer") ||
            $("questionList");

        if (!container) return;

        const questions = currentResult?.questions || [];

        if (!questions.length) {
            container.innerHTML =
                '<div class="empty-state">No clarification questions available.</div>';
            return;
        }

        container.innerHTML = questions.map((q, index) => `
            <div class="question-item">

                <div class="question-header">
                    <span class="question-number">
                        ${escapeHTML(q.number ?? index + 1)}
                    </span>

                    <div>
                        <h4>${escapeHTML(q.question || "")}</h4>
                        <p>${escapeHTML(q.reason || "")}</p>
                    </div>
                </div>

                <div class="option-list">
                    ${(q.options || []).map((option, optionIndex) => {
                        const text = typeof option === "string"
                            ? option
                            : option.label || option.text || "";

                        const code = String.fromCharCode(65 + optionIndex);

                        return `
                            <span class="option-chip">
                                ${code}. ${escapeHTML(text)}
                            </span>
                        `;
                    }).join("")}
                </div>

                <div class="question-code">
                    ${escapeHTML(q.number ?? index + 1)}A / ${escapeHTML(q.number ?? index + 1)}B / ${escapeHTML(q.number ?? index + 1)}C
                </div>

            </div>
        `).join("");
    }

    function renderQuickReply() {
        const container =
            $("quickReplyCodes") ||
            $("quickReplyContainer");

        if (!container) return;

        const questions = currentResult?.questions || [];

        if (!questions.length) {
            container.innerHTML =
                '<div class="empty-state">Quick reply codes will appear here.</div>';
            return;
        }

        const codes = questions.map((q, index) => {
            const number = q.number ?? index + 1;

            return `${number}A / ${number}B / ${number}C`;
        });

        container.innerHTML = `
            <div class="quick-reply-box">
                <h4>Reply using short codes</h4>

                <p>
                    The client can respond with the relevant choice codes.
                    For example: 1B 2C 3A.
                </p>

                <div class="code-example">
                    ${codes.map(escapeHTML).join("<br>")}
                </div>
            </div>
        `;
    }

    function render(result) {
        currentResult = result;
        currentFilter = "ALL";

        renderMetrics();
        renderRequirementList();
        renderInterpretations();
        renderContradictions();
        renderExpectationGap();
        renderQuestions();
        renderQuickReply();

        const workspace =
            $("analysisWorkspace") ||
            $("workspace");

        if (workspace) {
            workspace.classList.remove("hidden");
        }

        const source = result.originalMessage ||
            result.sourceMessage ||
            "";

        const sourceTarget =
            $("sourceText") ||
            $("evidenceSource") ||
            $("sourceEvidence");

        if (sourceTarget) {
            sourceTarget.textContent = source;
        }

        if (currentResult.requirements?.length) {
            showEvidence(currentResult.requirements[0]);
        }

        window.dispatchEvent(new CustomEvent("briefready:analysis-updated", {
            detail: result
        }));
    }

    function setFilter(filter) {
        currentFilter = String(filter || "ALL").toUpperCase();
        renderRequirementList();

        document.querySelectorAll("[data-filter]").forEach(button => {
            button.classList.toggle(
                "active",
                button.dataset.filter.toUpperCase() === currentFilter
            );
        });
    }

    function getCurrentResult() {
        return currentResult;
    }

    return {
        render,
        setFilter,
        getCurrentResult,
        showEvidence
    };

})();

window.BriefReadyAnalysis = BriefReadyAnalysis;
