import csv
import math
import json
from collections import Counter, defaultdict

# Load cleaned dataset
clean_path = 'data/processed/BankChurners_cleaned.csv'
with open(clean_path, 'r', encoding='utf-8') as f:
    reader = csv.reader(f)
    header = next(reader)
    rows = list(reader)

n_total = len(rows)

# Identify numerical vs categorical
target_col = 'Attrition_Flag'
id_col = 'CLIENTNUM'

target_idx = header.index(target_col)
id_idx = header.index(id_col)

feature_indices = [i for i in range(len(header)) if i not in (target_idx, id_idx)]

# Separate types
num_cols = [
    'Customer_Age', 'Dependent_count', 'Months_on_book',
    'Total_Relationship_Count', 'Months_Inactive_12_mon', 'Contacts_Count_12_mon',
    'Credit_Limit', 'Total_Revolving_Bal', 'Avg_Open_To_Buy',
    'Total_Amt_Chng_Q4_Q1', 'Total_Trans_Amt', 'Total_Trans_Ct',
    'Total_Ct_Chng_Q4_Q1', 'Avg_Utilization_Ratio'
]

cat_cols = [
    'Gender', 'Education_Level', 'Marital_Status', 'Income_Category', 'Card_Category'
]

# Helper statistical functions
def normal_cdf(z):
    return 0.5 * (1.0 + math.erf(z / math.sqrt(2.0)))

def chi2_cdf(x, df):
    if x <= 0:
        return 0.0
    k = df / 2.0
    z = x / 2.0
    # Series expansion for lower incomplete gamma P(k, z)
    sum_term = 1.0 / k
    term = 1.0 / k
    for n in range(1, 300):
        term = term * z / (k + n)
        sum_term += term
        if term < 1e-15 * sum_term:
            break
    p = sum_term * math.exp(-z + k * math.log(z) - math.lgamma(k))
    return min(1.0, max(0.0, p))

def compute_quantiles(vals):
    sorted_vals = sorted(vals)
    n = len(sorted_vals)
    def get_p(p):
        idx = p * (n - 1)
        i = int(idx)
        f = idx - i
        if i + 1 < n:
            return sorted_vals[i] + f * (sorted_vals[i+1] - sorted_vals[i])
        return sorted_vals[i]
    q1 = get_p(0.25)
    median = get_p(0.50)
    q3 = get_p(0.75)
    iqr = q3 - q1
    return q1, median, q3, iqr

def calc_stats(vals):
    n = len(vals)
    mean_val = sum(vals) / n
    variance = sum((x - mean_val)**2 for x in vals) / (n - 1)
    std_val = math.sqrt(variance)
    q1, median_val, q3, iqr = compute_quantiles(vals)
    # skewness
    m3 = sum((x - mean_val)**3 for x in vals) / n
    m2 = sum((x - mean_val)**2 for x in vals) / n
    skew = (m3 / (m2 ** 1.5)) if m2 > 0 else 0.0
    return {
        'count': n,
        'mean': mean_val,
        'std': std_val,
        'median': median_val,
        'min': min(vals),
        'max': max(vals),
        'q1': q1,
        'q3': q3,
        'iqr': iqr,
        'skewness': skew
    }

# STEP 2A: Target stats
targets = [r[target_idx] for r in rows]
target_counts = Counter(targets)
n_existing = target_counts['Existing Customer']
n_attrited = target_counts['Attrited Customer']

# STEP 2B: Numerical Stats
num_stats = {}
for col in num_cols:
    c_idx = header.index(col)
    vals = [float(r[c_idx]) for r in rows]
    num_stats[col] = calc_stats(vals)

# STEP 2C: Categorical Stats
cat_stats = {}
for col in cat_cols:
    c_idx = header.index(col)
    vals = [r[c_idx] for r in rows]
    counts = Counter(vals)
    cat_stats[col] = {
        'num_levels': len(counts),
        'frequencies': {k: {'count': v, 'pct': v / n_total * 100} for k, v in counts.items()}
    }

# STEP 4: Bivariate analysis
bivariate_num = {}
for col in num_cols:
    c_idx = header.index(col)
    exist_vals = [float(r[c_idx]) for r in rows if r[target_idx] == 'Existing Customer']
    attr_vals = [float(r[c_idx]) for r in rows if r[target_idx] == 'Attrited Customer']
    bivariate_num[col] = {
        'existing': calc_stats(exist_vals),
        'attrited': calc_stats(attr_vals),
        'mean_diff': (sum(attr_vals)/len(attr_vals)) - (sum(exist_vals)/len(exist_vals)),
        'median_diff': compute_quantiles(attr_vals)[1] - compute_quantiles(exist_vals)[1]
    }

