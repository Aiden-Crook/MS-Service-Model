import http from 'k6/http';
import { check, sleep } from 'k6';

// Configuration
const BASE_URL = 'http://localhost:3001/api';
const FORM_ID = 'cmklwdgh6000513svqazw9its';
const TARGET_RPM = 10000;
const VUS = 200; // Concurrency level

export const options = {
  scenarios: {
    submission_flood: {
      executor: 'constant-arrival-rate',
      rate: TARGET_RPM / 60, // ~167 submissions per second
      timeUnit: '1s',
      duration: '1m',
      preAllocatedVUs: VUS,
      maxVUs: VUS * 2,
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'], // Less than 1% failure
    http_req_duration: ['p(95)<500'], // 95% of requests under 500ms
  },
};

// Payload generator
function generatePayload() {
  return JSON.stringify({
    data: {
      field_1: `Test User ${__VU}`,
      field_2: `test${__VU}-${Date.now()}@example.com`,
      field_3: 'Load testing submission',
      submitted_at: new Date().toISOString()
    }
  });
}

export default function () {
  const url = `${BASE_URL}/forms/${FORM_ID}/submit`;
  const payload = generatePayload();
  
  const params = {
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'k6-load-test',
    },
  };

  const res = http.post(url, payload, params);

  check(res, {
    'status is 201': (r) => r.status === 201,
    'response has id': (r) => r.json('id') !== undefined,
  });
}
