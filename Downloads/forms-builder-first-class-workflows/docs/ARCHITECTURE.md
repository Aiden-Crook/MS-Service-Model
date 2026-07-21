# Architecture Map

This document provides a high-level overview of the project's architecture, directory structure, and key components to help developers navigate the codebase efficiently.

## **Project Overview**

The project is structured as a monorepo containing a full-stack application built with modern technologies.

- **Frontend**: Next.js (App Router) with Tailwind CSS and TypeScript.
- **Backend**: Express.js with Prisma ORM, PostgreSQL, and Redis.
- **Testing**: Playwright for E2E testing.
- **Infrastructure**: Dockerized services, GitHub Actions for CI/CD.

---

## **Directory Structure**

### **Root Directory**
| Path | Description |
| :--- | :--- |
| [apps/backend/](file:///Users/acro/Downloads/test-grok%20-%20Copy/apps/backend) | Express.js backend application. |
| [apps/frontend/](file:///Users/acro/Downloads/test-grok%20-%20Copy/apps/frontend) | Next.js frontend application. |
| [apps/e2e/](file:///Users/acro/Downloads/test-grok%20-%20Copy/apps/e2e) | Playwright end-to-end tests. |
| [.github/workflows/](file:///Users/acro/Downloads/test-grok%20-%20Copy/.github/workflows) | CI/CD pipeline definitions. |

---

## **Frontend Architecture (`apps/frontend`)**

The frontend is a Next.js application using the App Router.

### **Core Directories**
- [src/app/](file:///Users/acro/Downloads/test-grok%20-%20Copy/apps/frontend/src/app): Application pages and routing.
    - `admin/`: Administrative interfaces (forms, users, logs).
    - `user/`: End-user dashboards and settings.
    - `form-builder/`: The core interactive form building experience.
    - `auth/`: Authentication flows (Login, SSO, Password Reset).
- [src/components/](file:///Users/acro/Downloads/test-grok%20-%20Copy/apps/frontend/src/components): Reusable UI components.
    - `admin/`: Components specific to administrative tasks.
    - `form-builder/`: Specialized components for the form builder (fields, properties, workflow canvas).
- [src/hooks/](file:///Users/acro/Downloads/test-grok%20-%20Copy/apps/frontend/src/hooks): Custom React hooks for shared logic.
- [src/lib/](file:///Users/acro/Downloads/test-grok%20-%20Copy/apps/frontend/src/lib): Core utilities, API clients, and shared configurations.
    - `form-kernel.ts`: The core engine for form rendering and state management.
    - `smartiq-converter.ts`: Migration utility for importing external form definitions.
    - `collaborative-context.tsx`: Context provider for real-time multi-user editing (Yjs-based).
    - `ai-models.ts`: Integration with AI models for form generation assistance.

### **Key Components**
- **Form Builder**: Located in `components/form-builder/`, this is the most complex part of the frontend, handling drag-and-drop form creation and workflow design.
- **Form Kernel**: The stateful engine that powers form interactivity, validation, and submission logic.
- **Admin Dashboard**: Found in `app/admin/`, providing management tools for the entire platform.

---

## **Backend Architecture (`apps/backend`)**

The backend is an Express.js application designed with a clear separation of concerns and enterprise-grade resilience.

### **Core Directories**
- [src/controllers/](file:///Users/acro/Downloads/test-grok%20-%20Copy/apps/backend/src/controllers): Handles incoming HTTP requests and maps them to service methods.
- [src/services/](file:///Users/acro/Downloads/test-grok%20-%20Copy/apps/backend/src/services): Contains the core business logic.
- [src/repositories/](file:///Users/acro/Downloads/test-grok%20-%20Copy/apps/backend/src/repositories): Data access layer interacting with Prisma.
- [src/routes/](file:///Users/acro/Downloads/test-grok%20-%20Copy/apps/backend/src/routes): Defines API endpoints and connects them to controllers.
- [src/middleware/](file:///Users/acro/Downloads/test-grok%20-%20Copy/apps/backend/src/middleware): Cross-cutting concerns like authentication, error handling, and multi-tenancy.
- [src/lib/](file:///Users/acro/Downloads/test-grok%20-%20Copy/apps/backend/src/lib): Specialized modules and infrastructure helpers.
    - `docgen/`: A sophisticated engine for creating PDFs and DOCX files from templates.
    - `plugin-system.ts`: Extensibility framework for adding custom functionality.
    - `yjs-websocket-server.ts`: WebSocket server handling real-time collaboration.
    - `job-queue.ts` & `queue.ts`: Background task processing using Redis.
    - `circuit-breaker.ts` & `service-discovery.ts`: Resilience and microservice-ready patterns.
- [prisma/](file:///Users/acro/Downloads/test-grok%20-%20Copy/apps/backend/prisma): Database schema (`schema.prisma`) and migrations.

### **Key Systems**
- **Multi-tenancy**: Handled via `tenant.middleware.ts` to ensure strict data isolation between organizations.
- **Workflow Engine**: A state-machine-based engine managed through `workflow.service.ts` for orchestrating complex business processes.
- **Document Generation**: High-performance engine in `lib/docgen/` capable of handling complex layouts, charts, and tables.
- **Real-time Collaboration**: Powered by Yjs and WebSockets, allowing multiple users to edit forms simultaneously.

---

## **Data Flow**

1.  **Frontend** sends a request via an API client (in `lib/`).
2.  **Backend Routes** receive the request and pass it through **Middleware** (Auth, Tenant).
3.  **Controller** receives the request, validates input, and calls the appropriate **Service**.
4.  **Service** executes business logic, potentially calling other services or **Repositories**.
5.  **Repository** interacts with the database via **Prisma**.
6.  **Response** flows back through the layers to the Frontend.

---

## **Tech Stack Summary**

- **Language**: TypeScript (Strict mode)
- **Frontend**: Next.js, Tailwind CSS, Zod (validation)
- **Backend**: Express, Prisma, PostgreSQL, Redis (caching/queues)
- **Auth**: JWT-based with SSO support
- **Testing**: Playwright (E2E)
