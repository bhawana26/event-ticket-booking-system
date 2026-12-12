# Test report

**Run date:** December 13, 2026  
**Environment:** Windows, Node.js v26.15.0, npm 10.8.1. `JWT_SECRET` was loaded from `backend/.env`; `BOOKING_TEST_DATABASE_URL` was supplied to the test process as a dedicated database URL ending in `_test`.

Both backend and frontend test suites passed. Backend PostgreSQL integration tests ran against the dedicated test database ending in `_test`.

## Backend

**Command** (from `backend/`):

```sh
node -r dotenv/config ./node_modules/jest/bin/jest.js --coverage --runInBand --coverageReporters=text --coverageReporters=json-summary
```

| Result | Count |
| --- | ---: |
| Test suites passed | 7 |
| Tests passed | 39 |
| Snapshots | 0 |

| Coverage metric | Covered | Total | Coverage |
| --- | ---: | ---: | ---: |
| Statements | 421 | 508 | 82.87% |
| Branches | 65 | 109 | 59.63% |
| Functions | 93 | 106 | 87.73% |
| Lines | 383 | 468 | 81.83% |

## Frontend

**Command** (from `frontend/`):

```sh
npm test -- --coverage --coverage.reporter=text-summary --coverage.reporter=json-summary
```

| Result | Count |
| --- | ---: |
| Test files passed | 7 |
| Tests passed | 20 |

| Coverage metric | Covered | Total | Coverage |
| --- | ---: | ---: | ---: |
| Statements | 393 | 464 | 84.69% |
| Branches | 270 | 354 | 76.27% |
| Functions | 116 | 123 | 94.30% |
| Lines | 379 | 449 | 84.40% |
