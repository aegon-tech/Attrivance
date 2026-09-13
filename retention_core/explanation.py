"""Local customer explanation service using TreeSHAP."""

from typing import Dict, Any, List, Optional
import pandas as pd
import numpy as np
import shap

from .config import NUMERICAL_FEATURES, CATEGORICAL_FEATURES, ALL_PREDICTORS
from .validation import validate_single_customer
from .model_manager import get_model_pipeline, get_model_version


class ExplanationService:
    """
    Singleton explainer service using TreeSHAP on the production HistGradientBoostingClassifier.
    Decomposes predictions into positive (risk-increasing) and negative (protective) attributions.
    """
    _instance: Optional["ExplanationService"] = None
    _explainer: Optional[shap.TreeExplainer] = None
    _feature_names_transformed: Optional[List[str]] = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(ExplanationService, cls).__new__(cls)
            cls._instance._init_explainer()
        return cls._instance

    def _init_explainer(self) -> None:
        pipeline = get_model_pipeline()
        clf = pipeline.named_steps["clf"]
        preprocessor = pipeline.named_steps["pre"]
        
        self._explainer = shap.TreeExplainer(clf)
        
        # Get one-hot transformed column names for attribution mapping
        cat_ohe = preprocessor.named_transformers_["cat"]
        cat_col_names = cat_ohe.get_feature_names_out(CATEGORICAL_FEATURES).tolist()
        self._feature_names_transformed = NUMERICAL_FEATURES + cat_col_names

    def explain(
        self,
        customer_data: Dict[str, Any],
        top_k: int = 4
    ) -> Dict[str, Any]:
        """
        Generates local explanation for a single customer record.
        
        Args:
            customer_data: Dictionary containing customer predictor fields.
            top_k: Number of top risk drivers and protective factors to return.
            
        Returns:
            dict containing:
                churn_probability
                risk_drivers: List of factors increasing predicted churn risk
                protective_factors: List of factors decreasing predicted churn risk
                model_version
                reference_id
        """
        validated_predictors, reference_id = validate_single_customer(customer_data)
        input_df = pd.DataFrame([validated_predictors])
        
        pipeline = get_model_pipeline()
        preprocessor = pipeline.named_steps["pre"]
        
        # 1. Transform features through pipeline preprocessor
        X_trans = preprocessor.transform(input_df)
        churn_prob = round(float(pipeline.predict_proba(input_df)[0, 1]), 4)
        
        # 2. Compute TreeSHAP values
        shap_vals = self._explainer.shap_values(X_trans)
        if isinstance(shap_vals, list):
            sv = shap_vals[1][0] if len(shap_vals) > 1 else shap_vals[0][0]
        elif hasattr(shap_vals, "ndim") and shap_vals.ndim == 3:
            sv = shap_vals[0, :, 1]
        else:
            sv = shap_vals[0]

        # 3. Aggregate one-hot categorical SHAP values back to original 18 predictors
        feature_attributions: Dict[str, float] = {}
        
        # Numerical features map 1:1
        for i, feat in enumerate(NUMERICAL_FEATURES):
            feature_attributions[feat] = float(sv[i])
            
        # Categorical features sum attributions of their dummy indicators
        num_len = len(NUMERICAL_FEATURES)
        cat_idx = num_len
        cat_ohe = preprocessor.named_transformers_["cat"]
        for cat_feat, categories in zip(CATEGORICAL_FEATURES, cat_ohe.categories_):
            cat_sum = 0.0
            for _ in categories:
                cat_sum += float(sv[cat_idx])
                cat_idx += 1
            feature_attributions[cat_feat] = cat_sum

        # 4. Partition into positive (risk-increasing) and negative (protective) factors
        drivers = []
        protectives = []
        
        for feat, attr in feature_attributions.items():
            val = validated_predictors[feat]
            attr_round = round(attr, 4)
            if attr > 0.001:
                drivers.append({
                    "feature_name": feat,
                    "customer_value": val,
                    "attribution_value": attr_round,
                    "impact_direction": "increases_predicted_risk",
                    "explanation_text": (
                        f"The model increased predicted churn risk because {feat} is {val} "
                        f"(attribution: +{attr_round:.4f})."
                    )
                })
            elif attr < -0.001:
                protectives.append({
                    "feature_name": feat,
                    "customer_value": val,
                    "attribution_value": attr_round,
                    "impact_direction": "decreases_predicted_risk",
                    "explanation_text": (
                        f"The model decreased predicted churn risk because {feat} is {val} "
                        f"(attribution: {attr_round:.4f})."
                    )
                })

        # Sort by absolute attribution magnitude
        drivers.sort(key=lambda x: abs(x["attribution_value"]), reverse=True)
        protectives.sort(key=lambda x: abs(x["attribution_value"]), reverse=True)

        return {
            "reference_id": reference_id,
            "churn_probability": churn_prob,
            "top_risk_drivers": drivers[:top_k],
            "top_protective_factors": protectives[:top_k],
            "model_version": get_model_version()
        }


# Module convenience function
def explain_customer_prediction(
    customer_data: Dict[str, Any],
    top_k: int = 4
) -> Dict[str, Any]:
    """Generates local feature attributions for a single customer prediction."""
    return ExplanationService().explain(customer_data, top_k=top_k)
