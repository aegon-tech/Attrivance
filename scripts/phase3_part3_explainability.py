import json
import numpy as np
import pandas as pd
import shap
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.inspection import permutation_importance, partial_dependence
from sklearn.metrics import (
    roc_auc_score, average_precision_score, accuracy_score,
    balanced_accuracy_score, precision_score, recall_score, f1_score,
    confusion_matrix, brier_score_loss
)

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

all_features = num_features + cat_features
X = df[all_features]

# Exact 80/20 train/test split from Part 1 & 2
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.20, random_state=42, stratify=y
)

print(f"Loaded X_train shape: {X_train.shape}, X_test shape: {X_test.shape}")

# 2. Preprocessor & Pipeline definition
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

# Fit strictly on train
pipeline.fit(X_train, y_train)

# Transform data for TreeExplainer
X_train_trans = preprocessor.transform(X_train)
X_test_trans = preprocessor.transform(X_test)

ohe_cat_names = preprocessor.named_transformers_['cat'].get_feature_names_out(cat_features).tolist()
all_trans_feature_names = num_features + ohe_cat_names
print(f"Total transformed features: {len(all_trans_feature_names)}")

# Verify test set predictions
test_probs = pipeline.predict_proba(X_test)[:, 1]
test_preds_50 = (test_probs >= 0.50).astype(int)
test_preds_35 = (test_probs >= 0.35).astype(int)

print(f"Holdout ROC-AUC: {roc_auc_score(y_test, test_probs):.4f}")
print(f"Holdout PR-AUC: {average_precision_score(y_test, test_probs):.4f}")
print(f"Holdout F1 at 0.50: {f1_score(y_test, test_preds_50):.4f}")
print(f"Holdout F1 at 0.35: {f1_score(y_test, test_preds_35):.4f}")

# 3. Global Explainability: TreeSHAP
print("Computing SHAP values on holdout test set...")
explainer = shap.TreeExplainer(pipeline.named_steps['clf'])
shap_explanation = explainer(X_test_trans)
shap_values = shap_explanation.values # shape: (N_test, n_features)

# Mean absolute SHAP value per transformed column
mean_abs_shap_trans = np.mean(np.abs(shap_values), axis=0)

shap_ranked_trans = []
for fname, val in sorted(zip(all_trans_feature_names, mean_abs_shap_trans), key=lambda x: x[1], reverse=True):
    shap_ranked_trans.append({
        'feature': fname,
        'mean_abs_shap': float(val)
    })

# Aggregating SHAP by original 18 predictors
feature_to_cols = {f: [f] for f in num_features}
for cat in cat_features:
    feature_to_cols[cat] = [col for col in ohe_cat_names if col.startswith(cat + '_')]

shap_ranked_original = []
for orig_feat in all_features:
    cols = feature_to_cols[orig_feat]
    col_indices = [all_trans_feature_names.index(c) for c in cols]
    # Sum absolute SHAP values across categories for each sample, then average across test set
    orig_abs_shap = float(np.mean(np.sum(np.abs(shap_values[:, col_indices]), axis=1)))
    shap_ranked_original.append({
        'feature': orig_feat,
        'mean_abs_shap': round(orig_abs_shap, 4),
        'type': 'numerical' if orig_feat in num_features else 'categorical'
    })

shap_ranked_original = sorted(shap_ranked_original, key=lambda x: x['mean_abs_shap'], reverse=True)
for rank, item in enumerate(shap_ranked_original, 1):
    item['rank'] = rank

print("\nTop 10 Features by Aggregated SHAP:")
for item in shap_ranked_original[:10]:
    print(f"Rank {item['rank']}: {item['feature']} ({item['mean_abs_shap']:.4f})")

# Permutation Importance on holdout test set (for methodological cross-validation)
print("\nComputing Permutation Importance on test set (PR-AUC score)...")
perm_imp_pr = permutation_importance(
    pipeline, X_test, y_test, scoring='average_precision', n_repeats=10, random_state=42, n_jobs=-1
)

perm_ranked = []
for idx in perm_imp_pr.importances_mean.argsort()[::-1]:
    feat = all_features[idx]
    perm_ranked.append({
        'feature': feat,
        'perm_importance_mean': float(perm_imp_pr.importances_mean[idx]),
        'perm_importance_std': float(perm_imp_pr.importances_std[idx]),
        'rank': len(perm_ranked) + 1
    })

# 4. Global Directional Interpretation & Non-linear Inflection Points
print("\nAnalyzing directional patterns and inflection thresholds...")
directional_analysis = {}

top_investigation_feats = [
    'Total_Trans_Ct', 'Total_Ct_Chng_Q4_Q1', 'Total_Revolving_Bal', 'Avg_Utilization_Ratio',
    'Total_Trans_Amt', 'Contacts_Count_12_mon', 'Months_Inactive_12_mon', 'Total_Relationship_Count'
]

