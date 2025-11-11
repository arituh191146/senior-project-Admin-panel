# Welcome to your Lovable project

## Project info

**URL**: https://lovable.dev/projects/a7912ee7-8e62-4129-ab6b-bd7ed2093ca5

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/a7912ee7-8e62-4129-ab6b-bd7ed2093ca5) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## How can I deploy this project?

Simply open [Lovable](https://lovable.dev/projects/a7912ee7-8e62-4129-ab6b-bd7ed2093ca5) and click on Share -> Publish.

## Can I connect a custom domain to my Lovable project?

Yes, you can!

To connect a domain, navigate to Project > Settings > Domains and click Connect Domain.

Read more here: [Setting up a custom domain](https://docs.lovable.dev/features/custom-domain#custom-domain)

## Setup Guide (from zero to running)

This project contains a React frontend (Vite) and a Node.js/Express backend with Prisma connected to MySQL. There are two Prisma schemas/databases:

- Main DB: users, riders, drivers, trips, payments, reports (backend/prisma/schema.prisma)
- Admin DB: admins (backend/prisma-admin/schema.prisma)

### 1) Prerequisites

- Node.js 18+ and npm
- MySQL 8+ (or compatible MariaDB)
- Git
- Optional: cloudflared for public tunnel access

### 2) Clone and install dependencies

```powershell
git clone <your-repo-url>
cd <your-project-folder>

# Frontend deps (root)
npm install

# Backend deps
cd backend
npm install
```

### 3) Create environment files

Create backend/.env with the following variables:

```env
# Backend server
PORT=4000
JWT_SECRET=change_this_to_a_strong_secret

# Main database (adjust credentials/host as needed)
DATABASE_URL="mysql://root:password@localhost:3306/overseer_main"

# Admin database (separate DB for Admin model)
ADMIN_DATABASE_URL="mysql://root:password@localhost:3306/overseer_admin"
```

Notes:

- Ensure both databases (overseer_main, overseer_admin) exist in MySQL, or use your own names.
- Use proper credentials for your MySQL installation.

### 4) Generate Prisma clients and run migrations (two schemas)

From the backend folder:

```powershell
# Generate clients
npx prisma generate --schema ./prisma/schema.prisma
npx prisma generate --schema ./prisma-admin/schema.prisma

# Apply migrations (create tables)
npx prisma migrate dev --schema ./prisma/schema.prisma --name init
npx prisma migrate dev --schema ./prisma-admin/schema.prisma --name init_admin

# Optional: open Prisma Studio
npx prisma studio --schema ./prisma/schema.prisma
npx prisma studio --schema ./prisma-admin/schema.prisma
```

### 5) Create an admin account (one-time)

Use Prisma Studio for the admin DB or call the API:

```http
POST http://localhost:4000/admins
Content-Type: application/json

{
  "email": "admin@example.com",
  "name": "Admin",
  "phone": "0800000000",
  "password": "your-strong-password"
}
```

Then login to get a JWT token:

```http
POST http://localhost:4000/auth/login
Content-Type: application/json

{ "email": "admin@example.com", "password": "your-strong-password" }
```

### 6) Run the backend (dev)

From the backend folder:

```powershell
npm run dev
# Server: http://localhost:4000
# Health check: http://localhost:4000/health
```

### 7) Run the frontend (dev)

From the project root:

```powershell
npm run dev
# Vite dev server (default): http://localhost:5173
```

### 8) Expose backend publicly (optional, Cloudflare Tunnel)

Install cloudflared and run:

```powershell
cloudflared tunnel --url http://localhost:4000
# Copy the generated https URL for external access
```

### 9) Production builds

- Backend:
  ```powershell
  cd backend
  npm run build
  npm start
  # Runs dist/index.js on PORT (default 4000)
  ```

- Frontend:
  ```powershell
  npm run build
  npm run preview  # or deploy the dist/ folder to your host
  ```

### 10) Useful API endpoints (backend)

- /auth/login (POST) — admin login
- /auth/me (GET/PATCH), /auth/me/password (PATCH) — admin profile
- /admins (CRUD)
- /users, /riders, /drivers (CRUD), /drivers/:id/verify, /drivers/:id/location
- /trips (CRUD), /payments (CRUD)
- /reports (build/list/get/export)
- /metrics (dashboard metrics)

Note: Account creation is blocked when both email and phone already exist together in any account type (admin/user/rider/driver).

### 11) Git workflow (quick)

```powershell
git add -A
git commit -m "feat: your message"
git push origin main
```

### 12) Troubleshooting

- Prisma Studio not opening the right schema:
  - Use: `npx prisma studio --schema ./prisma-admin/schema.prisma`
- 502 on Cloudflare Tunnel:
  - Ensure backend is running on the local port (default 4000) before starting the tunnel
- Cannot GET /:
  - Root route `/` is available; also check `/health`
- DB connection errors:
  - Verify DATABASE_URL/ADMIN_DATABASE_URL, credentials, and that databases exist
