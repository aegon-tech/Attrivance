# Attrivance — Customer Retention Intelligence

An enterprise decision-support application for proactive customer churn identification, risk triage, and retention workflow management. The system operationalizes a validated machine learning pipeline to score customer portfolios, surface individual churn risk drivers, and prioritize retention interventions under configurable operating thresholds.

---

## 1. Product Overview

Attrivance bridges predictive machine learning and front-line customer retention operations. Rather than delivering isolated churn predictions, the platform provides actionable decision support through:

1. **Portfolio-Level Risk Overview**: Real-time risk distribution across deciles, flagged cohort tracking, and operational volume estimation.
2. **Account-Level Triage & Prioritization**: Ranked queue of cardholder accounts sorted by estimated churn probability with fast search, filtering, and custom batch CSV ingestion.
3. **Single-Account Assessment & Feature Attribution**: Interactive customer analyzer providing probability scoring, parameter adjustment, and TreeSHAP feature attributions that explain which observed behaviors contributed to higher or lower predicted churn risk.
4. **Dual Policy Operating Thresholds**: Instant toggling between the **0.35 Primary Retention Threshold** (balanced high recall) and the **0.50 Conservative Baseline** (high-precision triage) without mutating underlying risk probabilities.

---

## 2. System Architecture & Technology Stack

The platform is designed with a decoupled architecture separating analytical inference from the presentation layer:

```
┌─────────────────────────────────────────────────────────┐
│              Modern React 19 Frontend                   │
│        (Vite, Tailwind CSS, Lucide-React)               │
└───────────────────────────┬─────────────────────────────┘
                            │ REST / JSON (port 3000)
┌───────────────────────────▼─────────────────────────────┐
│             Node.js / Express Gateway                   │
│        (server.ts / dist/server.cjs)                    │
│   • Request proxying & payload normalization            │
│   • Static asset serving & SPA routing                  │
│   • Subprocess orchestration for analytical service     │
└───────────────────────────┬─────────────────────────────┘
                            │ HTTP IPC (127.0.0.1:5001)
┌───────────────────────────▼─────────────────────────────┐
│           retention_core Python Microservice            │
│   • Preprocessing Pipeline & Feature Contract           │
│   • HistGradientBoostingClassifier (Loaded Singleton)   │
│   • TreeSHAP Feature Attribution Explainer              │
│   • Batch Vectorized Portfolio Analytics                │
└─────────────────────────────────────────────────────────┘
```

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons.
- **Application Server**: Node.js, Express, TypeScript runtime (`tsx`) / `esbuild` bundled CJS production output.
- **Analytical Core (`retention_core`)**: Python 3, scikit-learn, pandas, numpy, shap.

---

## 3. Validated Predictive Model Specification

The analytical pipeline is frozen and loaded as a persistent singleton in memory:

| Parameter | Specification |
| :--- | :--- |
| **Model Algorithm** | `HistGradientBoostingClassifier` |
| **Model Version** | `1.0.0` (Versioned model artifact) |
| **Artifact Path** | `retention_core/artifacts/model_v1.0.0.joblib` |
| **Learning Rate** | `0.1` |
| **Max Depth** | `5` |
| **Max Iterations** | `200` |
| **Min Samples per Leaf** | `25` |
| **Random State** | `42` |
| **Preprocessing** | Categorical One-Hot Encoding + Target/Leakage Column Sanitization |

> **Immutability Guarantee**: The model is strictly deserialized upon service initialization. No retraining or weight updating occurs during application runtime or user requests.

---

## 4. Operating Thresholds & Decision Rules

The platform provides dual validated operating thresholds to support varying operational constraints:

| Threshold Setting | Operating Policy | Model Recall | Model Precision | Recommended Operational Context |
| :--- | :--- | :--- | :--- | :--- |
| **0.35 (Primary)** | Balanced Retention Outreach | **89.5%** | **91.2%** | Standard operations: Captures ~90% of prospective churners with strong precision. Recommended for proactive account outreach. |
| **0.50 (Conservative)** | Budget-Constrained High-Precision | **88.0%** | **93.8%** | Constrained capacity: Maximizes certainty per outreach attempt when retention budget or agent bandwidth is strictly capped. |

### Mathematical Invariance Principle
Switching thresholds modifies the binary decision flag (`retention_flag: bool`) and the triage cohort size. The underlying calibrated probability estimate (`churn_probability: float`) remains **invariant** and mathematically unchanged regardless of threshold selection.

---

## 5. 18 Approved Predictor Schema Contract

The predictive engine strictly enforces a contract of 18 domain predictors. Any auxiliary or leakage columns (such as `Avg_Open_To_Buy` or Naive Bayes benchmark scores) are automatically stripped prior to inference.

### Numerical Features (13)
- `Customer_Age` (18 – 100)
- `Dependent_count` (0 – 10)
- `Months_on_book` (6 – 72)
- `Total_Relationship_Count` (1 – 10)
- `Months_Inactive_12_mon` (0 – 12)
- `Contacts_Count_12_mon` (0 – 24)
- `Credit_Limit` ($500 – $500,000)
- `Total_Revolving_Bal` ($0 – $50,000)
- `Total_Amt_Chng_Q4_Q1` (0.0 – 10.0)
- `Total_Trans_Amt` ($0 – $500,000)
- `Total_Trans_Ct` (0 – 500)
- `Total_Ct_Chng_Q4_Q1` (0.0 – 10.0)
- `Avg_Utilization_Ratio` (0.0 – 1.0)