for feat in top_investigation_feats:
    feat_idx = all_trans_feature_names.index(feat)
    x_vals = X_test_trans[:, feat_idx]
    sv_vals = shap_values[:, feat_idx]
    
    # Correlation between feature value and SHAP attribution
    corr_spearman = pd.Series(x_vals).corr(pd.Series(sv_vals), method='spearman')
    corr_pearson = pd.Series(x_vals).corr(pd.Series(sv_vals), method='pearson')
    
    # Inflection / zero-crossing analysis: find where SHAP value crosses 0
    # Positive SHAP value means increasing churn risk; Negative means protective
    high_risk_x = x_vals[sv_vals > 0]
    prot_x = x_vals[sv_vals <= 0]
    
    # Partial dependence curve
    pd_res = partial_dependence(
        pipeline.named_steps['clf'], X_test_trans, features=[feat_idx], grid_resolution=25
    )
    pd_grid = pd_res['grid_values'][0].tolist()
    pd_avg = pd_res['average'][0].tolist()
    
    directional_analysis[feat] = {
        'spearman_corr': float(corr_spearman),
        'pearson_corr': float(corr_pearson),
        'direction': 'Inverse (Higher value decreases churn risk)' if corr_spearman < 0 else 'Direct (Higher value increases churn risk)',
        'high_risk_region_summary': f"Values {np.percentile(high_risk_x, 10):.2f} to {np.percentile(high_risk_x, 90):.2f}" if len(high_risk_x) > 0 else "N/A",
        'protective_region_summary': f"Values {np.percentile(prot_x, 10):.2f} to {np.percentile(prot_x, 90):.2f}" if len(prot_x) > 0 else "N/A",
        'grid_points': [float(g) for g in pd_grid[:8]],
        'pd_values': [float(p) for p in pd_avg[:8]]
    }

# 5. Feature Interaction Investigation (2D Partial Dependence)
print("\nInvestigating two-way interactions...")
interaction_pairs = [
    ('Total_Trans_Ct', 'Total_Revolving_Bal'),
    ('Total_Trans_Ct', 'Total_Ct_Chng_Q4_Q1'),
    ('Months_Inactive_12_mon', 'Total_Trans_Ct'),
    ('Contacts_Count_12_mon', 'Months_Inactive_12_mon'),
    ('Total_Relationship_Count', 'Total_Trans_Ct')
]

interaction_results = {}
for f1, f2 in interaction_pairs:
    idx1 = all_trans_feature_names.index(f1)
    idx2 = all_trans_feature_names.index(f2)
    pd_2d = partial_dependence(
        pipeline.named_steps['clf'], X_test_trans, features=[idx1, idx2], grid_resolution=10
    )
    # Calculate variation in 2D grid
    grid_var = float(np.var(pd_2d['average'][0]))
    interaction_results[f"{f1} x {f2}"] = {
        'feature_1': f1,
        'feature_2': f2,
        'grid_1_sample': [float(x) for x in pd_2d['grid_values'][0][:4]],
        'grid_2_sample': [float(x) for x in pd_2d['grid_values'][1][:4]],
        'grid_variance': grid_var,
        'interaction_presence': 'Strong / Highly Meaningful' if grid_var > 0.05 else 'Moderate / Additive Dominant'
    }

# 6. Local Customer Explanations (Holdout Test Set)
print("\nSelecting representative customer explanation cases...")
# Create a test dataframe with predictions and SHAP values
test_df = X_test.copy()
test_df['actual_target'] = y_test.values
test_df['churn_prob'] = test_probs
test_df['pred_flag_35'] = test_preds_35
test_df['pred_flag_50'] = test_preds_50

# Indices for specific profiles:
# 1. Very High Risk (actual=1, prob > 0.95)
vh_candidates = test_df[(test_df['actual_target'] == 1) & (test_df['churn_prob'] >= 0.95)].index
# 2. Medium Risk near threshold (actual=1, prob between 0.35 and 0.50)
mr_candidates = test_df[(test_df['actual_target'] == 1) & (test_df['churn_prob'] >= 0.35) & (test_df['churn_prob'] <= 0.50)].index
# 3. Low Risk (actual=0, prob < 0.03)
lr_candidates = test_df[(test_df['actual_target'] == 0) & (test_df['churn_prob'] <= 0.02)].index
# 4. False Positive (actual=0, prob >= 0.50)
fp_candidates = test_df[(test_df['actual_target'] == 0) & (test_df['churn_prob'] >= 0.50)].index
# 5. False Negative (actual=1, prob < 0.35)
fn_candidates = test_df[(test_df['actual_target'] == 1) & (test_df['churn_prob'] < 0.35)].index

selected_cases = [
    ('CASE-VHR-01', vh_candidates[0], 'Very High Risk Churner (True Positive)'),
    ('CASE-MED-02', mr_candidates[0], 'Medium Risk Borderline Churner (True Positive at 0.35)'),
    ('CASE-LOW-03', lr_candidates[0], 'Low Risk Active Account (True Negative)'),
    ('CASE-FPO-04', fp_candidates[0], 'False Alarm / False Positive (Existing Customer flagged at 0.50)'),
    ('CASE-FNE-05', fn_candidates[0], 'Missed Churner / False Negative (Attrited Customer predicted low risk)')
]

