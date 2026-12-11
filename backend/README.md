# QueueWise API

The top-level README covers setup and demo accounts. All URLs below use the /api/ prefix and trailing slash. Login returns access and refresh tokens. Send Authorization with Bearer followed by the access token. When a database is restored, sign in again.

| Module | Available routes |
| --- | --- |
| Authentication | POST auth/register/, auth/login/, auth/logout/, auth/refresh/ and GET auth/profile/ |
| Services | GET departments/, services/, services/{id}/ and services/{id}/availability/?date=YYYY-MM-DD |
| Appointments | GET or POST bookings/, GET bookings/{id}/ and POST bookings/{id}/cancel/ |
| Citizen | GET desk/, inbox/, ticket/{id}/qr/, ticket/{id}/pdf/ and document/{id}/ |
| Citizen actions | POST desk/{action}/ with favourite, wait, claim, leave, move, review, upload, remove, complaint or read |
| Counter | GET counter/dashboard/ and counter/queue/, POST counter/queue/{id}/status/ and CRUD under counter/services/ |
| Operations | GET operations/?date=YYYY-MM-DD&span=day and operations/report/ with day, week or month |
| Staff actions | POST operations/{action}/ with shift, auto, scan, next, walkin, transfer, priority, standard, approve, reject, hours, holiday or reopen |
| Super administrator | GET super/?day=YYYY-MM-DD&span=month and POST super/{action}/ with account, approve, deny, branch, department, reply, policy, backup or restore |

See api/tests.py and api/test_features.py for request examples, role boundaries, waitlist reservations, QR validation and backup tests. Upload uses multipart form data. Use the signed QR text as the code in the scan request. Operations are restricted to the staff member’s department and branch. Time slots are interpreted in Asia/Kolkata. Use the top-level commands to run all tests with an isolated database.
