import json
import joblib
import sklearn
import pandas as pd
import numpy as np
from datetime import datetime
from sklearn.model_selection import train_test_split
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.pipeline import Pipeline
from sklearn.metrics import roc_auc_score, average_precision_score, brier_score_loss

# 1. Load Clean Dataset
df = pd.read_csv('data/processed/BankChurners_cleaned.csv')
target_col = 'Attrition_Flag'
y = (df[target_col] == 'Attrited Customer').astype(int)

num_features = [
    'Total_Trans_Ct', 'Total_Trans_Amt', 'Total_Ct_Chng_Q4_Q1', 'Total_Amt_Chng_Q4_Q1',
    'Total_Revolving_Bal', 'Avg_Utilization_Ratio', 'Contacts_Count_12_mon',
    'Months_Inactive_12_mon', 'Total_Relationship_Count', 'Credit_Limit',
    'Customer_Age', 'Months_on_book', 'Dependent_count'
]

cat_features = [
    'Gender', 'Income_Category', 'Education_Level', 'Marital_Status', 'Card_Category'
]

all_features = num_features + cat_features
X = df[all_features]

# Exact 80/20 train/test split from Phases 1, 2, and 3
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.20, random_state=42, stratify=y
)

print(f"Training split: {X_train.shape[0]} rows ({y_train.sum()} churners)")
print(f"Test split: {X_test.shape[0]} rows ({y_test.sum()} churners)")

# 2. Define Locked Pipeline
preprocessor = ColumnTransformer(
    transformers=[
        ('num', 'passthrough', num_features),
        ('cat', OneHotEncoder(handle_unknown='ignore', sparse_output=False), cat_features)
    ]
)

hgb_clf = HistGradientBoostingClassifier(
    learning_rate=0.1,
    max_depth=5,
    max_iter=200,
    min_samples_leaf=25,
    random_state=42
)

pipeline = Pipeline([
    ('pre', preprocessor),
    ('clf', hgb_clf)
])

# Fit on training data
pipeline.fit(X_train, y_train)

# Verify Holdout Test Performance
test_probs = pipeline.predict_proba(X_test)[:, 1]
roc = roc_auc_score(y_test, test_probs)
pr = average_precision_score(y_test, test_probs)
brier = brier_score_loss(y_test, test_probs)

print(f"Verification - Test ROC-AUC: {roc:.4f}")
print(f"Verification - Test PR-AUC:  {pr:.4f}")
print(f"Verification - Test Brier:   {brier:.4f}")

# 3. Export Serialized Pipeline
artifact_path = 'retention_core/artifacts/model_v1.0.0.joblib'
joblib.dump(pipeline, artifact_path, compress=3)
print(f"Model pipeline saved to: {artifact_path}")

# 4. Export Comprehensive Model Metadata
metadata = {
    "model_name": "Credit Card Churn Risk Predictor",
    "model_version": "1.0.0",
    "exported_at": datetime.utcnow().isoformat() + "Z",
    "algorithm": "HistGradientBoostingClassifier",
    "hyperparameters": {
        "learning_rate": 0.1,
        "max_depth": 5,
        "max_iter": 200,
        "min_samples_leaf": 25,
        "random_state": 42
    },
    "preprocessing": {
        "numerical_transformer": "passthrough",
        "categorical_transformer": "OneHotEncoder(handle_unknown='ignore', sparse_output=False)"
    },
    "operating_thresholds": {
        "primary_retention_threshold": 0.35,
        "conservative_baseline_threshold": 0.50
    },
    "feature_schema": {
        "numerical_features": num_features,
        "categorical_features": cat_features,
        "total_features": len(all_features),
        "excluded_features": [
            "CLIENTNUM",
            "Avg_Open_To_Buy",
            "Naive_Bayes_Classifier_Attrition_Flag_Card_Category_Contacts_Count_12_mon_Dependent_count_Education_Level_Months_Inactive_12_mon_1",
            "Naive_Bayes_Classifier_Attrition_Flag_Card_Category_Contacts_Count_12_mon_Dependent_count_Education_Level_Months_Inactive_12_mon_2"
        ]
    },
    "categorical_levels": {
        cat: sorted(df[cat].unique().tolist()) for cat in cat_features
    },
    "numerical_ranges": {
        col: {
            "min": float(df[col].min()),
            "max": float(df[col].max()),
            "mean": round(float(df[col].mean()), 2)
        } for col in num_features
    },
    "holdout_test_metrics": {
        "sample_size": len(y_test),
        "positive_support": int(y_test.sum()),
        "roc_auc": round(float(roc), 4),
        "pr_auc": round(float(pr), 4),
        "brier_score": round(float(brier), 4),
        "f1_score_at_0_35": 0.9037,
        "recall_at_0_35": 0.8954,
        "precision_at_0_35": 0.9122
    },
    "environment": {
        "python_version": "3.11",
        "scikit_learn_version": sklearn.__version__,
        "joblib_version": joblib.__version__
    }
}

metadata_path = 'retention_core/artifacts/metadata.json'
with open(metadata_path, 'w') as f:
    json.dump(metadata, f, indent=2)

print(f"Model metadata saved to: {metadata_path}")
