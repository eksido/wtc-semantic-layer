#!/usr/bin/env node

const apiBase = process.env.API_BASE || "http://localhost:8088";
const response = await fetch(`${apiBase}/health`);
const payload = await response.json();

if (!response.ok || payload.status !== "ok") {
  throw new Error(`Semantic Layer API is unhealthy: ${JSON.stringify(payload)}`);
}

console.log(JSON.stringify(payload, null, 2));
