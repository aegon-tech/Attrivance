import json
import numpy as np
import pandas as pd
from sklearn.model_selection import StratifiedKFold, cross_val_predict, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import StandardScaler, OneHotEncoder
from sklearn.dummy import DummyClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier, HistGradientBoostingClassifier
from sklearn.metrics import (
    accuracy_score, balanced_accuracy_score, precision_score, recall_score, f1_score,
    roc_auc_score, average_precision_score, confusion_matrix, brier_score_loss,
    precision_recall_curve, roc_curve
)
from sklearn.calibration import calibration_curve

# 1. Load Data
clean_path = 'data/processed/BankChurners_cleaned.csv'
df = pd.read_csv(clean_path)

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

X = df[num_features + cat_features]

# Exact 80/20 train/test split from Part 1
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.20, random_state=42, stratify=y
)

print(f"Train size: {len(X_train)} (Positive: {y_train.sum()})")
print(f"Test size: {len(X_test)} (Positive: {y_test.sum()})")

# 2. Preprocessing
preprocessor_linear = ColumnTransformer(
    transformers=[
        ('num', StandardScaler(), num_features),
        ('cat', OneHotEncoder(handle_unknown='ignore', sparse_output=False), cat_features)
    ]
)

preprocessor_tree = ColumnTransformer(
    transformers=[
        ('num', 'passthrough', num_features),
        ('cat', OneHotEncoder(handle_unknown='ignore', sparse_output=False), cat_features)
    ]
)

# 3. Finalists Definitions (from Part 1)
finalists = {
    'Majority Baseline': Pipeline([
        ('pre', preprocessor_tree),
        ('clf', DummyClassifier(strategy='most_frequent'))
    ]),
    'Logistic Regression (Unweighted)': Pipeline([
        ('pre', preprocessor_linear),
        ('clf', LogisticRegression(max_iter=1000, random_state=42))
    ]),
    'Logistic Regression (Balanced)': Pipeline([
        ('pre', preprocessor_linear),
        ('clf', LogisticRegression(max_iter=1000, class_weight='balanced', random_state=42))
    ]),
    'Random Forest (Tuned)': Pipeline([
        ('pre', preprocessor_tree),
        ('clf', RandomForestClassifier(n_estimators=150, max_depth=14, min_samples_leaf=2, random_state=42, n_jobs=-1))
    ]),
    'Random Forest (Balanced)': Pipeline([
        ('pre', preprocessor_tree),
        ('clf', RandomForestClassifier(n_estimators=100, max_depth=12, min_samples_leaf=2, class_weight='balanced', random_state=42, n_jobs=-1))
    ]),
    'HistGradientBoosting (Default Unweighted)': Pipeline([
        ('pre', preprocessor_tree),
        ('clf', HistGradientBoostingClassifier(max_iter=150, max_depth=6, min_samples_leaf=20, random_state=42))
    ]),
    'HistGradientBoosting (Balanced)': Pipeline([
        ('pre', preprocessor_tree),
        ('clf', HistGradientBoostingClassifier(max_iter=150, max_depth=6, min_samples_leaf=20, class_weight='balanced', random_state=42))
    ]),
    'HistGradientBoosting (Tuned)': Pipeline([
        ('pre', preprocessor_tree),
        ('clf', HistGradientBoostingClassifier(learning_rate=0.1, max_depth=5, max_iter=200, min_samples_leaf=25, random_state=42))
    ])
}

# 4. Refit on X_train and Evaluate on X_test (ONE-TIME EVALUATION)
holdout_metrics = {}

for name, model in finalists.items():
    # Fit strictly on train
    model.fit(X_train, y_train)
    
    # Predict on test
    y_pred = model.predict(X_test)
    if hasattr(model, "predict_proba"):
        y_prob = model.predict_proba(X_test)[:, 1]
    else:
        y_prob = np.zeros_like(y_pred, dtype=float)
        
    cm = confusion_matrix(y_test, y_pred)
    tn, fp, fn, tp = cm.ravel()
    
    acc = accuracy_score(y_test, y_pred)
    b_acc = balanced_accuracy_score(y_test, y_pred)
    prec = precision_score(y_test, y_pred, zero_division=0)
    rec = recall_score(y_test, y_pred, zero_division=0)
    f1 = f1_score(y_test, y_pred, zero_division=0)
    spec = tn / (tn + fp) if (tn + fp) > 0 else 0.0
    
    if hasattr(model, "predict_proba") and name != 'Majority Baseline':
        roc = roc_auc_score(y_test, y_prob)
        pr = average_precision_score(y_test, y_prob)
        brier = brier_score_loss(y_test, y_prob)
    else:
        roc = 0.5000
        pr = float(y_test.mean())
        brier = brier_score_loss(y_test, np.zeros_like(y_test))
        
    holdout_metrics[name] = {
        'accuracy': float(acc),
        'balanced_accuracy': float(b_acc),
        'precision': float(prec),
        'recall': float(rec),
        'f1_score': float(f1),
        'specificity': float(spec),
        'roc_auc': float(roc),
        'pr_auc': float(pr),
        'brier_score': float(brier),
        'confusion_matrix': {
            'tn': int(tn), 'fp': int(fp), 'fn': int(fn), 'tp': int(tp)
        },
        'test_support': {
            'total': len(y_test), 'positive': int(y_test.sum()), 'negative': int((y_test==0).sum())
        }
    }

