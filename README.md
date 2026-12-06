# BriefReady

### Evidence-Backed Project Brief Analysis & Validation

**Clear requirements. Stronger projects. Fewer assumptions.**

BriefReady is a rules-based project requirement analysis platform that transforms vague client requests into structured, evidence-backed project briefs.

It helps developers distinguish confirmed client requirements from missing information, vague statements, contradictions and unsupported assumptions.

**Live Application:** https://briefready-lmxd.onrender.com/

**GitHub Repository:** https://github.com/aryanchau0310/BriefReady

---

## 1. The Problem

Client requirements are often incomplete, unclear or contradictory.

For example, a client may request a professional website without specifying its budget, deadline, exact features or design expectations.

Developers may fill these gaps with assumptions and unintentionally present them as confirmed requirements.

This can lead to:

- Misunderstandings between clients and developers.
- Scope creep and unexpected requirements.
- Project delays and unnecessary rework.
- Disagreements about project deliverables.
- Unclear expectations before development begins.

## 2. Our Solution

BriefReady provides an evidence-first workflow for analysing client requests and validating project briefs.

It identifies what the client actually confirmed, what needs clarification and which statements lack supporting evidence.

Its central principle is:

> An assumption must never be presented as a confirmed client requirement.

## 3. Key Features

### Evidence-Locked Requirements
Extracts requirements with supporting quotations from the original client message.

### Requirement Classification
Separates confirmed requirements, unclear information and missing project details.

### Two Readings
Highlights alternative interpretations of ambiguous client requests.

### Vagueness Detection
Identifies unclear expressions such as modern, professional, simple, quickly and affordable.

### Contradiction Detection
Finds conflicting statements within client requirements.

### Clarification Questions
Generates focused questions to help resolve missing project information.

### Client Reply Processing
Processes client responses and updates requirement findings.

### Evidence-Based Brief Validation
Checks draft project brief claims against the original client request and flags unsupported statements for review.

## 4. How It Works

1. **Submit:** Enter the original client request.
2. **Analyse:** Extract requirements and identify missing or unclear information.
3. **Review Evidence:** Inspect supporting quotations and requirement classifications.
4. **Clarify:** Generate questions and process client responses.
5. **Generate:** Prepare a structured project brief.
6. **Validate:** Compare draft claims against the original client request.
7. **Improve:** Review unsupported claims and confirm or remove them.

## 5. Technology Stack

**Backend**
- Java 21
- Spring Boot
- REST APIs

**Frontend**
- HTML5
- CSS3
- Vanilla JavaScript

**Build and Deployment**
- Maven
- Docker
- Render

**Analysis Approach**
- Deterministic, rules-based requirement analysis and validation.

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
│           │   ├── style.css
│           │   └── app.js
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

| Method | Endpoint | Description |
|:---|:---|:---|
| GET | `/api/health` | Checks application health |
| POST | `/api/analyze` | Analyses client requirements |
| POST | `/api/reply/merge` | Processes client clarification replies |
| POST | `/api/brief/validate` | Validates draft brief claims |

## 8. Getting Started

### Prerequisites

- Java Development Kit (JDK) 21
- Git
- Maven or the included Maven Wrapper

### Clone the Repository

```bash
git clone https://github.com/aryanchau0310/BriefReady.git
```

### Navigate to the Project

```bash
cd BriefReady
```

### Run on Windows

```cmd
mvnw.cmd spring-boot:run
```

### Open the Application

Visit:

http://localhost:8080/

## 9. Evidence and Validation Philosophy

BriefReady follows an evidence-first approach.

A statement is not considered confirmed simply because it sounds reasonable or appears in a generated project brief.

Draft claims are checked against the original client request. Unsupported claims are flagged for review instead of being silently accepted.

The current implementation uses deterministic, rules-based checks. It is not a guarantee of perfect semantic interpretation, so human review remains important for ambiguous wording, context and complex paraphrases.

## 10. Testing and Deployment

BriefReady is deployed as a public web application.

The complete workflow has been tested on the deployed application, including:

- Requirement analysis.
- Evidence extraction and classification.
- Clarification question generation.
- Client reply processing.
- Contradiction detection.
- Project brief generation.
- Supported and unsupported claim validation.

**Live Application:** https://briefready-lmxd.onrender.com/

**Source Code:** https://github.com/aryanchau0310/BriefReady

*Note: The application currently uses Render's free hosting tier, which may sleep after periods of inactivity.*

## 11. Future Scope

- Advanced semantic evidence matching.
- Requirement version history and scope-change tracking.
- Client approval and requirement sign-off workflows.
- Exportable project briefs and evidence reports.
- Improved validation for complex and ambiguous requirements.

## 12. Project Information

**Project Name:** BriefReady  
**Hackathon:** CodeAstra India 2026  
**Team Name:** AryanStack  
**Developer:** Aryan Chaudhary  
**Project Category:** Software Development / Requirement Intelligence

## 13. Author

**Aryan Chaudhary**

GitHub: https://github.com/aryanchau0310

LinkedIn: https://www.linkedin.com/in/aryanchaudharyy/

---

<p align="center">

**BriefReady**

*Clear requirements. Stronger projects. Fewer assumptions.*

</p>
