# Lecture Register

University of Lagos online lecture scheduling and attendance. Lecturers create a class, add a Zoom link, share a student link, close attendance and export a CSV. Students can check in without an account. Attendance is self-reported.

## Development

Use Node.js 22.13 or later and run `npm ci`, then `npm run dev`. Use `npm run build` for the production build. See [the framework guide](docs/framework.md) for the underlying Vinext and Cloudflare Workers tooling.

## Configuration

- The hosted application uses Sites sign-in for lecturer identity. A standalone deployment needs a trusted authentication gateway that strips client-supplied identity headers before setting them. Never trust identity headers directly from the internet.
- Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `REGISTER_TOKEN` in the server environment. Keep the token out of client code and source control.
- For a **fresh** database, apply the SQL migration in `supabase/migrations` once. Generate a random 32-byte token encoded as hex for the server. Using a trusted database connection, insert the lowercase SHA-256 hex digest of the UTF-8 token string into `lecture_register.gateway` with `singleton = true`. The live database is already configured.
- The server uses the Supabase RPC `register_api`. Check `GET /api` for a ready response. The older D1 schema is retained for reference. No class or attendance data is included.
- Configure your own Sites project ID in `.openai/hosting.json` before publishing a separate copy. Pushing changes here does not automatically redeploy the live site.
