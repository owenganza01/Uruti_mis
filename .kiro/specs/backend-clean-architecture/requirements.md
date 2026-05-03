# Requirements Document

## Introduction

The backend of the Uruti Hub PPMS (People & Project Management System) currently mixes database access, business logic, and HTTP request/response handling inside controller functions. Standalone maintenance scripts scattered in the project root duplicate logic already present in the application and cannot be reused or tested in isolation.

This feature refactors the backend to follow a clean architecture pattern by introducing a strict three-layer separation: controllers handle only HTTP concerns, services encapsulate all business logic, and repositories own all database access. Related code is grouped into domain modules (users, people, notifications, reports, projects, assignments, auth, admin). Standalone scripts are converted into reusable services or admin API endpoints, and duplicated logic is removed.

---

## Glossary

- **Controller**: An Express route handler responsible only for parsing HTTP requests, calling a service, and formatting HTTP responses. It MUST NOT contain SQL queries or business rules.
- **Service**: A class or module that encapsulates business logic for a domain. It MUST NOT import Express types or construct HTTP responses. It calls repositories for data access.
- **Repository**: A class or module that owns all SQL queries and database interactions for a single domain entity. It MUST NOT contain business logic.
- **Module**: A directory grouping the controller, service, repository, routes, and types for a single domain (e.g., `users`, `people`, `notifications`, `reports`, `projects`, `assignments`, `auth`, `admin`).
- **Standalone Script**: A JavaScript file in the `Backend/` root directory that connects directly to the database and performs a one-off operation (e.g., `check-*`, `fix-*`, `clear-*`, `seed-*`).
- **Admin Endpoint**: A protected HTTP route under `/api/v1/admin` accessible only to users with the `admin` role.
- **System**: The Uruti Hub backend Express application.
- **Repository_Layer**: The set of all repository modules collectively.
- **Service_Layer**: The set of all service modules collectively.
- **Controller_Layer**: The set of all controller modules collectively.
- **Role**: A string value assigned to a user that determines which routes and operations the user may access. Valid values are `admin`, `manager`, `user`, and `auditor`.
- **Audit_Log**: A tamper-evident record written to the `audit_logs` table capturing the entity type, entity ID, action, before-state, after-state, and the ID of the authenticated user who performed the action.
- **Validation_Error**: An error condition where a request field fails a format, range, or uniqueness check. The System SHALL respond with HTTP 422 for validation errors, HTTP 400 for malformed requests, and HTTP 409 for uniqueness conflicts.
- **dryRun**: A boolean request body flag (default `false`) that, when `true`, causes a maintenance operation to simulate its changes and report what would be affected without committing any database writes.
- **Pagination**: The mechanism by which a list endpoint returns a subset of results defined by `page` and `pageSize` query parameters, along with metadata (`total`, `totalPages`) describing the full result set.
- **N+1 Query**: An anti-pattern where a list of N entities is fetched with one query, then N additional queries are issued to fetch related data for each entity individually; this pattern SHALL NOT appear in the Repository_Layer.
- **Transaction**: A database operation sequence wrapped in `BEGIN`/`COMMIT`/`ROLLBACK` that ensures all writes succeed or all are rolled back atomically.
- **API_Version**: The version prefix (`/api/v1/`) prepended to all application routes, enabling non-breaking evolution of the API by introducing new prefixes (e.g., `/api/v2/`) without removing existing ones.
- **Idempotency_Key**: A client-supplied UUID header (`Idempotency-Key`) that allows a client to safely retry a request without risk of duplicate side effects; the server caches the response keyed by this value.
- **Soft_Delete**: A deletion strategy that marks a record as inactive (via a status field) rather than physically removing the row, preserving historical data and referential integrity.
- **Hard_Delete**: A deletion strategy that physically removes a row from the database; used only for records with no historical value or where retention policies require purging.
- **Liveness**: A health check that indicates whether the application process is alive and able to handle requests; corresponds to `GET /api/v1/health`.
- **Readiness**: A health check that indicates whether the application is fully initialized and ready to serve traffic (database, Redis, and pool all reachable); corresponds to `GET /api/v1/ready`.
- **DTO**: Data Transfer Object — a plain TypeScript interface or type that defines the shape of data passed between layers (controller → service → repository) without exposing implementation details.
- **Service_Contract**: A TypeScript interface that declares the public methods of a service, including input parameter types and return types, enabling mock implementations in tests and decoupling consumers from implementations.

---

## Requirements

### Requirement 1: Controller Responsibility Boundary

**User Story:** As a backend developer, I want controllers to handle only HTTP concerns, so that business logic and data access are independently testable and reusable.

#### Acceptance Criteria

1. THE Controller_Layer SHALL NOT contain SQL query strings (i.e., no `SELECT`, `INSERT`, `UPDATE`, `DELETE` literals inside controller files).
2. THE Controller_Layer SHALL NOT import the database pool or `withDbContext` directly.
3. WHEN a controller receives an HTTP request, THE Controller SHALL delegate all business logic to a corresponding Service method and return the service result as an HTTP response.
4. IF a Service throws an error, THEN THE Controller SHALL pass the error to the Express `next` function without additional transformation.
5. THE Controller_Layer SHALL remain responsible for extracting request parameters, query strings, body fields, and authenticated user identity from the `req` object before passing them to the Service.
6. WHEN a route is registered, THE Controller_Layer SHALL apply the `protect` middleware followed by the appropriate `restrictTo` middleware call before the handler function, declaring the permitted roles explicitly on every route.
7. WHEN a list endpoint is called, THE Controller SHALL extract `page`, `pageSize`, and `filter` parameters from the query string and pass them as plain objects to the Service; THE Controller SHALL NOT apply pagination logic itself.

---

### Requirement 2: Service Layer

**User Story:** As a backend developer, I want all business logic to live in a dedicated service layer, so that it can be unit-tested without an HTTP context or a live database.

#### Acceptance Criteria

1. THE Service_Layer SHALL contain all business rules, validation logic, authorization checks, and orchestration between repositories.
2. THE Service_Layer SHALL NOT import Express `Request`, `Response`, or `NextFunction` types.
3. THE Service_Layer SHALL NOT execute SQL queries directly; it SHALL call Repository methods for all data access.
4. WHEN a service method requires data from multiple repositories, THE Service SHALL call each repository method in the correct order and combine the results.
5. IF a business rule is violated (e.g., deleting the last admin, approving an already-approved assignment), THEN THE Service SHALL throw a typed `AppError` with an appropriate HTTP status code.
6. THE Service_Layer SHALL expose a consistent interface: each public method SHALL accept plain data objects (not Express request objects) and return plain data objects or throw errors.
7. WHEN a service method performs a privileged write action (create, update, delete, approve, reject, reset, convert, fix), THE Service SHALL accept a `callerRole: string` parameter alongside `performedBy: string` and verify the caller's role before executing; IF the role is insufficient, THE Service SHALL throw an `AppError` with HTTP 403. THE Service SHALL NOT re-implement role lists — it SHALL import a shared `ROLE_PERMISSIONS` constant from `Backend/src/config/permissions.ts` to check permissions, avoiding duplication with middleware.
8. THE Service_Layer SHALL accept a `performedBy: string` parameter on every method that writes data, so that audit logging works without importing Express types.
9. THE Service_Layer SHALL NOT duplicate the role lists defined in `restrictTo` middleware calls; role permission definitions SHALL live in exactly one place (`Backend/src/config/permissions.ts`) and be imported by both the middleware and the service layer.

