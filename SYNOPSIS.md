VIVEKANANDA INSTITUTE OF PROFESSIONAL STUDIES – Technical Campus

VIVEKANANDA SCHOOL OF INFORMATION TECHNOLOGY

SUMMER TRAINING SYNOPSIS

(BCA 311)

BACHELOR OF COMPUTER APPLICATIONS

Affiliated to

GURU GOBIND SINGH INDRAPRASTHA UNIVERSITY

| | |
| --- | --- |
| **SUBMITTED TO** | **SUBMITTED BY** |
| Dr. Mitanshi Rustagi | Name: Jitendra Singh |
| Professor | Enrollment No: 03627702024 |
| VSIT, VIPS | Class & Section: BCA-5A |

---

## 1. Name / Title of the Project

The title of the project is **"Waste-Hunter (Daan AI) – An AI-Assisted Food Rescue and Donation Platform"**. The project is a full-stack web application developed to help retail stores and supermarkets reduce food waste by identifying stock that is close to its expiry date and converting it into structured donation offers for nearby NGOs and food banks.

The application combines a React-based store dashboard with a FastAPI backend and a relational database. A store registers an account, records its inventory batches with quantities and expiry dates, and lets the platform monitor those dates automatically. When a batch enters a configurable expiry window, a sequence of software agents ranks the urgency of the batch, finds the nearest partner food bank, prepares a pickup suggestion and drafts a donation email. The store owner approves the suggestion before anything is sent, and the resulting conversation, NGO reply, quantity allocation and remaining stock are all tracked inside the same application.

The platform is a working demonstration of the complete rescue cycle: inventory → expiry detection → recommendation → approval → simulated donation email → NGO reply → allocation → history and notifications. It is not a commercial logistics product, and every email in the current version is simulated inside the application database rather than delivered over the internet.

## 2. Statement about the Problem

Food waste at the retail level is a well-documented problem. Supermarkets, grocery stores and small food retailers routinely hold perishable stock – bread, dairy products, cooked food, fruits and vegetables – whose shelf life is measured in days. When such stock is not sold in time, it is discarded even though it may still be safe and edible. At the same time, NGOs, shelters and community kitchens in the same city often struggle to arrange enough food for the people they serve.

The gap between the two sides is rarely a shortage of goodwill. It is a shortage of timely information and coordination. A store manager is busy with daily operations and may notice a near-expiry batch only when it is too late to donate it. Even when the batch is noticed, the manager may not know which NGO is nearby, whether that NGO can accept the quantity, or how to phrase a donation offer. The NGO, in turn, has no simple way to see what is available and in what quantity. Communication usually happens over phone calls and informal messages, which are difficult to track and easy to forget.

Existing solutions tend to address only one part of the problem. Inventory software tracks stock but does not handle donations. NGO directories list organisations but are not connected to live inventory. Email and messaging tools carry the conversation but do not enforce quantities, expiry rules or first-come-first-served allocation. Manual coordination therefore remains slow and error-prone.

This project addresses the coordination gap by putting inventory, expiry monitoring, NGO matching, donation offers, replies and allocation into one application. The system does not claim to solve food waste on its own. It reduces the effort needed to act on surplus stock before it becomes waste, and it keeps a reliable record of what was offered, what was requested and what was actually allocated.

## 3. Why the Particular Topic Was Chosen

The topic was chosen because it connects a practical social problem with the technologies studied during the BCA course and the summer training period. Food rescue is a domain where a relatively small software system can produce a visible, understandable workflow: a batch of bread is about to expire, a nearby NGO is suggested, an offer is drafted, the NGO asks for twenty units, and the stock is reduced by exactly that amount. Each step can be demonstrated, tested and explained.

The project also provided an opportunity to work across the full stack rather than on a single layer. The front end required component design, routing, forms, validation, data fetching and responsive layout. The back end required REST API design, authentication, database modelling, background scheduling and business rules for matching and allocation. Designing both sides together made the relationship between interface state and stored data much clearer.

Finally, the topic was suitable for applying AI in a measured way. Instead of using a language model as an unverified decision-maker, the system uses deterministic agent-style components for the rules that must be predictable – expiry filtering, distance calculation, candidate ranking and quantity allocation – and reserves the optional language model for drafting email text where variation is acceptable. This separation made the project easier to test and easier to explain.

## 4. Present State of the Art

Food rescue is an active area both in India and internationally. Several non-profit and start-up platforms connect restaurants, hotels and stores with charities, and some municipal bodies run their own surplus-food programmes. Large retail chains often use enterprise inventory systems that raise expiry alerts internally, and a number of NGOs maintain their own volunteer networks and pickup schedules. Communication is typically handled through phone calls, WhatsApp groups or basic web forms.

