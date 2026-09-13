import json
import numpy as np
import pandas as pd
from sklearn.model_selection import StratifiedKFold, cross_validate, train_test_split, GridSearchCV
from sklearn.pipeline import Pipeline
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import StandardScaler, OneHotEncoder
from sklearn.dummy import DummyClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier, HistGradientBoostingClassifier
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score, f1_score,
    roc_auc_score, average_precision_score, balanced_accuracy_score,
    make_scorer, confusion_matrix
)

# 1. Load data
clean_path = 'data/processed/BankChurners_cleaned.csv'
df = pd.read_csv(clean_path)

# Verify target encoding
target_col = 'Attrition_Flag'
target_counts_raw = df[target_col].value_counts().to_dict()
print("Raw Target counts:", target_counts_raw)

# Encode target: Existing Customer = 0, Attrited Customer = 1
y = (df[target_col] == 'Attrited Customer').astype(int)
print("Encoded Target counts: 0 (Existing):", (y == 0).sum(), "1 (Attrited):", (y == 1).sum())

# 2. Approved features from Phase 2
num_features = [
    'Total_Trans_Ct', 'Total_Trans_Amt', 'Total_Ct_Chng_Q4_Q1', 'Total_Amt_Chng_Q4_Q1',
    'Total_Revolving_Bal', 'Avg_Utilization_Ratio', 'Contacts_Count_12_mon',
    'Months_Inactive_12_mon', 'Total_Relationship_Count', 'Credit_Limit',
    'Customer_Age', 'Months_on_book', 'Dependent_count'
]

cat_features = [
    'Gender', 'Income_Category', 'Education_Level', 'Marital_Status', 'Card_Category'
]

X = df[num_features + cat_features]
print(f"Total features: {X.shape[1]} ({len(num_features)} numerical, {len(cat_features)} categorical)")

# 3. Train/Test Stratified Split (80/20)
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.20, random_state=42, stratify=y
)

print(f"Training set: N={len(X_train)} (Existing={sum(y_train==0)}, Attrited={sum(y_train==1)}, Rate={y_train.mean():.4f})")
print(f"Holdout Test set: N={len(X_test)} (Existing={sum(y_test==0)}, Attrited={sum(y_test==1)}, Rate={y_test.mean():.4f})")

# 4. Preprocessing Pipelines
# Pipeline for linear models (StandardScaler for numerical, OneHotEncoder for categorical)
preprocessor_linear = ColumnTransformer(
    transformers=[
        ('num', StandardScaler(), num_features),
        ('cat', OneHotEncoder(handle_unknown='ignore', sparse_output=False), cat_features)
    ]
)

# Pipeline for tree models (Passthrough numerical, OneHotEncoder for categorical)
preprocessor_tree = ColumnTransformer(
    transformers=[
        ('num', 'passthrough', num_features),
        ('cat', OneHotEncoder(handle_unknown='ignore', sparse_output=False), cat_features)
    ]
)

# Scoring dictionary for 5-fold Stratified CV
scoring = {
    'accuracy': 'accuracy',
    'balanced_accuracy': 'balanced_accuracy',
    'precision': make_scorer(precision_score, zero_division=0),
    'recall': make_scorer(recall_score, zero_division=0),
    'f1': make_scorer(f1_score, zero_division=0),
    'roc_auc': 'roc_auc',
    'pr_auc': 'average_precision'
}

cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)

def evaluate_model(pipe, name):
    scores = cross_validate(pipe, X_train, y_train, cv=cv, scoring=scoring, return_train_score=True)
    summary = {
        'model_name': name,
        'val_accuracy_mean': float(np.mean(scores['test_accuracy'])),
        'val_accuracy_std': float(np.std(scores['test_accuracy'])),
        'val_balanced_acc_mean': float(np.mean(scores['test_balanced_accuracy'])),
        'val_balanced_acc_std': float(np.std(scores['test_balanced_accuracy'])),
        'val_precision_mean': float(np.mean(scores['test_precision'])),
        'val_precision_std': float(np.std(scores['test_precision'])),
        'val_recall_mean': float(np.mean(scores['test_recall'])),
        'val_recall_std': float(np.std(scores['test_recall'])),
        'val_f1_mean': float(np.mean(scores['test_f1'])),
        'val_f1_std': float(np.std(scores['test_f1'])),
        'val_roc_auc_mean': float(np.mean(scores['test_roc_auc'])),
        'val_roc_auc_std': float(np.std(scores['test_roc_auc'])),
        'val_pr_auc_mean': float(np.mean(scores['test_pr_auc'])),
        'val_pr_auc_std': float(np.std(scores['test_pr_auc'])),
        'train_roc_auc_mean': float(np.mean(scores['train_roc_auc'])),
        'train_pr_auc_mean': float(np.mean(scores['train_pr_auc']))
    }
    return summary

# 5. Baseline: Majority-Class Classifier
dummy_pipe = Pipeline([
    ('pre', preprocessor_tree),
    ('clf', DummyClassifier(strategy='most_frequent'))
])
baseline_results = evaluate_model(dummy_pipe, "Majority Class Baseline (Dummy)")
print("Baseline evaluated.")

