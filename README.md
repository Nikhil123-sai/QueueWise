# QueueWise 2.0

QueueWise is a local appointment and counter management project. It combines your React and TypeScript interface with Django REST Framework, JWT authentication and SQLite. The frontend talks directly to Django. No third-party API key is required.

## Start on Windows

1. Extract the ZIP into a new writable location. Keep your previous project in its own folder. Open the folder containing run.cmd in VS Code.
2. Install Python 3.12 or 3.13 with PATH enabled, and Node.js 24 LTS with npm. Use an internet connection during the first setup.
3. Open Terminal → New Terminal and run the following command.

        .\run.cmd

4. The first run installs packages, runs migrations, seeds a fresh database, runs tests, builds React and opens two server windows. Leave them open and visit http://127.0.0.1:3000 when Vite and Django are ready. The API is at http://127.0.0.1:8000/api/services/. The root of port 8000 is unused.
5. In a new terminal at the project root, create your own super administrator once.

        .\create-admin.cmd

   Choose a unique username and password. Password input stays hidden. Sign in at http://127.0.0.1:3000/super using that account. There is no preset administrator password.

Use Ctrl+C in both server windows to stop. Use .\run.cmd again to restart. For a full reinstall, stop both servers and run .\setup.cmd followed by .\start.cmd. Close any older QueueWise instances using ports 3000 or 8000.

## Independent tab logins
JWT access and refresh tokens are stored in sessionStorage. Open a fresh tab manually and enter http://127.0.0.1:3000/login. Sign in with a different account. Refresh preserves the current tab session; logout clears that tab and revokes its refresh token. Duplicating a tab may copy its initial session; use a fresh tab and sign in independently. The separate Django /admin/ cookie login is not tab-isolated. Old cookie-based frontend sessions are ignored; sign in again. Session storage is accessible to JavaScript, so this is not an XSS protection mechanism.

## Accounts for a fresh demo

Each of these sample accounts has the password **secret123**. Use fabricated data only.

| Account | Role |
| --- | --- |
| Meera | Citizen |
| Arjun | Civil Registration, Counter 1 |
| Nila | Civil Registration, Counter 1B |
| Ravi | Transport & Mobility |
| Diya | Revenue & Municipal Tax |
| Isha | Public Health |
| Aman | Business & Trade |
| Tara | Social Welfare |

Registering as staff creates a request. The account has citizen permissions until a super administrator assigns a branch and approves it. Sign in again to load the new role. Built-in Django administration is also available at http://127.0.0.1:8000/admin/.

## Try the complete flow

1. Sign in as Meera. Open **My desk → Find a service**. Pick Birth certificate, a slot for today and a fictional 10-digit phone number. Save a favourite, then open the appointment to show its QR, download its PDF or add documents. Use the language menu to switch between English, తెలుగు and हिन्दी. Calendar days filter the list of bookings.
2. In a new browser tab open http://127.0.0.1:3000/login and sign in as Arjun. Open **Operations**, clock in, choose the same date and approve the request. Rejection requires a reason. To check in, scan the QR using the camera, load a QR screenshot or paste the signed text below the QR. The check-in date must be today in India. You can also check in manually.
3. Use **Call next automatically** to call one checked-in visitor. Enable hands-free calling to continue automatically after completion, no-show or new arrivals. The order is emergency priority, time slot, then token number. A counter serves one person at a time. Priority changes require a recorded reason. Transfer a waiting visitor to Nila to test same-branch, same-department routing. Use separate tabs with independent logins for different accounts.
4. Finish service and return to Meera’s desk. Refresh the appointment to leave a star rating and comment. The notification bell shows updates while signed in. The arrival alert defaults to two people ahead. Only checked-in visitors receive near-turn alerts.
5. To try the waitlist, create a service with one seat per slot using the staff service form. Book a slot, then use a second citizen account to join that full slot through **My desk → Find a service**. Cancel the first booking. The next waiting citizen receives an in-app offer and can accept through **Waitlist**. Unclaimed offers expire after 30 minutes by default. Expiry advances on the next inbox, availability, reservation or desk request. Rescheduling releases the old slot and invalidates the previous QR. Download the updated ticket.
6. Open **Operations → Scan & walk-ins** to issue a same-day walk-in token. **Schedule** controls holidays and weekly hours for the staff department and branch. Hours filter the eight configured slots. Existing bookings stay in the queue when hours change. Use clock-in, break, resume and clock-out for attendance. Reports include CSV downloads for a selected day, Monday-based week or calendar month.
7. Use **My desk → Complaints** to submit an issue. Sign in as a super administrator and reply under Complaints. **Accounts** controls user activation and staff approvals. **Directory** manages departments and branches. Add a branch, approve a staff request for it and have that person create services. **Revenue & staff** counts fees on completed services, without processing payments. **Activity** shows the latest 300 actions. **Settings** controls approval, waitlist duration and notification thresholds.

