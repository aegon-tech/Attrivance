"""Portfolio-level scoring and analytical aggregation service."""

from typing import Dict, Any, List, Union
import pandas as pd
import numpy as np

from .config import DEFAULT_THRESHOLD, ALL_PREDICTORS
from .scoring import score_batch_portfolio


class PortfolioAnalyticsService:
    """Service for running batch portfolio scoring and calculating summary analytics."""

    @staticmethod
    def process_portfolio(
        data: Union[pd.DataFrame, List[Dict[str, Any]]],
        threshold: float = DEFAULT_THRESHOLD,
        top_n: int = 10
    ) -> Dict[str, Any]:
        """
        Executes batch scoring and compiles portfolio metrics.
        
        Args:
            data: Input customer batch dataset.
            threshold: Operating decision threshold.
            top_n: Number of highest-risk records to return.
            
        Returns:
            dict containing:
                summary: Overall portfolio metrics and probability distribution
                top_risk_customers: Top N customers sorted descending by churn probability
                all_scored_records: Full list of scored records
        """
        scoring_output = score_batch_portfolio(data, threshold=threshold)
        scored_records = scoring_output["scored_records"]
        summary = scoring_output["summary"]

        # Attach predictors if data is DataFrame and rows match
        if isinstance(data, pd.DataFrame) and len(data) == len(scored_records):
            for i, rec in enumerate(scored_records):
                row = data.iloc[i]
                row_dict = {}
                for col in ALL_PREDICTORS:
                    if col in data.columns:
                        val = row[col]
                        if pd.notnull(val):
                            if isinstance(val, (np.integer, int)):
                                row_dict[col] = int(val)
                            elif isinstance(val, (np.floating, float)):
                                row_dict[col] = float(val)
                            else:
                                row_dict[col] = str(val)
                rec["predictors"] = row_dict

        # Sort records descending by churn probability
        sorted_records = sorted(
            scored_records,
            key=lambda x: x["churn_probability"],
            reverse=True
        )

        top_risk_records = sorted_records[:top_n]

        return {
            "summary": summary,
            "top_risk_customers": top_risk_records,
            "total_scored": summary["total_customers_scored"],
            "customers_above_threshold": summary["flagged_for_retention"],
            "customers_below_threshold": summary["unflagged_standard_service"],
            "threshold_used": threshold,
            "all_scored_records": sorted_records
        }
