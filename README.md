# timber-trace-admin

## EVANYA production and staging release scope

SMS is parked for both environments. Officer management, task assignment, and the survey map preview are available independently of SMS. The release contains no SMS dispatch client, provider integration, delivery simulation, or frontend SMS routes.

The original SMS work is recoverable from Git commit `01d9fa510c5f6c99e4fd38d306c7f0e124ad8f81` in `src/lib/api/sms.ts`, `src/routes/_app.users.tsx`, and `src/server.ts`. Use that commit as a reference for separately authorized development. Its SMS handlers lacked authorization and must stay disabled in released builds.
