
# Landing Page Experimentation Platform

This project simulates a SaaS A/B testing and behavioral analytics platform used by growth teams to optimize conversion performance.

The landing page represents a marketing site for an experimentation and metrics product. It supports deterministic variant assignment, behavioral event tracking, segmented analytics, and feature-flag–controlled experimentation.

The UI intentionally mirrors Pushnami’s visual style and layout conventions to simulate a realistic SaaS marketing site rather than a generic demo. The focus of this implementation is architectural clarity, deterministic experimentation, data integrity, and production-conscious engineering decisions.

---

# Architecture Overview

## System Diagram

```
                   ┌─────────────────────────┐
                   │       Admin Service     │
                   │          :3001          │
                   │ - Feature Flags         │
                   │ - Experiment Config     │
                   │ - Analytics Dashboard   │
                   └───────────┬─────────────┘
                               │
                ┌──────────────┴──────────────┐
                │                             │
                ▼                             ▼
       ┌────────────────┐           ┌──────────────────┐
       │ A/B Assignment │           │  Metrics Service │
       │    Service     │           │      :3003       │
       │     :3002      │           │ - Event Storage  │
       │ - Deterministic│           │ - Aggregation    │
       │   Assignment   │           │ - Conversion     │
       └────────────────┘           └──────────────────┘
                ▲                             ▲
                │                             │
                └──────────────┬──────────────┘
                               │
                        ┌───────────────┐
                        │  Landing      │
                        │  Service      │
                        │    :3000      │
                        │ - UI Render   │
                        │ - Event Track │
                        └───────────────┘
```

### Service Interactions

- Landing → A/B Assignment (variant assignment)
- Landing → Admin (feature flags)
- Landing → Metrics (event ingestion)
- Admin → A/B Assignment (experiment configuration)
- Admin → Metrics (analytics retrieval)

There are no cyclic dependencies. Each service owns its responsibility and persistent state.

---

# Service Responsibilities

## Landing Service (Port 3000)

- Renders variant-specific UI
- Requests deterministic assignment
- Fetches feature flags
- Tracks behavioral events
- Proxies events to Metrics Service
- Applies explicit fallback defaults if dependencies fail

This service contains no experiment logic or analytics computation.

---

## A/B Assignment Service (Port 3002)

- Deterministic visitor assignment using hashing
- Persistent sticky exposure
- Experiment enablement and traffic allocation

Assignments remain stable even when traffic splits change.

---

## Metrics Service (Port 3003)

- Validates and ingests event data
- Persists events
- Aggregates statistics by variant
- Calculates conversion and engagement metrics

All analytics are segmented by experiment variant.

---

## Admin Service (Port 3001)

- Manages feature flags
- Controls experiment configuration
- Displays analytics dashboard

Experiment control is centralized and does not require redeployment.

---

# Service Design Principles

Each service follows strict layering:

Routes → Controllers → Services → Repositories → Utilities

- Business logic is isolated from transport logic.
- Persistence logic is abstracted from controllers.
- Inter-service communication is centralized.
- No shared in-memory state exists across services.

This separation ensures maintainability, clarity, and scalability.

---

# A/B Experiment Design

The experiment tests:

**Vertical stacked hero vs horizontal split hero layout**

Hypothesis:  
A horizontally split hero improves conversion by increasing scan efficiency and CTA visibility.

Visitors are deterministically assigned to one variant and consistently see that version across sessions.

---

# Metrics & Conversion Strategy

Tracked metrics include:

- Unique visitors (device-based)
- Conversions
- Conversion rate per variant
- Top vs bottom CTA engagement
- Testimonial modal interactions
- Carousel navigation usage
- Unique emails collected per variant

## Conversion Logic

- One device = one visitor.
- One conversion per device contributes to conversion rate.
- Email volume is tracked separately from conversion rate.

All metrics are segmented by variant to compare behavioral differences between A and B.

---

# Feature Flags

Feature flags enable controlled experimentation:

- Enable/disable A/B experiment
- Toggle feature sections
- Adjust testimonial order

Flags are managed via the Admin Service and applied immediately without redeployment.

---

# Why This Is Production-Ready

This system reflects production-level engineering principles:

### Clear Service Boundaries  
Each service has a single responsibility and owns its state.

### Deterministic Experimentation  
Stable hashing ensures consistent variant exposure.

### Persistent State  
Assignments and events are stored persistently and survive restarts.

### Defensive Input Validation  
All external inputs are validated using `zod`.

### Controlled Failure Handling  
Inter-service calls use timeouts and retries.  
`Promise.allSettled` ensures a failing dependency does not cause a landing page crash.

### Security Measures  
- `helmet` for secure HTTP headers  
- CORS restrictions  
- Rate limiting on metrics ingestion  

### Reproducible Deployment  
Docker Compose provides consistent startup and orchestration.

### Accurate Analytics  
Conversion logic prevents inflated rates and separates unique conversion from total lead volume.

The architecture prioritizes reliability, determinism, and maintainability.

---

# Development Workflow

1. Defined the SaaS concept and experiment hypothesis.
2. Generated a structured SaaS-style UI using Google Stitch from detailed prompts.
3. Used Claude Code to implement a four-service architecture with strict separation of concerns.
4. Audited generated code for deterministic logic, validation correctness, and service boundary integrity.

Product definition → UI design → architecture → implementation → validation.

---

# Running the System

## Requirements

- Docker 24+
- Docker Compose 2+

## Start

```bash
docker compose up --build
```

## Access

- Landing Page: http://localhost:3000  
- Admin Dashboard: http://localhost:3001  
- A/B Service Health: http://localhost:3002/health  
- Metrics Service Health: http://localhost:3003/health  

## Stop

```bash
docker compose down
```

Reset data:

```bash
docker compose down -v
```

---

# Additional Enhancements With More Time

With additional development time, the system could be extended with:

- Postgres-backed persistence for horizontal scaling
- Admin authentication and role-based access control
- Centralized logging aggregation
- Cross-service request correlation IDs
- Integration testing across services
- CI-based automated validation
- Hardened inter-service authentication

The current architecture supports these enhancements without structural changes.
