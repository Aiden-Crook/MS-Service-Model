# API Documentation

## Base URL
```
http://localhost:3001/api
```

## Authentication

All admin endpoints require authentication. Include the JWT token in the Authorization header:
```
Authorization: Bearer <your-jwt-token>
```

## Content Endpoints

### GET /content
Get all published content
```json
{
  "success": true,
  "data": [
    {
      "id": "string",
      "title": "string",
      "slug": "string",
      "content": "string",
      "excerpt": "string",
      "published": true,
      "section": "hero|about|services",
      "order": 0,
      "images": [...]
    }
  ],
  "count": 10
}
```

### GET /content/section/:section
Get content by section (hero, about, services, etc.)
```json
{
  "success": true,
  "data": [...],
  "count": 3
}
```

### GET /content/:id
Get specific content by ID
```json
{
  "success": true,
  "data": {
    "id": "string",
    "title": "string",
    ...
  }
}
```

### POST /content
Create new content
```json
// Request
{
  "title": "New Section",
  "slug": "new-section",
  "content": "Content here...",
  "section": "about",
  "order": 1
}

// Response
{
  "success": true,
  "data": { /* created content */ },
  "message": "Content created successfully"
}
```

### PUT /content/:id
Update existing content
```json
// Request
{
  "title": "Updated Title",
  "content": "Updated content..."
}

// Response
{
  "success": true,
  "data": { /* updated content */ },
  "message": "Content updated successfully"
}
```

### DELETE /content/:id
Delete content
```json
{
  "success": true,
  "message": "Content deleted successfully"
}
```

## Image Endpoints

### GET /images
Get all images
```json
{
  "success": true,
  "data": [
    {
      "id": "string",
      "filename": "image.jpg",
      "url": "/uploads/image.jpg",
      "alt": "Alt text",
      "width": 1920,
      "height": 1080,
      "size": 245760,
      "mimeType": "image/jpeg"
    }
  ],
  "count": 15
}
```

### GET /images/:id
Get specific image by ID
```json
{
  "success": true,
  "data": { /* image object */ }
}
```

### POST /images/upload
Upload new image (multipart/form-data)
```json
// Response
{
  "success": true,
  "data": { /* uploaded image object */ },
  "message": "Image uploaded successfully"
}
```

### DELETE /images/:id
Delete image
```json
{
  "success": true,
  "message": "Image deleted successfully"
}
```

## Authentication Endpoints

### POST /auth/register
Register a new user
```json
// Request
{
  "email": "admin@example.com",
  "password": "securepassword",
  "name": "Admin User"
}

// Response
{
  "success": true,
  "data": {
    "user": {
      "id": "string",
      "email": "admin@example.com",
      "name": "Admin User",
      "role": "user",
      "isActive": true,
      "createdAt": "2024-01-01T00:00:00.000Z",
      "updatedAt": "2024-01-01T00:00:00.000Z"
    },
    "token": "jwt-token-here"
  },
  "message": "User registered successfully"
}
```

### POST /auth/login
Login user
```json
// Request
{
  "email": "admin@example.com",
  "password": "securepassword"
}

// Response
{
  "success": true,
  "data": {
    "user": { /* user object */ },
    "token": "jwt-token-here"
  },
  "message": "Login successful"
}
```

### GET /auth/profile
Get current user profile (requires auth)
```json
{
  "success": true,
  "data": {
    "id": "string",
    "email": "admin@example.com",
    "name": "Admin User",
    "role": "user",
    "isActive": true,
    "createdAt": "2024-01-01T00:00:00.000Z",
    "updatedAt": "2024-01-01T00:00:00.000Z"
  }
}
```

### PUT /auth/profile
Update user profile (requires auth)
```json
// Request
{
  "name": "Updated Name",
  "email": "newemail@example.com"
}

// Response
{
  "success": true,
  "data": { /* updated user object */ },
  "message": "Profile updated successfully"
}
```

## Health Check