The technical building blocks used in this project are also well established. Single-page applications built with React, typed REST clients, token-based authentication, relational databases and scheduled background jobs are standard practice in modern web development. Distance calculation between two geographic coordinates using the Haversine formula is a classical technique, and hosted language-model APIs now make it practical to generate professional email drafts without building a model from scratch.

What is less common is a small, self-contained system that joins these pieces into one traceable donation workflow. Many existing tools are either internal inventory systems with no NGO side, or NGO directories with no live stock, or messaging tools with no quantity enforcement. The Waste-Hunter project focuses on that middle layer. It keeps expiry rules, distance-based matching and allocation logic inside the application, and it stores every offer and reply so that the same batch cannot be promised twice.

The present implementation is a demonstration system. The NGO directory is seeded with sample Dehradun organisations, the email channel is a database-backed simulator, and the distance used for matching is straight-line distance rather than road distance. These choices keep the project runnable without external accounts while still exercising the complete workflow.

## 5. Objectives and Scope of the Project

### 5.1 Objectives

- To develop a working web application through which a retail store can record and maintain its inventory batches with quantity and expiry date.
- To monitor inventory automatically and identify batches that fall inside a configurable expiry window.
- To rank near-expiry batches by urgency and generate donation recommendations without manual calculation.
- To suggest a suitable nearby food bank for each batch using the geographic coordinates of the store and the partner organisations.
- To prepare a pickup suggestion and a professional donation email draft for every approved recommendation.
- To provide a simulated inbox in which outgoing offers, NGO replies and confirmation messages are stored as a readable thread.
- To validate NGO replies against the offered quantities and allocate stock on a first-come-first-served basis.
- To update inventory, record allocations and raise notifications when stock is partly or fully consumed.
- To present the whole workflow through a clear, responsive dashboard with inventory, suggestions, email, history, notification and NGO views.
- To apply the web development, database and programming concepts studied during the BCA course in a single integrated project.

### 5.2 Scope

The scope of the project covers a single store account and its donation activity. A registered store can add, edit and remove inventory batches, view AI-generated suggestions, approve a recommendation, send a simulated donation request to the suggested food bank, and then simulate that food bank's reply by entering the quantities requested. The system validates the reply, reduces the corresponding inventory, records the allocation, writes a confirmation message and raises notifications. A dashboard summarises active batches, near-expiry batches, pending suggestions, generated emails and units at risk, while separate pages list active workflows and completed history.

The scope does not include real email delivery, real NGO onboarding, payment processing, transport booking or a public NGO portal. Authentication is implemented with signed tokens, but the project is intended for demonstration and evaluation rather than production deployment. Only one store owner is associated with each account, and administrative roles are not implemented. These boundaries are deliberate: they keep the system small enough to be understood end to end while leaving a realistic path for future expansion.

## 6. Analysis, Design, Development and Testing Methodology

### 6.1 Analysis

The first stage was to understand how a store actually decides to donate. The decision depends on three questions: what is expiring, how soon, and who can take it. These questions translated directly into data requirements – item name, quantity, expiry date and store coordinates on one side; NGO name, contact address, coordinates and capacity on the other. A fourth requirement emerged from the donation conversation itself: the NGO may want only part of a batch, so the system must record a requested quantity separately from the allocated quantity and from the quantity that remains.

The analysis also fixed the order of operations. Recommendations must exist before an offer can be sent, an offer must exist before a reply can be recorded, and a reply must be validated before inventory can be reduced. Keeping that sequence explicit prevented inconsistent states such as stock being reduced twice for the same request.

### 6.2 Design

The application is designed as two cooperating parts. The front end is a single-page application with a persistent sidebar, a top bar and page-level views. The back end exposes a documented REST API and owns all business rules, so the interface never calculates allocations on its own. Data is stored in a relational schema covering users, inventory, food banks, recommendations, pickup schedules, donation requests, email logs, email items, food-bank responses, allocations, notifications and agent runs.

The visual design follows a dark, high-contrast system: a deep violet canvas, raised card surfaces, a single electric-lime accent for primary actions and status, and pink reserved for warnings and exhausted stock. Typography pairs a display face for headings with a neutral face for body text, and buttons use uppercase labels to keep actions distinct from content. The layout is responsive, with a collapsible navigation drawer and card-based inventory rows on small screens.

The interaction design follows the same restraint. Each page has one primary action, destructive actions are visually separated, and any state that depends on the server – loading, empty, error – has an explicit presentation rather than a blank region.

### 6.3 Development