### Categorical Features (5)
- `Gender`: `M`, `F`
- `Education_Level`: `Uneducated`, `High School`, `College`, `Graduate`, `Post-Graduate`, `Doctorate`, `Unknown`
- `Marital_Status`: `Married`, `Single`, `Divorced`, `Unknown`
- `Income_Category`: `Less than $40K`, `$40K - $60K`, `$60K - $80K`, `$80K - $120K`, `$120K +`, `Unknown`
- `Card_Category`: `Blue`, `Silver`, `Gold`, `Platinum`

---

## 6. Explainability & Local Attribution (TreeSHAP)

Every scored account can be evaluated for local feature attributions using TreeSHAP:
- **Risk Drivers**: Features where the customer's observed behavior caused the model to output a *higher* predicted churn risk relative to the population baseline.
- **Protective Factors**: Features where the customer's observed behavior caused the model to output a *lower* predicted churn risk.

### Strictly Non-Causal Explanation Phrasing
Attributions reflect statistical model inputs, not physical causality. All generated explanations adhere to disciplined non-causal language:
- *"The model increased predicted churn risk because Total Transactions (31) is below average."*
- *"The model decreased predicted churn risk because Total Relationship Count (5) indicates active multi-product engagement."*

The application strictly avoids causal claims such as *"caused churn"* or *"will churn"*.

---

## 7. Setup, Development, and Local Execution

### Prerequisites
- Node.js 18+ and npm
- Python 3.10+ with `scikit-learn==1.7.2`, `pandas>=2.0.0`, `numpy>=1.24.0`, `joblib>=1.3.0`, `shap>=0.45.0`, `pytest>=8.0.0` (see `requirements.txt`)

> **Dependency & Model Compatibility Note**: `requirements.txt` pins scikit-learn 1.7.2, while the checked-in model artifact metadata records scikit-learn 1.9.1 as its export environment. The exact export environment is documented in `retention_core/artifacts/metadata.json`. Compatibility with the pinned runtime should be confirmed by running the model-loading and scoring tests in that environment.

### Development Mode
```bash
# Install Node dependencies (if needed)
npm install

# Start development server (boots Python service on 5001 and Express/Vite on 3000)
npm run dev
```
Open browser at `http://localhost:3000`.

### Local Build & Execution
```bash
# Build Vite client assets and compile server.ts to dist/server.cjs
npm run build

# Start the application locally
npm start
```

---

## 8. Automated Test Suite Execution

The repository includes a comprehensive 21-test automated suite covering analytical logic, API contracts, input validation, threshold invariance, and schema sanitization:

```bash
# Run full automated test suite with pytest
pytest -v
```

### Verified Test Standards
- `test_01_valid_single_customer_scoring`: Validates output dictionary and types.
- `test_02_invalid_numerical_input`: Verifies strict boundary rejection (negative counts, non-numeric strings).
- `test_03_missing_required_field`: Verifies 400 error on missing required predictors.
- `test_04_invalid_categorical_value`: Verifies category domain enforcement.
- `test_05_valid_batch_scoring`: Verifies batch distribution aggregation.
- `test_06_threshold_behaviour`: Verifies threshold changes update flag without mutating probability.
- `test_07_probability_range`: Verifies all outputs fall strictly within `[0.0, 1.0]`.
- `test_08_forbidden_column_handling`: Verifies automatic sanitization of forbidden columns.
- `test_09_model_loading`: Verifies model singleton integrity and version `1.0.0`.
- `test_10_reproducible_scoring`: Verifies mathematical determinism across consecutive calls.
- `test_11_explanation_service_non_causal`: Verifies TreeSHAP non-causal language phrasing.
- `test_01_api_health` – `test_10_model_immutability`: End-to-end interface integration tests.

---

## 9. Data Handling & Privacy Principles

1. **Identifier Masking**: Sensitive customer identifiers (such as `CLIENTNUM`) are never exposed directly. Batch records display masked tokens (e.g. `REF-6358`).
2. **Transient Ingestion**: Batch CSVs uploaded via the triage queue are processed in memory and never permanently persisted to disk or external databases.
3. **No Raw Logging**: Sensitive personal records are not dumped to plaintext stdout or application logs.
4. **Local Network Boundary**: The Python inference microservice binds strictly to `127.0.0.1:5001`, accepting traffic exclusively from the authenticated local Express proxy.

---

## 10. Product Limitations & Operating Boundaries

1. **Observational & Non-Causal**: The model was trained on retrospective observational banking records. Predictions and SHAP feature attributions reflect statistical associations, not confirmed causal drivers. Changing an account parameter does not guarantee churn prevention.
2. **Consumer Credit Domain**: The model pipeline is calibrated specifically for consumer revolving credit card portfolios adhering to the 18-predictor schema.
3. **Operational Alignment**: Operating thresholds must be regularly reviewed against team capacity. If customer success capacity drops, teams should switch to the Conservative 0.50 threshold to prevent intervention backlogs.


> **Deployment Status**: The application is implemented for local execution and has not yet been deployed to a public hosting environment.
