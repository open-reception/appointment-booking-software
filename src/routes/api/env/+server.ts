import dotenv from "dotenv";
import dotenvExpand from "dotenv-expand";

const cfg = dotenv.config();
dotenvExpand.expand(cfg);

export async function GET() {
  let envOkay = true;
  if (process.env.NODE_ENV !== "production" && process.env.NODE_ENV !== "development")
    envOkay = false;
  if (!process.env.DATABASE_URL?.startsWith("postgres:")) envOkay = false;

  return Response.json({
    envOkay,
  });
}
