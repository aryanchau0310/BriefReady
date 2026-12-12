
# BriefReady
### Evidence-Based Project Scope Protection

**Clear requirements. Verified evidence. Controlled scope. Stronger projects.**

BriefReady transforms unclear client requests into structured, evidence-backed project briefs. It helps developers understand what a client has actually confirmed, identify missing information, manage approved requirements, detect scope changes and understand their possible project impact.

**Live Application:** https://briefready-lmxd.onrender.com/

**GitHub Repository:** https://github.com/aryanchau0310/BriefReady

---

## 1. The Problem

Software projects frequently begin with incomplete, vague or contradictory client requirements.

Statements such as "make it modern", "add online ordering" or "make it user-friendly" can have multiple interpretations.

When developers treat assumptions as confirmed requirements, projects can experience:

- Scope creep and unexpected changes.
- Miscommunication between clients and developers.
- Unclear deliverables and expectations.
- Project delays and unnecessary rework.
- Disagreements about approved scope.

## 2. Our Solution

BriefReady provides an evidence-first workflow for analysing client requests and protecting project scope.

Its central principle is:

> An assumption must never be presented as a confirmed client requirement.

The application helps transform an unstructured client message into an evidence-backed, validated and versioned project brief.

## 3. Core Features

### A. Requirement Intelligence

- Extracts requirements from client messages.
- Identifies missing and unclear information.
- Detects vague expressions such as modern, professional, quickly and affordable.
- Identifies possible contradictions.
- Presents alternative interpretations of ambiguous statements.
- Generates focused clarification questions.

### B. Client Clarification Processing

- Processes client replies.
- Matches responses with clarification questions.
- Updates requirement findings.
- Preserves client-provided quotations as evidence.
- Helps distinguish resolved decisions from unresolved information.

### C. Evidence-Based Brief Validation

- Validates project brief claims against the original client request and available evidence.
- Flags unsupported statements for review.
- Identifies information that still needs confirmation.
- Helps prevent assumptions from being presented as client-approved facts.

### D. Approved Baseline & Versions

- Allows requirements to be approved, rejected or marked as needing clarification.
- Verifies client quotations before requirements enter an approved scope version.
- Creates numbered scope snapshots.
- Maintains version history and timestamps.
- Supports version preview, restoration and download.
- Supports JSON backup and restoration.
- Keeps approved scope separate from unconfirmed suggestions.

### E. Scope Drift Radar

Compares new client messages against the approved baseline.

It identifies possible scope changes:

- ADDED — A new possible requirement.
- REMOVED — An existing requirement may have been removed.
- CHANGED — An existing requirement may have been modified.
- CONFLICTING — A new statement may conflict with approved scope.
- NO CHANGE — No scope change identified.

Findings can be reviewed and accepted or rejected through the application workflow.

The approved baseline is not silently modified by detected changes.

### F. Project Impact Analyzer

Uses a documented, rules-based dependency map containing 25 feature categories.

It identifies possible downstream effects of a proposed requirement change, including:

- Affected pages and features.
- Possible deliverables.
- Unresolved implementation decisions.
- Possible scope expansion.
- The dependency rule behind each finding.

All impact findings are presented as possible impacts, not confirmed client requirements. They are not automatically added to the approved brief.

### G. Final Project Report (PDF)

Generates a consolidated project report from the application workflow.

The report is designed to cover:

1. Executive summary.
2. Original client brief.
3. Requirement analysis.
4. Client clarifications and responses.
5. Evidence-based approved scope.
6. Approved scope versions.
7. Scope drift analysis.
8. Project impact analysis.
9. Final project brief.
10. Validation and readiness information.
11. Conclusion and recommendations.

The report can be saved as a PDF through the browser's print interface.

---

## 4. Application Workflow

```text
Original Client Message
          |
          v
Requirement Analysis
          |
          v
Evidence & Ambiguity Review
          |
          v
Clarification Questions
          |
          v
Client Reply Processing
          |
          v
Project Brief Validation
          |
          v
Approved Scope & Versions
          |
          v
Scope Drift Radar
          |
          v
Project Impact Analyzer
          |
          v
Final Consolidated PDF Report
```

## 5. Technology Stack

