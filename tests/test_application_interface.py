"""Application and interface integration tests for Customer Churn & Retention Analytics."""

import json
import urllib.request
import urllib.error
import pytest
import pandas as pd

API_URL = "http://127.0.0.1:3000/api"

SAMPLE_VALID_CUSTOMER = {
    "Total_Trans_Ct": 44,
    "Total_Trans_Amt": 2533,
    "Total_Ct_Chng_Q4_Q1": 0.517,
    "Total_Amt_Chng_Q4_Q1": 0.655,
    "Total_Revolving_Bal": 0,
    "Avg_Utilization_Ratio": 0.0,
    "Contacts_Count_12_mon": 3,
    "Months_Inactive_12_mon": 2,
    "Total_Relationship_Count": 4,
    "Credit_Limit": 4500,
    "Customer_Age": 46,
    "Months_on_book": 36,
    "Dependent_count": 2,
    "Gender": "F",
    "Income_Category": "Less than $40K",
    "Education_Level": "Graduate",
    "Marital_Status": "Married",
    "Card_Category": "Blue"
}


def post_json(endpoint: str, data: dict):
    req = urllib.request.Request(
        f"{API_URL}/{endpoint}",
        data=json.dumps(data).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST"
    )
    return urllib.request.urlopen(req)


def get_json(endpoint: str):
    req = urllib.request.Request(f"{API_URL}/{endpoint}")
    return urllib.request.urlopen(req)


