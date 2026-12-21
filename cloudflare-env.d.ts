declare namespace Cloudflare {
  interface Env {
    SUPABASE_URL:string;
    SUPABASE_PUBLISHABLE_KEY:string;
    REGISTER_TOKEN:string;
    DB?: D1Database;
    BUCKET?: R2Bucket;
  }
}
