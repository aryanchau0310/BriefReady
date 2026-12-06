
package com.briefready.service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.springframework.stereotype.Service;

@Service
public class BriefReadyService {

    private static final String[] VAGUE_TERMS = {
        "modern",
        "quickly",
        "fast",
        "soon",
        "professional",
        "user-friendly",
        "easy",
        "simple",
        "attractive",
        "affordable",
        "high-quality",
        "secure",
        "scalable",
        "beautiful"
    };

    private static final String[][] MISSING_DECISIONS = {
        {"Pages and structure", "How many pages or sections should the project contain?"},
        {"Features", "Which specific features should the project include?"},
        {"Deadline", "What is the expected completion date?"},
        {"Budget", "What is the approved project budget?"},
        {"Design direction", "Can you share a design reference or preferred visual style?"},
        {"Content responsibility", "Who will provide the text, images and other content?"},
        {"Hosting and deployment", "Where should the completed project be hosted?"},
        {"Acceptance criteria", "What conditions must be met for the project to be considered complete?"},
        {"Revisions", "How many revision rounds are expected?"}
    };

    public Map<String, Object> analyze(String message) {

        List<Map<String, Object>> requirements = new ArrayList<>();
        List<Map<String, Object>> interpretations = new ArrayList<>();
        List<Map<String, Object>> contradictions = new ArrayList<>();
        List<Map<String, Object>> questions = new ArrayList<>();
        List<String> deliverables = new ArrayList<>();

        String lower = message.toLowerCase(Locale.ROOT);

        // 1. Extract explicit statements from the source.
        extractConfirmedStatements(message, requirements);

        // 2. Detect vague language separately.
        extractVagueTerms(message, interpretations, requirements);

        // 3. Identify missing project decisions.
        extractMissingDecisions(lower, requirements, questions);

        // 4. Detect basic contradictions.
        detectContradictions(message, contradictions);
        
     // 4.1 Mark requirements affected by contradictions.
        markConflictedRequirements(requirements, contradictions);

        // 5. Generate a simple deliverable list from explicit content.
        generateDeliverables(lower, deliverables);

        // 6. Calculate readiness.

int confirmed = countStatus(requirements, "CONFIRMED");
int unclear = countStatus(requirements, "UNCLEAR");
int missing = countStatus(requirements, "MISSING");
int conflicted = countConflictedRequirements(requirements);

int totalApplicable = confirmed + unclear + missing + conflicted;

int readiness = totalApplicable == 0
    ? 0
    : (int) Math.round(
        (confirmed * 100.0) / totalApplicable
    );


        Map<String, Object> summary = new LinkedHashMap<>();

summary.put("readiness", readiness);
summary.put("confirmed", confirmed);
summary.put("unclear", unclear);
summary.put("missing", missing);
summary.put("conflicted", conflicted);
summary.put("confirmedApplicable", confirmed);
summary.put("totalApplicable", totalApplicable);
summary.put("contradictions", contradictions.size());

        Map<String, Object> brief = new LinkedHashMap<>();
        brief.put("title", "Client Project Brief");
        brief.put(
            "overview",
            "A working project brief generated from the client's supplied statements. " +
            "Only evidence-supported statements are treated as confirmed."
        );
        brief.put("deliverables", deliverables);

        Map<String, Object> expectationGap = createExpectationGap(lower);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("analysisId", UUID.randomUUID().toString());
        response.put("originalMessage", message);
        response.put("summary", summary);
        response.put("requirements", requirements);
        response.put("interpretations", interpretations);
        response.put("contradictions", contradictions);
        response.put("questions", questions);
        response.put("deliverables", deliverables);
        response.put("brief", brief);
        response.put("expectationGap", expectationGap);

        return response;
    }

    private void extractConfirmedStatements(
            String message,
            List<Map<String, Object>> requirements) {

        // Sentence boundaries are retained so offsets point to the original text.
        Pattern pattern = Pattern.compile("[^.!?\\n]+[.!?]?");
        Matcher matcher = pattern.matcher(message);

        int index = 1;

        while (matcher.find()) {

            String sentence = matcher.group();
            String trimmed = sentence.trim();

            if (trimmed.isBlank()) {
                continue;
            }

            String lower = trimmed.toLowerCase(Locale.ROOT);

            if (!containsProjectStatement(lower)) {
                continue;
            }

            int start = matcher.start();
            int end = matcher.end();

            // Trim whitespace while preserving exact source offsets.
            while (start < end && Character.isWhitespace(message.charAt(start))) {
                start++;
            }

            while (end > start && Character.isWhitespace(message.charAt(end - 1))) {
                end--;
            }

            String quote = message.substring(start, end);

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", "REQ-" + index++);
            item.put("status", "CONFIRMED");
            item.put("title", createTitle(quote));
            item.put("description", quote);
            item.put("reason", "Explicitly stated in the supplied client message.");
            item.put("quote", quote);
            item.put("start", start);
            item.put("end", end);
            item.put("source", "ORIGINAL_MESSAGE");
            item.put("evidenceStatus", "VERIFIED");
            item.put("evidenceType", "EXACT_SOURCE_QUOTE");

            requirements.add(item);
        }
    }

    private boolean containsProjectStatement(String text) {

        String[] actionWords = {
            "build", "create", "develop", "make",
            "design", "need", "want", "require",
            "should", "must", "will", "provide",
            "send", "include", "display", "show",
            "allow", "support", "integrate"
        };

        for (String word : actionWords) {
            if (Pattern.compile("\\b" + Pattern.quote(word) + "\\b")
                    .matcher(text).find()) {
                return true;
            }
        }

        return false;
    }

