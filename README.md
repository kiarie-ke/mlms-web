# MODARA LMS Web

[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-38B2AC?logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![PWA](https://img.shields.io/badge/PWA-Installable-5A0FC8?logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)
[![Hosted on Vercel](https://img.shields.io/badge/Vercel-Deployed-000000?logo=vercel&logoColor=white)](https://lms.modarainstitute.co.ke)

React 18 and Vite frontend for the MODARA Learning Management System. Tailwind CSS provides styling, and the app can be installed as a Progressive Web App.

## Portals & Features

- **Administrator:** Cohort management, admissions, student registration details (parent and alternative phone, age, preferred study time), automated four-month tuition billing, attendance tracking, and staff accounts. Each enrolled student has a fixed monthly discount of up to KES 4,000; monthly arrears and overpayments carry forward, and programme balance is calculated from the agreed four-month fee less payments.
- **Instructor:** Lesson notes with rich-text editor, assignments grading, quizzes, and cohort announcements.
- **Student:** Modular learning paths, code playground, assignment submissions, fee balance, verifiable certificates, a daily learning streak, and badges for learning milestones.
- **Interactive Code Playground:** In-browser Monaco editor with live HTML/CSS/JS preview and WebContainers.
- **Installable PWA:** Works as a standalone desktop and mobile application via HTTPS.
- **Dark mode:** Switch between light and dark themes from the workspace header; the choice is saved on this device.

## Live Application

- **Production Portal:** [https://lms.modarainstitute.co.ke](https://lms.modarainstitute.co.ke)

## Requirements

- Node.js 20 or later
- npm
- The MODARA LMS API running on `http://localhost:3000` for local development

## Local setup

```sh
npm install
npm run dev
```

Open the Vite URL shown in the terminal (usually `http://localhost:5173`). The development server proxies `/api` requests to `http://localhost:3000`; start the API separately for authentication and application data.

## Production build

```sh
npm ci
npm run build
npm run preview
```

The production files are generated in `dist/`. Configure the production web server to serve these files and proxy `/api` requests to the API origin. Keep the web app and API on the intended trusted origins because authentication uses secure, HTTP-only cookies.

## Tests

Run the login and role-route smoke tests with:

```sh
npm test
```

On successful tests and build on `main`, the web workflow can notify the API repository's
deployment workflow. Configure the `API_REPOSITORY_DISPATCH_TOKEN` Actions secret in this
repository with a fine-grained token that has Contents: write access only to `kiarie-ke/mlms-api`.
The API workflow reruns both repositories' checks before deploying to the VPS.

## Architecture

![LMS frontend architecture](docs/architecture.svg)

## Developed By

Developed and maintained by **Kenneth Kiarie** for the **MODARA School**.

- **GitHub:** [@kiarie-ke](https://github.com/kiarie-ke)
- **Live Platform:** [lms.modarainstitute.co.ke](https://lms.modarainstitute.co.ke)
- **Contact:** [mwangikennethkiarie@gmail.com](mailto:mwangikennethkiarie@gmail.com)
