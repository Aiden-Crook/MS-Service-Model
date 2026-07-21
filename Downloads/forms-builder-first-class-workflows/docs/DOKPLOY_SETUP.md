# Dokploy Deployment Guide

This guide explains how to deploy the application to a Dokploy server.

## Prerequisites

- A running Dokploy server.
- The project repository pushed to a Git provider (GitHub, GitLab, etc.).
- A domain name pointing to your Dokploy server (optional but recommended).

## Deployment Steps

### 1. Create a Project
1. Log in to your Dokploy dashboard.
2. Click **"Create Project"**.
3. Name it (e.g., `forms-builder`) and click **"Create"**.

### 2. Configure Deployment (Compose)
We will use the **Docker Compose** deployment method, which allows us to orchestrate the database, backend, worker, and frontend together.

1. In your project, click **"Compose"**.
2. Click **"Create Service"** (or "Add Compose").
3. Name it (e.g., `production-stack`) and write a description.
4. Select **"Git"** as the source.

### 3. Connect Repository
1. **Repository URL**: Enter your repository URL (e.g., `https://github.com/eskemo-hub/forms-builder`).
2. **Branch**: Select the branch to deploy (e.g., `main` or `master`).
3. **Build Path**: Leave as `/` (root).
4. **Compose File Path**: Enter `docker-compose.dokploy.yml`.
   * *Note: We use this specific file because it is optimized for the Dokploy environment.*

### 4. Environment Variables
You need to set environment variables for the services. In Dokploy's Compose section, look for the **"Environment"** tab.

Add the following variables:

```bash
# Database Configuration
POSTGRES_USER=postgres
POSTGRES_PASSWORD=secure_password_here
POSTGRES_DB=professional_website

# Security
JWT_SECRET=generate_a_secure_long_random_string_here

# URLs
# This is the URL where your frontend will be accessible
FRONTEND_URL=https://forms.yourdomain.com

# Backend API URL (for the frontend to talk to)
NEXT_PUBLIC_API_URL=https://api.forms.yourdomain.com
NEXT_PUBLIC_AI_GENERATION_URL=https://api.forms.yourdomain.com/ai

# Optional
NODE_ENV=production
```

> [!IMPORTANT]
> Make sure `POSTGRES_PASSWORD` matches what you want your database password to be.

### 5. Advanced Network Configuration (Domains)
To make your services accessible from the internet (e.g., `https://forms.yourdomain.com`), you need to configure **Traefik** labels or Nginx Proxy in Dokploy.

**However**, the easiest way in Dokploy is often to deploy services individually or use the "Domains" tab if available for Compose services. 

If Dokploy's Compose support handles routing automatically, you simply need to point your domains.

**Alternative Recommended Approach (Multi-Service Application):**
If the Compose view is too limiting for domain management, creating **3 separate Application services** + **2 Database services** in Dokploy is often better:

1.  **Postgres**: Create a Database service (Postgres 15).
2.  **Redis**: Create a Database service (Redis 7).
3.  **Backend**: Create an Application service.
    -   Repo: Your repo
    -   Build Path: `/`
    -   Dockerfile Path: `./apps/backend/Dockerfile`
    -   Port: `3001`
    -   Domain: `api.forms.yourdomain.com`
4.  **Worker**: Create an Application service.
    -   Repo: Your repo
    -   Build Path: `/`
    -   Dockerfile Path: `./apps/worker/Dockerfile`
    -   Port: `3001` (Not exposed publicly)
5.  **Frontend**: Create an Application service.
    -   Repo: Your repo
    -   Build Path: `/`
    -   Dockerfile Path: `./apps/frontend/Dockerfile`
    -   Port: `3000`
    -   Domain: `forms.yourdomain.com`

*Using `docker-compose.dokploy.yml` is great for a single-click "Start", but managing domains for individual services inside a Compose stack can sometimes be tricky depending on the Dokploy version.*

### 6. Deploy
Click **"Deploy"** or **"Save & Deploy"**.

Dokploy will:
1. Clone your repository.
2. Build the Docker images for backend, worker, and frontend.
3. Start Postgres and Redis.
4. Start the application services.

## Post-Deployment
1. **Run Migrations**:
   You may need to run database migrations manually after the first deployment.
   - Shell into the **backend** container.
   - Run: `npx prisma migrate deploy`

2. **Verify Health**:
   - Check Logs in the Dokploy dashboard.
   - Visit your defined domains.