    private String createTitle(String sentence) {

        String cleaned = sentence.trim();

        if (cleaned.length() > 85) {
            cleaned = cleaned.substring(0, 82) + "...";
        }

        return cleaned;
    }


private void extractVagueTerms(
        String message,
        List<Map<String, Object>> interpretations,
        List<Map<String, Object>> requirements) {

    int index = 1;

    for (String term : VAGUE_TERMS) {

        Pattern pattern = Pattern.compile(
            "\\b" + Pattern.quote(term) + "\\b",
            Pattern.CASE_INSENSITIVE
        );

        Matcher matcher = pattern.matcher(message);

        while (matcher.find()) {

            String quote = matcher.group();

            // Create an unresolved requirement.
            Map<String, Object> requirement = new LinkedHashMap<>();

            requirement.put("id", "UNC-" + index);
            requirement.put("status", "UNCLEAR");
            requirement.put("title", "Clarify: " + quote);
            requirement.put(
                "description",
                "The phrase \"" + quote +
                "\" has multiple possible meanings."
            );
            requirement.put(
                "reason",
                "The client has not provided a measurable definition."
            );

            requirement.put("quote", quote);
            requirement.put("start", matcher.start());
            requirement.put("end", matcher.end());
            requirement.put("source", "ORIGINAL_MESSAGE");
            requirement.put("evidenceStatus", "VERIFIED");
            requirement.put("interpretationStatus", "POSSIBLE_ONLY");
            requirement.put("requiresClientConfirmation", true);

            requirements.add(requirement);

            // Create two possible interpretations.
            Map<String, Object> reading = new LinkedHashMap<>();

            reading.put("phrase", quote);
            reading.put("sourceQuote", quote);
            reading.put("start", matcher.start());
            reading.put("end", matcher.end());
            reading.put("status", "POSSIBLE_ONLY");
            reading.put(
                "notice",
                "These are possible interpretations, not confirmed client requirements."
            );

            List<Map<String, String>> options = new ArrayList<>();

            String[] descriptions = getReadingDescriptions(term);

            Map<String, String> optionA = new LinkedHashMap<>();
            optionA.put("label", "Reading A");
            optionA.put("description", descriptions[0]);

            Map<String, String> optionB = new LinkedHashMap<>();
            optionB.put("label", "Reading B");
            optionB.put("description", descriptions[1]);

            options.add(optionA);
            options.add(optionB);

            reading.put("interpretations", options);

            interpretations.add(reading);

            index++;
        }
    }
}

private String[] getReadingDescriptions(String term) {

    switch (term.toLowerCase(Locale.ROOT)) {

        case "modern":
            return new String[] {
                "A clean, minimal design with simple layouts and straightforward navigation.",
                "A visually rich design with custom interactions, animations and contemporary visual elements."
            };

        case "quickly":
        case "fast":
        case "soon":
            return new String[] {
                "A basic first version delivered as soon as practical, with limited initial scope.",
                "A fully developed solution delivered against an agreed accelerated timeline."
            };

        case "professional":
            return new String[] {
                "A clean and formal presentation suitable for a business audience.",
                "A premium branded experience with detailed visual consistency and polished interactions."
            };

        case "user-friendly":
            return new String[] {
                "A simple interface with clear navigation and minimal steps.",
                "A guided user experience with contextual help, feedback and additional usability features."
            };

        case "easy":
        case "simple":
            return new String[] {
                "Only the essential functionality with a straightforward workflow.",
                "A simplified user experience with automation and fewer manual steps."
            };

        case "attractive":
        case "beautiful":
            return new String[] {
                "A clean visual style with balanced spacing, typography and colours.",
                "A distinctive visual design with custom graphics, richer layouts and animations."
            };

        case "affordable":
            return new String[] {
                "A solution restricted to essential features and a lower implementation cost.",
                "A solution that balances cost with additional features and long-term maintenance."
            };

        case "high-quality":
            return new String[] {
                "A solution that meets the agreed functional requirements and basic quality checks.",
                "A solution with broader testing, performance refinement and additional quality assurance."
            };

        case "secure":
            return new String[] {
                "Basic security controls appropriate to the agreed project requirements.",
                "Additional security measures such as role-based access, audit logging and security testing."
            };

        case "scalable":
            return new String[] {
                "An architecture that supports the expected initial number of users and workload.",
                "An architecture designed to accommodate future growth in users, traffic and functionality."
            };

        default:
            return new String[] {
                "A limited interpretation focused on the essential project requirements.",
                "A broader interpretation that may include additional design or functionality."
            };
    }
}


    private void extractMissingDecisions(
            String lower,
            List<Map<String, Object>> requirements,
            List<Map<String, Object>> questions) {

        int index = 1;

        for (String[] decision : MISSING_DECISIONS) {

            String category = decision[0];
            String questionText = decision[1];

            if (isDecisionSpecified(category, lower)) {
                continue;
            }

            Map<String, Object> requirement = new LinkedHashMap<>();
            requirement.put("id", "MIS-" + index);
            requirement.put("status", "MISSING");
            requirement.put("title", category);
            requirement.put("description", "Not specified by the client.");
            requirement.put("reason",
                "No supporting statement was found in the supplied message.");
            requirement.put("quote", "");
            requirement.put("start", -1);
            requirement.put("end", -1);
            requirement.put("source", "NOT_SPECIFIED");

            requirements.add(requirement);

            Map<String, Object> question = new LinkedHashMap<>();
            question.put("category", category);
            question.put("number", index);
            question.put("question", questionText);
            question.put("reason", "This decision is needed to define project scope.");

            // Every decision gets category-specific choices. Generic labels such as
            // Basic / Standard / Custom are intentionally not used because they do
            // not communicate an actual project decision.
            List<String> options = getDecisionOptions(category);

            List<Map<String, String>> codedOptions = new ArrayList<>();
            String[] codes = {"A", "B", "C", "D"};

            for (int i = 0; i < options.size(); i++) {
                Map<String, String> codedOption = new LinkedHashMap<>();
                codedOption.put("code", codes[i]);
                codedOption.put("label", options.get(i));
                codedOptions.add(codedOption);
            }

            question.put("options", options); // Keep existing frontend compatibility
            question.put("codedOptions", codedOptions);
            question.put("quickReplyFormat", index + "A / " + index + "B / " + index + "C / " + index + "D");
            questions.add(question);

            index++;
        }
    }

    private List<String> getDecisionOptions(String category) {

        List<String> options = new ArrayList<>();

        switch (category) {
            case "Pages and structure":
                options.add("1–3 pages (Home, About, Contact)");
                options.add("4–6 pages (Home, About, Services, Products, Contact, FAQ)");
                options.add("Custom page list (specify each page)");
                break;

            case "Features":
                options.add("Essential features (list the required features)");
                options.add("Standard business website features (list what is required)");
                options.add("Advanced / custom features (describe the required functions)");
                options.add("Need help finalising the feature list");
                break;

            case "Deadline":
                options.add("Within 1–2 weeks");
                options.add("Within 2–4 weeks");
                options.add("Within 1–2 months");
                options.add("Flexible / date to be agreed");
                break;

            case "Budget":
                options.add("Fixed budget (enter the approved amount)");
                options.add("Budget range (enter the minimum and maximum)");
                options.add("Need a developer estimate");
                options.add("Budget not decided yet");
                break;

            case "Design direction":
                options.add("Minimal and clean");
                options.add("Modern and professional");
                options.add("Bold and colourful");
                options.add("Use a reference website or design file");
                break;

            case "Content responsibility":
                options.add("Client will provide all text and images");
                options.add("Developer will create the text and source images");
                options.add("Shared: client provides material, developer prepares it");
                break;

            case "Hosting and deployment":
                options.add("Use the client's existing hosting and domain");
                options.add("Set up a new domain and hosting");
                options.add("Need a developer recommendation");
                break;

            case "Acceptance criteria":
                options.add("All agreed features must work");
                options.add("Client approval after a project demonstration");
                options.add("Written checklist of agreed deliverables");
                break;

            case "Revisions":
                options.add("1 revision round");
                options.add("2 revision rounds");
                options.add("3 or more revision rounds");
                options.add("Revision allowance to be agreed later");
                break;

            default:
                options.add("Please provide a specific answer");
                options.add("Need help deciding");
        }

        return options;
    }

    private boolean isDecisionSpecified(String category, String text) {

        switch (category) {
            case "Pages and structure":
                return containsAny(text, "page", "pages", "landing page", "sections");

            case "Features":
                return containsAny(text, "feature", "functionality", "booking", "checkout");

            case "Deadline":
                return containsAny(text, "deadline", "by monday", "by friday",
                    "by tomorrow", "within", "days", "weeks", "month");

            case "Budget":
                return containsAny(text, "budget", "₹", "rs.", "inr", "$");

            case "Design direction":
                return containsAny(text, "design reference", "figma", "reference website",
                    "design file", "brand guidelines");

            case "Content responsibility":
                return containsAny(text, "i will send", "we will send",
                    "provide content", "provide photos", "provide images",
                    "client will provide");

            case "Hosting and deployment":
                return containsAny(text, "hosting", "hosted", "domain",
                    "deployment", "server");

            case "Acceptance criteria":
                return containsAny(text, "acceptance criteria", "completion criteria",
                    "done when", "considered complete");

            case "Revisions":
                return containsAny(text, "revision", "revisions", "rounds of changes");

            default:
                return false;
        }
    }

