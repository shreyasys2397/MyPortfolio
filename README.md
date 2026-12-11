# Shreyas Y S Portfolio

A responsive single-page portfolio built with **HTML, CSS, JavaScript and AngularJS 1.8**. Supabase is used only as the backend service for authentication, database and private certificate storage.

## Files
- `index.html` – page structure and AngularJS views
- `styles.css` – responsive white/royal-blue styling
- `app.js` – AngularJS behavior and Supabase integration
- `config.js` – public Supabase project configuration
- `assets/profile.jpg` – add your professional portrait here

## Before running
1. Open `config.js`.
2. Replace `PASTE_YOUR_SUPABASE_PUBLISHABLE_KEY_HERE` with your Supabase **publishable key**. Never use a `service_role` or secret key in frontend code.
3. Copy your professional portrait into `assets/` and name it `profile.jpg`.
4. Open with a local static server (for example VS Code Live Server). Do not rely on opening `index.html` directly for authentication.

## Supabase assumptions
The project expects:
- Table `public.certificates` with columns `id`, `title`, `issuer`, `category`, `issue_date`, `description`, `file_path`, `file_type`, `is_published`, `created_at`.
- Private Storage bucket named `certificates`.
- RLS policies configured for the admin UID `2aa0b552-0b15-4d5d-bf1d-d6b2106c0b7d`.
- Email/password authentication enabled.
- Auth URL allow-list includes the GitHub Pages URL.

The browser uses the Supabase publishable key. RLS is the security boundary. Do not add secret keys.

## Admin
Use the small **Admin** link at the bottom-right. Sign in with the existing Supabase email/password account whose UID is configured in `config.js`. Only that UID is permitted by the UI and database policies.

## Certificates
Visitors see published records. The storage bucket stays private; the app requests short-lived signed URLs for published certificate files. Admins can add, edit, publish/unpublish and delete certificate records.

Note: if an edit replaces an existing file, the current starter implementation leaves the old file in storage. Remove old files manually or extend the update routine to clean them up after a successful database update.

## Contact form
The contact form currently opens the visitor's email app using `mailto:`. It does not send mail in the background. To receive messages without requiring the visitor's email app, connect a trusted form/email service or a server-side function.

## Deployment
Upload the project files to your GitHub repository and enable GitHub Pages from the intended branch/root. Add the final deployed URL to Supabase Authentication → URL Configuration. Test the public site and admin permissions after deployment.

## Important
- This starter uses AngularJS 1.8, which is end-of-life. It is included because it was specifically requested.
- Do not publish private files through a public Storage bucket.
- The two project repository URLs are intentionally not invented. Add the correct links when ready.
