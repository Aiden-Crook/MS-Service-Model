# Architecture Overview

## 1. Core Technologies
- **Frontend:** React with TypeScript, Tailwind CSS for styling
- **Backend:** Node.js with Express, RESTful API
- **Database:** PostgreSQL with Prisma ORM
- **Authentication:** JWT tokens
- **Hosting:** Vercel for frontend, Railway/Heroku for backend

## 2. Services
*A list of microservices or major modules and their responsibilities.*
- **ContentService:** Handles CRUD operations for website content (pages, sections, text)
- **ImageService:** Manages image uploads, processing, optimization, and storage
- **UserService:** Handles user registration, auth, profile (prepared for future admin functionality).
- **ApiService:** Main gateway for frontend requests with error handling and validation.
- **FormBuilderService:** Manages form schemas with nested structure (Pages → Sections → Columns → Fields)

## 3. Database Schema
*High-level overview of major data models and relationships.*

### Core Models:
- **Users table**: id, email, name, role, createdAt, updatedAt
- **Content table**: id, title, slug, content, excerpt, published, publishedAt, section, order, createdAt, updatedAt
- **Images table**: id, filename, originalName, url, alt, width, height, size, mimeType, uploadedAt
- **ContentImages table**: id, contentId, imageId, order (junction table for many-to-many relationship)

### Relationships:
- Content ↔ ContentImages ↔ Images (many-to-many)
- Users can manage all content (future admin functionality)

## 4. Design Patterns
*Key patterns used (e.g., Repository, Singleton, CI/CD setup).*
- Component-based architecture with React
- RESTful API design
- Repository pattern for data access
- Error handling with try-catch blocks
- Responsive design with mobile-first approach

## 5. Form Builder Architecture

### Nested Structure
The form builder follows a robust nested architecture:

```
Page
└── Section (Container/UI Block)
    ├── Section Columns (1..N)
    │   └── Fields (Questions)
    └── (optional) nested sections / repeating sections / tabs
```

### Key Components

#### Section
- **Purpose**: Highest-level layout element, acts as a container block
- **Features**:
  - Own title and visibility conditions
  - Styling/layout rules
  - Repeating controls (add/remove rows)
  - Logical field grouping

#### Column
- **Purpose**: Child container inside sections for responsive layout
- **Features**:
  - CSS Grid-based responsive behavior
  - Auto-fit with minimum pixel width (260px default)
  - Smart width normalization (px, %, auto, 1fr)
  - No overlapping or absolute positioning

#### Field
- **Purpose**: Individual form elements (inputs, selects, etc.)
- **Features**:
  - Assigned to specific columns
  - Consistent UI schema (label, help text, validation)
  - Never breaks out of column container

### Responsive Grid System
- **Desktop**: `grid-template-columns: repeat(auto-fit, minmax(260px, 1fr))`
- **Tablet**: Auto-collapses to fewer columns
- **Mobile**: Single column stacked layout
- **Smart wrapping**: Forces minimum width, wraps when columns get too small

### Benefits
- **Unbreakable layout**: Sections/columns never overlap
- **Predictable behavior**: Fields stay within their containers
- **Mobile-friendly**: Auto-wrapping ensures responsiveness
- **Stable structure**: No free-form dragging on the page