    private boolean containsAny(String text, String... words) {

        for (String word : words) {
            if (text.contains(word)) {
                return true;
            }
        }

        return false;
    }


private void detectContradictions(
        String message,
        List<Map<String, Object>> contradictions) {

    detectOppositeClaims(
        message,
        contradictions,
        "Login requirement",
        "\\b(?:login|log in|sign in|authentication)\\b",
        "\\b(?:no|without|not required|does not need|doesn't need|do not need|don't need)\\s+(?:a\\s+)?(?:login|log in|sign in|authentication)\\b"
    );

    detectOppositeClaims(
        message,
        contradictions,
        "Payment requirement",
        "\\b(?:payment|payments|checkout)\\b",
        "\\b(?:no|without|not required|does not need|doesn't need|do not need|don't need)\\s+(?:any\\s+)?(?:payment|payments|checkout)\\b"
    );

    detectOppositeClaims(
        message,
        contradictions,
        "Online / offline requirement",
        "\\bonline\\b",
        "\\boffline\\b"
    );
}

private void detectOppositeClaims(
        String message,
        List<Map<String, Object>> contradictions,
        String category,
        String positiveRegex,
        String negativeRegex) {

    Pattern negativePattern = Pattern.compile(
        negativeRegex,
        Pattern.CASE_INSENSITIVE
    );

    Pattern positivePattern = Pattern.compile(
        positiveRegex,
        Pattern.CASE_INSENSITIVE
    );

    Matcher negativeMatcher = negativePattern.matcher(message);

    List<int[]> negativeMatches = new ArrayList<>();

    while (negativeMatcher.find()) {
        negativeMatches.add(new int[] {
            negativeMatcher.start(),
            negativeMatcher.end()
        });
    }

    Matcher positiveMatcher = positivePattern.matcher(message);

    List<int[]> positiveMatches = new ArrayList<>();

    while (positiveMatcher.find()) {

        boolean insideNegative = false;

        for (int[] negative : negativeMatches) {

            if (positiveMatcher.start() >= negative[0]
                    && positiveMatcher.end() <= negative[1]) {

                insideNegative = true;
                break;
            }
        }

        if (!insideNegative) {

            positiveMatches.add(new int[] {
                positiveMatcher.start(),
                positiveMatcher.end()
            });
        }
    }

    if (positiveMatches.isEmpty() || negativeMatches.isEmpty()) {
        return;
    }

    int[] positive = positiveMatches.get(0);
    int[] negative = negativeMatches.get(0);

    String quoteA = extractEvidenceSentence(
        message,
        positive[0],
        positive[1]
    );

    String quoteB = extractEvidenceSentence(
        message,
        negative[0],
        negative[1]
    );

    if (quoteA.equals(quoteB)) {
        return;
    }

    Map<String, Object> conflict = new LinkedHashMap<>();

    conflict.put("id", "CON-" + (contradictions.size() + 1));
    conflict.put("category", category);
    conflict.put("title", "Potential conflict: " + category);

    conflict.put(
        "reason",
        "Opposing statements were found in the client message. " +
        "The intended requirement needs client confirmation."
    );

    conflict.put("quoteA", quoteA);
    conflict.put("quoteB", quoteB);

    conflict.put("startA", message.indexOf(quoteA));
    conflict.put("endA", message.indexOf(quoteA) + quoteA.length());

    conflict.put("startB", message.indexOf(quoteB));
    conflict.put("endB", message.indexOf(quoteB) + quoteB.length());

    conflict.put("status", "NEEDS_CLIENT_CONFIRMATION");

    contradictions.add(conflict);
}

private String extractEvidenceSentence(
        String message,
        int start,
        int end) {

    int sentenceStart = start;
    int sentenceEnd = end;

    while (sentenceStart > 0) {

        char previous = message.charAt(sentenceStart - 1);

        if (previous == '.' || previous == '!' ||
                previous == '?' || previous == '\n') {
            break;
        }

        sentenceStart--;
    }

    while (sentenceEnd < message.length()) {

        char current = message.charAt(sentenceEnd);

        if (current == '.' || current == '!' ||
                current == '?' || current == '\n') {
            sentenceEnd++;
            break;
        }

        sentenceEnd++;
    }

    while (sentenceStart < sentenceEnd &&
            Character.isWhitespace(message.charAt(sentenceStart))) {
        sentenceStart++;
    }

    while (sentenceEnd > sentenceStart &&
            Character.isWhitespace(message.charAt(sentenceEnd - 1))) {
        sentenceEnd--;
    }

    return message.substring(sentenceStart, sentenceEnd);
}


