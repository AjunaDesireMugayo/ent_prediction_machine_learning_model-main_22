# LegalHub

LegalHub is a full-stack public legal information portal built to demonstrate practical software development skills: authentication, role-based authorization, file uploads, searchable content, dashboard reporting, and protected document previews.

## Highlights

- Session-based user and administrator authentication
- Password hashing and role enforcement
- CRUD publishing workflow for legal documents
- Image and PDF validation with 10 MB upload limits
- Searchable public library and category navigation
- Protected PDF preview with expiring one-time tokens
- Administrator inbox for member support messages
- Publishing dashboard with category, document type, and activity metrics
- Responsive interface for desktop and mobile

## Technology

- PHP 8 and PDO
- MySQL / MariaDB
- HTML5, CSS3, and vanilla JavaScript
- pdf.js for in-browser document rendering
- Apache / XAMPP

## Run locally

1. Start Apache and MySQL in XAMPP.
2. Import `database.sql` into MySQL.
3. Open `http://localhost/law/front-end/index.html`.
4. Register a normal user account or use an administrator account created in the application.

The default database settings in `api/config.php` use local MySQL with the `root` account and no password. Update them for a production environment.

## Main areas

- Public library: `front-end/index.html`
- Member access: `front-end/user-login.html`
- Publishing workspace: `front-end/admin.html`
- Publishing analytics: `front-end/dashboard.html`
- JSON APIs: `api/`
- Database schema and seed data: `database.sql`

## Security considerations

Do not use this repository's local credentials or configuration in production. Add environment-based secrets, HTTPS, stronger password policies, CSRF protection, rate limiting, and server-side security headers before deploying it publicly.
