# Customer Churn & Retention Analytics Core Engine

## 1. Product Overview
The Retention Core Engine is a decoupled, production-grade scoring and analytics framework for customer churn risk prediction and proactive retention decision support. It packages the validated gradient boosting model pipeline, strict schema validation, threshold configuration, local TreeSHAP explainability, and batch portfolio analytics into a modular Python engine.

---

## 2. Product Architecture & Data Flow

```text
[ Incoming Customer / Portfolio Data ]
                  │
                  ▼
      [ Schema Validation Layer ]
      ├── 18 Approved Predictors Required
      ├── Type & Plausible Boundary Checks
      ├── Categorical Domain Enforcement
      └── Forbidden Columns Stripped (CLIENTNUM, Avg_Open_To_Buy, Naive_Bayes_*)
                  │
                  ▼
  [ Serialized Production Pipeline ] (HistGradientBoostingClassifier v1.0.0)
      ├── Numerical: Passthrough
      └── Categorical: OneHotEncoder(handle_unknown='ignore')
                  │
                  ▼
      [ Churn Probability Engine ]
      └── Continuous Probability p ∈ [0.0, 1.0]
                  │
                  ▼
     [ Threshold Evaluation Layer ]
      ├── Primary Operational Threshold: τ = 0.35 (High-Recall Retention)
      └── Conservative Baseline: τ = 0.50 (High-Precision Triage)
                  │
                  ▼
        [ Retention Flagging ]
      └── Flag = (p ≥ τ)
                  │
         ┌────────┴────────┐
         ▼                 ▼
[ Local TreeSHAP ]    [ Portfolio Analytics ]
├── Risk Drivers      ├── Distribution Summary
└── Protective Factors└── Top-Risk Priority Queue
```

---

## 3. Technology Stack & Decision Rationale

| Component | Technology | Rationale |
| :--- | :--- | :--- |
| **Language Runtime** | Python 3.11 | Native ecosystem for scikit-learn, joblib, and TreeSHAP. |
| **Predictive Engine** | `scikit-learn` (`HistGradientBoostingClassifier`) | Native handling of non-linear branch interactions, high computational speed, low memory footprint. |
| **Model Serialization** | `joblib` | Fast compressed binary persistence; enables zero-retraining startup. |
| **Explainability** | `shap.TreeExplainer` | Exact local feature attributions calculated on tree leaves without sampling approximations. |
| **Data Processing** | `pandas` & `numpy` | High-throughput vectorized matrix operations for portfolio batch scoring. |
| **Testing** | `unittest` & `pytest` | Standardized test discovery and assertion framework. |

---

## 4. Input Schema Contract

The engine enforces an exact contract requiring **18 predictors** (13 numerical, 5 categorical):

### Numerical Predictors (13):
1. `Total_Trans_Ct` (Integer $\ge 0$): Total transaction count in past 12 months.
2. `Total_Trans_Amt` (Float $\ge 0$): Total transaction amount in past 12 months ($).
3. `Total_Ct_Chng_Q4_Q1` (Float $\ge 0$): Ratio of change in transaction count (Q4 over Q1).
4. `Total_Amt_Chng_Q4_Q1` (Float $\ge 0$): Ratio of change in transaction amount (Q4 over Q1).
5. `Total_Revolving_Bal` (Float $\ge 0$): Total revolving balance ($).
6. `Avg_Utilization_Ratio` (Float $\in [0.0, 1.0]$): Average card credit utilization ratio.
7. `Contacts_Count_12_mon` (Integer $\ge 0$): Number of contacts with customer support in 12 months.
8. `Months_Inactive_12_mon` (Integer $\ge 0$): Number of inactive months in past 12 months.
9. `Total_Relationship_Count` (Integer $\ge 1$): Total number of bank products held by customer.
10. `Credit_Limit` (Float $\ge 100$): Customer credit limit ($).
11. `Customer_Age` (Integer $\ge 18$): Customer age in years.
12. `Months_on_book` (Integer $\ge 0$): Account tenure in months.
13. `Dependent_count` (Integer $\ge 0$): Number of financial dependents.

### Categorical Predictors (5):
1. `Gender`: `["F", "M"]`
2. `Income_Category`: `["$120K +", "$40K - $60K", "$60K - $80K", "$80K - $120K", "Less than $40K", "Unknown"]`
3. `Education_Level`: `["College", "Doctorate", "Graduate", "High School", "Post-Graduate", "Uneducated", "Unknown"]`
4. `Marital_Status`: `["Divorced", "Married", "Single", "Unknown"]`
5. `Card_Category`: `["Blue", "Gold", "Platinum", "Silver"]`

### Forbidden Columns (Strictly Stripped):
- `CLIENTNUM`: Anonymized and stripped; never passed to the predictive pipeline.
- `Avg_Open_To_Buy`: High collinear identity ($Credit\_Limit - Total\_Revolving\_Bal$).
- `Naive_Bayes_Classifier_*`: Benchmark leakage columns.

---

## 5. Model Loading Strategy
- **Artifact Location**: `retention_core/artifacts/model_v1.0.0.joblib`
- **Metadata Location**: `retention_core/artifacts/metadata.json`
- **Zero Retraining on Startup**: The pipeline is pre-fitted and loaded via `ModelManager` (thread-safe singleton pattern). Once loaded in memory, scoring calls execute in $< 5\text{ms}$ per record.

---

## 6. Threshold Configuration
- **Primary Operational Threshold ($\tau = 0.35$)**:
  - Validated in Phase 3 for proactive retention outreach.
  - Achieves **$89.54\%$ Recall** and **$91.22\%$ Precision** on holdout test data.
- **Conservative Baseline ($\tau = 0.50$)**:
  - High-precision triage setting (**$93.77\%$ Precision**, $88.00\%$ Recall).
- Thresholds are decoupled from the model binary, allowing runtime configuration per scoring request.

---

## 7. Local Explainability Interface
The explanation service decomposes individual risk scores into:
- **Top Risk Drivers**: Factors with $\phi > 0$ pushing the score toward churn, ranked by magnitude.
- **Top Protective Factors**: Factors with $\phi < 0$ pulling the score toward retention.
- **Strict Non-Causal Standard**: All generated textual diagnostics use objective associative phrasing (*"The model increased predicted churn risk because [feature] is [value]"*), never claiming causal mechanisms.

---

## 8. CLI Usage & Verification

### Score a Single Customer (JSON):
```bash
python3 -m retention_core.cli score-single --input customer.json --threshold 0.35 --explain
```

### Score a Batch Portfolio (CSV):
```bash
python3 -m retention_core.cli score-batch --input portfolio.csv --threshold 0.35 --output scored_output.json
```

### Run Test Suite:
```bash
python3 -m pytest tests/test_retention_core.py -v
```
All 11 unit and integration tests pass verifying single-record scoring, validation rules, batch processing, threshold sensitivity, forbidden-column stripping, model versioning, and explanation phrasing.