    private void generateDeliverables(
            String lower,
            List<String> deliverables) {

        if (lower.contains("website") || lower.contains("web page")) {
            deliverables.add("Website implementation");
        }

        if (lower.contains("product") || lower.contains("catalog")) {
            deliverables.add("Product display or catalogue section");
        }

        if (lower.contains("photo") || lower.contains("image")) {
            deliverables.add("Integration of client-provided images");
        }

        if (lower.contains("form")) {
            deliverables.add("Form implementation");
        }

        if (deliverables.isEmpty()) {
            deliverables.add("Deliverables require further clarification");
        }
    }


private Map<String, Object> createExpectationGap(String lower) {

    List<String> minimumScope = new ArrayList<>();
    List<String> expandedScope = new ArrayList<>();
    List<String> assumptions = new ArrayList<>();

    // Explicitly mentioned work belongs in the minimum interpretation.
    if (lower.contains("website") || lower.contains("web page")) {
        minimumScope.add("Create and deliver a website");
    }

    if (lower.contains("product") || lower.contains("catalog")) {
        minimumScope.add("Display the requested products or catalogue");
    }

    if (lower.contains("photo") || lower.contains("image")) {
        minimumScope.add("Use the images mentioned in the client request");
    }

    if (lower.contains("form")) {
        minimumScope.add("Implement the requested form");
    }

    if (lower.contains("payment")) {
        minimumScope.add("Implement the explicitly mentioned payment functionality");
    }

    if (lower.contains("login") || lower.contains("sign in")) {
        minimumScope.add("Implement the explicitly mentioned login functionality");
    }

    if (lower.contains("booking") || lower.contains("appointment")) {
        minimumScope.add("Implement the explicitly mentioned booking functionality");
    }

    if (lower.contains("mobile") || lower.contains("responsive")) {
        minimumScope.add("Support the explicitly mentioned mobile or responsive experience");
    }

    if (minimumScope.isEmpty()) {
        minimumScope.add("Only the clearly identified work can be included at this stage");
    }

    // Possible additional scope. These are NOT client-confirmed requirements.
    if (lower.contains("website") || lower.contains("web page")) {

        expandedScope.add("Additional pages and navigation");
        expandedScope.add("Custom visual design and interactions");
        expandedScope.add("Responsive refinements across devices");
        expandedScope.add("Search engine optimisation");
        expandedScope.add("Content management functionality");

        assumptions.add("The developer may assume that a complete multi-page website is expected.");
    }

    if (lower.contains("product") || lower.contains("catalog")) {
        expandedScope.add("Product search, filters and sorting");
        expandedScope.add("Detailed product pages");
        assumptions.add("Product visibility might be interpreted as a full catalogue experience.");
    }

    if (lower.contains("bakery") || lower.contains("restaurant") ||
            lower.contains("store") || lower.contains("shop")) {

        expandedScope.add("Online ordering functionality");
        expandedScope.add("Shopping cart and checkout");
        expandedScope.add("Order management");

        assumptions.add("A business website might be assumed to require online ordering, although this has not necessarily been requested.");
    }

    if (!lower.contains("payment")) {
        expandedScope.add("Online payment integration");
        assumptions.add("A developer might assume that customers should be able to pay online.");
    }

    if (!lower.contains("login") && !lower.contains("sign in")) {
        expandedScope.add("Customer accounts and authentication");
    }

    if (!lower.contains("booking") && !lower.contains("appointment")) {
        expandedScope.add("Booking or appointment functionality, if relevant");
    }

    if (!lower.contains("hosting") && !lower.contains("domain")) {
        expandedScope.add("Domain, hosting and deployment setup");
    }

    if (!lower.contains("analytics")) {
        expandedScope.add("Website analytics and reporting");
    }

    // Calculate a comparison indicator, not a time or cost estimate.
    int additionalScopeCount = expandedScope.size();

    String gapLevel;

    if (additionalScopeCount <= 3) {
        gapLevel = "LOW";
    } else if (additionalScopeCount <= 6) {
        gapLevel = "MEDIUM";
    } else {
        gapLevel = "HIGH";
    }

    Map<String, Object> minimum = new LinkedHashMap<>();
    minimum.put("title", "Builder A - Minimum interpretation");
    minimum.put("description",
        "Only explicitly stated work is included. Anything not specified remains outside confirmed scope.");
    minimum.put("items", minimumScope);
    minimum.put("scopeType", "EXPLICIT_ONLY");

    Map<String, Object> expanded = new LinkedHashMap<>();
    expanded.put("title", "Builder B - Expanded interpretation");
    expanded.put("description",
        "A developer might assume additional functionality and deliverables based on the request. These are possibilities, not approved requirements.");
    expanded.put("items", expandedScope);
    expanded.put("scopeType", "ILLUSTRATIVE_ONLY");

    Map<String, Object> gap = new LinkedHashMap<>();

    gap.put("minimum", minimum);
    gap.put("expanded", expanded);
    gap.put("additionalScopeCount", additionalScopeCount);
    gap.put("gapLevel", gapLevel);
    gap.put("assumptions", assumptions);

    gap.put(
        "note",
        "Illustrative scope comparison only. Expanded items are not client-confirmed requirements, approved scope, cost estimates or time estimates. Ask the client before including them."
    );

    return gap;
}



private int countStatus(
        List<Map<String, Object>> requirements,
        String status) {

    int count = 0;

    for (Map<String, Object> item : requirements) {

        if (!status.equals(item.get("status"))) {
            continue;
        }

        // Conflicted confirmed statements cannot
        // contribute to the readiness score.
        if ("CONFIRMED".equals(status)
                && "CONFLICTED".equals(
                    item.get("conflictStatus"))) {
            continue;
        }

        count++;
    }

    return count;
}



public Map<String, Object> mergeReply(
        String originalMessage,
        String reply) {

    Map<String, Object> originalAnalysis = analyze(originalMessage);

    @SuppressWarnings("unchecked")
    List<Map<String, Object>> questions =
        (List<Map<String, Object>>) originalAnalysis.get("questions");

    @SuppressWarnings("unchecked")
    List<Map<String, Object>> requirements =
        (List<Map<String, Object>>) originalAnalysis.get("requirements");

    Map<Integer, Map<String, Object>> questionByNumber = new LinkedHashMap<>();
    Map<String, Map<String, Object>> questionByCategory = new LinkedHashMap<>();

    for (Map<String, Object> question : questions) {
        int number = ((Number) question.get("number")).intValue();
        questionByNumber.put(number, question);
        questionByCategory.put(String.valueOf(question.get("category")), question);
    }

    List<Map<String, Object>> replyEvidence = new ArrayList<>();
    List<String> reviewItems = new ArrayList<>();
    List<String> answeredCategories = new ArrayList<>();
    List<String> resolvedCategories = new ArrayList<>();
    List<String> needsClarification = new ArrayList<>();

    String trimmedReply = reply == null ? "" : reply.trim();

    // Preferred format from the frontend:
    // 1: Within 2–4 weeks
    // 2: Minimal and clean
    // Also accepts Q1 | answer, Q1 = answer, and comma/semicolon-separated pairs.
    List<Map<String, Object>> numberedAnswers =
        parseNumberedReplies(trimmedReply);

    boolean quickReplyMode = trimmedReply.matches(
        "(?i)\\d+[A-C](?:[\\s,]+\\d+[A-C])*"
    );

    if (!numberedAnswers.isEmpty()) {

        for (Map<String, Object> numberedAnswer : numberedAnswers) {

            int questionNumber = ((Number) numberedAnswer.get("number")).intValue();
            String answer = String.valueOf(numberedAnswer.get("answer"));
            int start = ((Number) numberedAnswer.get("start")).intValue();
            int end = ((Number) numberedAnswer.get("end")).intValue();

            Map<String, Object> question = questionByNumber.get(questionNumber);

            if (question == null) {
                reviewItems.add("Question number " + questionNumber + " does not exist.");
                continue;
            }

            String category = String.valueOf(question.get("category"));

            if (answeredCategories.contains(category)) {
                reviewItems.add("Question " + questionNumber + " was answered more than once.");
                continue;
            }

            if (answer.isBlank()) {
                reviewItems.add("Question " + questionNumber + " has an empty answer.");
                continue;
            }

            Map<String, Object> evidence = new LinkedHashMap<>();
            evidence.put("id", "REP-" + UUID.randomUUID());
            evidence.put("questionNumber", questionNumber);
            evidence.put("category", category);
            evidence.put("quote", answer);
            evidence.put("start", start);
            evidence.put("end", end);
            evidence.put("source", "CLIENT_REPLY");
            evidence.put("selectedAnswer", answer);
            evidence.put("evidenceStatus", "CLIENT_PROVIDED");

            replyEvidence.add(evidence);
            answeredCategories.add(category);
        }

    } else if (quickReplyMode) {

        // Backward compatibility for existing replies such as 1B, 2A, 3C.
        Pattern codePattern = Pattern.compile("(\\d+)([A-Ca-c])");
        Matcher matcher = codePattern.matcher(trimmedReply);

        while (matcher.find()) {

            int questionNumber = Integer.parseInt(matcher.group(1));
            String optionCode = matcher.group(2).toUpperCase(Locale.ROOT);
            Map<String, Object> question = questionByNumber.get(questionNumber);

            if (question == null) {
                reviewItems.add("Question number " + questionNumber + " does not exist.");
                continue;
            }

            String category = String.valueOf(question.get("category"));

            if (answeredCategories.contains(category)) {
                reviewItems.add("Question " + questionNumber + " was answered more than once.");
                continue;
            }

            @SuppressWarnings("unchecked")
            List<Map<String, String>> codedOptions =
                (List<Map<String, String>>) question.get("codedOptions");

            Map<String, String> selectedOption = null;

            if (codedOptions != null) {
                for (Map<String, String> option : codedOptions) {
                    if (optionCode.equals(option.get("code"))) {
                        selectedOption = option;
                        break;
                    }
                }
            }

            if (selectedOption == null) {
                reviewItems.add("Option " + optionCode +
                    " is unavailable for question " + questionNumber + ".");
                continue;
            }

            String answer = selectedOption.get("label");
            Map<String, Object> evidence = new LinkedHashMap<>();
            evidence.put("id", "REP-" + UUID.randomUUID());
            evidence.put("questionNumber", questionNumber);
            evidence.put("category", category);
            evidence.put("quote", matcher.group());
            evidence.put("start", matcher.start());
            evidence.put("end", matcher.end());
            evidence.put("source", "CLIENT_REPLY");
            evidence.put("selectedCode", optionCode);
            evidence.put("selectedAnswer", answer);
            evidence.put("evidenceStatus", "CLIENT_PROVIDED");

            replyEvidence.add(evidence);
            answeredCategories.add(category);
        }

    } else {

        // Backward compatibility for free-text replies matched by category keywords.
        Pattern sentencePattern = Pattern.compile("[^.!?\\n]+[.!?]?");
        Matcher sentenceMatcher = sentencePattern.matcher(trimmedReply);

        while (sentenceMatcher.find()) {

            String sentence = sentenceMatcher.group().trim();
            if (sentence.isBlank()) {
                continue;
            }

            int start = sentenceMatcher.start();
            int end = sentenceMatcher.end();

            while (start < end && Character.isWhitespace(trimmedReply.charAt(start))) {
                start++;
            }
            while (end > start && Character.isWhitespace(trimmedReply.charAt(end - 1))) {
                end--;
            }

            String quote = trimmedReply.substring(start, end);
            List<String> matchedCategories = matchReplyCategories(quote);
            List<String> unresolvedMatches = new ArrayList<>();

            for (String category : matchedCategories) {
                if (questionByCategory.containsKey(category)) {
                    unresolvedMatches.add(category);
                }
            }

            if (unresolvedMatches.size() != 1) {
                reviewItems.add(unresolvedMatches.isEmpty()
                    ? "Could not match this reply to an unresolved question: " + quote
                    : "Reply may answer multiple questions and needs review: " + quote);
                continue;
            }

            String category = unresolvedMatches.get(0);
            if (answeredCategories.contains(category)) {
                reviewItems.add("More than one reply was provided for " + category +
                    ". Manual review is required.");
                continue;
            }

            Map<String, Object> evidence = new LinkedHashMap<>();
            evidence.put("id", "REP-" + UUID.randomUUID());
            evidence.put("category", category);
            evidence.put("quote", quote);
            evidence.put("start", start);
            evidence.put("end", end);
            evidence.put("source", "CLIENT_REPLY");
            evidence.put("selectedAnswer", quote);
            evidence.put("evidenceStatus", "CLIENT_PROVIDED");

            replyEvidence.add(evidence);
            answeredCategories.add(category);
        }
    }

    // Update missing decisions. A selected answer is evidence of what the client
    // chose, but only a sufficiently specific category answer becomes CONFIRMED.
    for (Map<String, Object> requirement : requirements) {

        String category = String.valueOf(requirement.get("title"));
        if (!"MISSING".equals(requirement.get("status"))
                || !answeredCategories.contains(category)) {
            continue;
        }

        for (Map<String, Object> evidence : replyEvidence) {
            if (!category.equals(evidence.get("category"))) {
                continue;
            }

            String answer = String.valueOf(evidence.get("selectedAnswer"));
            boolean resolved = isSpecificReplyAnswer(category, answer);

            requirement.put("status", resolved ? "CONFIRMED" : "UNCLEAR");
            requirement.put("description", answer);
            requirement.put("quote", evidence.get("quote"));
            requirement.put("start", evidence.get("start"));
            requirement.put("end", evidence.get("end"));
            requirement.put("source", "CLIENT_REPLY");
            requirement.put("evidenceSourceText", trimmedReply);
            requirement.put("evidenceStatus", "CLIENT_PROVIDED");
            requirement.put("evidenceType", "CLIENT_REPLY_QUOTE");
            requirement.put("evidenceId", evidence.get("id"));

            requirement.put("reason", resolved
                ? "The client selected a category-specific answer that defines this decision."
                : "The client replied, but the answer is still too broad or incomplete to confirm this decision.");

            if (resolved) {
                resolvedCategories.add(category);
            } else {
                needsClarification.add(category);
                Map<String, Object> question = questionByCategory.get(category);
                if (question != null) {
                    question.put("answerStatus", "NEEDS_CLARIFICATION");
                    question.put("clientAnswer", answer);
                }
            }
            break;
        }
    }

    // Only fully resolved questions are removed. Unclear answers remain visible.
    questions.removeIf(question -> resolvedCategories.contains(
        String.valueOf(question.get("category"))));

    @SuppressWarnings("unchecked")
    Map<String, Object> summary =
        (Map<String, Object>) originalAnalysis.get("summary");

    int confirmed = countStatus(requirements, "CONFIRMED");
    int unclear = countStatus(requirements, "UNCLEAR");
    int missing = countStatus(requirements, "MISSING");
    int conflicted = countConflictedRequirements(requirements);
    int totalApplicable = confirmed + unclear + missing + conflicted;
    int readiness = totalApplicable == 0 ? 0
        : (int) Math.round(confirmed * 100.0 / totalApplicable);

    summary.put("confirmed", confirmed);
    summary.put("unclear", unclear);
    summary.put("missing", missing);
    summary.put("conflicted", conflicted);
    summary.put("confirmedApplicable", confirmed);
    summary.put("totalApplicable", totalApplicable);
    summary.put("readiness", readiness);

    originalAnalysis.put("replyEvidence", replyEvidence);

    Map<String, Object> response = new LinkedHashMap<>();
    response.put("updatedResult", originalAnalysis);
    response.put("replyEvidence", replyEvidence);
    response.put("matchedCount", replyEvidence.size());
    response.put("reviewCount", reviewItems.size());
    response.put("reviewItems", reviewItems);
    response.put("needsClarification", needsClarification);
    response.put("needsClarificationCount", needsClarification.size());
    response.put("needsManualReview", !reviewItems.isEmpty() || replyEvidence.isEmpty());
    response.put("message", !reviewItems.isEmpty()
        ? "Some replies require manual review."
        : !needsClarification.isEmpty()
            ? "Client replies were matched. Some decisions still need clarification."
            : "Client replies were matched and requirements were updated.");

    return response;
}

private List<Map<String, Object>> parseNumberedReplies(String reply) {

    List<Map<String, Object>> answers = new ArrayList<>();
    if (reply == null || reply.isBlank()) {
        return answers;
    }

    // Answer text runs until the next numbered answer. Commas inside an answer
    // (for example, "Home, About, Contact") are therefore preserved.
    Pattern pattern = Pattern.compile(
        "(?is)(?:^|[,;\\n])\\s*(?:q\\s*)?(\\d+)\\s*[:=|]\\s*(.*?)(?=(?:[,;\\n]\\s*(?:q\\s*)?\\d+\\s*[:=|])|$)"
    );
    Matcher matcher = pattern.matcher(reply);

    while (matcher.find()) {
        String answer = matcher.group(2).trim();
        if (answer.isEmpty()) {
            continue;
        }

        int answerStart = matcher.start(2);
        while (answerStart < matcher.end(2)
                && Character.isWhitespace(reply.charAt(answerStart))) {
            answerStart++;
        }
        int answerEnd = answerStart + answer.length();

        Map<String, Object> item = new LinkedHashMap<>();
        item.put("number", Integer.parseInt(matcher.group(1)));
        item.put("answer", answer);
        item.put("start", answerStart);
        item.put("end", answerEnd);
        answers.add(item);
    }

    return answers;
}

private boolean isSpecificReplyAnswer(String category, String answer) {

    if (answer == null || answer.isBlank()) {
        return false;
    }

    String normalized = answer.trim().toLowerCase(Locale.ROOT)
        .replace('–', '-')
        .replace('—', '-')
        .replaceAll("\\s+", " ");

    List<String> vagueAnswers = List.of(
        "basic", "standard", "custom", "custom / discuss", "discuss later",
        "request an estimate", "flexible", "urgent", "soon", "as soon as possible",
        "not sure", "not decided", "to be discussed", "to be confirmed", "tbd",
        "we will decide later", "no preference"
    );

    if (vagueAnswers.contains(normalized)) {
        return false;
    }

    switch (category) {

        case "Pages and structure":
            return Pattern.compile("(?i)\\b(?:single|one|\\d+\\s*(?:-|to)\\s*\\d+|\\d+)\\s*(?:page|pages)\\b")
                    .matcher(normalized).find()
                || (normalized.length() >= 12
                    && containsAny(normalized, "home", "about", "services", "contact", "gallery", "menu", "products", "faq"));

        case "Features":
            // A label such as "essential features" is not a feature list.
            // At least one concrete function must be named by the client.
            return normalized.length() >= 10
                && containsAny(normalized, "catalog", "catalogue", "product", "price display",
                    "display prices", "search", "filter", "booking", "payment", "checkout",
                    "contact form", "contact page", "login", "cart", "ordering",
                    "appointment", "dashboard", "upload", "download", "gallery",
                    "newsletter", "map", "enquiry", "registration", "account");

        case "Deadline":
            // Accept a calendar date or a bounded numeric duration such as
            // "Within 2-4 weeks". Do not accept "soon" or "within a few weeks".
            return Pattern.compile("(?i)\\b(?:\\d{1,2}[-/]\\d{1,2}[-/]\\d{2,4}|\\d{1,2}\\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\s+\\d{4})\\b")
                    .matcher(answer).find()
                || Pattern.compile("(?i)\\b(?:within|in|by)\\s+\\d+\\s*(?:-|to)\\s*\\d+\\s*(?:day|days|week|weeks|month|months)\\b")
                    .matcher(normalized).find()
                || Pattern.compile("(?i)\\b(?:within|in)\\s+\\d+\\s*(?:day|days|week|weeks|month|months)\\b")
                    .matcher(normalized).find();

        case "Budget":
            return Pattern.compile("(?i)(?:₹|rs\\.?|inr|\\$)\\s*\\d[\\d,]*(?:\\s*(?:-|to)\\s*(?:₹|rs\\.?|inr|\\$)?\\s*\\d[\\d,]*)?")
                .matcher(answer).find();

        case "Design direction":
            // A concrete style selection such as "Minimal and clean" is valid;
            // a lone adjective such as "modern" remains vague.
            return normalized.equals("minimal and clean")
                || normalized.equals("modern and professional")
                || normalized.equals("bold and colourful")
                || normalized.equals("bold and colorful")
                || normalized.equals("corporate and formal")
                || normalized.equals("playful and creative")
                || (normalized.length() >= 15
                    && containsAny(normalized, "figma", "reference website", "brand guidelines", "colour palette", "color palette", "minimal", "corporate", "playful", "professional", "typography", "blue and white", "dark theme", "light theme"));

        case "Content responsibility":
            return normalized.length() >= 12
                && containsAny(normalized, "client will provide", "i will provide", "we will provide",
                    "client provides", "developer will create", "developer creates",
                    "provided by client", "provided by us", "text and images",
                    "content and photos", "all content", "client provides material",
                    "developer prepares it");

        case "Hosting and deployment":
            return containsAny(normalized, "existing hosting", "existing hosting and domain",
                "client hosting", "our hosting", "shared hosting", "hosting account",
                "vercel", "netlify", "aws", "azure", "hostinger", "godaddy",
                "domain and hosting", "deploy on", "set up a new domain",
                "new domain and hosting");

        case "Acceptance criteria":
            return containsAny(normalized,
                "all agreed features must work",
                "all agreed requirements must be met",
                "all features must work",
                "all pages must work",
                "client approval after a project demonstration",
                "approval after client demonstration",
                "written checklist of agreed deliverables",
                "written checklist of deliverables",
                "works on mobile", "works on desktop", "tested successfully",
                "approved by client", "matches the agreed design",
                "requirements are met");

        case "Revisions":
            return Pattern.compile("(?i)\\b\\d+\\s*(?:\\+\\s*)?(?:revision|revisions|round|rounds)(?:\\s+of\\s+(?:changes|revisions))?\\b")
                .matcher(normalized).find();

        default:
            return normalized.length() >= 25
                && !containsAny(normalized, "not sure", "maybe", "somehow", "whatever", "anything");
    }
}


private List<String> matchReplyCategories(String reply) {

    String lower = reply.toLowerCase(Locale.ROOT);

    List<String> categories = new ArrayList<>();

    if (containsAny(lower,
            "page", "pages", "sections", "landing page")) {
        categories.add("Pages and structure");
    }

    if (containsAny(lower,
            "feature", "features", "booking", "checkout",
            "payment", "login", "cart", "search")) {
        categories.add("Features");
    }

    if (containsAny(lower,
            "deadline", "by tomorrow", "by monday", "by friday",
            "within", "days", "weeks", "month")) {
        categories.add("Deadline");
    }

    if (containsAny(lower,
            "budget", "₹", "rs.", "inr", "rupees", "$")) {
        categories.add("Budget");
    }

    if (containsAny(lower,
            "design", "figma", "reference", "colour",
            "color", "visual style")) {
        categories.add("Design direction");
    }

    if (containsAny(lower,
            "photos", "images", "content", "text",
            "copy", "client will provide", "i will provide",
            "we will provide")) {
        categories.add("Content responsibility");
    }

    if (containsAny(lower,
            "hosting", "hosted", "domain", "deployment",
            "deploy", "server")) {
        categories.add("Hosting and deployment");
    }

    if (containsAny(lower,
            "acceptance criteria", "completion criteria",
            "done when", "considered complete")) {
        categories.add("Acceptance criteria");
    }

    if (containsAny(lower,
            "revision", "revisions", "rounds of changes")) {
        categories.add("Revisions");
    }

    return categories;
}


