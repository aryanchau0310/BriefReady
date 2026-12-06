
const BriefReadyEvidence = (() => {

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => {
            const entities = {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            };

            return entities[character];
        });
    }

    function getSourceQuote(requirement) {
        return requirement?.quote ||
            requirement?.sourceQuote ||
            requirement?.evidence ||
            "";
    }

    function getStart(requirement) {
        return Number.isInteger(requirement?.start)
            ? requirement.start
            : Number.isInteger(requirement?.startOffset)
                ? requirement.startOffset
                : -1;
    }

    function getEnd(requirement) {
        return Number.isInteger(requirement?.end)
            ? requirement.end
            : Number.isInteger(requirement?.endOffset)
                ? requirement.endOffset
                : -1;
    }

    function highlightSource(source, requirement) {
        const original = String(source ?? "");

        if (!requirement) {
            return escapeHTML(original);
        }

        const start = getStart(requirement);
        const end = getEnd(requirement);

        // Prefer exact character offsets supplied by the backend.
        if (
            start >= 0 &&
            end > start &&
            end <= original.length
        ) {
            return (
                escapeHTML(original.substring(0, start)) +
                '<mark class="source-highlight">' +
                escapeHTML(original.substring(start, end)) +
                "</mark>" +
                escapeHTML(original.substring(end))
            );
        }

        // Fallback: find the exact quote in the source.
        const quote = getSourceQuote(requirement);

        if (!quote) {
            return escapeHTML(original);
        }

        const index = original.indexOf(quote);

        if (index === -1) {
            return escapeHTML(original);
        }

        return (
            escapeHTML(original.substring(0, index)) +
            '<mark class="source-highlight">' +
            escapeHTML(quote) +
            "</mark>" +
            escapeHTML(original.substring(index + quote.length))
        );
    }

    function render(source, requirement, target) {
        if (!target) return;

        target.innerHTML = highlightSource(source, requirement);
    }

    return {
        escapeHTML,
        highlightSource,
        render
    };

})();

window.BriefReadyEvidence = BriefReadyEvidence;
