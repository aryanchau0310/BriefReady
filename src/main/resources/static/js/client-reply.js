
const BriefReadyClientReply = (() => {

    const $ = id => document.getElementById(id);

    const escapeHTML = value =>
        BriefReadyEvidence.escapeHTML(value ?? "");

    function getReplyInput() {
        return $("clientReplyInput") ||
            $("clientReply") ||
            $("replyInput");
    }

    function getResult() {
        return BriefReadyAnalysis.getCurrentResult();
    }

    function getReply() {
        return getReplyInput()?.value.trim() || "";
    }

    async function merge() {
        const result = getResult();

        if (!result) {
            throw new Error("Analyse the original client message first.");
        }

        const reply = getReply();

        if (!reply) {
            throw new Error("Paste the client's reply first.");
        }

        const payload = {
            analysisId: result.analysisId || null,
            originalMessage: result.originalMessage || "",
            requirements: result.requirements || [],
            questions: result.questions || [],
            reply: reply
        };

        const data = await BriefReadyAPI.mergeReply(payload);

        const updatedResult =
            data.updatedResult ||
            data.analysis ||
            data.result ||
            null;

        if (updatedResult) {
            BriefReadyAnalysis.render(updatedResult);
            BriefReadyEditor.render();
        } else if (Array.isArray(data.requirements)) {
            const merged = {
                ...result,
                ...data,
                requirements: data.requirements
            };

            BriefReadyAnalysis.render(merged);
            BriefReadyEditor.render();
        }

        renderMergeStatus(data);

        return data;
    }

    function renderMergeStatus(data) {
        const container =
            $("mergeResult") ||
            $("replyMergeResult") ||
            $("mergeStatus");

        if (!container) return;

        const matched = data.matchedCount ??
            data.matched ??
            0;

        const review = data.reviewCount ??
            data.needsReview ??
            data.unmatchedCount ??
            0;

        const message = data.message ||
            "Client reply processing completed.";

        const hasReview = Number(review) > 0 ||
            data.needsManualReview === true;

        container.className = hasReview
            ? "merge-result review"
            : "merge-result";

        container.innerHTML = `
            <strong>${hasReview ? "Review needed" : "Reply processed"}</strong>
            <p>${escapeHTML(message)}</p>
            <p>Matched answers: ${escapeHTML(matched)}</p>
            <p>Needs manual review: ${escapeHTML(review)}</p>
        `;
    }

    return {
        merge,
        getReply
    };

})();

window.BriefReadyClientReply = BriefReadyClientReply;
