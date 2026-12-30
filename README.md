# EMG Triage AI

### Offline-First AI-Assisted Emergency Triage Decision Support System

An intelligent emergency triage decision-support platform designed to assist emergency responders in organizing patient assessments and prioritizing care during mass-casualty incidents — with an architecture that can operate without internet connectivity.

<p align="center">

**React · Python · FastAPI · Ollama · OpenAI API · SQLite**

</p>

---

## Overview

During emergencies and mass-casualty incidents, healthcare professionals must assess multiple patients and prioritize care under significant time pressure.

However, emergency environments may have unreliable internet connectivity, limited infrastructure, and restricted access to cloud-based services.

**EMG Triage AI** explores an offline-first approach to this challenge.

The application combines a deterministic triage decision engine, locally hosted AI assistance, and optional cloud-based AI capabilities to provide a resilient emergency triage workflow.

Its architecture prioritizes local operation, transparent decision-making, and graceful handling of network interruptions.

> **Core principle:** Essential application functionality should not depend on internet connectivity or the availability of external AI providers.

---

## Key Features

### 1. Smart Triage Dashboard

A centralized emergency operations dashboard designed to provide an overview of patient assessments and triage activity.

- Patient statistics and overview.
- Patient priority distribution.
- Patient queue management.
- Recent triage activity.
- Assessment status tracking.
- Emergency alerts and notifications.
- Quick access to patient assessments.

### 2. AI-Assisted Triage

Integrates AI capabilities into the patient assessment workflow.

- Local AI inference using Ollama.
- Optional OpenAI API integration.
- Structured AI-generated explanations.
- Context-aware assistance.
- Separation between deterministic triage decisions and AI-generated explanations.

AI-generated information is supplementary and must not independently determine or override clinical triage classifications.

### 3. Offline-First Architecture

Designed to maintain essential application functionality without internet connectivity.

- Local FastAPI backend.
- Local database storage.
- Locally hosted AI inference.
- No mandatory cloud dependency for core application operation.
- Graceful handling of connectivity interruptions.

### 4. Intelligent AI Fallback

Supports an optional cloud AI fallback architecture.

**AI provider workflow:**

1. Use local Ollama for AI assistance when available.
2. If local AI is unavailable, attempt OpenAI API when internet connectivity is available.
3. If cloud connectivity is unavailable, continue using the deterministic local triage engine.
4. Validate AI responses before displaying them.

This architecture separates core triage functionality from optional AI services.

### 5. Patient Management

Designed to support patient information and assessment workflows.

- Patient registration.
- Patient information management.
- Triage assessment history.
- Patient record retrieval.
- Assessment status tracking.
- Patient reassessment workflow.

### 6. Explainable Decision Support

Provides transparency into the deterministic triage process.

- Display assigned triage category.
- Show relevant assessment criteria.
- Explain triggered decision rules.
- Identify missing patient information.
- Preserve assessment history.

### 7. Emergency Analytics

Provides an overview of emergency assessment activity.

- Patient distribution by triage category.
- Assessment statistics.
- Recent patient activity.
- Emergency incident summaries.

---

## System Architecture

EMG Triage AI follows a modular, offline-first architecture.

```text
                  EMG TRIAGE AI
                        |
                 React Frontend
                        |
                  FastAPI Backend
                        |
              Deterministic Triage
                   Engine
                        |
              +---------+---------+
              |                   |
         Local AI             Local Database
         (Ollama)                (SQLite)
              |
       Optional Fallback
              |
          OpenAI API
```

### Architecture Components

| Component | Technology | Responsibility |
|---|---|---|
| Frontend | React + Vite | User interface |
| Styling | Tailwind CSS | Interface styling |
| Backend | Python + FastAPI | API and application logic |
| Local AI | Ollama | Local AI inference |
| Cloud AI | OpenAI API | Optional AI fallback |
| Database | SQLite | Local data persistence |
| Triage Engine | Python | Deterministic triage rules |

### Offline-First Design

The system separates essential triage functionality from optional AI capabilities.

| Service | Internet Required |
|---|---|
| React frontend | No, after local installation |
| Local FastAPI backend | No |
| Local database | No |
| Deterministic triage engine | No |
| Ollama inference | No, after model installation |
| OpenAI API | Yes |

---

## Technology Stack