bivariate_cat = {}
for col in cat_cols:
    c_idx = header.index(col)
    breakdown = defaultdict(lambda: {'Existing Customer': 0, 'Attrited Customer': 0, 'Total': 0})
    for r in rows:
        val = r[c_idx]
        t = r[target_idx]
        breakdown[val][t] += 1
        breakdown[val]['Total'] += 1
    rates = {}
    for val, d in breakdown.items():
        rates[val] = {
            'existing': d['Existing Customer'],
            'attrited': d['Attrited Customer'],
            'total': d['Total'],
            'attrition_rate': (d['Attrited Customer'] / d['Total']) * 100
        }
    bivariate_cat[col] = rates

# STEP 5: Inferential Hypothesis Testing
# Categorical: Chi-Square Test of Independence
cat_tests = []
for col in cat_cols:
    c_idx = header.index(col)
    cats = list(set(r[c_idx] for r in rows))
    cats.sort()
    
    # contingency table (2 x k)
    obs = []
    col_totals = [0] * len(cats)
    row_totals = [n_existing, n_attrited]
    
    # row 0: Existing, row 1: Attrited
    for t_label in ['Existing Customer', 'Attrited Customer']:
        row_counts = []
        for cat_j, cat_val in enumerate(cats):
            cnt = sum(1 for r in rows if r[target_idx] == t_label and r[c_idx] == cat_val)
            row_counts.append(cnt)
            col_totals[cat_j] += cnt
        obs.append(row_counts)
    
    chi2 = 0.0
    for i in range(2):
        for j in range(len(cats)):
            exp = (row_totals[i] * col_totals[j]) / n_total
            chi2 += ((obs[i][j] - exp) ** 2) / exp
            
    df = (2 - 1) * (len(cats) - 1)
    p_val = 1.0 - chi2_cdf(chi2, df)
    # Cramer's V
    cramers_v = math.sqrt(chi2 / (n_total * min(2 - 1, len(cats) - 1)))
    
    cat_tests.append({
        'variable': col,
        'test': 'Chi-square Test of Independence',
        'df': df,
        'statistic': chi2,
        'p_value': p_val,
        'effect_size_metric': "Cramer's V",
        'effect_size': cramers_v
    })

# Numerical: Mann-Whitney U test & Welch's t-test
num_tests = []
for col in num_cols:
    c_idx = header.index(col)
    # create combined list of (val, group)
    combined = [(float(r[c_idx]), 1 if r[target_idx] == 'Attrited Customer' else 0) for r in rows]
    # sort by val to compute ranks with average tie handling
    combined.sort(key=lambda x: x[0])
    
    # rank with tie handling
    ranks = [0.0] * n_total
    i = 0
    tie_sum = 0
    while i < n_total:
        j = i
        while j < n_total and combined[j][0] == combined[i][0]:
            j += 1
        tie_len = j - i
        avg_rank = (i + 1 + j) / 2.0
        for k in range(i, j):
            ranks[k] = avg_rank
        if tie_len > 1:
            tie_sum += (tie_len ** 3 - tie_len)
        i = j
        
    # Sum of ranks for Attrited (group 1)
    r_attrited = sum(ranks[k] for k in range(n_total) if combined[k][1] == 1)
    n1 = n_attrited
    n2 = n_existing
    u_attrited = r_attrited - (n1 * (n1 + 1)) / 2.0
    u_existing = (n1 * n2) - u_attrited
    u_stat = min(u_attrited, u_existing)
    
    # Asymptotic variance with tie correction
    var_u = (n1 * n2 / 12.0) * ((n1 + n2 + 1) - (tie_sum / ((n1 + n2) * (n1 + n2 - 1))))
    std_u = math.sqrt(var_u)
    mean_u = (n1 * n2) / 2.0
    z_u = (u_attrited - mean_u) / std_u
    # 2-tailed p-value
    p_mw = 2.0 * (1.0 - normal_cdf(abs(z_u)))
    # rank-biserial correlation
    r_rb = (u_existing - u_attrited) / (n1 * n2)
    
    # Welch's t-test
    exist_vals = [float(r[c_idx]) for r in rows if r[target_idx] == 'Existing Customer']
    attr_vals = [float(r[c_idx]) for r in rows if r[target_idx] == 'Attrited Customer']
    m1 = sum(attr_vals) / n1
    m2 = sum(exist_vals) / n2
    v1 = sum((x - m1)**2 for x in attr_vals) / (n1 - 1)
    v2 = sum((x - m2)**2 for x in exist_vals) / (n2 - 1)
    
    se_diff = math.sqrt(v1 / n1 + v2 / n2)
    t_stat = (m1 - m2) / se_diff
    # Satterthwaite df
    df_welch = ((v1 / n1 + v2 / n2)**2) / (((v1 / n1)**2 / (n1 - 1)) + ((v2 / n2)**2 / (n2 - 1)))
    # Normal approx p-value for large df (>1000 df is virtually indistinguishable from Normal)
    p_welch = 2.0 * (1.0 - normal_cdf(abs(t_stat)))
    # Cohen's d
    s_pooled = math.sqrt(((n1 - 1)*v1 + (n2 - 1)*v2) / (n1 + n2 - 2))
    cohen_d = (m1 - m2) / s_pooled
    
    num_tests.append({
        'variable': col,
        'u_stat': u_attrited,
        'z_u': z_u,
        'p_value_mw': p_mw,
        'rank_biserial': r_rb,
        't_stat_welch': t_stat,
        'df_welch': df_welch,
        'p_value_welch': p_welch,
        'cohens_d': cohen_d
    })

