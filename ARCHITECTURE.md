# Project Architecture & Tech Stack: Hermosa-Tourism-System

> **Notice for Coding Agents:** This file is the authoritative architectural blueprint for this codebase. Before proposing, adding, or modifying features, adhere to the technologies, patterns, and boundaries declared below.

---

## 1. Core Technology Stack

| Layer | Technology | Details |
|---|---|---|
| **Web Frontend** | React 18 + Vite 6 | React JSX, Tailwind CSS 4, Leaflet/React-Leaflet |
| **Mobile Frontend** | Expo / React Native 19 | Expo 57, React Navigation 7, AsyncStorage, Mapbox RN Maps, location APIs |
| **Backend** | Laravel 11 | PHP 8.2+, Sanctum, versioned REST API under `/api/v1` |
| **Database & ORM** | SQLite default + Laravel migrations | Eloquent ORM, seeders, Laravel test database |
| **AI Integration** | Google Gemini | Optional `GEMINI_API_KEY`; deterministic grounded fallback |
| **Dev Tooling** | Composer and npm | PHPUnit/Pest, Vitest/Testing Library, Jest |

---

## 2. Architecture & Directory Boundaries
- **Project Type:** Full-stack monorepo with a Laravel API and two frontend applications.
- `backend/app/Http/Controllers/Api/V1/` contains versioned REST controllers.
- `backend/app/Models/` contains Eloquent domain models.
- `backend/database/migrations/` and `backend/database/seeders/` define and seed persistence.
- `frontend/Web/src/pages/` contains administrative and public web screens.
- `frontend/Web/src/components/` contains reusable web components.
- `frontend/Mobile/src/screens/` contains mobile screens.
- `frontend/Mobile/src/components/` and `frontend/Mobile/src/services/` contain shared mobile UI and API/network helpers.

---

## 3. Background Services & Daemons
- Laravel queues can be started through the backend Composer dev script.
- No separate WebSocket/realtime service is required by the current implementation.
- Network-dependent features use direct HTTP calls to the Laravel API.

---

## 4. Architectural Rules for Autonomous Agents
1. Keep web and mobile API clients aligned with the `/api/v1` route contract.
2. Use Eloquent models and migrations for persistent backend state.
3. Preserve the mobile offline fallback: cached `AsyncStorage` bundle, then local POI data.
4. Preserve the Gemini integration fallback to deterministic grounded recommendations.
5. Use the existing VintaGo palette and mobile safe-area conventions for frontend changes.