**Frontend**
- React
- Vite
- Tailwind CSS
- JavaScript / TypeScript (depending on project configuration)

**Backend**
- Python
- FastAPI
- Uvicorn

**Artificial Intelligence**
- Ollama
- OpenAI API

**Database**
- SQLite

**Development Tools**
- Git
- GitHub
- VS Code

---

## Project Structure

```text
emg-triage-ai/
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── hooks/
│   │   └── assets/
│   ├── package.json
│   └── vite.config.js
│
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── ai/
│   │   ├── engine/
│   │   ├── database/
│   │   ├── models/
│   │   └── main.py
│   │
│   ├── tests/
│   └── requirements.txt
│
├── README.md
└── .gitignore
```

*The structure above illustrates the intended modular organization. Adapt directory names to match the actual repository.*

---

## Getting Started

### Prerequisites

Install the following tools before running the application:

- Python 3.10 or later (compatible with your dependencies).
- Node.js and npm.
- Git.
- Ollama (for local AI functionality).

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL

cd emg-triage-ai
```

### 2. Set Up the Backend

Navigate to the backend directory:

```bash
cd backend
```

Create a virtual environment:

```bash
python -m venv venv
```

Activate it on Windows:

```powershell
.\venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Configure your environment variables using the provided `.env.example` file.

### 3. Configure Local AI

Install Ollama and download a compatible local model.

```bash
ollama pull YOUR_MODEL_NAME
```

Start Ollama and configure the backend to use your selected model.

### 4. Configure OpenAI API (Optional)

Create a backend `.env` file:

```env
OPENAI_API_KEY=your_openai_api_key
OPENAI_MODEL=your_supported_model
```

Never expose your API key in frontend code or commit your `.env` file to GitHub.

OpenAI integration requires internet connectivity.

### 5. Start the Backend

```bash
uvicorn app.main:app --reload
```

The API will be available at:

```text
http://127.0.0.1:8000
```

API documentation:

```text
http://127.0.0.1:8000/docs
```

### 6. Start the Frontend

Open another terminal:

```bash
cd frontend

npm install

npm run dev
```

Open the local development URL displayed by Vite.

---

## AI Fallback Strategy

One of the central architectural concepts of EMG Triage AI is separating clinical decision logic from AI provider availability.

| Condition | Expected Behaviour |
|---|---|
| Ollama available | Local AI assistance |
| Ollama unavailable, internet available | Attempt OpenAI fallback |
| Internet unavailable | Continue local deterministic triage |
| Both AI providers unavailable | Continue core application functionality |
| Invalid AI response | Reject AI output and preserve deterministic results |

The AI provider is not the source of clinical triage authority.

---

## Safety and Medical Disclaimer

**EMG Triage AI is an experimental software project for educational, research, and engineering demonstration purposes.**

It is not a certified medical device and has not been established as clinically validated.

- It is not a replacement for qualified healthcare professionals.
- It must not be used as the sole basis for emergency medical decisions.
- Triage rules must be reviewed and validated against appropriate clinical protocols.
- AI-generated explanations must not override deterministic clinical rules.
- Real-world clinical deployment requires appropriate clinical validation, regulatory assessment, privacy safeguards, and professional oversight.

All demonstrations and development testing should use synthetic patient information.

---

## Future Roadmap

The following features are planned improvements:

- [ ] Advanced emergency operations dashboard.
- [ ] Comprehensive patient management.
- [ ] Patient reassessment workflow.
- [ ] Emergency incident management.
- [ ] Advanced emergency analytics.
- [ ] Role-based access control.
- [ ] Detailed audit logging.
- [ ] Automated test coverage.
- [ ] Improved offline synchronization.
- [ ] Exportable emergency reports.
- [ ] Performance and reliability testing.

---

## Contributing

Contributions, suggestions, and technical feedback are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Implement your changes.
4. Test your changes.
5. Submit a pull request with a clear description.

---

## Author

**Joel Joy**

Full-Stack Developer | React | Python | FastAPI | AI Integration

GitHub: YOUR_GITHUB_PROFILE

LinkedIn: YOUR_LINKEDIN_PROFILE

---

## Project Status

EMG Triage AI is an actively developed project.

The application is being developed to explore the intersection of full-stack engineering, AI integration, offline-first architecture, and emergency healthcare technology.

**Built with a focus on reliability, accessibility, and responsible AI integration.**