### GET /health
Check API health
```json
{
  "status": "ok",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

## Error Response Format
```json
{
  "success": false,
  "error": "Error message",
  "stack": "..." // only in development
}
```

## Form Builder API

### Form Architecture
The form builder uses a nested structure for organizing forms:
```
Page → Section → Column → Field
```

### Data Models

#### FormSchema
```json
{
  "id": "string",
  "name": "string",
  "description": "string",
  "version": "1.0.0",
  "pages": [FormPage],
  "variables": [FormVariable],
  "workflows": [FormWorkflow],
  "settings": FormSettings,
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T00:00:00.000Z"
}
```

#### FormPage
```json
{
  "id": "string",
  "name": "string",
  "title": "string",
  "description": "string",
  "order": 0,
  "sections": [FormSection],
  "navigation": PageNavigation,
  "conditions": [FormCondition]
}
```

#### FormSection
```json
{
  "id": "string",
  "name": "string",
  "title": "string",
  "description": "string",
  "order": 0,
  "columns": [FormColumn],
  "layout": SectionLayout,
  "repeatable": RepeatableConfig,
  "showTitle": true
}
```

#### FormColumn
```json
{
  "id": "string",
  "title": "string",
  "helpText": "string",
  "width": "1fr",
  "widthPixels": 300,
  "fields": [FormField],
  "order": 0
}
```

#### FormField
```json
{
  "id": "string",
  "name": "string",
  "label": "string",
  "type": "text|email|select|etc",
  "dataType": "text|email|number|etc",
  "required": true,
  "order": 0,
  "properties": {},
  "validation": {},
  "conditions": []
}
```

### Form Endpoints

#### GET /forms
Get all forms for authenticated user
```json
// Response
[
  {
    "id": "string",
    "title": "Contact Form",
    "description": "Customer contact form",
    "schema": { /* complete form schema */ },
    "isPublished": false,
    "publishedAt": null,
    "createdAt": "2024-01-01T00:00:00.000Z",
    "updatedAt": "2024-01-01T00:00:00.000Z",
    "userId": "string"
  }
]
```

#### GET /forms/:id
Get specific form by ID
```json
// Response
{
  "id": "string",
  "title": "Contact Form",
  "description": "Customer contact form",
  "schema": { /* complete form schema */ },
  "isPublished": false,
  "publishedAt": null,
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T00:00:00.000Z",
  "userId": "string"
}
```

#### POST /forms
Create new form (requires authentication)
```json
// Request
{
  "title": "Contact Form",
  "description": "Customer contact form",
  "schema": { /* complete form schema */ }
}

// Response
{
  "id": "string",
  "title": "Contact Form",
  "description": "Customer contact form",
  "schema": { /* complete form schema */ },
  "isPublished": false,
  "publishedAt": null,
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T00:00:00.000Z",
  "userId": "string"
}
```

#### PUT /forms/:id
Update form (requires authentication and ownership)
```json
// Request
{
  "title": "Updated Contact Form",
  "description": "Updated description",
  "schema": { /* updated form schema */ },
  "isPublished": true
}

// Response
{
  "id": "string",
  "title": "Updated Contact Form",
  "description": "Updated description",
  "schema": { /* updated form schema */ },
  "isPublished": true,
  "publishedAt": "2024-01-01T00:00:00.000Z",
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T00:00:00.000Z",
  "userId": "string"
}
```

#### DELETE /forms/:id
Delete form (requires authentication and ownership)
```json
// Response
204 No Content
```

### Form Submission

#### POST /forms/:id/submit
Submit form data (no authentication required for published forms)
```json
// Request
{
  "data": {
    "field1": "John Doe",
    "field2": "john@example.com",
    "field3": "This is my message..."
  }
}

// Response
{
  "id": "string",
  "formId": "string",
  "data": {
    "field1": "John Doe",
    "field2": "john@example.com",
    "field3": "This is my message..."
  },
  "submittedAt": "2024-01-01T00:00:00.000Z",
  "ipAddress": "192.168.1.1",
  "userAgent": "Mozilla/5.0..."
}
```

#### GET /forms/:id/submissions
Get form submissions (requires authentication and ownership)
```json
// Query parameters: ?limit=50&offset=0
// Response
[
  {
    "id": "string",
    "formId": "string",
    "data": { /* submitted form data */ },
    "submittedAt": "2024-01-01T00:00:00.000Z",
    "ipAddress": "192.168.1.1",
    "userAgent": "Mozilla/5.0..."
  }
]
```

#### GET /forms/:id/submissions/count
Get submission count for form (requires authentication and ownership)
```json
// Response
{
  "count": 25
}
```

### Key Features
- **Nested Structure**: Pages contain sections, sections contain columns, columns contain fields
- **Responsive Grid**: CSS Grid with auto-fit minmax(260px, 1fr) for responsive behavior
- **Smart Widths**: Support for px, %, auto, and fr units with normalization
- **Repeating Sections**: Sections can be configured to repeat with add/remove controls
- **Column-based Layout**: Fields are assigned to specific columns, ensuring stable layouts

## Status Codes
- 200: Success
- 201: Created
- 400: Bad Request
- 404: Not Found
- 500: Internal Server Error