local_explanations = []
base_value = float(explainer.expected_value)

for label, orig_idx, desc in selected_cases:
    # row position in test set
    test_pos = list(test_df.index).index(orig_idx)
    row_features = X_test.iloc[test_pos].to_dict()
    row_shap = shap_values[test_pos]
    
    # Map transformed SHAP back to 18 features
    feat_contributions = {}
    for orig_feat in all_features:
        cols = feature_to_cols[orig_feat]
        c_idxs = [all_trans_feature_names.index(c) for c in cols]
        feat_contributions[orig_feat] = float(np.sum(row_shap[c_idxs]))
        
    sorted_contribs = sorted(feat_contributions.items(), key=lambda x: abs(x[1]), reverse=True)
    
    pos_drivers = [(k, round(v, 4), row_features[k]) for k, v in sorted_contribs if v > 0]
    neg_protective = [(k, round(v, 4), row_features[k]) for k, v in sorted_contribs if v < 0]
    
    local_explanations.append({
        'case_id': label,
        'description': desc,
        'actual_status': 'Attrited Customer' if test_df.loc[orig_idx, 'actual_target'] == 1 else 'Existing Customer',
        'predicted_churn_prob': round(float(test_df.loc[orig_idx, 'churn_prob']), 4),
        'risk_tier_at_0_35': 'High Risk (Actionable)' if test_df.loc[orig_idx, 'churn_prob'] >= 0.35 else 'Low / Moderate Risk (Standard Service)',
        'risk_tier_at_0_50': 'High Risk' if test_df.loc[orig_idx, 'churn_prob'] >= 0.50 else 'Low Risk',
        'key_feature_values': {k: row_features[k] for k in top_investigation_feats},
        'top_risk_drivers': pos_drivers[:4],
        'top_protective_factors': neg_protective[:4]
    })

# 7. Fairness / Responsible-Use Analysis across Demographic Segments
print("\nPerforming demographic responsible-use audit on holdout test set...")
demographic_metrics = {}

# Demographic checks: Gender, Age Bins, Income_Category, Marital_Status, Education_Level
test_demo_df = X_test.copy()
test_demo_df['target'] = y_test.values
test_demo_df['prob'] = test_probs
test_demo_df['pred_35'] = test_preds_35

# Create age bins
test_demo_df['Age_Group'] = pd.cut(
    test_demo_df['Customer_Age'], bins=[0, 39, 49, 59, 100], labels=['<40', '40-49', '50-59', '60+']
)

def evaluate_subgroup_performance(df_sub, group_col):
    group_results = {}
    for grp, sub in df_sub.groupby(group_col):
        n_total = len(sub)
        n_churners = int(sub['target'].sum())
        if n_churners == 0 or n_churners == n_total:
            continue
        
        y_true = sub['target'].values
        y_pred = sub['pred_35'].values
        y_p = sub['prob'].values
        
        cm = confusion_matrix(y_true, y_pred, labels=[0, 1])
        tn, fp, fn, tp = cm.ravel()
        
        rec = tp / (tp + fn) if (tp + fn) > 0 else 0.0
        prec = tp / (tp + fp) if (tp + fp) > 0 else 0.0
        fpr = fp / (fp + tn) if (fp + tn) > 0 else 0.0
        fnr = fn / (tp + fn) if (tp + fn) > 0 else 0.0
        roc = roc_auc_score(y_true, y_p)
        
        group_results[str(grp)] = {
            'n_customers': int(n_total),
            'n_churners': n_churners,
            'churn_prevalence_pct': round(n_churners / n_total * 100, 2),
            'recall_pct': round(rec * 100, 2),
            'precision_pct': round(prec * 100, 2),
            'fpr_pct': round(fpr * 100, 2),
            'fnr_pct': round(fnr * 100, 2),
            'roc_auc': round(float(roc), 4)
        }
    return group_results

demographic_metrics['Gender'] = evaluate_subgroup_performance(test_demo_df, 'Gender')
demographic_metrics['Age_Group'] = evaluate_subgroup_performance(test_demo_df, 'Age_Group')
demographic_metrics['Income_Category'] = evaluate_subgroup_performance(test_demo_df, 'Income_Category')
demographic_metrics['Marital_Status'] = evaluate_subgroup_performance(test_demo_df, 'Marital_Status')
demographic_metrics['Education_Level'] = evaluate_subgroup_performance(test_demo_df, 'Education_Level')

# 8. Save all output
phase3_part3_data = {
    'shap_ranked_features_aggregated': shap_ranked_original,
    'shap_ranked_features_transformed': shap_ranked_trans[:20],
    'permutation_importance_holdout': perm_ranked,
    'directional_analysis': directional_analysis,
    'interaction_investigation': interaction_results,
    'representative_customer_explanations': local_explanations,
    'demographic_fairness_audit': demographic_metrics
}

with open('data/processed/phase3_part3_results.json', 'w') as f:
    json.dump(phase3_part3_data, f, indent=2)

print("\nPhase 3 Part 3 Explainability script executed successfully! Results saved to data/processed/phase3_part3_results.json")