The back end is built with FastAPI and SQLAlchemy. Pydantic models define request and response shapes, and a small authentication module issues signed access tokens and hashes passwords. SQLite is used as the default database so that the project starts without configuration; a PostgreSQL connection string can be supplied instead, and the same models are created automatically on first start.

The monitoring logic is organised as a pipeline of small agent classes. The inventory agent selects active batches inside the expiry threshold. The expiry agent sorts them by days remaining. The discovery agent calculates the Haversine distance from the store to every food bank. The matching agent chooses the nearest organisation and computes a simple score from distance and urgency. The logistics agent proposes a pickup time and writes a human-readable summary. The pipeline then stores a recommendation, a pickup schedule, a notification and an email draft, and it is idempotent so that running it repeatedly does not create duplicate recommendations.

Email drafting is handled by a service that calls an optional hosted language model when an API key is configured and otherwise falls back to a structured HTML template. This makes the application usable with no external account while still demonstrating how a model would be integrated. The simulated inbox stores outgoing and incoming messages with thread identifiers, so the interface can display a complete conversation for each donation request.

The allocation service is the most sensitive part of the back end. When a reply is recorded, the service verifies that the items match the original offer, that each requested quantity lies between zero and the offered quantity, and that at least one item has a positive quantity. It then allocates the smaller of the requested and available amounts, reduces inventory, marks the request as allocated or exhausted, writes an allocation record, creates a confirmation message and notifies the store. If a batch is fully consumed, other food banks holding pending offers for the same batch are informed that it is no longer available.

The front end is built with React and TypeScript, bundled by Vite and styled with Tailwind CSS. React Router handles navigation, TanStack Query manages server state and caching, Axios provides a typed API client, and React Hook Form with Zod validates the inventory and registration forms. The pages cover the landing page, login and registration, dashboard, inventory, AI suggestions, email logs and thread view, active workflows, history, notifications, NGO directory and store profile.

### 6.4 Testing

Testing was carried out at three levels. Back-end endpoints were exercised through the automatically generated API documentation, including registration, login, inventory creation and update, recommendation retrieval, donation sending, reply simulation, allocation listing and dashboard retrieval. Business rules were checked with boundary values: a reply requesting more than the offered quantity is rejected, a reply for an item that was not offered is rejected, and a fully consumed batch disappears from active inventory.

The second level was interface testing in a desktop browser. Each page was opened through the navigation, forms were submitted with valid and invalid input, and the resulting state was compared with the stored data. The simulated reply panel was used to confirm that the allocated quantity, remaining quantity and notifications matched the reply that was entered.

The third level was layout testing at different browser widths. The navigation drawer, stacked dashboard statistics, table-to-card conversion in the inventory view and the two-column forms were checked for overflow and readability. The production build was also executed to confirm that TypeScript compilation and bundling complete without errors.

## 7. Hardware and Software to Be Used

### 7.1 Hardware Requirements

A standard laptop or desktop computer with a modern processor, at least 8 GB of RAM and 2 GB of free disk space is sufficient for development and demonstration. A display, keyboard and pointing device are required, and an internet connection is useful for installing dependencies and for optional language-model calls. No specialised hardware, GPU or server is needed, because the language model is accessed through a hosted API and all other processing runs locally.

### 7.2 Software Requirements

- Operating system: Windows, macOS or Linux.
- Runtime: Python 3.11 or later and Node.js 20 or later.
- Code editor: Visual Studio Code or any comparable editor.
- Web browser: a current version of Chrome, Edge, Firefox or Safari.
- Back end: FastAPI, Uvicorn, SQLAlchemy 2, Pydantic 2, APScheduler, python-jose, Passlib with bcrypt, and the optional Groq client.
- Database: SQLite by default, with PostgreSQL (for example Supabase) supported through a connection string.
- Front end: React 19, TypeScript 5, Vite 6, Tailwind CSS 4, React Router 7, TanStack Query 5, Axios, React Hook Form and Zod.
- Optional: a Groq API key for model-generated email drafts.
- No SMTP, IMAP or third-party email service is required, because email is simulated in the application database.

## 8. Testing Technologies to Be Used

The primary testing tool is the browser itself, together with its developer tools. The network panel is used to inspect API requests and responses, the console is used to detect runtime errors, and the responsive device mode is used to check narrow layouts. The back-end API can be tested independently through the Swagger interface exposed at `/docs`, where each endpoint can be called with sample payloads and the returned status codes and bodies can be examined.

Functional testing is performed manually by following complete scenarios rather than isolated pages. A typical scenario begins with the seeded demo store, reviews the near-expiry suggestions, sends a donation offer, simulates an NGO reply with a partial quantity, and then verifies that the inventory quantity, allocation record, confirmation email and notification all agree. A second scenario requests the full remaining quantity and verifies that the batch is retired and that other pending offers for the same batch are marked as exhausted.

