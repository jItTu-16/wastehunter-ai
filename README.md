<p align="center"><img src="assets/Readmelogo.png" alt="Daan AI Logo" height="350" width="350"></p>

> An AI-powered food donation management platform that helps retail stores reduce food waste by intelligently identifying near-expiry inventory and connecting them with NGOs for timely donations.

![License](https://img.shields.io/badge/License-MIT-green.svg)
![Python](https://img.shields.io/badge/Python-3.11+-blue.svg)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688.svg)
![React](https://img.shields.io/badge/React-19-61DAFB.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue.svg)

---

##  Overview

Food wastage is a major global issue, especially in supermarkets and grocery stores where products often expire before they are sold. Daan AI leverages AI to proactively identify food items approaching expiry, recommend suitable donation batches, and streamline communication with NGOs.

The platform enables stores to:

-  Manage inventory efficiently
-  Receive AI-powered donation recommendations
-  Generate donation offers in an interactive simulated inbox
-  Track donation workflows
-  Receive expiry notifications
-  Monitor donation history and impact

---

##  Features

###  Store Management
- Secure authentication
- Store profile management
- Location-based registration

###  Inventory Management
- Add inventory batches
- Update stock
- Track expiry dates
- Automatic expiry calculations

###  AI Donation Suggestions
- AI identifies products nearing expiry
- Human approval before sending donations
- Priority-based suggestions

###  Donation Workflow
- Create donation requests
- NGO approval/rejection
- Pickup scheduling
- Donation history

###  Email Simulation
- Generated outgoing donation emails stored in the app
- Interactive email logs and thread views
- Simulated food-bank replies with quantity validation
- No real email is ever sent

###  Notifications
- Expiry reminders
- Donation updates

###  Dashboard
- Inventory overview
- Active donations
- Donation history
- AI suggestions
- Notification center

---

# Tech Stack

## Frontend

- React 19
- TypeScript
- Vite
- Tailwind CSS
- React Router
- TanStack Query
- Axios
- React Hook Form
- Zod

## Backend

- FastAPI
- SQLAlchemy
- Postgresql Supabase
- APScheduler
- Pydantic
- JWT Authentication
- Python Dotenv

## AI

- Groq API
- LangGraph

## Email delivery

The hackathon demo uses a database-backed email simulator. It has no SMTP, IMAP,
Gmail, or third-party email-provider dependency.


---

#  Installation

## Clone the repository


## Backend Setup

```bash
cd backend

python -m venv .venv
```

Activate the environment

Install dependencies

```bash
pip install -r requirements.txt
```

Create a `.env` file in the project root using `.env.example`.

Run the backend

```bash
uvicorn app.main:app --reload
```

---

# Frontend Setup

```bash
cd frontend

npm install

npm run dev
```

---

#  Workflow

```text
Store Registration
        │
        ▼
Inventory Management
        │
        ▼
AI Expiry Detection
        │
        ▼
Donation Suggestion
        │
        ▼
Store Approval
        │
        ▼
Email Sent to NGO
        │
        ▼
NGO Response
        │
        ▼
Donation Tracking
        │
        ▼
History & Analytics
```

---

#  AI Workflow

- Inventory is monitored for products nearing expiry.
- AI analyzes eligible inventory.
- Suggested donation batches are generated.
- Store reviews the suggestions.
- Approved donations are emailed to NGOs.
- Responses are processed automatically.
- Donation status is updated.

---

# 👥 Team-VOID

- [Arnav Thapliyal](https://github.com/Arnav-Thapliyal)
- [Narendra Singh Rawat](https://github.com/NarenRawat)
- [Anuj Nautiyal](https://github.com/Anuj-Nautiyal)
- [Devansh Devrani](https://github.com/Mav4693)
- [Abhishek Rawat](https://github.com/workabhirwt89-prog)