# 5. Threshold Analysis using ONLY Training Data (5-fold Out-Of-Fold CV Predictions)
cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)

# Focus threshold analysis on the top candidates: HGB (Tuned) and HGB (Balanced)
hgb_tuned_model = finalists['HistGradientBoosting (Tuned)']
oof_probs_hgb_tuned = cross_val_predict(hgb_tuned_model, X_train, y_train, cv=cv, method='predict_proba')[:, 1]

hgb_balanced_model = finalists['HistGradientBoosting (Balanced)']
oof_probs_hgb_balanced = cross_val_predict(hgb_balanced_model, X_train, y_train, cv=cv, method='predict_proba')[:, 1]

rf_tuned_model = finalists['Random Forest (Tuned)']
oof_probs_rf_tuned = cross_val_predict(rf_tuned_model, X_train, y_train, cv=cv, method='predict_proba')[:, 1]

thresholds = [0.10, 0.15, 0.20, 0.25, 0.30, 0.35, 0.40, 0.45, 0.50, 0.55, 0.60, 0.65, 0.70, 0.75, 0.80]

def analyze_thresholds(y_true, y_probs, model_label):
    results = []
    n_pos = sum(y_true)
    n_neg = len(y_true) - n_pos
    total = len(y_true)
    for t in thresholds:
        preds = (y_probs >= t).astype(int)
        cm = confusion_matrix(y_true, preds)
        tn, fp, fn, tp = cm.ravel()
        prec = tp / (tp + fp) if (tp + fp) > 0 else 0.0
        rec = tp / (tp + fn) if (tp + fn) > 0 else 0.0
        f1 = 2 * prec * rec / (prec + rec) if (prec + rec) > 0 else 0.0
        spec = tn / (tn + fp) if (tn + fp) > 0 else 0.0
        flagged = int(tp + fp)
        flagged_rate = flagged / total
        results.append({
            'threshold': round(t, 2),
            'tp': int(tp), 'fp': int(fp), 'fn': int(fn), 'tn': int(tn),
            'precision': round(float(prec), 4),
            'recall': round(float(rec), 4),
            'f1_score': round(float(f1), 4),
            'specificity': round(float(spec), 4),
            'customers_flagged': flagged,
            'flagged_rate_pct': round(flagged_rate * 100, 2),
            'lift': round((prec / (n_pos / total)), 2) if n_pos > 0 else 1.0
        })
    return results

train_threshold_hgb_tuned = analyze_thresholds(y_train.values, oof_probs_hgb_tuned, "HGB Tuned (OOF CV)")
train_threshold_hgb_balanced = analyze_thresholds(y_train.values, oof_probs_hgb_balanced, "HGB Balanced (OOF CV)")

# Find provisional optimal thresholds on training OOF:
# 1. Best F1 threshold
best_f1_t_idx = max(range(len(train_threshold_hgb_tuned)), key=lambda i: train_threshold_hgb_tuned[i]['f1_score'])
optimal_f1_threshold = train_threshold_hgb_tuned[best_f1_t_idx]['threshold']

# 2. High-Recall operational threshold (targeting >= 93% recall with maximum precision)
high_recall_candidates = [item for item in train_threshold_hgb_tuned if item['recall'] >= 0.93]
if high_recall_candidates:
    high_recall_threshold = max(high_recall_candidates, key=lambda x: x['precision'])['threshold']
else:
    high_recall_threshold = 0.30

print(f"Optimal F1 threshold on training OOF: {optimal_f1_threshold} (F1: {train_threshold_hgb_tuned[best_f1_t_idx]['f1_score']})")
print(f"High-Recall operational threshold on training OOF: {high_recall_threshold}")

# 6. Evaluate Locked Thresholds ONCE on Holdout Test Set
test_probs_hgb_tuned = finalists['HistGradientBoosting (Tuned)'].predict_proba(X_test)[:, 1]