## Backups and upgrades

**Backups** creates a server-side SQLite snapshot and integrity signature under backend/private-backups. These contain private data, including documents and password hashes. They are not encrypted. Protect the folder and backend/.local-key, which is needed for verification. The restore screen accepts only snapshots created by this installation with the same database schema. It requires your current password, RESTORE and a confirmation. It saves a recovery copy, replaces current data and expires sessions. Use only with other users offline. Sign back in with credentials from the restored database.

This ZIP includes no personal database, uploads, signing key or pre-created super administrator. For a new demo just run it normally. To upgrade the previous Django version, stop the old servers, make a complete copy of the old folder and copy its backend/db.sqlite3 and backend/.local-key into the new backend folder **before first setup**. Leave the original database untouched. The migrations assign existing counters and services to Main branch and retain prior booking approvals. Demo seeding skips an existing catalog. Create extra counters through staff registration and approval if required. Express preview JSON is separate.

## Limits of this local build

- The language menu translates the citizen desk, including the 54 demo service names, booking controls and calendar. The original catalog pages, staff and admin screens, PDF template and some messages remain in English. Custom service names and user-entered text stay as entered.
- Notifications use in-app polling while connected. They do not send email, SMS or background push. The QR camera needs browser permission and localhost or HTTPS. Image selection and manual check-in work without camera access.
- Document uploads allow up to five PDF, PNG or JPEG files per booking, 3 MB each. They are stored inside SQLite and served through authenticated downloads. File signature checks are not malware scanning. Do not use real identity documents in this demo.
- This is a local development build with debug mode, sample passwords and local storage. Keep it off the public internet. The setup runs on your own computer. No cloud deployment is included.

## Developer checks

Open two terminals from the root. On Windows CMD, start the backend with the commands below.

    cd backend
    python -m venv .venv
    .venv\Scripts\activate.bat
    python -m pip install -r requirements.txt
    python manage.py migrate
    python manage.py seed_demo
    python manage.py check
    python manage.py test
    python manage.py runserver 127.0.0.1:8000

Start the frontend in the second terminal.

    cd frontend
    npm ci
    npm run lint
    npm test
    npm run build
    npm run dev

On Linux or macOS use python3 and source .venv/bin/activate. The frontend reads VITE_API_BASE_URL and defaults to http://127.0.0.1:8000. Restart Vite after changing it.

## Repeatable verification
After setup, run `verify.cmd`. See `VERIFICATION.md` for the actual verification results and browser acceptance checklist.

### Booking requests and notifications

Keep approval enabled in Super Admin policy. Sign in as Meera in one fresh browser tab and Arjun in another (same origin). Book Birth certificate for a future date. Staff Operations shows Pending Booking Requests across all dates, and the notification bell shows the new request. Accept booking; the citizen receives a persisted approval notification and My Desk / My Bookings updates. Foreground polling runs every five seconds; background tabs may be throttled. Notifications are in-app, not SMS or email. Staff scope is the matching branch and department; all active accounts in that scope receive new booking notices. Automatic approval policy remains supported. No database migration is needed for this change.