---

### Requirement 3: Repository Layer

**User Story:** As a backend developer, I want all database access to be isolated in a repository layer, so that the database implementation can be changed or mocked without touching business logic.

#### Acceptance Criteria

1. THE Repository_Layer SHALL contain all SQL queries for a given domain entity.
2. THE Repository_Layer SHALL NOT contain business logic, authorization checks, or HTTP-related code.
3. WHEN a repository method is called, THE Repository SHALL execute the corresponding SQL query using the shared database pool or transaction context and return the raw result rows.
4. IF a database query returns no rows where one is expected, THEN THE Repository SHALL return `null` or an empty array (not throw an HTTP error).
5. THE Repository_Layer SHALL accept an optional transaction context parameter so that services can coordinate multi-table writes within a single database transaction.
6. THE Repository_Layer SHALL use parameterized queries for all user-supplied values to prevent SQL injection.
7. WHEN a repository method returns a list, THE Repository SHALL accept `limit: number` and `offset: number` parameters and apply them using SQL `LIMIT` and `OFFSET` clauses; THE Repository SHALL also return the total count of matching rows in a single query using a window function or `COUNT(*) OVER()` to avoid a separate count query.
8. THE Repository_Layer SHALL NOT execute N+1 query patterns; WHERE a service needs related data for a list of entities, THE Repository SHALL use SQL JOINs or a single `IN (...)` query rather than looping and issuing one query per entity.
9. WHEN a repository executes a query, THE Repository SHALL set a per-query `statement_timeout` using `SET LOCAL statement_timeout = '<N>ms'` within the same transaction or connection context; the timeout value SHALL be read from `config.QUERY_TIMEOUT_MS` (default 10000ms for standard queries, 30000ms for report queries, 5000ms for AI queries).

---

### Requirement 4: Module Structure

**User Story:** As a backend developer, I want related code grouped into domain modules, so that the codebase is navigable and each domain can be developed independently.

#### Acceptance Criteria

1. THE System SHALL organize source code into the following domain modules, each under `Backend/src/modules/{domain}/`: `auth`, `users`, `people`, `projects`, `assignments`, `notifications`, `reports`, `admin`, `messages`, `chatGroups`, `documents`, `dashboard`, `ai`, `timelogs`.
2. WHEN a module is created, THE System SHALL place the following files inside it: `{domain}.controller.ts`, `{domain}.service.ts`, `{domain}.repository.ts`, `{domain}.routes.ts`.
3. WHERE a module has sub-domains (e.g., `admin` contains audit, config, health), THE System SHALL place each sub-domain's service and repository in the same module directory with a descriptive prefix (e.g., `audit.service.ts`, `audit.repository.ts`).
4. THE System SHALL NOT have controller files that import from another module's controller.
5. THE System SHALL NOT have repository files that import from another module's repository (cross-domain data access SHALL go through the service layer).

---

### Requirement 5: Users Module Refactoring

**User Story:** As a backend developer, I want the users module to follow clean architecture, so that user profile and preference logic is testable and decoupled from HTTP.

#### Acceptance Criteria

1. THE System SHALL create `Backend/src/modules/users/users.service.ts` containing the business logic currently in `users.controller.ts` (profile retrieval, password change, preferences management, supervisor listing).
2. THE System SHALL create `Backend/src/modules/users/users.repository.ts` containing all SQL queries currently in `users.controller.ts`.
3. WHEN a user requests their profile, THE Users_Controller SHALL call `UsersService.getProfile(userId)` and return the result.
4. WHEN a user changes their password, THE Users_Service SHALL verify the current password hash, enforce the minimum length of 8 characters, and reject a new password identical to the current one before updating.
5. WHEN a user updates preferences, THE Users_Service SHALL validate that `theme` is one of `light`, `dark`, `system` and `language` is one of `en`, `fr` before persisting; IF an invalid value is supplied, THEN THE Users_Service SHALL throw an `AppError` with HTTP 422.
6. WHEN a user supplies a string field in a request body, THE Users_Service SHALL trim leading and trailing whitespace before processing or persisting the value.
7. WHEN a UUID is supplied as a route parameter, THE Users_Controller SHALL validate that it is a well-formed UUID before passing it to the service; IF the UUID is malformed, THEN THE System SHALL return HTTP 400.

---

### Requirement 6: People Module Refactoring

**User Story:** As a backend developer, I want the people module to follow clean architecture, so that person management logic (including PII encryption) is centralized and reusable.

#### Acceptance Criteria

1. THE System SHALL create `Backend/src/modules/people/people.service.ts` containing all business logic currently in `people.controller.ts` (CRUD, CSV import/export, GDPR export, activation/deactivation).
2. THE System SHALL create `Backend/src/modules/people/people.repository.ts` containing all SQL queries currently in `people.controller.ts`.
3. THE People_Service SHALL own all PII encryption and decryption calls; the repository SHALL store and retrieve raw (encrypted) values.
4. WHEN a person is created, THE People_Service SHALL validate email format using `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`, validate education level against the allowed set (`Bachelor`, `Master`, `PhD`, `High School`, `Other`), validate phone number format against `/^\+?[\d\s\-().]{7,20}$/` or accept null, encrypt PII fields, persist via the repository, log the audit event, and enqueue the onboarding background job.
5. WHEN a bulk CSV import is performed, THE People_Service SHALL validate each row, check for duplicate emails by decrypting existing records, and return a structured result containing counts of successful and failed rows.
6. WHEN a person is created or imported, THE People_Service SHALL check for a duplicate email (after decryption of existing records) and, IF a duplicate is found, THEN THE People_Service SHALL throw an `AppError` with HTTP 409.
7. WHEN a person's `status` field is set, THE People_Service SHALL validate that the value is one of `Active`, `Inactive`, `Pending`; IF an invalid value is supplied, THEN THE People_Service SHALL throw an `AppError` with HTTP 422.
8. WHEN a string input is received from an HTTP request, THE People_Service SHALL trim leading and trailing whitespace before validation or persistence.
9. WHEN an email is stored, THE People_Service SHALL convert it to lowercase before encryption and persistence.

---

### Requirement 7: Notifications Module Refactoring

**User Story:** As a backend developer, I want the notifications module to follow clean architecture, so that notification delivery logic is reusable across modules.

#### Acceptance Criteria

1. THE System SHALL create `Backend/src/modules/notifications/notifications.service.ts` consolidating the logic from `notifications.controller.ts` and `notification.service.ts`.
2. THE System SHALL create `Backend/src/modules/notifications/notifications.repository.ts` containing all SQL queries for the `notifications` table.
3. WHEN a broadcast notification is sent, THE Notifications_Service SHALL query active users by role via the repository, create a notification record for each recipient, and return the count of recipients notified.
4. WHEN a notification is marked as read, THE Notifications_Service SHALL verify the notification belongs to the requesting user before updating.
5. THE Notifications_Service SHALL expose a `send(payload)` method usable by other services (e.g., People_Service, Auth_Service) without creating a circular dependency.
6. WHEN a notification `type` field is set, THE Notifications_Service SHALL validate that the value is one of `info`, `success`, `warning`, `error`; IF an invalid value is supplied, THEN THE Notifications_Service SHALL throw an `AppError` with HTTP 422.

---

### Requirement 8: Reports Module Refactoring

**User Story:** As a backend developer, I want the reports module to follow clean architecture, so that report generation logic is not duplicated across endpoints.

#### Acceptance Criteria

