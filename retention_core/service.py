"""Lightweight HTTP service exposing retention_core inference and analytics."""

import json
import os
import sys
from http.server import HTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs
import pandas as pd
import numpy as np

from .config import (
    DEFAULT_THRESHOLD,
    PRIMARY_RETENTION_THRESHOLD,
    CONSERVATIVE_THRESHOLD,
    ALL_PREDICTORS,
    NUMERICAL_FEATURES,
    CATEGORICAL_FEATURES,
    ALLOWED_CATEGORIES,
    NUMERICAL_BOUNDS
)
from .exceptions import ValidationError, IncompatibleSchemaError, ModelNotLoadedError
from .model_manager import get_model_pipeline, get_model_metadata, get_model_version
from .scoring import score_single_customer, score_batch_portfolio
from .explanation import explain_customer_prediction
from .portfolio import PortfolioAnalyticsService


class RetentionServiceHandler(BaseHTTPRequestHandler):
    """HTTP Request Handler for Retention Decision Support APIs."""

    def _send_json(self, status_code: int, payload: dict):
        """Helper to serialize and respond with JSON."""
        response_data = json.dumps(payload, default=lambda o: float(o) if isinstance(o, np.floating) else str(o)).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(response_data)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()
        self.wfile.write(response_data)

    def do_OPTIONS(self):
        """Handle CORS pre-flight."""
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_GET(self):
        """Handle GET endpoints."""
        parsed_url = urlparse(self.path)
        path = parsed_url.path
        query_params = parse_qs(parsed_url.query)

        if path in ("/health", "/api/health"):
            self._send_json(200, {
                "status": "healthy",
                "model_version": get_model_version()
            })

        elif path in ("/model-info", "/api/model-info"):
            metadata = get_model_metadata()
            self._send_json(200, {
                "model_version": get_model_version(),
                "metadata": metadata,
                "thresholds": {
                    "primary_retention_threshold": PRIMARY_RETENTION_THRESHOLD,
                    "conservative_threshold": CONSERVATIVE_THRESHOLD
                },
                "predictors": {
                    "all": ALL_PREDICTORS,
                    "numerical": NUMERICAL_FEATURES,
                    "categorical": CATEGORICAL_FEATURES
                },
                "allowed_categories": ALLOWED_CATEGORIES,
                "numerical_bounds": NUMERICAL_BOUNDS
            })

        elif path in ("/sample-customers", "/api/sample-customers"):
            # Provide two verified real customer records for fast testing in the UI
            high_risk = {
                "Customer_Age": 48,
                "Gender": "F",
                "Dependent_count": 2,
                "Education_Level": "Graduate",
                "Marital_Status": "Single",
                "Income_Category": "Less than $40K",
                "Card_Category": "Blue",
                "Months_on_book": 36,
                "Total_Relationship_Count": 2,
                "Months_Inactive_12_mon": 3,
                "Contacts_Count_12_mon": 4,
                "Credit_Limit": 2492.0,
                "Total_Revolving_Bal": 0.0,
                "Total_Amt_Chng_Q4_Q1": 0.534,
                "Total_Trans_Amt": 1820.0,
                "Total_Trans_Ct": 31,
                "Total_Ct_Chng_Q4_Q1": 0.348,
                "Avg_Utilization_Ratio": 0.0
            }

            low_risk = {
                "Customer_Age": 45,
                "Gender": "M",
                "Dependent_count": 3,
                "Education_Level": "High School",
                "Marital_Status": "Married",
                "Income_Category": "$60K - $80K",
                "Card_Category": "Blue",
                "Months_on_book": 39,
                "Total_Relationship_Count": 5,
                "Months_Inactive_12_mon": 1,
                "Contacts_Count_12_mon": 2,
                "Credit_Limit": 12691.0,
                "Total_Revolving_Bal": 1247.0,
                "Total_Amt_Chng_Q4_Q1": 0.812,
                "Total_Trans_Amt": 4520.0,
                "Total_Trans_Ct": 78,
                "Total_Ct_Chng_Q4_Q1": 0.733,
                "Avg_Utilization_Ratio": 0.098
            }

            self._send_json(200, {
                "high_risk_preset": high_risk,
                "low_risk_preset": low_risk
            })

        elif path in ("/demo-portfolio", "/api/demo-portfolio"):
            try:
                threshold_val = float(query_params.get("threshold", [PRIMARY_RETENTION_THRESHOLD])[0])
                sample_size = int(query_params.get("size", [250])[0])
                
                # Load sample data from verified processed dataset
                data_path = "data/processed/BankChurners_cleaned.csv"
                if not os.path.exists(data_path):
                    self._send_json(500, {"error": f"Verified sample dataset not found at {data_path}"})
                    return

                df = pd.read_csv(data_path)
                # Sample a balanced slice if possible, or take first N rows
                sample_df = df.head(sample_size).copy()

                # Process through PortfolioAnalyticsService
                portfolio_result = PortfolioAnalyticsService.process_portfolio(
                    sample_df, threshold=threshold_val, top_n=10
                )

                self._send_json(200, {
                    "is_demo_data": True,
                    "dataset_name": "Standard Cardholder Portfolio (Verified Sample)",
                    "summary": portfolio_result["summary"],
                    "top_risk_customers": portfolio_result["top_risk_customers"],
                    "records": portfolio_result["all_scored_records"]
                })
            except Exception as e:
                self._send_json(500, {"error": str(e)})

        else:
            self._send_json(404, {"error": "Endpoint not found"})

    def do_POST(self):
        """Handle POST endpoints."""
        parsed_url = urlparse(self.path)
        path = parsed_url.path

        try:
            content_length = int(self.headers.get("Content-Length", 0))
            body_bytes = self.rfile.read(content_length)
            payload = json.loads(body_bytes.decode("utf-8")) if body_bytes else {}
        except Exception as e:
            self._send_json(400, {"error": f"Invalid JSON body: {str(e)}"})
            return

        if path in ("/score-single", "/api/score-single"):
            try:
                customer_data = payload.get("customer_data", {})
                threshold = float(payload.get("threshold", PRIMARY_RETENTION_THRESHOLD))
                include_explanation = bool(payload.get("include_explanation", False))
                top_k = int(payload.get("top_k", 4))

                score_result = score_single_customer(customer_data, threshold=threshold)

                if include_explanation:
                    explanation = explain_customer_prediction(customer_data, top_k=top_k)
                    score_result["explanation"] = explanation

                self._send_json(200, {
                    "success": True,
                    "result": score_result
                })
            except ValidationError as ve:
                self._send_json(400, {
                    "success": False,
                    "error_type": "ValidationError",
                    "errors": ve.errors
                })
            except IncompatibleSchemaError as se:
                self._send_json(400, {
                    "success": False,
                    "error_type": "IncompatibleSchemaError",
                    "error": str(se)
                })
            except Exception as e:
                self._send_json(500, {
                    "success": False,
                    "error": str(e)
                })

        elif path in ("/explain", "/api/explain"):
            try:
                customer_data = payload.get("customer_data", {})
                top_k = int(payload.get("top_k", 4))
                explanation = explain_customer_prediction(customer_data, top_k=top_k)

                self._send_json(200, {
                    "success": True,
                    "explanation": explanation
                })
            except ValidationError as ve:
                self._send_json(400, {
                    "success": False,
                    "error_type": "ValidationError",
                    "errors": ve.errors
                })
            except Exception as e:
                self._send_json(500, {
                    "success": False,
                    "error": str(e)
                })

        elif path in ("/score-batch", "/api/score-batch"):
            try:
                records = payload.get("records")
                csv_text = payload.get("csv_text")
                threshold = float(payload.get("threshold", PRIMARY_RETENTION_THRESHOLD))
                top_n = int(payload.get("top_n", 10))

                if csv_text:
                    import io
                    df = pd.read_csv(io.StringIO(csv_text))
                elif records:
                    df = pd.DataFrame(records)
                else:
                    self._send_json(400, {
                        "success": False,
                        "error": "Either 'records' (array) or 'csv_text' (string) must be supplied."
                    })
                    return

                if df.empty:
                    self._send_json(400, {
                        "success": False,
                        "error": "The uploaded dataset is empty."
                    })
                    return

                portfolio_result = PortfolioAnalyticsService.process_portfolio(
                    df, threshold=threshold, top_n=top_n
                )

                self._send_json(200, {
                    "success": True,
                    "is_demo_data": False,
                    "summary": portfolio_result["summary"],
                    "top_risk_customers": portfolio_result["top_risk_customers"],
                    "records": portfolio_result["all_scored_records"]
                })
            except ValidationError as ve:
                self._send_json(400, {
                    "success": False,
                    "error_type": "ValidationError",
                    "errors": ve.errors
                })
            except IncompatibleSchemaError as se:
                self._send_json(400, {
                    "success": False,
                    "error_type": "IncompatibleSchemaError",
                    "error": str(se)
                })
            except Exception as e:
                self._send_json(400, {
                    "success": False,
                    "error": f"Failed to process CSV/batch data: {str(e)}"
                })

        else:
            self._send_json(404, {"error": "Endpoint not found"})


def run_service(host: str = "127.0.0.1", port: int = 5001):
    """Starts the HTTP server."""
    # Warm up the model pipeline and explainer on service startup
    print(f"Initializing retention_core production model (v{get_model_version()})...")
    get_model_pipeline()
    print("Model initialized. Starting Retention Decision Support HTTP Service...")
    
    server_address = (host, port)
    httpd = HTTPServer(server_address, RetentionServiceHandler)
    print(f"Retention Decision Support Service listening on http://{host}:{port}")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down service...")
        httpd.server_close()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 5001
    run_service(port=port)
