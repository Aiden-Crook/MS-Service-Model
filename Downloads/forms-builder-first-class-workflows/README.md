# Professional Website

A beautiful, professional website built with Next.js (frontend) and Node.js/Express (backend) with TypeScript, Tailwind CSS, and Prisma.

## Features

- 🎨 **Beautiful Design**: Modern, responsive design with professional styling
- 📱 **Mobile-First**: Optimized for all screen sizes
- 🖼️ **Image Gallery**: Showcase your work with an interactive gallery
- 📝 **Content Management**: Dynamic content sections (Hero, About, Services)
- 📧 **Contact Form**: Functional contact form with validation
- 🔐 **Authentication**: Secure admin panel for content management
- 👤 **User Management**: Registration, login, and profile management
- ⚡ **Fast Performance**: Optimized images and smooth animations
- 🔧 **Type-Safe**: Full TypeScript implementation
- 🗄️ **Database Ready**: Prisma ORM with PostgreSQL

## Tech Stack

### Frontend
- Next.js 14 with App Router
- TypeScript
- Tailwind CSS
- Framer Motion (animations)
- Axios (API calls)
- Lucide React (icons)

### Backend
- Node.js with Express
- TypeScript
- Prisma ORM
- PostgreSQL
- Multer (file uploads)
- Sharp (image processing)
- Zod (validation ready)

## Getting Started

### Prerequisites
- Node.js 18+
- PostgreSQL database
- npm or yarn

### Installation

1. **Clone and setup:**
   ```bash
   git clone <repository>
   cd professional-website
   ```

2. **Backend Setup:**
   ```bash
   cd apps/backend
   npm install
   cp .env.example .env  # Configure your database URL
   npx prisma generate
   npx prisma db push    # Create database tables
   npm run dev
   ```

3. **Frontend Setup:**
   ```bash
   cd apps/frontend
   npm install
   npm run dev
   ```

4. **Setup Authentication:**
   - Visit http://localhost:3000/register to create your first admin account
   - Or use the API directly:
   ```bash
   curl -X POST http://localhost:3001/api/auth/register \
     -H "Content-Type: application/json" \
     -d '{
       "email": "admin@example.com",
       "password": "securepassword123",
       "name": "Admin User"
     }'
   ```

5. **Open your browser:**
   - Frontend: http://localhost:3000
   - Admin Panel: http://localhost:3000/admin (after logging in)
   - Backend API: http://localhost:3001/api

### Environment Variables

Create `.env` file in `apps/backend/`:

```env
DATABASE_URL="postgresql://username:password@localhost:5432/professional_website"
PORT=3001
NODE_ENV=development
FRONTEND_URL=http://localhost:3000
JWT_SECRET=your-super-secret-jwt-key-here
```

## Project Structure

```
├── apps/
│   ├── backend/          # Express.js API server
│   │   ├── prisma/       # Database schema and migrations
│   │   ├── src/
│   │   │   ├── controllers/  # Route handlers
│   │   │   ├── services/     # Business logic
│   │   │   ├── repositories/ # Data access layer
│   │   │   ├── routes/       # API routes
│   │   │   ├── middleware/   # Express middleware
│   │   │   └── utils/        # Utility functions
│   │   └── package.json
│   └── frontend/         # Next.js application
│       ├── src/
│       │   ├── app/          # Next.js app router
│       │   ├── components/   # React components
│       │   │   └── sections/ # Page sections
│       │   ├── lib/          # Utility libraries
│       │   └── types/        # TypeScript types
│       └── package.json
├── project/
│   ├── docs/            # Documentation
│   └── tasks/           # Task management
└── README.md
```

## Authentication

The application includes a complete authentication system:

- **User Registration**: Create admin accounts
- **JWT Authentication**: Secure token-based auth
- **Protected Routes**: Admin endpoints require authentication
- **Profile Management**: Update user information
- **Role-Based Access**: Admin-only content management

## Content & Image Management

### How Content Sections Work
The website displays content in organized sections (Hero, About, Services, Contact):

1. **Content Creation**: Use `/admin/content` to create content for each section
2. **Section Assignment**: Each content item belongs to a specific section
3. **Ordering**: Control display order with the "Order" field
4. **Publishing**: Toggle visibility with the "Published" checkbox

### Complete Image Integration System
Images are fully integrated with content sections:

1. **Upload Images**: Use `/admin/images` to upload image files with drag-and-drop
2. **Attach to Content**: In `/admin/content`, click "Add Images" to attach uploaded images
3. **Visual Selection**: Modal shows all uploaded images with attach/detach buttons
4. **Automatic Display**: Content sections automatically show associated images
5. **Gallery**: All images appear in the public gallery section

### Content-Image Relationships
```
Database Structure:
Content (id, title, section, content, ...) ←→ ContentImage (contentId, imageId, order) ←→ Image (id, url, alt, ...)

Admin Flow:
1. Upload images in /admin/images
2. Create content in /admin/content
3. Click "Add Images" → Select from uploaded images → Save

Frontend Display:
- Hero: Background image + overlay text
- About: Content text + associated image(s)
- Services: Service cards with icons/images
- Gallery: All uploaded images in grid layout
```

## Testing the Image Association System

### Step-by-Step Test
1. **Login** to admin panel
2. **Upload Images**:
   - Go to `/admin/images`
   - Drag & drop or select 2-3 images
   - Verify they appear in the grid

3. **Create Content with Images**:
   - Go to `/admin/content`
   - Click "Add Content"
   - Fill: Title "Hero Section", Section "hero", Content "Welcome text"
   - Click "Add Images" → Select an image → Attach
   - Save content

4. **View on Homepage**:
   - Go to `/` (public site)
   - Hero section should show your content + attached background image

5. **Test Other Sections**:
   - Create "About Us" content in "about" section with attached image
   - Create services with attached icons/images
   - All sections display associated images automatically

### API Testing
```bash
# Attach image to content
curl -X POST http://localhost:3001/api/content/{contentId}/images \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"imageId": "image-uuid", "order": 1}'

# View content with images
curl http://localhost:3001/api/content/section/hero
```

### Admin Features
- Dashboard with content statistics
- Secure content management (CRUD operations)
- Image upload and gallery management
- Profile settings and account management

## API Endpoints

See [API Documentation](./project/docs/api-spec.md) for detailed endpoint information.

## Development

### Available Scripts

**Backend:**
- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run db:migrate` - Run database migrations
- `npm run db:studio` - Open Prisma Studio

**Frontend:**
- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint

### Adding Content

The website supports dynamic content management. You can:

1. **Add content via API:**
   ```bash
   curl -X POST http://localhost:3001/api/content \
     -H "Content-Type: application/json" \
     -d '{
       "title": "New Service",
       "slug": "new-service",
       "content": "Service description...",
       "section": "services",
       "order": 1
     }'
   ```

2. **Upload images:**
   ```bash
   curl -X POST http://localhost:3001/api/images/upload \
     -F "image=@your-image.jpg"
   ```

## Deployment

### Backend Deployment
1. Set production environment variables
2. Run `npm run build`
3. Run `npm start`

### Frontend Deployment
1. Run `npm run build`
2. Deploy the `.next` folder to Vercel, Netlify, or any static hosting

## Contributing

1. Follow the existing code style
2. Add tests for new features
3. Update documentation
4. Create pull requests with clear descriptions

## License

MIT License - see LICENSE file for details.