# 6 & 7. Candidate Models: Unweighted vs Class-Weighted
# A. Logistic Regression
lr_unweighted = Pipeline([
    ('pre', preprocessor_linear),
    ('clf', LogisticRegression(max_iter=1000, random_state=42))
])
lr_unw_res = evaluate_model(lr_unweighted, "Logistic Regression (Unweighted)")

lr_weighted = Pipeline([
    ('pre', preprocessor_linear),
    ('clf', LogisticRegression(max_iter=1000, class_weight='balanced', random_state=42))
])
lr_w_res = evaluate_model(lr_weighted, "Logistic Regression (Class-Weighted 'balanced')")
print("Logistic Regression evaluated.")

# B. Random Forest
rf_unweighted = Pipeline([
    ('pre', preprocessor_tree),
    ('clf', RandomForestClassifier(n_estimators=100, max_depth=12, min_samples_leaf=2, random_state=42, n_jobs=-1))
])
rf_unw_res = evaluate_model(rf_unweighted, "Random Forest (Unweighted)")

rf_weighted = Pipeline([
    ('pre', preprocessor_tree),
    ('clf', RandomForestClassifier(n_estimators=100, max_depth=12, min_samples_leaf=2, class_weight='balanced', random_state=42, n_jobs=-1))
])
rf_w_res = evaluate_model(rf_weighted, "Random Forest (Class-Weighted 'balanced')")
print("Random Forest evaluated.")

# C. HistGradientBoostingClassifier
hgb_unweighted = Pipeline([
    ('pre', preprocessor_tree),
    ('clf', HistGradientBoostingClassifier(max_iter=150, max_depth=6, min_samples_leaf=20, random_state=42))
])
hgb_unw_res = evaluate_model(hgb_unweighted, "HistGradientBoosting (Unweighted)")

hgb_weighted = Pipeline([
    ('pre', preprocessor_tree),
    ('clf', HistGradientBoostingClassifier(max_iter=150, max_depth=6, min_samples_leaf=20, class_weight='balanced', random_state=42))
])
hgb_w_res = evaluate_model(hgb_weighted, "HistGradientBoosting (Class-Weighted 'balanced')")
print("HistGradientBoosting evaluated.")

# 9. Restrained Hyperparameter Tuning on HistGradientBoosting and Random Forest
# Restrained grid for HistGradientBoosting
param_grid_hgb = {
    'clf__learning_rate': [0.05, 0.1],
    'clf__max_iter': [100, 150, 200],
    'clf__max_depth': [5, 7],
    'clf__min_samples_leaf': [15, 25]
}
grid_hgb = GridSearchCV(
    hgb_unweighted, param_grid_hgb, cv=cv, scoring='average_precision', n_jobs=-1
)
grid_hgb.fit(X_train, y_train)
best_hgb_params = grid_hgb.best_params_
best_hgb_score = grid_hgb.best_score_
print(f"Best HGB PR-AUC: {best_hgb_score:.4f} with params {best_hgb_params}")

# Evaluate tuned HGB
hgb_tuned_pipe = grid_hgb.best_estimator_
hgb_tuned_res = evaluate_model(hgb_tuned_pipe, "HistGradientBoosting (Tuned)")

# Restrained grid for Random Forest
param_grid_rf = {
    'clf__n_estimators': [100, 150],
    'clf__max_depth': [10, 14],
    'clf__min_samples_leaf': [2, 4]
}
grid_rf = GridSearchCV(
    rf_unweighted, param_grid_rf, cv=cv, scoring='average_precision', n_jobs=-1
)
grid_rf.fit(X_train, y_train)
best_rf_params = grid_rf.best_params_
best_rf_score = grid_rf.best_score_
print(f"Best RF PR-AUC: {best_rf_score:.4f} with params {best_rf_params}")

rf_tuned_pipe = grid_rf.best_estimator_
rf_tuned_res = evaluate_model(rf_tuned_pipe, "Random Forest (Tuned)")

# Compile all results
all_results = [
    baseline_results,
    lr_unw_res,
    lr_w_res,
    rf_unw_res,
    rf_w_res,
    rf_tuned_res,
    hgb_unw_res,
    hgb_w_res,
    hgb_tuned_res
]

output = {
    'target_split': {
        'train_size': len(X_train),
        'test_size': len(X_test),
        'train_target_counts': {'0': int((y_train==0).sum()), '1': int((y_train==1).sum())},
        'test_target_counts': {'0': int((y_test==0).sum()), '1': int((y_test==1).sum())}
    },
    'tuning': {
        'hgb_best_params': best_hgb_params,
        'hgb_best_prauc': float(best_hgb_score),
        'rf_best_params': best_rf_params,
        'rf_best_prauc': float(best_rf_score)
    },
    'cv_results': all_results
}

with open('data/processed/phase3_part1_results.json', 'w') as f:
    json.dump(output, f, indent=2)

print("Phase 3 Part 1 modeling completed successfully. Results saved to data/processed/phase3_part1_results.json")
