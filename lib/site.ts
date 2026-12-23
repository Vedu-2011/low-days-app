/** Where the site really lives: the env var wins, then the host's own production address, then localhost for dev. */
export const SITE_URL: string = process.env.NEXT_PUBLIC_SITE_URL
  || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3050");