    private int countExplicitStatements(String reply) {

        Matcher matcher = Pattern.compile("[.!?]+").matcher(reply);

        int count = 1;

        while (matcher.find()) {
            count++;
        }

        return reply.isBlank() ? 0 : count;
    }


public Map<String, Object> validateBrief(Map<String, Object> request) {

    String briefText = String.valueOf(
        request.getOrDefault("briefText", "")
    );

    Object sourceValue = request.get("originalMessage");

    if (sourceValue == null) {
        sourceValue = request.get("sourceText");
    }

    String sourceText = sourceValue == null
        ? ""
        : sourceValue.toString();

    Object rawRequirements = request.get("requirements");

    List<?> requirements = rawRequirements instanceof List
        ? (List<?>) rawRequirements
        : List.of();

    List<Map<String, Object>> issues = new ArrayList<>();
    List<Map<String, Object>> evidenceResults = new ArrayList<>();

    int unresolved = 0;
    int verifiedCount = 0;
    int unsupportedCount = 0;
    int unverifiableCount = 0;

    for (Object object : requirements) {

        if (!(object instanceof Map)) {
            continue;
        }

        Map<?, ?> requirement = (Map<?, ?>) object;

        String id = getValue(requirement, "id");
        String status = getValue(requirement, "status");
        String title = getValue(requirement, "title");
        String quote = getValue(requirement, "quote");
        String description = getValue(requirement, "description");
        String evidenceSource = getValue(requirement, "source");

        String requirementSourceText =
            "CLIENT_REPLY".equals(evidenceSource)
                ? getValue(requirement, "evidenceSourceText")
                : sourceText;

        if (title.isBlank()) {
            title = "Unresolved requirement";
        }

        if ("UNCLEAR".equalsIgnoreCase(status)
                || "MISSING".equalsIgnoreCase(status)) {

            unresolved++;

            Map<String, Object> issue = new LinkedHashMap<>();
            issue.put("type", "WARNING");
            issue.put("requirementId", id);
            issue.put("message",
                title + " is not confirmed. Keep it clearly marked as unresolved."
            );

            issues.add(issue);
        }

        if (!"CONFIRMED".equalsIgnoreCase(status)) {
            continue;
        }

        Map<String, Object> evidence = new LinkedHashMap<>();

        evidence.put("requirementId", id);
        evidence.put("title", title);
        evidence.put("quote", quote);

        boolean quoteMatches = false;
        boolean descriptionMatches = description.equals(quote);

        Object startValue = requirement.get("start");
        Object endValue = requirement.get("end");

        int start = parsePosition(startValue);
        int end = parsePosition(endValue);

        if (requirementSourceText.isBlank()) {
            unverifiableCount++;

            evidence.put("evidenceStatus", "UNVERIFIABLE");
            evidence.put("reason",
                "Original source message was not provided for verification."
            );

            addEvidenceIssue(
                issues,
                "WARNING",
                id,
                "Original source is unavailable. Evidence could not be verified."
            );

        } else if (start < 0 || end < start || end > requirementSourceText.length()) {

            unsupportedCount++;

            evidence.put("evidenceStatus", "INVALID_OFFSETS");
            evidence.put("reason", "Evidence positions are invalid.");

            addEvidenceIssue(
                issues,
                "ERROR",
                id,
                "Evidence positions are invalid for the original source."
            );

        } else {

        	String actualQuote = requirementSourceText.substring(start, end);

            quoteMatches = actualQuote.equals(quote);

            if (!quoteMatches) {

                unsupportedCount++;

                evidence.put("evidenceStatus", "SOURCE_MISMATCH");
                evidence.put("reason",
                    "The stored quote does not match the original source positions."
                );

                addEvidenceIssue(
                    issues,
                    "ERROR",
                    id,
                    "The evidence quote does not match the original source."
                );

            } else if (!descriptionMatches) {

                unsupportedCount++;

                evidence.put("evidenceStatus", "EDITED_UNSUPPORTED");
                evidence.put("reason",
                    "The requirement description was changed from its original evidence quote."
                );

                addEvidenceIssue(
                    issues,
                    "WARNING",
                    id,
                    "The confirmed requirement was edited. Its new wording is not automatically supported by the original evidence."
                );

            } else {

                verifiedCount++;

                evidence.put("evidenceStatus", "VERIFIED");
                evidence.put("reason",
                    "The requirement matches its exact original source quote and positions."
                );
            }
        }

        evidence.put("quoteMatchesSource", quoteMatches);
        evidence.put("descriptionMatchesQuote", descriptionMatches);

        evidenceResults.add(evidence);
    }

    // The frontend currently submits originalMessage + briefText, not the
    // structured requirements array. In that case, inspect the actual draft
    // text instead of silently returning zero claims.
    if (requirements.isEmpty()) {

        List<String> claims = extractBriefClaims(briefText);
        int claimNumber = 0;

        for (String claim : claims) {
            claimNumber++;

            Map<String, Object> finding = new LinkedHashMap<>();
            finding.put("claim", claim);
            finding.put("requirementId", "DRAFT-" + claimNumber);

            String status;
            String reason;

            if (sourceText.isBlank()) {
                status = "UNVERIFIABLE";
                reason = "The original client request was not provided, so this claim cannot be checked.";
                unverifiableCount++;
            } else if (isDraftClaimSupported(claim, sourceText)) {
                status = "VERIFIED";
                reason = "The claim is supported by information in the original client request.";
                verifiedCount++;
            } else {
                status = "UNSUPPORTED";
                reason = "This claim could not be supported by the original client request. Ask the client to confirm it or remove it from the confirmed brief.";
                unsupportedCount++;

                addEvidenceIssue(
                    issues,
                    "ERROR",
                    "DRAFT-" + claimNumber,
                    "Unsupported draft claim: " + claim
                );
            }

            finding.put("status", status);
            finding.put("evidenceStatus", status);
            finding.put("reason", reason);
            evidenceResults.add(finding);
        }

        if (claims.isEmpty() && !briefText.isBlank()) {
            unverifiableCount++;
            Map<String, Object> finding = new LinkedHashMap<>();
            finding.put("claim", "Draft text");
            finding.put("status", "UNVERIFIABLE");
            finding.put("evidenceStatus", "UNVERIFIABLE");
            finding.put("reason", "No reviewable statements could be extracted from the draft. The validator cannot mark an empty claim set as valid.");
            evidenceResults.add(finding);

            addEvidenceIssue(
                issues,
                "ERROR",
                "DRAFT-EMPTY",
                "No reviewable claims could be extracted from the draft."
            );
        }
    }

    if (briefText.trim().length() < 30) {

        Map<String, Object> issue = new LinkedHashMap<>();

        issue.put("type", "ERROR");
        issue.put("message",
            "The brief appears too short. Review its content."
        );

        issues.add(issue);
    }

    Map<String, Object> evidenceSummary = new LinkedHashMap<>();

    evidenceSummary.put("verifiedCount", verifiedCount);
    evidenceSummary.put("unsupportedCount", unsupportedCount);
    evidenceSummary.put("unverifiableCount", unverifiableCount);
    evidenceSummary.put("unresolvedCount", unresolved);

    Map<String, Object> response = new LinkedHashMap<>();

    response.put(
        "valid",
        issues.stream().noneMatch(
            issue -> "ERROR".equals(issue.get("type"))
        )
    );

    response.put("unresolvedCount", unresolved);
    response.put("evidenceSummary", evidenceSummary);
    response.put("evidenceResults", evidenceResults);
    response.put("issues", issues);

    response.put(
        "message",
        "Draft claims are checked against the original client request. Claims without supporting evidence are flagged for review."
    );

    return response;
}

private List<String> extractBriefClaims(String briefText) {

    List<String> claims = new ArrayList<>();

    if (briefText == null || briefText.isBlank()) {
        return claims;
    }

    String[] lines = briefText.split("\\R");

    for (String rawLine : lines) {
        String line = rawLine.trim();

        // Headings are labels, not factual claims to validate.
        if (line.startsWith("#")) {
            continue;
        }

        // Retain bullet statements while removing their display markers.
        line = line.replaceFirst("^(?:[-*•]+|\\d+[.)])\\s*", "").trim();

        if (line.isBlank() || line.length() < 12 || line.endsWith(":")) {
            continue;
        }

        String lower = line.toLowerCase(Locale.ROOT);
        if (lower.matches("^(project brief|project overview|confirmed requirements|proposed website sections|items requiring client clarification|design and responsiveness|project scope|pending decisions|original client request|confirmed deliverables)$")) {
            continue;
        }

        // A single bullet can contain multiple sentences. Review each separately.
        String[] sentences = line.split("(?<=[.!?])\\s+");
        for (String sentence : sentences) {
            String claim = sentence.trim();
            if (claim.length() >= 12 && !claims.contains(claim)) {
                claims.add(claim);
            }
        }
    }

    return claims;
}

private boolean isDraftClaimSupported(String claim, String sourceText) {

    String c = claim.toLowerCase(Locale.ROOT);
    String s = sourceText.toLowerCase(Locale.ROOT);

    // Specific additions require specific evidence; a broad related word is not enough.
    if (containsAny(c, "razorpay")) return s.contains("razorpay");
    if (containsAny(c, "24/7", "24x7", "24 hours", "round-the-clock"))
        return containsAny(s, "24/7", "24x7", "24 hours", "round-the-clock");
    if (containsAny(c, "whatsapp")) return s.contains("whatsapp");
    if (containsAny(c, "loyalty", "rewards", "reward points"))
        return containsAny(s, "loyalty", "rewards", "reward points");
    if (containsAny(c, "₹", "rs.", "inr", "budget")) {
        java.util.regex.Matcher cm = java.util.regex.Pattern.compile("(?:₹|rs\\.?\\s*|inr\\s*)([0-9][0-9,]*)", java.util.regex.Pattern.CASE_INSENSITIVE).matcher(c);
        if (cm.find()) return s.contains(cm.group(1).replace(",", "")) || s.contains(cm.group(1));
        return containsAny(s, "budget", "₹", "rs.", "inr");
    }
    if (containsAny(c, "launch within", "launch by", "deadline", "within 7 days", "within one week")) {
        java.util.regex.Matcher cm = java.util.regex.Pattern.compile("(?:within|by)\\s+([0-9]+\\s*(?:days?|weeks?|months?))", java.util.regex.Pattern.CASE_INSENSITIVE).matcher(c);
        if (cm.find()) return s.contains(cm.group(1).toLowerCase(Locale.ROOT));
        return containsAny(s, "deadline", "launch", "days", "weeks", "months");
    }
    if (containsAny(c, "stylist", "preferred staff", "select a staff", "choose a staff"))
        return containsAny(s, "stylist", "preferred staff", "select a staff", "choose a staff");
    if (containsAny(c, "register", "registration", "log in", "login", "customer account"))
        return containsAny(s, "register", "registration", "log in", "login", "customer account");
    if (containsAny(c, "online payment", "pay online", "payment integration", "checkout"))
        return containsAny(s, "online payment", "pay online", "payment integration", "checkout");
    if (containsAny(c, "cancel", "reschedule"))
        return containsAny(s, "cancel", "reschedule");
    if (containsAny(c, "appointment", "booking", "book appointments"))
        return containsAny(s, "appointment", "booking", "book");
    if (containsAny(c, "admin", "administrator", "staff can manage"))
        return containsAny(s, "admin", "administrator", "staff can manage");
    if (containsAny(c, "service", "services")) return containsAny(s, "service", "services");
    if (containsAny(c, "price", "pricing", "prices")) return containsAny(s, "price", "pricing", "prices");
    if (containsAny(c, "photo", "photos", "gallery", "images")) return containsAny(s, "photo", "photos", "gallery", "images");
    if (containsAny(c, "mobile", "responsive", "mobile phones")) return containsAny(s, "mobile", "responsive", "phone");
    if (containsAny(c, "professional appearance", "professional design", "professional")) return s.contains("professional");

    // For other statements, require meaningful shared words rather than accepting
    // every sentence simply because the source and brief concern the same project.
    String[] words = c.replaceAll("[^a-z0-9 ]", " ").split("\\s+");
    int meaningful = 0;
    int matched = 0;
    for (String word : words) {
        if (word.length() < 5 || containsAny(word, "which", "where", "their", "there", "should", "would", "could", "these", "those", "client", "website", "project")) continue;
        meaningful++;
        if (s.contains(word)) matched++;
    }
    return meaningful > 0 && matched >= Math.max(1, (int) Math.ceil(meaningful * 0.6));
}

private String getValue(Map<?, ?> map, String key) {

    Object value = map.get(key);

    return value == null ? "" : value.toString();
}

private int parsePosition(Object value) {

    if (value instanceof Number) {
        return ((Number) value).intValue();
    }

    if (value == null) {
        return -1;
    }

    try {
        return Integer.parseInt(value.toString());
    } catch (NumberFormatException exception) {
        return -1;
    }
}

private void addEvidenceIssue(
        List<Map<String, Object>> issues,
        String type,
        String requirementId,
        String message) {

    Map<String, Object> issue = new LinkedHashMap<>();

    issue.put("type", type);
    issue.put("requirementId", requirementId);
    issue.put("message", message);

    issues.add(issue);
}


private void markConflictedRequirements(
        List<Map<String, Object>> requirements,
        List<Map<String, Object>> contradictions) {

    for (Map<String, Object> requirement : requirements) {

        if (!"CONFIRMED".equals(requirement.get("status"))) {
            continue;
        }

        int reqStart = parsePosition(requirement.get("start"));
        int reqEnd = parsePosition(requirement.get("end"));

        if (reqStart < 0 || reqEnd <= reqStart) {
            continue;
        }

        List<String> conflictIds = new ArrayList<>();

        for (Map<String, Object> conflict : contradictions) {

            int startA = parsePosition(conflict.get("startA"));
            int endA = parsePosition(conflict.get("endA"));

            int startB = parsePosition(conflict.get("startB"));
            int endB = parsePosition(conflict.get("endB"));

            boolean overlapsA =
                startA >= 0 && endA > startA
                && reqStart < endA && reqEnd > startA;

            boolean overlapsB =
                startB >= 0 && endB > startB
                && reqStart < endB && reqEnd > startB;

            if (overlapsA || overlapsB) {
                conflictIds.add(
                    String.valueOf(conflict.get("id"))
                );
            }
        }

        if (!conflictIds.isEmpty()) {

            requirement.put(
                "conflictStatus",
                "CONFLICTED"
            );

            requirement.put(
                "conflictIds",
                conflictIds
            );

            requirement.put(
                "readinessEligible",
                false
            );
        }
    }
}

private int countConflictedRequirements(
        List<Map<String, Object>> requirements) {

    int count = 0;

    for (Map<String, Object> requirement : requirements) {

        if ("CONFLICTED".equals(
                requirement.get("conflictStatus"))) {
            count++;
        }
    }

    return count;
}

	
}
