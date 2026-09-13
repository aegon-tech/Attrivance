"""Configuration settings for Attrivance — Customer Retention Intelligence Core Engine."""

import os
from pathlib import Path

# Base directories
BASE_DIR = Path(__file__).resolve().parent
ARTIFACTS_DIR = BASE_DIR / "artifacts"
MODEL_ARTIFACT_PATH = ARTIFACTS_DIR / "model_v1.0.0.joblib"
METADATA_PATH = ARTIFACTS_DIR / "metadata.json"

# Operating Thresholds
# Validated primary operating threshold balancing high recall with strong precision
PRIMARY_RETENTION_THRESHOLD: float = 0.35

# Validated conservative operating threshold prioritizing high precision
CONSERVATIVE_THRESHOLD: float = 0.50

# Default threshold for scoring operations
DEFAULT_THRESHOLD: float = PRIMARY_RETENTION_THRESHOLD

# Feature Schema Definitions
NUMERICAL_FEATURES = [
    "Total_Trans_Ct",
    "Total_Trans_Amt",
    "Total_Ct_Chng_Q4_Q1",
    "Total_Amt_Chng_Q4_Q1",
    "Total_Revolving_Bal",
    "Avg_Utilization_Ratio",
    "Contacts_Count_12_mon",
    "Months_Inactive_12_mon",
    "Total_Relationship_Count",
    "Credit_Limit",
    "Customer_Age",
    "Months_on_book",
    "Dependent_count"
]

CATEGORICAL_FEATURES = [
    "Gender",
    "Income_Category",
    "Education_Level",
    "Marital_Status",
    "Card_Category"
]

ALL_PREDICTORS = NUMERICAL_FEATURES + CATEGORICAL_FEATURES

# Forbidden columns that must NEVER be passed to the model
FORBIDDEN_COLUMNS = [
    "CLIENTNUM",
    "Avg_Open_To_Buy",
    "Naive_Bayes_Classifier_Attrition_Flag_Card_Category_Contacts_Count_12_mon_Dependent_count_Education_Level_Months_Inactive_12_mon_1",
    "Naive_Bayes_Classifier_Attrition_Flag_Card_Category_Contacts_Count_12_mon_Dependent_count_Education_Level_Months_Inactive_12_mon_2"
]

# Target / Benchmark columns to ignore if present in batch files
BENCHMARK_COLUMNS = [
    "Attrition_Flag"
]

# Valid Category Domains (exact values from dataset)
ALLOWED_CATEGORIES = {
    "Gender": ["F", "M"],
    "Income_Category": [
        "$120K +",
        "$40K - $60K",
        "$60K - $80K",
        "$80K - $120K",
        "Less than $40K",
        "Unknown"
    ],
    "Education_Level": [
        "College",
        "Doctorate",
        "Graduate",
        "High School",
        "Post-Graduate",
        "Uneducated",
        "Unknown"
    ],
    "Marital_Status": [
        "Divorced",
        "Married",
        "Single",
        "Unknown"
    ],
    "Card_Category": [
        "Blue",
        "Gold",
        "Platinum",
        "Silver"
    ]
}

# Numerical Bounds (for sanity and data hygiene checks)
NUMERICAL_BOUNDS = {
    "Total_Trans_Ct": {"min": 0, "max": 250},
    "Total_Trans_Amt": {"min": 0.0, "max": 50000.0},
    "Total_Ct_Chng_Q4_Q1": {"min": 0.0, "max": 10.0},
    "Total_Amt_Chng_Q4_Q1": {"min": 0.0, "max": 10.0},
    "Total_Revolving_Bal": {"min": 0.0, "max": 10000.0},
    "Avg_Utilization_Ratio": {"min": 0.0, "max": 1.0},
    "Contacts_Count_12_mon": {"min": 0, "max": 20},
    "Months_Inactive_12_mon": {"min": 0, "max": 12},
    "Total_Relationship_Count": {"min": 1, "max": 10},
    "Credit_Limit": {"min": 100.0, "max": 150000.0},
    "Customer_Age": {"min": 18, "max": 120},
    "Months_on_book": {"min": 0, "max": 120},
    "Dependent_count": {"min": 0, "max": 10}
}
