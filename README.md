# QueueWise

QueueWise is a digital appointment booking and queue management platform that connects citizens with service providers and helps reduce waiting times.

## Live Project

- Frontend: https://queuewise-frontend-ic2s.onrender.com
- Backend: https://queuewise-api-5ksz.onrender.com

## User Roles

### Citizen
- Register and log in securely.
- Search services and check appointment availability.
- Book, cancel and reschedule appointments.
- Receive booking notifications.
- Download QR codes and PDF tickets.
- Track queue status.
- Submit ratings, feedback and complaints.

### Staff
- Manage appointment requests.
- Accept or reject bookings.
- Receive booking and rescheduling notifications.
- Manage queues and service availability.
- Scan QR codes and check in citizens.
- Manage walk-in appointments.
- View performance reports.

## Technology Stack

- Frontend: React.js, TypeScript, HTML, CSS, Vite
- Backend: Python, Django, Django REST Framework
- Database: SQLite
- Authentication: JWT
- Deployment: Render
- Version Control: Git and GitHub

## Key Features

- Role-based access control
- Independent browser tab login sessions
- Appointment scheduling and rescheduling
- In-app notification system
- Digital token generation
- Queue management
- QR code verification
- PDF ticket generation
- Waitlist management
- Document uploads
- Star ratings and feedback
- Multilingual citizen interface
- Responsive user interface

## Project Structure

- frontend/ - React frontend
- backend/ - Django backend
- render.yaml - Render deployment configuration
- README.md - Project documentation
- .gitignore - Git exclusion rules

## Backend Setup

```cmd
cd backend
python -m venv .venv
.venv\Scripts\activate.bat
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo
python manage.py runserver
```

## Frontend Setup

Open a separate terminal from the project root.

```cmd
cd frontend
npm ci
npm run dev
```

## Local URLs

- Frontend: http://127.0.0.1:3000
- Backend: http://127.0.0.1:8000
- Services API: http://127.0.0.1:8000/api/services/

## Demo Credentials

- Citizen username: Meera
- Staff username: Arjun
- Demo password: secret123

Demo credentials are for testing only.

## Independent Tab Login

QueueWise uses sessionStorage to maintain independent JWT sessions in different browser tabs. Citizens and staff can log in simultaneously using separate tabs in the same browser.

## Testing

Backend:

```cmd
cd backend
python manage.py check
python manage.py test
```

Frontend:

```cmd
cd frontend
npx tsc --noEmit
npm run build
```

## Deployment

The project uses Render for frontend and backend hosting.
Configure VITE_API_BASE_URL on the frontend and CORS_ALLOWED_ORIGINS on the backend.

## Current Limitations

- Admin dashboards and related endpoints have been removed from the local source.
- New staff account approval requires a secure replacement workflow.
- Complaint resolution requires a replacement workflow.
- Notifications are in-app rather than SMS or email.
- PostgreSQL connectivity has not been verified.
- SQLite data on free Render hosting may not persist.
- Final automated test and deployment verification is pending.

## Future Enhancements

- PostgreSQL database integration
- Email and SMS notifications
- Secure staff onboarding
- Advanced queue analytics
- Mobile application support

## Developer

**Samayamantri Sai Nikhil**

GitHub: https://github.com/Nikhil123-sai