def evaluate_locked_threshold(y_true, y_probs, threshold):
    preds = (y_probs >= threshold).astype(int)
    cm = confusion_matrix(y_true, preds)
    tn, fp, fn, tp = cm.ravel()
    prec = precision_score(y_true, preds, zero_division=0)
    rec = recall_score(y_true, preds, zero_division=0)
    f1 = f1_score(y_true, preds, zero_division=0)
    spec = tn / (tn + fp)
    acc = accuracy_score(y_true, preds)
    b_acc = balanced_accuracy_score(y_true, preds)
    return {
        'threshold': threshold,
        'tp': int(tp), 'fp': int(fp), 'fn': int(fn), 'tn': int(tn),
        'accuracy': float(acc),
        'balanced_accuracy': float(b_acc),
        'precision': float(prec),
        'recall': float(rec),
        'f1_score': float(f1),
        'specificity': float(spec),
        'flagged_count': int(tp + fp),
        'flagged_pct': float((tp + fp) / len(y_true) * 100),
        'lift': float(prec / (sum(y_true) / len(y_true)))
    }

locked_thresh_eval_standard = evaluate_locked_threshold(y_test.values, test_probs_hgb_tuned, 0.50)
locked_thresh_eval_opt_f1 = evaluate_locked_threshold(y_test.values, test_probs_hgb_tuned, optimal_f1_threshold)
locked_thresh_eval_high_recall = evaluate_locked_threshold(y_test.values, test_probs_hgb_tuned, high_recall_threshold)

# 7. Probability Calibration Analysis
prob_true_hgb, prob_pred_hgb = calibration_curve(y_test, test_probs_hgb_tuned, n_bins=10, strategy='uniform')
prob_true_rf, prob_pred_rf = calibration_curve(y_test, finalists['Random Forest (Tuned)'].predict_proba(X_test)[:, 1], n_bins=10, strategy='uniform')
prob_true_lr, prob_pred_lr = calibration_curve(y_test, finalists['Logistic Regression (Unweighted)'].predict_proba(X_test)[:, 1], n_bins=10, strategy='uniform')

calibration_data = {
    'HGB_Tuned': {
        'brier_score': float(brier_score_loss(y_test, test_probs_hgb_tuned)),
        'prob_pred': [float(x) for x in prob_pred_hgb],
        'prob_true': [float(x) for x in prob_true_hgb]
    },
    'RF_Tuned': {
        'brier_score': float(brier_score_loss(y_test, finalists['Random Forest (Tuned)'].predict_proba(X_test)[:, 1])),
        'prob_pred': [float(x) for x in prob_pred_rf],
        'prob_true': [float(x) for x in prob_true_rf]
    },
    'LR_Unweighted': {
        'brier_score': float(brier_score_loss(y_test, finalists['Logistic Regression (Unweighted)'].predict_proba(X_test)[:, 1])),
        'prob_pred': [float(x) for x in prob_pred_lr],
        'prob_true': [float(x) for x in prob_true_lr]
    }
}

# 8. Top-Risk Portfolio Decile / Coverage Analysis (Lift & Cumulative Capture)
df_risk = pd.DataFrame({
    'y_true': y_test.values,
    'prob': test_probs_hgb_tuned
}).sort_values('prob', ascending=False).reset_index(drop=True)

total_test_churners = y_test.sum()
total_test_customers = len(y_test)
baseline_prevalence = total_test_churners / total_test_customers

coverage_levels = [0.05, 0.10, 0.15, 0.20, 0.25, 0.30, 0.40, 0.50]
coverage_table = []

for cov in coverage_levels:
    k = int(round(cov * total_test_customers))
    top_k = df_risk.iloc[:k]
    captured_churners = int(top_k['y_true'].sum())
    recall_capture = captured_churners / total_test_churners
    precision = captured_churners / k
    lift = precision / baseline_prevalence
    coverage_table.append({
        'coverage_pct': round(cov * 100, 1),
        'customers_targeted': k,
        'churners_captured': captured_churners,
        'churners_missed': int(total_test_churners - captured_churners),
        'capture_rate_recall': round(float(recall_capture) * 100, 2),
        'precision_pct': round(float(precision) * 100, 2),
        'lift_vs_random': round(float(lift), 2)
    })

# Save comprehensive output
phase3_part2_data = {
    'holdout_metrics': holdout_metrics,
    'training_threshold_analysis_hgb_tuned': train_threshold_hgb_tuned,
    'training_threshold_analysis_hgb_balanced': train_threshold_hgb_balanced,
    'locked_threshold_eval_test': {
        'standard_threshold_0_50': locked_thresh_eval_standard,
        'optimal_f1_threshold': locked_thresh_eval_opt_f1,
        'high_recall_threshold': locked_thresh_eval_high_recall
    },
    'calibration': calibration_data,
    'risk_coverage_lift': coverage_table
}

with open('data/processed/phase3_part2_results.json', 'w') as f:
    json.dump(phase3_part2_data, f, indent=2)

print("Phase 3 Part 2 evaluation completed successfully. Results saved to data/processed/phase3_part2_results.json")
