\# BriefReady



\### Turn vague client requests into clear, evidence-backed project briefs.



BriefReady is a rules-based project brief analysis and validation application that helps developers and clients identify confirmed requirements, missing information, vague statements, contradictions, and unsupported assumptions before project development begins.



\*\*The core principle:\*\* An assumption should never be presented as a confirmed client requirement.



\## The Problem



Client requirements are often incomplete, vague, or contradictory. Developers may unintentionally make assumptions about features, budgets, deadlines, and project expectations.



These misunderstandings can lead to scope creep, disputes, rework, and failed project deliveries.



\## Our Solution



BriefReady analyses the original client request and helps transform it into a structured, evidence-backed project brief.



It distinguishes what the client actually confirmed from what still needs clarification.



\## Key Features



\- \*\*Evidence-Locked Requirements:\*\* Extracts requirements with supporting quotes from the original client message.

\- \*\*Requirement Classification:\*\* Separates confirmed requirements, missing information, and unclear statements.

\- \*\*Vagueness Detection:\*\* Identifies ambiguous terms that require clarification.

\- \*\*Contradiction Detection:\*\* Highlights conflicting statements within client requirements.

\- \*\*Clarification Questions:\*\* Generates focused questions to resolve missing project details.

\- \*\*Client Reply Processing:\*\* Processes client responses and updates requirement status.

\- \*\*Two Readings:\*\* Helps identify different possible interpretations of ambiguous requests.

\- \*\*Evidence-Based Brief Validation:\*\* Checks draft brief claims against the original client request and flags unsupported claims.



\## How It Works



1\. Enter the original client request.

2\. Analyse the request to extract requirements and identify gaps.

3\. Review evidence-backed findings and clarification questions.

4\. Process client responses.

5\. Generate a structured project brief.

6\. Validate the draft against the original client request.

7\. Review unsupported claims before treating the brief as confirmed.



\## Technology Stack



| Layer | Technology |

|---|---|

| Backend | Java, Spring Boot |

| Frontend | HTML5, CSS3, JavaScript |

| Build Tool | Maven |

| Application Architecture | REST API + Static Frontend |

| Analysis Approach | Rules-based processing |



\## Project Structure



```text

BriefReady/

├── src/

│   └── main/

│       ├── java/

│       │   └── com/briefready/

│       │       ├── controller/

│       │       └── service/

│       └── resources/

│           ├── static/

│           │   ├── index.html

│           │   ├── style.css

│           │   └── app.js

│           └── application.properties

├── .mvn/

├── mvnw

├── mvnw.cmd

├── pom.xml

└── README.md

```



\## Getting Started



\### Prerequisites



\- Java Development Kit (JDK)

\- Maven (or the included Maven Wrapper)

\- Git



\### Run Locally on Windows



1\. Clone the repository:



```cmd

git clone https://github.com/aryanchau0310/BriefReady.git

```



2\. Open the project directory:



```cmd

cd BriefReady

```



3\. Start the Spring Boot application:



```cmd

mvnw.cmd spring-boot:run

```



4\. Open the application:



```text

http://localhost:8080/

```



\### API Endpoints



| Method | Endpoint | Purpose |

|---|---|---|

| GET | `/api/health` | Application health check |

| POST | `/api/analyze` | Analyse client requirements |

| POST | `/api/reply/merge` | Process client clarification replies |

| POST | `/api/brief/validate` | Validate draft brief claims |



\## Evidence and Validation Philosophy



BriefReady follows an evidence-first approach.



A statement is not considered confirmed simply because it sounds reasonable or is included in a generated project brief.



Draft claims are checked against the original client request. Unsupported claims are flagged for review instead of being silently accepted.



The current validation engine uses deterministic, rules-based checks. It is designed to assist requirement review and should not be treated as a guarantee of perfect semantic interpretation.



\## Project Information



\- \*\*Project:\*\* BriefReady

\- \*\*Category:\*\* Software Development / Project Requirement Analysis

\- \*\*Built for:\*\* CodeAstra India 2026

\- \*\*Developer:\*\* Aryan Chaudhary



\## Future Scope



\- More advanced semantic evidence matching.

\- Exportable professional project brief reports.

\- Improved requirement traceability.

\- Enhanced collaboration between clients and developers.



\## Repository



\[GitHub — BriefReady](https://github.com/aryanchau0310/BriefReady)



\---



\*\*BriefReady — Clear requirements. Stronger projects. Fewer assumptions.\*\*