1. THE System SHALL create `Backend/src/modules/reports/reports.service.ts` containing the business logic currently in `reports.controller.ts` (weekly stats aggregation, supervisor filtering, role-based access).
2. THE System SHALL create `Backend/src/modules/reports/reports.repository.ts` containing all SQL queries currently in `reports.controller.ts`.
3. THE Reports_Service SHALL expose a single `getWeeklyStats(userId, role, supervisorIdFilter)` method used by both the JSON endpoint and the PDF download endpoint, eliminating the duplicated query logic currently present in `getWeeklyManagerReport` and `downloadWeeklyReportPDF`.
4. WHEN an admin requests reports without a supervisor filter, THE Reports_Repository SHALL return data for all supervisors in a single query.
5. WHEN a manager requests reports, THE Reports_Service SHALL restrict results to that manager's direct reports only.

---

### Requirement 9: Admin Module Refactoring

**User Story:** As a backend developer, I want the admin module to follow clean architecture, so that user management and signup approval logic is testable.

#### Acceptance Criteria

1. THE System SHALL create `Backend/src/modules/admin/admin.service.ts` containing the business logic currently in `admin.controller.ts` (user CRUD, signup approval/rejection, last-admin guard).
2. THE System SHALL create `Backend/src/modules/admin/admin.repository.ts` containing all SQL queries currently in `admin.controller.ts`.
3. WHEN an admin attempts to delete the last admin user, THE Admin_Service SHALL throw an `AppError` with status 400 before executing the delete query.
4. WHEN a signup is approved, THE Admin_Service SHALL update the signup record, activate the person, send the approval email, and create the admin notification within a single database transaction; THE Admin_Service SHALL call `auditLog` within that same transaction before committing.
5. WHEN a signup is rejected, THE Admin_Service SHALL require a non-empty rejection reason, update the signup record, deactivate the person, and send the rejection email within a single database transaction; THE Admin_Service SHALL call `auditLog` within that same transaction before committing.
6. WHEN a user is created via the admin endpoint, THE Admin_Service SHALL check for a duplicate email and, IF a duplicate is found, THEN THE Admin_Service SHALL throw an `AppError` with HTTP 409 without creating any records.
7. WHEN a user's `role` field is set, THE Admin_Service SHALL validate that the value is one of `admin`, `manager`, `user`, `auditor`; IF an invalid value is supplied, THEN THE Admin_Service SHALL throw an `AppError` with HTTP 422.
8. WHEN an admin data-mutation operation succeeds, THE Admin_Service SHALL call `auditLog(client, entityType, entityId, action, beforeData, afterData, performedBy)` within the same database transaction, using `maskSensitiveFields` to redact passwords, tokens, and MFA secrets from `beforeData` and `afterData` before storing.
9. WHEN an admin data-mutation transaction is rolled back due to an error, THE System SHALL NOT produce an Audit_Log entry for that operation.
10. THE Admin_Service SHALL use `restrictTo('admin')` middleware on all admin-only routes and `restrictTo('admin', 'manager')` on manager-accessible routes; these middleware calls SHALL be declared in `admin.routes.ts`.

---

### Requirement 10: Standalone Script Conversion

**User Story:** As a system administrator, I want maintenance operations available as admin API endpoints, so that I can perform them without direct database or server access.

#### Acceptance Criteria

1. THE System SHALL convert the following standalone scripts into admin-protected service methods and endpoints:
   - `clear-rate-limits.js` → `POST /api/v1/admin/maintenance/clear-rate-limits`
   - `check-corrupted-person.js` and `fix-corrupted-data.js` → `GET /api/v1/admin/maintenance/data-integrity` and `POST /api/v1/admin/maintenance/fix-data-integrity`
   - `check-supervisor-ids.js` and `fix-malformed-supervisor-ids.js` → `GET /api/v1/admin/maintenance/supervisor-ids` and `POST /api/v1/admin/maintenance/fix-supervisor-ids`
   - `get-users-roles.js` and `view-users-by-role.js` → `GET /api/v1/admin/users` (already exists; ensure role filter query param is supported)
   - `convert-auditors.js` → `POST /api/v1/admin/maintenance/convert-auditors`
   - `reset-password.js` → `POST /api/v1/admin/users/:userId/reset-password`
2. WHEN an admin endpoint performs a data mutation (fix, convert, reset), THE System SHALL require the `admin` role and log the operation to the audit log.
3. THE System SHALL move seed and test-data scripts (`seed-*.js`, `create-test-notifications.js`, `setup-*.js`) into a `Backend/scripts/` directory and document them in a `README.md`; they SHALL NOT be converted to API endpoints.
4. THE System SHALL remove standalone scripts from the `Backend/` root once their logic has been migrated to services or the `scripts/` directory.
5. IF a maintenance endpoint encounters a data integrity issue, THEN THE System SHALL return a structured JSON response listing affected record IDs and a human-readable description of each issue.
6. WHEN `GET /api/v1/admin/maintenance/data-integrity` is called, THE System SHALL respond with HTTP 200 and the body `{ "success": true, "data": { "totalChecked": <number>, "issues": [{ "id": <string>, "field": <string>, "description": <string> }] } }`.
7. WHEN `POST /api/v1/admin/maintenance/fix-data-integrity` is called, THE System SHALL accept the optional body `{ "dryRun": <boolean> }` (defaulting to `false`) and respond with HTTP 200 and the body `{ "success": true, "data": { "fixed": <number>, "skipped": <number>, "errors": [{ "id": <string>, "error": <string> }] } }`.
8. WHEN `GET /api/v1/admin/maintenance/supervisor-ids` is called, THE System SHALL respond with HTTP 200 and the body `{ "success": true, "data": { "totalChecked": <number>, "issues": [{ "personId": <string>, "currentSupervisorId": <string>, "description": <string> }] } }`.
9. WHEN `POST /api/v1/admin/maintenance/fix-supervisor-ids` is called, THE System SHALL accept the optional body `{ "dryRun": <boolean> }` (defaulting to `false`) and respond with HTTP 200 and the body `{ "success": true, "data": { "fixed": <number>, "skipped": <number>, "errors": [{ "personId": <string>, "error": <string> }] } }`.
10. WHEN `POST /api/v1/admin/maintenance/clear-rate-limits` is called, THE System SHALL respond with HTTP 200 and the body `{ "success": true, "data": { "clearedKeys": <number> } }`.
11. WHEN `POST /api/v1/admin/maintenance/convert-auditors` is called, THE System SHALL accept the optional body `{ "dryRun": <boolean> }` (defaulting to `false`) and respond with HTTP 200 and the body `{ "success": true, "data": { "converted": <number>, "skipped": <number> } }`.
12. WHEN `POST /api/v1/admin/users/:userId/reset-password` is called, THE System SHALL respond with HTTP 200 and the body `{ "success": true, "message": <string>, "data": { "temporaryPassword": <string> } }`.
13. IF any maintenance or admin endpoint encounters an error, THEN THE System SHALL respond with the envelope `{ "success": false, "message": <string>, "errors": <array|undefined> }` and an appropriate HTTP error status code.
14. WHEN a `dryRun` flag is `true`, THE Maintenance_Service SHALL simulate all changes within a database transaction and roll back the transaction before returning the result, ensuring no data is permanently modified.
15. WHEN a maintenance endpoint is called, THE System SHALL apply `restrictTo('admin')` middleware; no non-admin role SHALL be permitted to call any maintenance endpoint.
16. WHEN a maintenance endpoint is called, THE System SHALL apply the `adminLimiter` rate limiter (20 requests per 15 minutes per IP) in addition to the `apiLimiter`; this limiter SHALL be defined in `Backend/src/middlewares/rateLimit.ts` alongside the existing limiters.

