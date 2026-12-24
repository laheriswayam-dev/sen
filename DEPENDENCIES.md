# EDU-INSIGHT Dependency and External-Service Log

**Source of truth:** `package.json` and `package-lock.json` for installed JavaScript dependencies; `README.md` and source paths for service usage.

## Runtime dependencies

| Dependency | Version declaration | Use |
|---|---|---|
| `next` | `14.2.15` | Web framework and App Router |
| `react`, `react-dom` | `^18.3.1` | UI runtime |
| `mongoose` | `^9.11.1` | MongoDB object modeling and persistence |
| `jose` | `^6.2.12` | JWT signing and verification |
| `bcryptjs` | `^3.0.3` | Password hashing/verification |
| `zod` | `^4.6.5` | Request and configuration validation |
| `papaparse` | `^5.7.0` | CSV parsing |
| `recharts` | `^2.13.0` | Data visualization |
| `lucide-react`, `clsx`, `tailwind-merge`, `class-variance-authority` | See `package.json` | UI primitives, class composition, and icons |

## Development and verification dependencies

TypeScript, ESLint/Next ESLint configuration, Tailwind/PostCSS, React type packages, Node types, and Playwright are declared in `package.json`. Python tooling under `ml/` is present but its environment and exact package lock are not documented in this repository.

## External services and network calls

- MongoDB/MongoDB Atlas through `MONGODB_URI` and Mongoose.
- Google Gemini REST API through `src/lib/ai/gemini.ts`.
- ERP endpoints through connector configuration; the simulated connector is local.
- Vercel is described in README deployment guidance, but deployment is not verified here.

## Change policy

- No dependency was added or upgraded in the governance phase.
- Provider/API version claims must be checked against the installed package and approved environment before implementation.
- New network calls require explicit review under `CONSTRAINTS.md`.
- Security updates must include impact analysis and relevant tests.