Static verification is provided by the TypeScript compiler, which runs as part of the production build, and by the validation rules defined with Zod on the client and Pydantic on the server. These checks catch type mismatches, missing fields and invalid numeric ranges before a request reaches the business logic. No automated unit-test framework is included in the current version; this is acknowledged in the limitations and is a clear next step for the project.

## 9. Limitations of the Project

The most important limitation is that email is simulated. Messages are stored in the application database and displayed in an in-app inbox; nothing is delivered to an NGO's real mailbox, and replies are entered through a simulation panel rather than received from an external system. The NGO directory is seeded with sample Dehradun organisations and illustrative contact addresses, so no real organisation has been onboarded or verified.

Matching uses straight-line distance calculated from latitude and longitude. It does not account for road distance, travel time, traffic, vehicle availability or the cold-chain requirements of perishable items. The food-bank capacity field is stored and displayed but is not yet used as a hard constraint during matching.

The monitoring pipeline is rule-based and deterministic. It ranks batches by days to expiry and distance rather than by a trained demand-forecasting model, so it cannot predict which items an NGO is most likely to need. The optional language model affects only the wording of email drafts; it does not make allocation decisions.

The system models one store owner per account and does not provide separate administrator, NGO or volunteer roles. Inventory is managed per account, and there is no multi-branch or multi-user store hierarchy. The default SQLite database is convenient for demonstration but is not intended for concurrent production use, and the demonstration credentials are public by design.

Pickup scheduling produces a suggested time and a written summary; it does not create a transport booking, track a vehicle or confirm receipt at the NGO. Impact reporting is limited to counts and quantities, and no formal carbon or meal-equivalent calculation is included. Finally, the absence of an automated test suite means that regression coverage depends on manual scenarios.

## 10. Conclusion and Future Scope

The Waste-Hunter project demonstrates that a compact full-stack application can make the food-rescue workflow substantially more organised. It brings inventory records, expiry monitoring, urgency ranking, distance-based NGO matching, donation drafts, simulated replies, quantity validation, allocation and notifications into one traceable system. Every state change is stored, so the same batch cannot be promised twice and every allocation can be traced back to the offer that produced it.

Developing the project provided practical experience in REST API design, relational data modelling, authentication, background scheduling, form validation, state management and responsive interface design. It also required careful thought about where automation should stop: the system prepares recommendations and drafts, but the store owner remains the decision-maker, and the allocation rules remain explicit and testable.

Future work can proceed in several directions. Real email or messaging integration would replace the simulator with an actual delivery channel and inbound reply handling. A verified NGO onboarding process, with capacity and dietary constraints, would make matching more realistic, and road-distance and route optimisation would improve pickup planning. A demand-forecasting model trained on historical acceptances could replace the current urgency-and-distance score. On the product side, multi-user store accounts, role-based access, a public NGO portal, multilingual interfaces and an impact dashboard reporting meals rescued and estimated emissions avoided would extend the platform's usefulness. Automated unit and integration tests, containerised deployment and a managed PostgreSQL instance would be prerequisites for any production use.

## 11. References and Bibliography

1. FastAPI Documentation: https://fastapi.tiangolo.com/
2. SQLAlchemy 2.0 Documentation: https://docs.sqlalchemy.org/en/20/
3. Pydantic Documentation: https://docs.pydantic.dev/
4. React Documentation: https://react.dev/
5. TypeScript Documentation: https://www.typescriptlang.org/docs/
6. Vite Documentation: https://vite.dev/guide/
7. Tailwind CSS Documentation: https://tailwindcss.com/docs
8. TanStack Query Documentation: https://tanstack.com/query/latest
9. React Router Documentation: https://reactrouter.com/
10. MDN Web Docs, Fetch API and Web Storage: https://developer.mozilla.org/en-US/docs/Web/API
11. Groq API Documentation: https://console.groq.com/docs
12. Sinnott, R. W., "Virtues of the Haversine", *Sky and Telescope*, vol. 68, no. 2, 1984, p. 159.
13. United Nations Environment Programme, *Food Waste Index Report 2024*: https://www.unep.org/resources/publication/food-waste-index-report-2024
14. Food and Agriculture Organization of the United Nations, *Global Food Losses and Food Waste*, 2011: https://www.fao.org/3/i2697e/i2697e.pdf
15. Project source code for Waste-Hunter (Daan AI), including the FastAPI back end, the React front end, the database models, the agent pipeline and this synopsis.