---

### Requirement 11: Elimination of Duplicated Logic

**User Story:** As a backend developer, I want duplicated query and business logic removed, so that bug fixes and changes only need to be made in one place.

#### Acceptance Criteria

1. THE System SHALL have exactly one implementation of the weekly report query (currently duplicated between `getWeeklyManagerReport` and `downloadWeeklyReportPDF`).
2. THE System SHALL have exactly one implementation of the supervisor-list query (currently present in both `users.controller.ts` and `reports.controller.ts`).
3. THE System SHALL have exactly one implementation of the current-week date range calculation (currently duplicated as `getWeekRange()` in `reports.controller.ts` and inline in scripts).
4. WHEN a shared utility function is needed by multiple modules, THE System SHALL place it in `Backend/src/utils/` and import it from there.
5. THE System SHALL have exactly one location for PII encryption/decryption logic, which SHALL be `Backend/src/utils/encryption.ts`.

---

### Requirement 12: Backward Compatibility

**User Story:** As a frontend developer, I want all existing API routes and response shapes to remain unchanged after the refactoring, so that no frontend changes are required.

#### Acceptance Criteria

1. THE System SHALL preserve all existing API route paths (e.g., `GET /api/v1/users/me`, `POST /api/v1/persons`, `GET /api/v1/reports/weekly`) after refactoring.
2. THE System SHALL preserve all existing HTTP response JSON shapes (field names, nesting, success/error envelope) after refactoring.
3. THE System SHALL preserve all existing HTTP status codes returned by each endpoint after refactoring.
4. WHEN the refactored system is started, THE System SHALL pass all existing integration tests without modification to the test files.
5. THE System SHALL preserve all existing authentication and authorization middleware behavior (JWT validation, role checks) after refactoring.

---

### Requirement 13: Role-Based Access Control

**User Story:** As a security-conscious developer, I want every route to declare its permitted roles explicitly, so that unauthorized access is prevented consistently across the entire API.

#### Acceptance Criteria

1. THE System SHALL apply `restrictTo('admin')` middleware to every route that is accessible only to the `admin` role, including all maintenance endpoints, user creation, user deletion, signup approval, signup rejection, and broadcast notifications.
2. THE System SHALL apply `restrictTo('admin', 'manager')` middleware to every route that is accessible to both admins and managers, including the supervisors list and manager-scoped report endpoints.
3. THE System SHALL apply `restrictTo('admin', 'manager', 'user', 'auditor')` middleware to every self-service route accessible to any authenticated user, including profile retrieval, password change, and preference management.
4. WHEN a request is received by a route, THE System SHALL evaluate the `restrictTo` middleware before the controller handler executes; IF the caller's role is not in the permitted set, THEN THE System SHALL return HTTP 403 with the message `"Forbidden: You do not have the required role"`.
5. THE System SHALL use the `restrictTo` function exported from `Backend/src/middlewares/auth.middleware.ts` consistently across all route files; no route file SHALL implement its own role-checking logic inline.
6. WHEN a service method performs a privileged action, THE Service SHALL verify the caller's role from the `performedBy` context parameter before executing the action, providing a defense-in-depth layer independent of middleware.
7. THE System SHALL restrict the supervisors list endpoint (`GET /api/v1/users/supervisors`) to `admin` and `manager` roles only.
8. THE System SHALL restrict broadcast notification endpoints to the `admin` role only.
9. THE System SHALL restrict all endpoints under `/api/v1/admin/maintenance/` to the `admin` role only.
10. THE Auditor_Role SHALL have read-only access to audit log and report endpoints; THE System SHALL NOT permit the `auditor` role to call any data-mutation endpoint.
11. THE System SHALL define a single `ROLE_PERMISSIONS` constant in `Backend/src/config/permissions.ts` that maps each role to its permitted action set; both the `restrictTo` middleware and service-layer role checks SHALL import from this file rather than hardcoding role strings in multiple places.
12. THE `auditor` role SHALL have read access to `GET /api/v1/reports/*` and `GET /api/v1/admin/audit-logs` only; THE System SHALL apply `restrictTo('admin', 'auditor')` to those read endpoints.

---

### Requirement 14: Audit Trail

**User Story:** As a compliance officer, I want every admin data-mutation operation to produce a tamper-evident audit log entry, so that all privileged actions can be reviewed and attributed to a specific user.

#### Acceptance Criteria

1. WHEN an admin data-mutation endpoint succeeds (create user, update user, delete user, approve signup, reject signup, fix data integrity, fix supervisor IDs, convert auditors, reset password), THE System SHALL call `auditLog(client, entityType, entityId, action, beforeData, afterData, performedBy)` from `Backend/src/services/audit/audit.service.ts` within the same database transaction before committing.
2. WHEN a maintenance operation is logged, THE System SHALL use `'MAINTENANCE'` as the `action` value in the Audit_Log entry alongside the standard `CREATE`, `UPDATE`, and `DELETE` action types.
3. WHEN audit log data is written, THE System SHALL call `maskSensitiveFields` from `audit.service.ts` on `beforeData` and `afterData` to redact passwords, tokens, and MFA secrets before storing; THE System SHALL NOT store raw password hashes, plaintext passwords, JWT tokens, or MFA secrets in any Audit_Log entry.
4. THE `performed_by` field of every Audit_Log entry SHALL be set to the authenticated admin's user ID obtained from `req.user.id` in the controller and passed as the `performedBy` parameter to the service method.
5. WHEN a database transaction is rolled back due to an error, THE System SHALL NOT produce an Audit_Log entry for that operation, because the `auditLog` call is inside the same transaction.
6. THE System SHALL retain Audit_Log entries for a minimum of 90 days; the existing `audit-retention.service.ts` SHALL enforce this retention policy, and the retention period SHALL NOT be configurable below 90 days.
7. THE Service_Layer SHALL accept a `performedBy: string` parameter on every method that writes data so that audit logging is possible without importing Express types into the service.
8. WHEN an audit log write fails, THE System SHALL log the failure using the application logger but SHALL NOT roll back the business operation; audit failures SHALL be monitored separately.

---

### Requirement 15: Testing Standards

**User Story:** As a backend developer, I want a comprehensive test suite for every service and repository, so that regressions are caught automatically and refactoring is safe.

#### Acceptance Criteria

1. THE System SHALL provide a unit test file for each service class at `Backend/src/modules/{domain}/__tests__/{domain}.service.test.ts`.
2. WHEN a unit test runs, THE Test_Suite SHALL mock all repository dependencies using Jest mocks so that no live database connection is required.
3. THE System SHALL provide an integration test file for each repository at `Backend/src/modules/{domain}/__tests__/{domain}.repository.test.ts` that executes queries against a dedicated test database.
4. THE System SHALL use the Jest configuration defined in `Backend/jest.config.js` for all tests; no additional test runners or configurations SHALL be introduced.
5. WHEN unit test coverage is measured, THE Service_Layer SHALL achieve at least 80% line coverage across all service files.
6. WHEN a public service method is tested, THE Test_Suite SHALL include at least one happy-path test case and at least one error-path test case for that method.
7. WHEN an admin maintenance service method is tested, THE Test_Suite SHALL include a test case for the `dryRun: true` path that verifies no data is permanently modified.
8. WHEN an integration test completes, THE Test_Suite SHALL roll back the database transaction used during that test to prevent test data from persisting in the test database.
9. WHEN a service method that calls `auditLog` is unit-tested, THE Test_Suite SHALL assert that `auditLog` is called with the correct `entityType`, `action`, and `performedBy` arguments.
10. IF a test file imports a repository, THEN THE Test_Suite SHALL replace the repository with a Jest mock before each test to ensure service tests remain pure unit tests.