# STEP 6: Multiple testing adjustments (Benjamini-Hochberg & Bonferroni)
all_tests = []
for t in cat_tests:
    all_tests.append({
        'variable': t['variable'],
        'family': 'Categorical (Chi2)',
        'stat_val': t['statistic'],
        'p_raw': t['p_value'],
        'effect_metric': t['effect_size_metric'],
        'effect_size': t['effect_size']
    })
for t in num_tests:
    all_tests.append({
        'variable': t['variable'],
        'family': 'Numerical (Mann-Whitney U)',
        'stat_val': t['z_u'],
        'p_raw': t['p_value_mw'],
        'effect_metric': 'Rank-Biserial r_rb',
        'effect_size': t['rank_biserial']
    })

m_tests = len(all_tests)
# Sort by p_raw
all_tests.sort(key=lambda x: x['p_raw'])
alpha = 0.05
for i, item in enumerate(all_tests, 1):
    item['rank'] = i
    item['p_bonferroni'] = min(1.0, item['p_raw'] * m_tests)
    item['bh_threshold'] = (i / m_tests) * alpha
    item['significant_fdr'] = item['p_raw'] <= item['bh_threshold']
    item['significant_bonferroni'] = item['p_raw'] <= (alpha / m_tests)

# STEP 7: Multicollinearity (Correlation matrix of numerical variables)
corr_matrix = {}
for col1 in num_cols:
    corr_matrix[col1] = {}
    c1_idx = header.index(col1)
    v1 = [float(r[c1_idx]) for r in rows]
    mean1 = sum(v1) / n_total
    std1 = math.sqrt(sum((x - mean1)**2 for x in v1))
    for col2 in num_cols:
        c2_idx = header.index(col2)
        v2 = [float(r[c2_idx]) for r in rows]
        mean2 = sum(v2) / n_total
        std2 = math.sqrt(sum((x - mean2)**2 for x in v2))
        cov = sum((v1[k] - mean1) * (v2[k] - mean2) for k in range(n_total))
        r_val = cov / (std1 * std2) if (std1 * std2) > 0 else 0.0
        corr_matrix[col1][col2] = round(r_val, 4)

# Print comprehensive JSON output
output = {
    'target_stats': {
        'existing_count': n_existing,
        'attrited_count': n_attrited,
        'total': n_total,
        'attrition_rate': (n_attrited / n_total) * 100,
        'imbalance_ratio': round(n_existing / n_attrited, 3)
    },
    'numerical_stats': num_stats,
    'categorical_stats': cat_stats,
    'bivariate_numerical': bivariate_num,
    'bivariate_categorical': bivariate_cat,
    'cat_tests': cat_tests,
    'num_tests': num_tests,
    'multiple_testing': all_tests,
    'correlation_matrix': corr_matrix
}

with open('data/processed/phase2_results.json', 'w') as out_f:
    json.dump(output, out_f, indent=2)

print("Phase 2 analysis completed successfully. Results written to data/processed/phase2_results.json")
