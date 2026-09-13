"""Unit and Integration test suite for Customer Churn & Retention Analytics Core Engine."""

import unittest
import pandas as pd
import numpy as np

from retention_core.config import (
    PRIMARY_RETENTION_THRESHOLD,
    CONSERVATIVE_THRESHOLD,
    ALL_PREDICTORS
)
from retention_core.exceptions import (
    ValidationError,
    IncompatibleSchemaError,
    ModelNotLoadedError
)
from retention_core.model_manager import (
    ModelManager,
    get_model_pipeline,
    get_model_metadata,
    get_model_version
)
from retention_core.validation import (
    validate_single_customer,
    validate_batch_dataframe,
    sanitize_input_record
)
from retention_core.scoring import (
    score_single_customer,
    score_batch_portfolio
)
from retention_core.explanation import (
    explain_customer_prediction
)
from retention_core.portfolio import (
    PortfolioAnalyticsService
)


class TestRetentionCoreEngine(unittest.TestCase):
    """Comprehensive test suite covering the 10 required verification standards."""

    @classmethod
    def setUpClass(cls):
        """Loads actual verified records from the cleaned dataset for authentic testing."""
        df = pd.read_csv("data/processed/BankChurners_cleaned.csv")
        
        # Valid sample record (Customer 1)
        sample_row = df.iloc[0]
        cls.valid_customer = {col: sample_row[col] for col in ALL_PREDICTORS}
        cls.valid_customer["CLIENTNUM"] = sample_row["CLIENTNUM"]  # Include ID to test sanitization
        
        # Another verified sample record
        sample_row_2 = df.iloc[5]
        cls.valid_customer_2 = {col: sample_row_2[col] for col in ALL_PREDICTORS}

        # Small sample batch
        cls.sample_batch_df = df.iloc[:25].copy()

    # -------------------------------------------------------------------------
    # TEST 1: Valid Single-Customer Scoring
    # -------------------------------------------------------------------------
    def test_01_valid_single_customer_scoring(self):
        result = score_single_customer(self.valid_customer, threshold=PRIMARY_RETENTION_THRESHOLD)
        
        self.assertIn("churn_probability", result)
        self.assertIn("retention_flag", result)
        self.assertIn("threshold_used", result)
        self.assertIn("model_version", result)
        self.assertIn("reference_id", result)

        self.assertIsInstance(result["churn_probability"], float)
        self.assertIsInstance(result["retention_flag"], bool)
        self.assertEqual(result["threshold_used"], PRIMARY_RETENTION_THRESHOLD)
        self.assertEqual(result["model_version"], "1.0.0")

    # -------------------------------------------------------------------------
    # TEST 2: Invalid Numerical Input
    # -------------------------------------------------------------------------
    def test_02_invalid_numerical_input(self):
        # Case A: Non-numeric string in numerical field
        bad_record_str = self.valid_customer.copy()
        bad_record_str["Total_Trans_Ct"] = "not_a_number"
        with self.assertRaises(ValidationError) as ctx:
            score_single_customer(bad_record_str)
        self.assertTrue(any("must be a numeric value" in str(e) for e in ctx.exception.errors))

        # Case B: Out-of-boundary value (negative transactions)
        bad_record_neg = self.valid_customer.copy()
        bad_record_neg["Total_Trans_Ct"] = -25
        with self.assertRaises(ValidationError) as ctx:
            score_single_customer(bad_record_neg)
        self.assertTrue(any("below minimum allowed" in str(e) for e in ctx.exception.errors))

    # -------------------------------------------------------------------------
    # TEST 3: Missing Required Field
    # -------------------------------------------------------------------------
    def test_03_missing_required_field(self):
        incomplete_record = self.valid_customer.copy()
        del incomplete_record["Total_Revolving_Bal"]
        
        with self.assertRaises(ValidationError) as ctx:
            score_single_customer(incomplete_record)
        self.assertTrue(any("Missing required fields: Total_Revolving_Bal" in str(e) for e in ctx.exception.errors))

    # -------------------------------------------------------------------------
    # TEST 4: Invalid Categorical Value
    # -------------------------------------------------------------------------
    def test_04_invalid_categorical_value(self):
        # Invalid Gender
        bad_gender = self.valid_customer.copy()
        bad_gender["Gender"] = "NonBinary"
        with self.assertRaises(ValidationError) as ctx:
            score_single_customer(bad_gender)
        self.assertTrue(any("Invalid category for 'Gender'" in str(e) for e in ctx.exception.errors))

        # Invalid Income Bracket
        bad_income = self.valid_customer.copy()
        bad_income["Income_Category"] = "$500K+"
        with self.assertRaises(ValidationError) as ctx:
            score_single_customer(bad_income)
        self.assertTrue(any("Invalid category for 'Income_Category'" in str(e) for e in ctx.exception.errors))

    # -------------------------------------------------------------------------
    # TEST 5: Valid Batch Scoring
    # -------------------------------------------------------------------------
    def test_05_valid_batch_scoring(self):
        batch_res = score_batch_portfolio(self.sample_batch_df, threshold=PRIMARY_RETENTION_THRESHOLD)
        
        scored_records = batch_res["scored_records"]
        summary = batch_res["summary"]

        self.assertEqual(len(scored_records), len(self.sample_batch_df))
        self.assertEqual(summary["total_customers_scored"], len(self.sample_batch_df))
        self.assertGreaterEqual(summary["flagged_for_retention"], 0)
        self.assertEqual(
            summary["flagged_for_retention"] + summary["unflagged_standard_service"],
            summary["total_customers_scored"]
        )
        self.assertIn("probability_distribution", summary)

    # -------------------------------------------------------------------------
    # TEST 6: Threshold Behaviour
    # -------------------------------------------------------------------------
    def test_06_threshold_behaviour(self):
        # Borderline customer case whose probability falls near threshold boundaries
        borderline_customer = self.valid_customer.copy()
        borderline_customer["Total_Trans_Ct"] = 44
        borderline_customer["Total_Trans_Amt"] = 2533
        borderline_customer["Total_Revolving_Bal"] = 0
        borderline_customer["Total_Ct_Chng_Q4_Q1"] = 0.517
        borderline_customer["Months_Inactive_12_mon"] = 1
        borderline_customer["Total_Relationship_Count"] = 6

        res_035 = score_single_customer(borderline_customer, threshold=0.35)
        res_050 = score_single_customer(borderline_customer, threshold=0.50)

        # Churn probability is identical across threshold settings
        self.assertEqual(res_035["churn_probability"], res_050["churn_probability"])
        
        prob = res_035["churn_probability"]
        self.assertEqual(res_035["retention_flag"], prob >= 0.35)
        self.assertEqual(res_050["retention_flag"], prob >= 0.50)

    # -------------------------------------------------------------------------
    # TEST 7: Probability Range
    # -------------------------------------------------------------------------
    def test_07_probability_range(self):
        batch_res = score_batch_portfolio(self.sample_batch_df)
        for rec in batch_res["scored_records"]:
            p = rec["churn_probability"]
            self.assertGreaterEqual(p, 0.0, f"Probability {p} is less than 0.0")
            self.assertLessEqual(p, 1.0, f"Probability {p} is greater than 1.0")

    # -------------------------------------------------------------------------
    # TEST 8: Forbidden-Column Handling
    # -------------------------------------------------------------------------
    def test_08_forbidden_column_handling(self):
        record_with_forbidden = self.valid_customer.copy()
        record_with_forbidden["Avg_Open_To_Buy"] = 9999.0
        record_with_forbidden["Naive_Bayes_Classifier_Attrition_Flag_Card_Category_Contacts_Count_12_mon_Dependent_count_Education_Level_Months_Inactive_12_mon_1"] = 0.99
        record_with_forbidden["CLIENTNUM"] = 768805383

        sanitized, ref_id, stripped = sanitize_input_record(record_with_forbidden)

        # Forbidden columns stripped
        self.assertNotIn("Avg_Open_To_Buy", sanitized)
        self.assertNotIn("Naive_Bayes_Classifier_Attrition_Flag_Card_Category_Contacts_Count_12_mon_Dependent_count_Education_Level_Months_Inactive_12_mon_1", sanitized)
        self.assertNotIn("CLIENTNUM", sanitized)
        self.assertIn("CLIENTNUM", stripped)
        self.assertIn("Avg_Open_To_Buy", stripped)
        self.assertEqual(ref_id, "768805383")

        # Must score successfully without errors
        res = score_single_customer(record_with_forbidden)
        self.assertIn("churn_probability", res)
        self.assertEqual(res["reference_id"], "768805383")

    # -------------------------------------------------------------------------
    # TEST 9: Model Loading
    # -------------------------------------------------------------------------
    def test_09_model_loading(self):
        pipeline = get_model_pipeline()
        metadata = get_model_metadata()
        version = get_model_version()

        self.assertIsNotNone(pipeline)
        self.assertTrue(hasattr(pipeline, "predict_proba"))
        self.assertEqual(version, "1.0.0")
        self.assertEqual(metadata["algorithm"], "HistGradientBoostingClassifier")
        self.assertIn("operating_thresholds", metadata)
        self.assertEqual(metadata["operating_thresholds"]["primary_retention_threshold"], 0.35)

    # -------------------------------------------------------------------------
    # TEST 10: Reproducible Scoring
    # -------------------------------------------------------------------------
    def test_10_reproducible_scoring(self):
        res1 = score_single_customer(self.valid_customer)
        res2 = score_single_customer(self.valid_customer)
        res3 = score_single_customer(self.valid_customer)

        self.assertEqual(res1["churn_probability"], res2["churn_probability"])
        self.assertEqual(res2["churn_probability"], res3["churn_probability"])
        self.assertEqual(res1["retention_flag"], res2["retention_flag"])

    # -------------------------------------------------------------------------
    # BONUS TEST 11: Explainability Service Interface & Non-Causal Phrasing
    # -------------------------------------------------------------------------
    def test_11_explanation_service_non_causal(self):
        exp = explain_customer_prediction(self.valid_customer, top_k=3)

        self.assertIn("churn_probability", exp)
        self.assertIn("top_risk_drivers", exp)
        self.assertIn("top_protective_factors", exp)

        # Check that explanations use non-causal language and do not use "caused"
        for driver in exp["top_risk_drivers"]:
            self.assertNotIn("caused", driver["explanation_text"].lower())
            self.assertIn("the model increased predicted churn risk", driver["explanation_text"].lower())
            self.assertIsInstance(driver["attribution_value"], float)

        for protective in exp["top_protective_factors"]:
            self.assertNotIn("caused", protective["explanation_text"].lower())
            self.assertIn("the model decreased predicted churn risk", protective["explanation_text"].lower())
            self.assertIsInstance(protective["attribution_value"], float)


if __name__ == "__main__":
    unittest.main()
