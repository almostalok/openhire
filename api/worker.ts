import { connect } from "./db";
import { startJobs } from "./services";
if (!process.env.DATABASE_URL)
  throw Error(
    "Standalone worker needs shared PostgreSQL. Local PGlite uses the API worker.",
  );
connect().then(startJobs);