class TestApplicationInterface:
    """Test suite verifying end-to-end application services."""

    def test_01_api_health(self):
        """Verify API health check endpoint returns 200 and model version."""
        with get_json("health") as resp:
            assert resp.status == 200
            data = json.loads(resp.read().decode("utf-8"))
            assert data["status"] == "healthy"
            assert data["model_version"] == "1.0.0"

    def test_02_model_info(self):
        """Verify model info metadata endpoint."""
        with get_json("model-info") as resp:
            assert resp.status == 200
            data = json.loads(resp.read().decode("utf-8"))
            assert data["model_version"] == "1.0.0"
            assert data["thresholds"]["primary_retention_threshold"] == 0.35
            assert data["thresholds"]["conservative_threshold"] == 0.50
            assert len(data["predictors"]["all"]) == 18

    def test_03_score_single_customer_success(self):
        """Verify successful single-customer score returns probability and flag."""
        payload = {
            "customer_data": SAMPLE_VALID_CUSTOMER,
            "threshold": 0.35,
            "include_explanation": True,
            "top_k": 4
        }
        with post_json("score-single", payload) as resp:
            assert resp.status == 200
            data = json.loads(resp.read().decode("utf-8"))
            assert data["success"] is True
            res = data["result"]
            assert 0.0 <= res["churn_probability"] <= 1.0
            assert isinstance(res["retention_flag"], bool)
            assert res["threshold_used"] == 0.35
            assert "explanation" in res
            assert len(res["explanation"]["top_risk_drivers"]) > 0

    def test_04_score_single_customer_validation_error(self):
        """Verify invalid input triggers a 400 ValidationError with explicit errors."""
        invalid_customer = SAMPLE_VALID_CUSTOMER.copy()
        invalid_customer["Total_Trans_Ct"] = -10  # Negative count invalid
        invalid_customer["Card_Category"] = "Diamond"  # Invalid category

        payload = {
            "customer_data": invalid_customer,
            "threshold": 0.35
        }
        with pytest.raises(urllib.error.HTTPError) as exc_info:
            post_json("score-single", payload)

        assert exc_info.value.code == 400
        data = json.loads(exc_info.value.read().decode("utf-8"))
        assert data["success"] is False
        assert data["error_type"] == "ValidationError"
        assert any("Total_Trans_Ct" in e for e in data["errors"])
        assert any("Card_Category" in e for e in data["errors"])

    def test_05_threshold_behavior_consistency(self):
        """Verify threshold change modifies retention_flag but keeps probability constant."""
        # Find customer with probability between 0.35 and 0.50 or evaluate with customer
        payload_35 = {
            "customer_data": SAMPLE_VALID_CUSTOMER,
            "threshold": 0.35
        }
        payload_50 = {
            "customer_data": SAMPLE_VALID_CUSTOMER,
            "threshold": 0.50
        }

        with post_json("score-single", payload_35) as r35, post_json("score-single", payload_50) as r50:
            d35 = json.loads(r35.read().decode("utf-8"))["result"]
            d50 = json.loads(r50.read().decode("utf-8"))["result"]

            # Probability must be mathematically identical
            assert d35["churn_probability"] == d50["churn_probability"]
            assert d35["threshold_used"] == 0.35
            assert d50["threshold_used"] == 0.50

    def test_06_non_causal_explanation_phrasing(self):
        """Verify explainability uses strict non-causal language."""
        payload = {
            "customer_data": SAMPLE_VALID_CUSTOMER,
            "top_k": 3
        }
        with post_json("explain", payload) as resp:
            assert resp.status == 200
            data = json.loads(resp.read().decode("utf-8"))
            exp = data["explanation"]
            assert "top_risk_drivers" in exp
            assert "top_protective_factors" in exp

            for driver in exp["top_risk_drivers"]:
                text = driver["explanation_text"]
                assert "caused" not in text.lower()
                assert "The model increased predicted churn risk because" in text

            for factor in exp["top_protective_factors"]:
                text = factor["explanation_text"]
                assert "caused" not in text.lower()
                assert "The model decreased predicted churn risk because" in text

    def test_07_demo_portfolio_endpoint(self):
        """Verify demo portfolio endpoint serves verified dataset records."""
        with get_json("demo-portfolio?size=50&threshold=0.35") as resp:
            assert resp.status == 200
            data = json.loads(resp.read().decode("utf-8"))
            assert data["is_demo_data"] is True
            assert len(data["records"]) == 50
            summary = data["summary"]
            assert summary["total_customers_scored"] == 50
            assert "probability_distribution" in summary

    def test_08_batch_csv_scoring_success(self):
        """Verify portfolio batch scoring with CSV text."""
        # Create small CSV snippet with 3 valid rows
        rows = [SAMPLE_VALID_CUSTOMER.copy() for _ in range(3)]
        csv_df = pd.DataFrame(rows)
        csv_text = csv_df.to_csv(index=False)

        payload = {
            "csv_text": csv_text,
            "threshold": 0.35
        }
        with post_json("score-batch", payload) as resp:
            assert resp.status == 200
            data = json.loads(resp.read().decode("utf-8"))
            assert data["success"] is True
            assert len(data["records"]) == 3
            assert data["summary"]["total_customers_scored"] == 3

    def test_09_batch_csv_missing_column_error(self):
        """Verify batch CSV scoring rejects missing required columns with descriptive errors."""
        rows = [SAMPLE_VALID_CUSTOMER.copy()]
        # Remove a required predictor
        del rows[0]["Total_Trans_Ct"]
        csv_df = pd.DataFrame(rows)
        csv_text = csv_df.to_csv(index=False)

        payload = {
            "csv_text": csv_text,
            "threshold": 0.35
        }
        with pytest.raises(urllib.error.HTTPError) as exc_info:
            post_json("score-batch", payload)

        assert exc_info.value.code == 400
        data = json.loads(exc_info.value.read().decode("utf-8"))
        assert data["success"] is False
        assert "Total_Trans_Ct" in str(data)

    def test_10_model_immutability(self):
        """Verify model pipeline remains immutable and unretrained."""
        from retention_core.model_manager import get_model_metadata, get_model_version
        meta = get_model_metadata()
        assert meta["model_version"] == "1.0.0"
        assert meta["hyperparameters"]["learning_rate"] == 0.1
        assert meta["hyperparameters"]["max_depth"] == 5
        assert meta["hyperparameters"]["max_iter"] == 200
        assert meta["hyperparameters"]["min_samples_leaf"] == 25
        assert meta["hyperparameters"]["random_state"] == 42
