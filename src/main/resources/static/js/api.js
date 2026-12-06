
const BriefReadyAPI = (() => {
    async function request(url, payload) {
        let response;

        try {
            response = await fetch(url, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(payload)
            });
        } catch (error) {
            throw new Error(
                "Cannot connect to BriefReady backend. Make sure Spring Boot is running."
            );
        }

        let data = {};

        try {
            data = await response.json();
        } catch (error) {
            // The server may return an empty or non-JSON response.
        }

        if (!response.ok) {
            throw new Error(
                data.message ||
                data.error ||
                `Request failed with status ${response.status}`
            );
        }

        return data;
    }

    return {
        analyze(message) {
            return request("/api/analyze", { message });
        },

        mergeReply(payload) {
            return request("/api/reply/merge", payload);
        },

        validateBrief(payload) {
            return request("/api/brief/validate", payload);
        },

        async health() {
            const response = await fetch("/api/health");

            if (!response.ok) {
                throw new Error("Backend health check failed.");
            }

            return response.json();
        }
    };
})();

window.BriefReadyAPI = BriefReadyAPI;