| Layer | Technology |
|---|---|
| Backend | Java 21, Spring Boot |
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| API | REST APIs |
| Build | Maven |
| Containerization | Docker |
| Deployment | Render |
| Browser-side persistence | Local Storage |
| Analysis | Deterministic, rules-based logic |

No paid AI API is required for the core requirement analysis, scope detection or dependency analysis.

## 6. Project Architecture

```text
BriefReady/
│
├── src/
│   └── main/
│       ├── java/
│       │   └── com/briefready/
│       │       ├── controller/
│       │       └── service/
│       │
│       └── resources/
│           ├── static/
│           │   ├── index.html
│           │   ├── css/
│           │   │   └── style.css
│           │   └── js/
│           │       ├── app.js
│           │       └── [supporting modules]
│           │
│           └── application.properties
│
├── .mvn/
├── Dockerfile
├── .gitignore
├── mvnw
├── mvnw.cmd
├── pom.xml
└── README.md
```

## 7. API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Application health check |
| POST | `/api/analyze` | Analyse client requirements |
| POST | `/api/reply/merge` | Process client clarification replies |
| POST | `/api/brief/validate` | Validate project brief claims |

The approved-scope, scope-drift and project-impact workflows use the application's existing frontend logic and browser-side data.

## 8. Getting Started

### Prerequisites

- Java Development Kit (JDK) 21.
- Git.
- Maven or the included Maven Wrapper.

### Clone the Repository

```bash
git clone https://github.com/aryanchau0310/BriefReady.git
```

### Navigate to the Project

```bash
cd BriefReady
```

### Run on Windows

```bash
mvnw.cmd spring-boot:run
```

### Run on Linux or macOS

```bash
./mvnw spring-boot:run
```

### Open the Application

```text
http://localhost:8080
```

## 9. Evidence and Scope Protection Philosophy

BriefReady distinguishes between:

- Client-confirmed information.
- Requirements needing clarification.
- Rejected requirements.
- Possible changes to approved scope.
- Possible downstream project impacts.

A requirement is not considered approved merely because it seems reasonable.

Exact client evidence and explicit approval are important parts of the scope workflow.

The system uses deterministic, rules-based detection. It is designed to support project decisions, not replace human review. Ambiguous language, paraphrases and complex requirements may require manual verification.

## 10. Testing and Deployment

The application has been tested through its deployed workflow by the developer.

Testing activities include:

- Requirement extraction and classification.
- Vague statement and contradiction checks.
- Client clarification processing.
- Evidence quotation verification.
- Approved scope creation and version history.
- Scope drift classification.
- Conversational-message false-positive checks.
- Project dependency analysis.
- Final PDF report generation.

Scope drift and dependency analysis are rules-based. Their results should be reviewed by the user before approval.

**Live Application:** https://briefready-lmxd.onrender.com/

The application is deployed on Render. The free hosting tier may sleep after periods of inactivity.

## 11. Data and Limitations

- Approved scope versions and scope drift records use browser-side storage.
- Browser data may be lost if site storage is cleared.
- JSON backup and restoration are provided for supported scope data.
- Browser-local data is not automatically synchronized across devices.
- Rules-based detection may produce false positives or miss complex paraphrases.
- Project impact findings are suggestions based on documented dependencies, not guaranteed implementation requirements.
- Human review remains necessary before approving scope changes.

## 12. Future Scope

Potential future enhancements include:

- More advanced semantic requirement matching.
- Stronger paraphrase and context detection.
- Multi-user client and developer approval workflows.
- Secure shared project storage.
- More detailed project reporting and audit history.
- Expanded dependency rules for additional software domains.

## 13. Project Information

| Field | Details |
|---|---|
| Project | BriefReady |
| Hackathon | CodeAstra India 2026 |
| Team | AryanStack |
| Developer | Aryan Chaudhary |
| Category | Software Development / Requirement Intelligence |
| Backend | Java and Spring Boot |
| Frontend | HTML, CSS and JavaScript |

## 14. Author

**Aryan Chaudhary**

GitHub: https://github.com/aryanchau0310

LinkedIn: https://www.linkedin.com/in/aryanchaudharyy/

---

**BriefReady — Clear requirements. Verified evidence. Controlled scope.**
