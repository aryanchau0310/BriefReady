
const BriefReadyEditor = (() => {

    const $ = id => document.getElementById(id);

    const escapeHTML = value =>
        BriefReadyEvidence.escapeHTML(value ?? "");

    function getResult() {
        return BriefReadyAnalysis.getCurrentResult();
    }

    function getEditor() {
        return $("briefEditor") ||
            $("editableBrief") ||
            $("projectBrief");
    }

    function listItems(items) {
        if (!Array.isArray(items) || !items.length) {
            return "<li>Not specified</li>";
        }

        return items.map(item => {
            const text = typeof item === "string"
                ? item
                : item.title || item.description || item.name || "";

            return `<li>${escapeHTML(text)}</li>`;
        }).join("");
    }

    function render() {
        const result = getResult();
        const editor = getEditor();

        if (!result || !editor) return;

        const brief = result.brief || {};
        const requirements = result.requirements || [];

        const confirmed = requirements.filter(r =>
            String(r.status || "").toUpperCase().includes("CONFIRMED")
        );

        const unresolved = requirements.filter(r =>
            !String(r.status || "").toUpperCase().includes("CONFIRMED")
        );

        const deliverables = brief.deliverables ||
            result.deliverables ||
            [];

        const title = brief.title || "Project Brief";

        const overview = brief.overview ||
            brief.summary ||
            "This project brief is based on the information provided by the client.";

        editor.innerHTML = `
            <div class="brief-section">
                <h1 contenteditable="true">${escapeHTML(title)}</h1>
                <p>${escapeHTML(overview)}</p>
                <p><strong>Document status:</strong> Working draft</p>
            </div>

            <div class="brief-section brief-confirmed">
                <h2>1. Confirmed Requirements</h2>
                <p>Only requirements supported by supplied client evidence.</p>
                <ul>${listItems(confirmed.map(r => r.title || r.description))}</ul>
            </div>

            <div class="brief-section">
                <h2>2. Expected Deliverables</h2>
                <ul>${listItems(deliverables)}</ul>
            </div>

            <div class="brief-section brief-unresolved">
                <h2>3. Unresolved Requirements</h2>
                <p>These items must not be treated as agreed scope.</p>
                <ul>${listItems(unresolved.map(r =>
                    `${r.title || r.description || "Unspecified item"} — ${r.status || "UNRESOLVED"}`
                ))}</ul>
            </div>

            <div class="brief-section">
                <h2>4. Clarification Needed</h2>
                <ul>${listItems((result.questions || []).map(q => q.question))}</ul>
            </div>

            <div class="brief-warning">
                This brief reflects only the supplied client statements.
                Ambiguous and missing details require client confirmation.
            </div>
        `;

        editor.setAttribute("contenteditable", "true");
        editor.setAttribute("spellcheck", "true");
    }

    function getPlainText() {
        const editor = getEditor();

        if (!editor) return "";

        return editor.innerText || editor.textContent || "";
    }

    async function copy() {
        const text = getPlainText();

        if (!text.trim()) {
            throw new Error("There is no brief to copy.");
        }

        await navigator.clipboard.writeText(text);

        return true;
    }

    function print() {
        const text = getPlainText();

        if (!text.trim()) {
            throw new Error("There is no brief to print.");
        }

        window.print();
    }

    async function validate() {
        const result = getResult();

        if (!result) {
            throw new Error("Analyse a client message before validating the brief.");
        }

        const payload = {
            analysisId: result.analysisId || null,
            originalMessage: result.originalMessage || "",
            requirements: result.requirements || [],
            questions: result.questions || [],
            briefText: getPlainText()
        };

        return BriefReadyAPI.validateBrief(payload);
    }

    function renderValidation(data) {
        const container =
            $("validationResults") ||
            $("briefValidationResults");

        if (!container) return;

        const issues = data.issues || data.warnings || [];
        const valid = data.valid !== false;

        if (!issues.length) {
            container.innerHTML = `
                <div class="merge-result">
                    ${valid
                        ? "Brief validation completed. No issues were returned."
                        : "Brief validation found issues."}
                </div>
            `;
            return;
        }

        container.innerHTML = `
            <div class="validation-list">
                ${issues.map(issue => {
                    const message = typeof issue === "string"
                        ? issue
                        : issue.message || issue.description || "Review required";

                    const type = typeof issue === "string"
                        ? "warning"
                        : issue.type === "ERROR"
                            ? "warning"
                            : "success";

                    return `
                        <div class="validation-item ${type}">
                            ${escapeHTML(message)}
                        </div>
                    `;
                }).join("")}
            </div>
        `;
    }

    return {
        render,
        copy,
        print,
        validate,
        renderValidation,
        getPlainText
    };

})();

window.BriefReadyEditor = BriefReadyEditor;
