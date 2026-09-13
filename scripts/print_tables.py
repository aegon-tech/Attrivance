import json

with open("data/processed/phase2_results.json") as f:
    d = json.load(f)

print("=== NUMERICAL DESCRIPTIVES ===")
print("| Variable | Mean | Std | Median | IQR (Q1 - Q3) | Min - Max | Skewness |")
print("| :--- | :---: | :---: | :---: | :---: | :---: | :---: |")
for k, v in d["numerical_stats"].items():
    m = v["mean"]
    s = v["std"]
    med = v["median"]
    iqr = v["iqr"]
    q1 = v["q1"]
    q3 = v["q3"]
    mn = v["min"]
    mx = v["max"]
    sk = v["skewness"]
    print(f"| `{k}` | {m:.2f} | {s:.2f} | {med:.2f} | {iqr:.2f} ({q1:.2f} - {q3:.2f}) | {mn:.1f} - {mx:.1f} | {sk:.2f} |")

print("\n=== BIVARIATE NUMERICAL COMPARISON ===")
print("| Variable | Existing Mean | Attrited Mean | Diff (Attr - Exist) | Existing Median | Attrited Median | Diff (Median) |")
print("| :--- | :---: | :---: | :---: | :---: | :---: | :---: |")
for k, v in d["bivariate_numerical"].items():
    em = v["existing"]["mean"]
    am = v["attrited"]["mean"]
    mdiff = v["mean_diff"]
    emed = v["existing"]["median"]
    amed = v["attrited"]["median"]
    meddiff = v["median_diff"]
    print(f"| `{k}` | {em:.2f} | {am:.2f} | {mdiff:+.2f} | {emed:.2f} | {amed:.2f} | {meddiff:+.2f} |")

print("\n=== BIVARIATE CATEGORICAL BREAKDOWN ===")
for cat, breakdown in d["bivariate_categorical"].items():
    print(f"\n--- {cat} ---")
    print("| Category | Existing (n) | Attrited (n) | Total (n) | Attrition Rate (%) |")
    print("| :--- | :---: | :---: | :---: | :---: |")
    for val, stats in breakdown.items():
        ex = stats["existing"]
        at = stats["attrited"]
        tot = stats["total"]
        rate = stats["attrition_rate"]
        print(f"| `{val}` | {ex} | {at} | {tot} | {rate:.2f}% |")

