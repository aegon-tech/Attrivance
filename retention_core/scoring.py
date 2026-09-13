"""Scoring layer for single-customer and batch portfolio churn prediction."""

from typing import Dict, Any, List, Union, Optional
import pandas as pd
import numpy as np

from .config import DEFAULT_THRESHOLD, PRIMARY_RETENTION_THRESHOLD, CONSERVATIVE_THRESHOLD
from .validation import validate_single_customer, validate_batch_dataframe
from .model_manager import get_model_pipeline, get_model_version


def score_single_customer(
    customer_data: Dict[str, Any],
    threshold: float = DEFAULT_THRESHOLD
) -> Dict[str, Any]:
    """
    Scores a single customer record using the validated production pipeline.
    
    Args:
        customer_data: Dictionary containing the 18 approved predictors.
        threshold: Operating decision threshold (default: 0.35).
        
    Returns:
        dict:
            churn_probability: float in [0.0, 1.0]
            retention_flag: bool (True if churn_probability >= threshold)
            threshold_used: float
            model_version: str
            reference_id: Optional[str]
    """
    # 1. Validate Input
    validated_predictors, reference_id = validate_single_customer(customer_data)
    
    # 2. Format as single-row DataFrame for pipeline input
    input_df = pd.DataFrame([validated_predictors])
    
    # 3. Predict probability using loaded pipeline
    pipeline = get_model_pipeline()
    prob = float(pipeline.predict_proba(input_df)[0, 1])
    prob_clean = round(prob, 4)
    
    # 4. Evaluate Retention Flag
    threshold_clean = round(float(threshold), 4)
    retention_flag = bool(prob_clean >= threshold_clean)
    
    return {
        "reference_id": reference_id,
        "churn_probability": prob_clean,
        "retention_flag": retention_flag,
        "threshold_used": threshold_clean,
        "model_version": get_model_version()
    }


def score_batch_portfolio(
    data: Union[pd.DataFrame, List[Dict[str, Any]]],
    threshold: float = DEFAULT_THRESHOLD
) -> Dict[str, Any]:
    """
    Performs vectorized scoring on a batch of customer records.
    
    Args:
        data: pandas DataFrame or list of customer dictionaries.
        threshold: Operating decision threshold (default: 0.35).
        
    Returns:
        dict:
            scored_records: List of dictionaries with reference_id, churn_probability, retention_flag
            summary: Portfolio-level summary statistics
            threshold_used: float
            model_version: str
    """
    if isinstance(data, list):
        data = pd.DataFrame(data)
    elif not isinstance(data, pd.DataFrame):
        raise TypeError("Batch input must be a pandas DataFrame or list of dicts.")

    # 1. Validate DataFrame
    clean_df, reference_ids = validate_batch_dataframe(data)

    # 2. Vectorized Probability Prediction
    pipeline = get_model_pipeline()
    raw_probs = pipeline.predict_proba(clean_df)[:, 1]
    churn_probs = np.round(raw_probs, 4)

    # 3. Evaluate Flags
    threshold_clean = round(float(threshold), 4)
    retention_flags = (churn_probs >= threshold_clean)

    # 4. Assemble Scored Output
    scored_records = []
    for ref_id, prob, flag in zip(reference_ids, churn_probs, retention_flags):
        scored_records.append({
            "reference_id": ref_id,
            "churn_probability": float(prob),
            "retention_flag": bool(flag)
        })

    # 5. Calculate Portfolio Summary
    total_count = len(scored_records)
    flagged_count = int(retention_flags.sum())
    unflagged_count = total_count - flagged_count
    flagged_pct = round((flagged_count / total_count * 100), 2) if total_count > 0 else 0.0

    summary = {
        "total_customers_scored": total_count,
        "flagged_for_retention": flagged_count,
        "unflagged_standard_service": unflagged_count,
        "portfolio_flagged_rate_pct": flagged_pct,
        "threshold_used": threshold_clean,
        "model_version": get_model_version(),
        "probability_distribution": {
            "min": float(np.min(churn_probs)) if total_count > 0 else 0.0,
            "q25": float(np.percentile(churn_probs, 25)) if total_count > 0 else 0.0,
            "median": float(np.median(churn_probs)) if total_count > 0 else 0.0,
            "mean": float(round(float(np.mean(churn_probs)), 4)) if total_count > 0 else 0.0,
            "q75": float(np.percentile(churn_probs, 75)) if total_count > 0 else 0.0,
            "max": float(np.max(churn_probs)) if total_count > 0 else 0.0
        }
    }

    return {
        "scored_records": scored_records,
        "summary": summary,
        "threshold_used": threshold_clean,
        "model_version": get_model_version()
    }
