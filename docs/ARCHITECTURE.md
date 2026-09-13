# Technical Architecture & Interface Contract

This document specifies the technical architecture, data flows, and interface contracts for Attrivance — Customer Retention Intelligence.

---

## 1. Architectural Topology

```
[Browser Client: React 19 SPA]
       │
       ▼ (HTTP / Port 3000)
[Node.js / Express Server (server.ts / dist/server.cjs)]
       │
       ▼ (Internal IPC HTTP / 127.0.0.1:5001)
[Python retention_core Service (retention_core/service.py)]
       ├── ModelManager (HistGradientBoostingClassifier v1.0.0)
       ├── ValidationLayer (Schema sanitizer & bounds checker)
       ├── ScoringEngine (Vectorized probability calculation)
       ├── TreeSHAP Explainer (Feature attribution generator)
       └── PortfolioAnalyticsService (Distribution and queue ranking)
```

---

## 2. API Interface Contract

### `GET /api/health`
Returns runtime status and active model version.
- **Response**: `200 OK`
```json
{
  "status": "healthy",
  "model_version": "1.0.0"
}
```

### `GET /api/model-info`
Returns frozen model parameters, approved predictor list, and allowed category domains.
- **Response**: `200 OK`

### `POST /api/score-single`
Scores a single customer record and evaluates retention flag.
- **Payload**:
```json
{
  "customer_data": { ...18 approved predictors... },
  "threshold": 0.35,
  "include_explanation": true,
  "top_k": 4
}
```
- **Response**: `200 OK`
```json
{
  "success": true,
  "result": {
    "reference_id": "REF-5383",
    "churn_probability": 0.7421,
    "retention_flag": true,
    "threshold_used": 0.35,
    "model_version": "1.0.0",
    "explanation": {
      "top_risk_drivers": [...],
      "top_protective_factors": [...]
    }
  }
}
```

### `POST /api/score-batch`
Accepts a portfolio of records via array or raw CSV text and returns sorted scored records with portfolio summary statistics.
- **Payload**:
```json
{
  "csv_text": "Customer_Age,Gender,...\n45,M,...",
  "threshold": 0.35,
  "top_n": 10
}
```

### `GET /api/demo-portfolio`
Serves a verified cohort sample for zero-configuration exploration.

---

## 3. Data Flow & Security Guardrails

1. **Strict Input Sanitization**:
   - `CLIENTNUM` is extracted only for masking purposes (e.g. `REF-***5383`) and never passed to the estimator.
   - Any leaky or forbidden benchmark columns are stripped before validation.
2. **In-Memory Streaming**:
   - File uploads are read directly into memory buffers, parsed, scored, and returned. No temporary customer files are persisted to disk.
3. **Graceful Subprocess Management**:
   - The Node gateway monitors the Python subprocess lifecycle and executes a clean `SIGTERM` cascade on process exit.