---

### Requirement 16: Input Validation and Enumeration Constraints

**User Story:** As a backend developer, I want all inputs validated consistently before they reach the database, so that corrupt or malicious data cannot be persisted.

#### Acceptance Criteria

1. WHEN a string field is received from an HTTP request body, THE System SHALL trim leading and trailing whitespace before any validation or persistence step.
2. WHEN an email field is validated, THE System SHALL apply the regex `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`; IF the email does not match, THEN THE System SHALL return HTTP 422 with a descriptive Validation_Error message.
3. WHEN an email is stored, THE System SHALL convert it to lowercase before encryption and persistence.
4. WHEN a phone number field is provided, THE System SHALL validate it against `/^\+?[\d\s\-().]{7,20}$/`; IF the phone number does not match and is not null, THEN THE System SHALL return HTTP 422.
5. WHEN an `education` field is set, THE System SHALL validate that the value is one of `Bachelor`, `Master`, `PhD`, `High School`, `Other`; IF an invalid value is supplied, THEN THE System SHALL return HTTP 422.
6. WHEN a person `status` field is set, THE System SHALL validate that the value is one of `Active`, `Inactive`, `Pending`; IF an invalid value is supplied, THEN THE System SHALL return HTTP 422.
7. WHEN a user `role` field is set, THE System SHALL validate that the value is one of `admin`, `manager`, `user`, `auditor`; IF an invalid value is supplied, THEN THE System SHALL return HTTP 422.
8. WHEN a notification `type` field is set, THE System SHALL validate that the value is one of `info`, `success`, `warning`, `error`; IF an invalid value is supplied, THEN THE System SHALL return HTTP 422.
9. WHEN a preference `theme` field is set, THE System SHALL validate that the value is one of `light`, `dark`, `system`; IF an invalid value is supplied, THEN THE System SHALL return HTTP 422.
10. WHEN a preference `language` field is set, THE System SHALL validate that the value is one of `en`, `fr`; IF an invalid value is supplied, THEN THE System SHALL return HTTP 422.
11. WHEN a UUID is supplied as a route parameter (e.g., `:userId`, `:personId`, `:signupId`), THE System SHALL validate that it is a well-formed UUID before passing it to the service layer; IF the UUID is malformed, THEN THE System SHALL return HTTP 400.
12. WHEN a validation error occurs, THE System SHALL return HTTP 422 with the envelope `{ "success": false, "message": <string>, "errors": <array|undefined> }`; WHEN a malformed request is received, THE System SHALL return HTTP 400; WHEN a uniqueness conflict is detected, THE System SHALL return HTTP 409.

---

### Requirement 17: Data Integrity and Uniqueness Constraints

**User Story:** As a backend developer, I want the system to enforce uniqueness and referential integrity rules at the service layer, so that duplicate or inconsistent records cannot be created even if database constraints are bypassed.

#### Acceptance Criteria

1. WHEN a person is created or imported, THE People_Service SHALL check for a duplicate email after decryption of existing records; IF a duplicate is found, THEN THE System SHALL return HTTP 409 without creating any records.
2. WHEN a user is created via the admin endpoint, THE Admin_Service SHALL check for a duplicate email; IF a duplicate is found, THEN THE System SHALL return HTTP 409 without creating any records.
3. THE Repository_Layer SHALL use parameterized queries exclusively for all user-supplied values; no repository method SHALL construct SQL strings by interpolating user-provided values directly.
4. WHEN a bulk CSV import is processed, THE People_Service SHALL collect all validation and uniqueness errors per row and return a structured result with per-row error details rather than aborting the entire import on the first failure.
5. WHEN a maintenance fix operation runs with `dryRun: false`, THE Maintenance_Service SHALL execute all writes within a single database transaction and roll back the entire transaction if any individual fix fails, ensuring partial fixes are not committed.

---

### Requirement 18: Global Error Handling Standards

**User Story:** As a backend developer, I want a consistent, environment-aware error response format across all endpoints, so that clients always receive predictable error shapes and internal details are never leaked in production.

#### Acceptance Criteria

1. THE System SHALL use the single `globalErrorHandler` middleware in `Backend/src/middlewares/error.middleware.ts` as the last middleware registered in `app.ts`; no other middleware or controller SHALL send error responses directly.
2. WHEN an `AppError` is thrown with `isOperational: true`, THE `globalErrorHandler` SHALL respond with the `AppError`'s `statusCode` and the envelope `{ "success": false, "message": <string> }` in production, and additionally include `"stack": <string>` in development.
3. WHEN an unexpected (non-operational) error occurs in production, THE `globalErrorHandler` SHALL respond with HTTP 500 and `{ "success": false, "message": "Something went wrong!" }` without exposing internal details.
4. WHEN a Postgres unique-constraint error (code `23505`) is caught by the `globalErrorHandler`, THE System SHALL convert it to an `AppError` with HTTP 409 and a human-readable message before responding.
5. WHEN a Postgres foreign-key violation (code `23503`) is caught, THE System SHALL convert it to an `AppError` with HTTP 400.
6. WHEN a JWT `JsonWebTokenError` or `TokenExpiredError` is caught, THE System SHALL convert it to an `AppError` with HTTP 401.
7. WHEN multiple validation errors exist (e.g., several fields fail), THE `AppError` class SHALL support an optional `errors: string[]` field, and THE `globalErrorHandler` SHALL include it in the response envelope as `"errors": <array>` when present.
8. THE `globalErrorHandler` SHALL log every non-operational error using the application logger (`pino`) at `error` level before responding.
9. WHEN a route is not found, THE System SHALL respond with HTTP 404 and `{ "success": false, "message": "Cannot <METHOD> <path>" }` via the existing catch-all route handler.
10. WHEN a Postgres `statement_timeout` error (code `57014`) is caught by the `globalErrorHandler`, THE System SHALL convert it to an `AppError` with HTTP 503 and the message `"Query timed out. Please try again or narrow your search."`.

---

### Requirement 19: Pagination, Filtering, and List Response Standards

**User Story:** As a frontend developer, I want all list endpoints to return consistent pagination metadata and support filtering, so that I can build paginated UIs without custom handling per endpoint.

#### Acceptance Criteria

1. WHEN a list endpoint is called, THE System SHALL accept the query parameters `page` (default `1`, minimum `1`) and `pageSize` (default `20`, maximum `100`) and apply them to the database query.
2. WHEN a list endpoint responds successfully, THE System SHALL return the envelope:
   ```json
   {
     "success": true,
     "data": [],
     "meta": {
       "page": 1,
       "pageSize": 20,
       "total": 0,
       "totalPages": 0
     }
   }
   ```
3. IF `page` or `pageSize` is not a positive integer, THEN THE System SHALL return HTTP 400 with a descriptive error message.
4. IF `pageSize` exceeds 100, THEN THE System SHALL clamp it to 100 without returning an error.
5. WHEN a list endpoint supports filtering, THE System SHALL accept filter parameters as query string keys (e.g., `?role=admin&status=Active`) and apply them as SQL `WHERE` conditions via the repository layer; THE Controller SHALL pass filter parameters as a plain object to the Service.
6. THE Repository_Layer SHALL compute the total row count in the same query as the data fetch using `COUNT(*) OVER()` as a window function, avoiding a separate `COUNT` query.
7. THE following endpoints SHALL support pagination and filtering: `GET /api/v1/admin/users`, `GET /api/v1/persons`, `GET /api/v1/projects`, `GET /api/v1/assignments`, `GET /api/v1/notifications` (user's own), `GET /api/v1/admin/audit-logs`.
8. WHEN a list endpoint is called with no results, THE System SHALL return HTTP 200 with `"data": []` and `"meta": { "page": 1, "pageSize": 20, "total": 0, "totalPages": 0 }`.
9. Single-item endpoints (e.g., `GET /api/v1/users/me`, `GET /api/v1/projects/:id`) SHALL NOT include a `meta` field; they SHALL return `{ "success": true, "data": { ... } }`.

---

### Requirement 20: Rate Limiting and Abuse Protection

**User Story:** As a security engineer, I want rate limiting applied consistently to all sensitive routes, so that brute-force attacks, enumeration, and abuse are mitigated.

#### Acceptance Criteria

1. THE System SHALL apply the existing `apiLimiter` (100 req/15min/IP) to all routes under `/api` as a global baseline; this is already configured in `app.ts` and SHALL be preserved.
2. THE System SHALL apply the existing `authLimiter` (10 req/15min/IP) to `POST /api/v1/auth/login` and `POST /api/v1/auth/signup`.
3. THE System SHALL apply the existing `sensitiveOpsLimiter` (5 req/hr/IP) to `POST /api/v1/auth/forgot-password` and `POST /api/v1/auth/reset-password`.
4. THE System SHALL define a new `adminLimiter` (20 req/15min/IP) in `Backend/src/middlewares/rateLimit.ts` and apply it to all routes under `/api/v1/admin/maintenance/`.
5. THE System SHALL apply the existing `bulkImportLimiter` (10 req/15min/IP) to `POST /api/v1/persons/import`.
6. WHEN a rate limit is exceeded, THE System SHALL respond with HTTP 429 and the existing message envelope `{ "success": false, "message": <string> }`.
7. THE rate limit stores SHALL use Redis in production (already configured via `createStore`) and fall back to in-memory in development; this behavior SHALL be preserved and not changed.
8. THE System SHALL include `RateLimit-*` standard headers in all rate-limited responses (already enabled via `standardHeaders: true`); the legacy `X-RateLimit-*` headers SHALL remain disabled.
9. THE `POST /api/v1/admin/users/:userId/reset-password` endpoint SHALL apply both `adminLimiter` and `sensitiveOpsLimiter` to prevent password-reset abuse.
10. THE AI endpoints under `/api/v1/ai/` SHALL apply a dedicated `aiLimiter` (30 req/15min/IP) to prevent excessive Groq API usage; this limiter SHALL be defined in `rateLimit.ts`.

---

### Requirement 21: Transaction Management

**User Story:** As a backend developer, I want explicit rules for when database transactions are required, so that multi-step operations are always atomic and partial writes never occur.

#### Acceptance Criteria

1. WHEN a service method performs two or more database write operations that must succeed or fail together, THE Service SHALL execute them within a single database transaction using a `PoolClient` obtained from the shared pool.
2. WHEN a transaction is started, THE Service SHALL call `BEGIN` before the first write and `COMMIT` only after all writes succeed; IF any write throws an error, THE Service SHALL call `ROLLBACK` before re-throwing the error.
3. THE Service SHALL release the `PoolClient` back to the pool in a `finally` block regardless of whether the transaction succeeded or failed.
4. THE following operations SHALL always use a transaction: signup approval, signup rejection, user creation (person + user records), maintenance fix operations, auditor conversion, and any operation that writes to both a domain table and `audit_logs`.
5. WHEN a service method performs only a single database write, THE Service MAY use the shared pool directly without a transaction.
6. THE Repository_Layer SHALL accept an optional `client?: PoolClient` parameter on every write method; WHEN a `client` is provided, THE Repository SHALL use it instead of acquiring a new connection, enabling the service to coordinate multiple repository calls within one transaction.
7. THE Service_Layer SHALL NOT expose raw `PoolClient` objects to the Controller_Layer; transaction management is an internal service concern.
8. WHEN a `dryRun: true` flag is passed to a maintenance service method, THE Service SHALL wrap all writes in a transaction, execute them, then call `ROLLBACK` unconditionally before returning the result, ensuring no data is permanently modified.

---

### Requirement 22: API Versioning

**User Story:** As a backend developer, I want all API routes versioned under `/api/v1/`, so that breaking changes can be introduced in future versions without affecting existing clients.

#### Acceptance Criteria

1. THE System SHALL mount all application routes under the `/api/v1/` prefix; no route SHALL be accessible without the version prefix (except `/api/v1/health` and `/api/docs`).
2. THE System SHALL preserve the existing `/api/v1/` prefix on all routes after refactoring; no route path SHALL change.
3. WHEN a future breaking change requires a new API version, THE System SHALL introduce a `/api/v2/` prefix by registering a new router in `app.ts` alongside the existing `/api/v1/` router; the v1 router SHALL remain functional.
4. THE System SHALL NOT use URL-based versioning within route paths (e.g., `/api/v1/users/v2/profile`); versioning SHALL only appear at the top-level prefix.
5. THE System SHALL include an `X-API-Version: v1` response header on all `/api/v1/` responses; this header SHALL be set by a lightweight middleware registered before the route handlers.
6. THE Swagger/OpenAPI documentation at `/api/docs` SHALL reflect the current API version and SHALL be updated whenever new endpoints are added.
7. WHEN a client calls a route without the `/api/v1/` prefix (e.g., `/users/me`), THE System SHALL return HTTP 404 via the existing catch-all handler.

---

### Requirement 23: Performance Constraints

**User Story:** As a backend developer, I want the system to avoid common performance pitfalls, so that the API remains responsive as data grows.

#### Acceptance Criteria

1. THE Repository_Layer SHALL NOT execute N+1 query patterns; WHERE a service needs related data for a list of entities, THE Repository SHALL use SQL JOINs or a single `IN (...)` parameterized query rather than looping and issuing one query per entity.
2. THE Reports_Repository SHALL fetch supervisor IDs and team stats in a single SQL query using a JOIN rather than the current two-step pattern (separate supervisor fetch + stats query) present in `getWeeklyManagerReport` and `downloadWeeklyReportPDF`.
3. WHEN a list repository method is called, THE Repository SHALL return both the data rows and the total count in a single round-trip using `COUNT(*) OVER()` as a window function.
4. THE Repository_Layer SHALL apply database-level `LIMIT` and `OFFSET` for all paginated queries; THE Service_Layer SHALL NOT load all rows and slice in memory.
5. WHEN a query filters on `email`, `status`, `role`, or `supervisor_id`, THE Repository SHALL use parameterized `WHERE` clauses that can leverage existing database indexes; THE Repository SHALL NOT use `LOWER()` or other functions on indexed columns in `WHERE` clauses unless a functional index exists.
6. THE AI module endpoints (`/api/v1/ai/`) SHALL execute only `SELECT` queries against the database; THE `isSafeQuery` guard already in `ai.controller.ts` SHALL be preserved in the refactored `ai.service.ts` and SHALL block any non-SELECT statement.
7. WHEN the `POST /api/v1/ai/command` endpoint generates a SQL query, THE AI_Service SHALL enforce a maximum query result size of 500 rows by appending `LIMIT 500` to all AI-generated queries before execution, preventing runaway result sets.
8. THE System SHALL NOT introduce any ORM or query-builder library; all queries SHALL remain plain parameterized SQL to keep the performance profile predictable.
9. WHEN the AI service executes a generated SQL query, THE AI_Service SHALL prepend `SET LOCAL statement_timeout = '<AI_QUERY_TIMEOUT_MS>ms';` (default 5000ms, read from `config.AI_QUERY_TIMEOUT_MS`) before executing the query to prevent runaway AI-generated queries.
10. THE AI_Service SHALL restrict AI-generated queries to a maximum of 2 JOINs; IF the generated SQL contains more than 2 JOIN keywords, THE AI_Service SHALL reject the query with HTTP 400 and the message `"Query is too complex. Please simplify your request."`.
11. THE AI_Service SHALL maintain a whitelist of permitted table columns in `Backend/src/modules/ai/ai.column-whitelist.ts`; WHEN an AI-generated query references a column not in the whitelist (e.g., `password_hash`, `reset_password_token`, `mfa_secret`, `preferences`), THE AI_Service SHALL reject the query before execution.
12. THE AI_Service SHALL strip any SQL comments (`--`, `/* */`) from AI-generated queries before the `isSafeQuery` check to prevent comment-based injection bypasses.

---

### Requirement 24: Idempotency for Critical Write Operations

**User Story:** As a backend developer, I want critical write operations to be idempotent, so that retried requests (due to network failures or client retries) do not create duplicate records or trigger duplicate side effects.

#### Acceptance Criteria

1. THE System SHALL support an optional `Idempotency-Key` request header (a UUID) on the following endpoints: `POST /api/v1/auth/signup`, `POST /api/v1/admin/users`, `POST /api/v1/admin/signups/:id/approve`, `POST /api/v1/admin/signups/:id/reject`, and all `POST /api/v1/admin/maintenance/*` endpoints.
2. WHEN an `Idempotency-Key` header is present, THE System SHALL check Redis for a cached response keyed by `idempotency:<key>`; IF a cached response exists, THE System SHALL return it immediately with HTTP 200 without re-executing the operation.
3. WHEN an `Idempotency-Key` header is present and no cached response exists, THE System SHALL execute the operation, cache the response in Redis under `idempotency:<key>` with a TTL of `config.IDEMPOTENCY_TTL_SECONDS` (default 86400 seconds / 24 hours), and return the response normally.
4. IF an `Idempotency-Key` is provided but is not a valid UUID, THEN THE System SHALL return HTTP 400 with the message `"Idempotency-Key must be a valid UUID"`.
5. THE idempotency cache SHALL store only the HTTP status code and response body; it SHALL NOT store authentication tokens or sensitive fields.
6. WHEN an operation fails (throws an error), THE System SHALL NOT cache the response under the idempotency key, allowing the client to retry.
7. THE idempotency check SHALL be implemented as a reusable middleware in `Backend/src/middlewares/idempotency.middleware.ts` that can be applied per-route.
8. THE idempotency middleware SHALL NOT be applied globally; it SHALL only be applied to the specific endpoints listed in criterion 1.

---

### Requirement 25: Query Timeout and Long-Running Query Protection

**User Story:** As a backend developer, I want all database queries to have enforced timeouts, so that slow or runaway queries cannot exhaust the connection pool or degrade the API for other users.

#### Acceptance Criteria

1. THE System SHALL add `QUERY_TIMEOUT_MS` (default `10000`) and `AI_QUERY_TIMEOUT_MS` (default `5000`) to the `EnvConfig` interface in `Backend/src/config/env.ts` and read them from environment variables.
2. WHEN a standard repository query is executed, THE Repository SHALL set `SET LOCAL statement_timeout = '<QUERY_TIMEOUT_MS>ms'` on the connection before executing the query; this applies to all modules except reports and AI.
3. WHEN a reports repository query is executed, THE Reports_Repository SHALL use a longer timeout of `config.QUERY_TIMEOUT_MS * 3` (default 30000ms) to accommodate aggregation queries.
4. WHEN an AI-generated query is executed, THE AI_Service SHALL use `config.AI_QUERY_TIMEOUT_MS` (default 5000ms) as the statement timeout.
5. WHEN a Postgres `statement_timeout` error (code `57014`) occurs, THE `globalErrorHandler` SHALL return HTTP 503 with `{ "success": false, "message": "Query timed out. Please try again or narrow your search." }`.
6. THE pool's `connectionTimeoutMillis` (currently 2000ms) SHALL remain unchanged; it governs connection acquisition, not query execution.
7. THE `QUERY_TIMEOUT_MS` and `AI_QUERY_TIMEOUT_MS` values SHALL be validated in `env.ts` to be positive integers; IF invalid, startup SHALL fail with a clear error message.

---

### Requirement 26: Soft Delete vs Hard Delete Strategy

**User Story:** As a backend developer, I want a clear and consistent delete strategy per entity, so that historical data is preserved where needed and storage is not wasted on truly ephemeral records.

#### Acceptance Criteria

1. THE System SHALL use **soft delete** (status-based, no `deleted_at` column) for the following entities, consistent with the existing schema: `persons` (set `status = 'Inactive'`, set `offboarding_date = CURRENT_DATE`), `projects` (set `status = 'Cancelled'`), `assignments` (set `status = 'Cancelled'`).
2. THE System SHALL use **hard delete** for the following entities where no historical value exists: `users` (already CASCADE-deleted with person), `pending_signups` (rejected signups may be hard-deleted after 90 days), `notifications` (hard-deleted when dismissed or after 90 days per retention policy).
3. THE System SHALL NOT add a `deleted_at` column to any existing table; the existing status-based soft delete pattern SHALL be preserved to avoid a schema migration.
4. WHEN a `persons` record is soft-deleted (deactivated), THE People_Service SHALL set `status = 'Inactive'` and `offboarding_date = CURRENT_DATE` if not already set; THE People_Service SHALL NOT physically delete the row.
5. WHEN a `projects` record is cancelled, THE Projects_Service SHALL set `status = 'Cancelled'`; THE Projects_Service SHALL NOT physically delete the row.
6. WHEN a `users` record is hard-deleted, THE Admin_Service SHALL verify the last-admin guard before deletion; the associated `persons` record SHALL be retained (not cascade-deleted) to preserve historical assignment and time-log data.
7. WHEN a list endpoint is called, THE Repository SHALL by default exclude soft-deleted records (i.e., `WHERE status != 'Inactive'` for persons, `WHERE status != 'Cancelled'` for projects and assignments) unless an explicit `includeInactive=true` query parameter is provided by an admin.
8. THE `includeInactive` query parameter SHALL only be accepted on admin-accessible list endpoints; non-admin roles SHALL always receive filtered results excluding inactive/cancelled records.

---

### Requirement 27: Configuration Management

**User Story:** As a backend developer, I want all configuration values sourced from environment variables through a typed, validated config layer, so that no secrets or environment-specific values are hardcoded in source files.

#### Acceptance Criteria

1. THE System SHALL use the existing `config` singleton exported from `Backend/src/config/env.ts` as the single source of all configuration values; no module SHALL read `process.env` directly after `env.ts` has been loaded.
2. THE System SHALL add the following new fields to `EnvConfig` and validate them at startup: `QUERY_TIMEOUT_MS` (positive integer, default 10000), `AI_QUERY_TIMEOUT_MS` (positive integer, default 5000), `IDEMPOTENCY_TTL_SECONDS` (positive integer, default 86400), `READY_CHECK_TIMEOUT_MS` (positive integer, default 3000).
3. THE System SHALL NOT hardcode any of the following in source files: JWT secrets, encryption keys, database credentials, Redis credentials, SMTP credentials, API keys (including `GROQ_API_KEY`), CORS origins, rate limit values, or timeout values.
4. WHEN a required environment variable is missing or invalid at startup, THE System SHALL log a clear error message listing all missing/invalid variables and exit with a non-zero code; this behavior is already implemented in `validateEnv()` and SHALL be preserved.
5. THE `GROQ_API_KEY` and `GROQ_MODEL` SHALL be added to `EnvConfig` as optional fields; WHEN `GROQ_API_KEY` is absent, THE AI_Service SHALL return HTTP 503 with `{ "success": false, "message": "AI service is not configured" }` rather than a 500 error.
6. THE `.env.example` file SHALL be kept up to date with all variables defined in `EnvConfig`; any new variable added to `EnvConfig` SHALL also be added to `.env.example` with a placeholder value.
7. THE System SHALL NOT commit `.env` files to version control; `.env` SHALL remain in `.gitignore`.
8. WHEN rate limit values (`apiLimiter` max, `authLimiter` max, etc.) need to be adjusted for different environments, they SHALL be read from `config` rather than hardcoded in `rateLimit.ts`; the current hardcoded defaults SHALL become the fallback values.

---

### Requirement 28: System Health and Readiness Endpoints

**User Story:** As a DevOps engineer, I want separate liveness and readiness endpoints, so that load balancers and orchestrators can distinguish between a process that is alive but not yet ready and one that is fully operational.

#### Acceptance Criteria

1. THE System SHALL preserve the existing `GET /api/v1/health` (liveness) endpoint that returns `{ uptime, timestamp, status, services: { database, redis } }` with HTTP 200 when all services are UP and HTTP 503 when any service is DOWN.
2. THE System SHALL add a new `GET /api/v1/ready` (readiness) endpoint that verifies the application is ready to serve traffic by checking: database connectivity (`SELECT 1`), Redis connectivity (`PING`), and that the connection pool has available connections.
3. WHEN `GET /api/v1/ready` is called and all checks pass, THE System SHALL respond with HTTP 200 and `{ "ready": true, "checks": { "database": "ok", "redis": "ok", "pool": "ok" } }`.
4. WHEN `GET /api/v1/ready` is called and any check fails, THE System SHALL respond with HTTP 503 and `{ "ready": false, "checks": { "database": "ok"|"error", "redis": "ok"|"error", "pool": "ok"|"error" } }`.
5. THE readiness checks SHALL each have a timeout of `config.READY_CHECK_TIMEOUT_MS` (default 3000ms); IF a check does not complete within the timeout, it SHALL be reported as `"error"`.
6. BOTH `/api/v1/health` and `/api/v1/ready` SHALL be exempt from authentication (`protect` middleware) and rate limiting (`apiLimiter`); they SHALL be registered before the `apiLimiter` middleware in `app.ts`.
7. THE `GET /api/v1/ready` endpoint SHALL be implemented in `Backend/src/modules/admin/health.controller.ts` alongside the existing `getSystemHealth` function.
8. WHEN the application starts, THE server SHALL not begin accepting traffic until the readiness check passes; the startup sequence in `server.ts` SHALL call the readiness check before binding to the port.

---

### Requirement 29: AI Query Safety Restrictions

**User Story:** As a security engineer, I want AI-generated SQL queries to be strictly constrained, so that the AI cannot be prompted to extract sensitive data, perform heavy scans, or bypass safety checks.

#### Acceptance Criteria

1. THE AI_Service SHALL preserve the existing `isSafeQuery` guard that blocks any non-SELECT statement; this guard SHALL be moved from `ai.controller.ts` into `ai.service.ts` during refactoring.
2. THE AI_Service SHALL strip SQL comments (`--` single-line and `/* */` block comments) from AI-generated queries before the `isSafeQuery` check to prevent comment-based injection bypasses.
3. THE AI_Service SHALL enforce a maximum of 2 JOIN keywords in any AI-generated query; IF the query contains more than 2 JOINs, THE AI_Service SHALL reject it with HTTP 400 and `{ "success": false, "message": "Query is too complex. Please simplify your request." }`.
4. THE AI_Service SHALL maintain a column blacklist in `Backend/src/modules/ai/ai.column-whitelist.ts`; the following columns SHALL always be blocked from AI-generated queries: `password_hash`, `reset_password_token`, `reset_password_expires`, `mfa_secret`, `preferences`, `encryption_key`; IF any blocked column name appears in the generated query, THE AI_Service SHALL reject it with HTTP 400.
5. THE AI_Service SHALL enforce a maximum result size of 500 rows by appending `LIMIT 500` to all AI-generated queries before execution if no LIMIT clause is already present.
6. WHEN the AI service executes a generated query, THE AI_Service SHALL set `SET LOCAL statement_timeout = '<AI_QUERY_TIMEOUT_MS>ms'` (default 5000ms from `config.AI_QUERY_TIMEOUT_MS`) before executing to prevent runaway queries.
7. THE AI module's hardcoded `DATABASE_SCHEMA` prompt in `ai.controller.ts` (to be moved to `ai.service.ts`) SHALL NOT include column names for sensitive fields (`password_hash`, `reset_password_token`, `mfa_secret`, `preferences`); the schema description provided to the AI SHALL only list safe, queryable columns.
8. THE AI_Service SHALL log every AI-generated query (truncated to 200 characters) and its execution result (row count, timeout, rejection reason) using the application logger at `info` level for audit purposes.

---

### Requirement 30: Service Contracts and Interfaces

**User Story:** As a backend developer, I want explicit TypeScript interfaces for every service's public API, so that consumers of a service know exactly what inputs and outputs to expect without reading the implementation.

#### Acceptance Criteria

1. THE System SHALL define a TypeScript interface for each service's public methods in a `{domain}.types.ts` file within the same module directory (e.g., `Backend/src/modules/users/users.types.ts`).
2. EACH service interface SHALL declare: the method name, all input parameter types (as named DTOs, not raw primitives), and the return type (as a named DTO or `Promise<NamedDTO>`).
3. THE following DTOs SHALL be defined for each module's service interface: input DTOs (e.g., `CreatePersonDto`, `UpdatePersonDto`, `PaginationDto`, `FilterDto`) and output DTOs (e.g., `PersonDto`, `PaginatedResult<T>`, `MaintenanceResultDto`).
4. THE `PaginatedResult<T>` generic type SHALL be defined once in `Backend/src/types/common.ts` and imported by all modules; it SHALL have the shape `{ data: T[]; meta: { page: number; pageSize: number; total: number; totalPages: number } }`.
5. THE `AppError` class SHALL be extended to support an optional `errors?: string[]` field for multi-field validation errors; controllers SHALL pass this array when throwing validation errors with multiple fields.
6. WHEN a service method accepts pagination parameters, it SHALL use the shared `PaginationDto` type `{ page: number; pageSize: number }` rather than raw `limit`/`offset` values; the service SHALL compute `offset = (page - 1) * pageSize` internally.
7. THE service interfaces SHALL be used as the type for service instances injected into controllers, enabling mock implementations in tests.
8. THE System SHALL NOT use a dependency injection framework; service instances SHALL be created as module-level singletons (e.g., `export const usersService = new UsersService(new UsersRepository())`) and imported directly by controllers.
