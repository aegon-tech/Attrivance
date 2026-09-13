"""Command-line interface for Customer Churn & Retention Analytics Core Engine."""

import argparse
import json
import sys
import pandas as pd

from .config import DEFAULT_THRESHOLD, PRIMARY_RETENTION_THRESHOLD, CONSERVATIVE_THRESHOLD
from .scoring import score_single_customer, score_batch_portfolio
from .explanation import explain_customer_prediction
from .portfolio import PortfolioAnalyticsService
from .exceptions import RetentionEngineError


def run_score_single(args):
    """Handles single customer scoring command."""
    try:
        with open(args.input, "r") as f:
            data = json.load(f)
        result = score_single_customer(data, threshold=args.threshold)
        if args.explain:
            explanation = explain_customer_prediction(data, top_k=args.top_k)
            result["explanation"] = explanation
        print(json.dumps(result, indent=2))
    except Exception as e:
        print(f"Error: {e}", file=sys.stderr)
        sys.exit(1)


def run_score_batch(args):
    """Handles batch portfolio scoring command."""
    try:
        if args.input.endswith(".csv"):
            df = pd.read_csv(args.input)
        elif args.input.endswith(".json"):
            df = pd.read_json(args.input)
        else:
            print("Error: Input file must be .csv or .json", file=sys.stderr)
            sys.exit(1)

        result = PortfolioAnalyticsService.process_portfolio(
            df, threshold=args.threshold, top_n=args.top_n
        )
        
        if args.output:
            with open(args.output, "w") as f:
                json.dump(result, f, indent=2)
            print(f"Scoring results saved to {args.output}")
        else:
            # Print high-level summary to stdout
            print(json.dumps({
                "summary": result["summary"],
                "top_risk_customers_sample": result["top_risk_customers"][:3]
            }, indent=2))
    except Exception as e:
        print(f"Error: {e}", file=sys.stderr)
        sys.exit(1)


def run_explain(args):
    """Handles single customer explainability command."""
    try:
        with open(args.input, "r") as f:
            data = json.load(f)
        explanation = explain_customer_prediction(data, top_k=args.top_k)
        print(json.dumps(explanation, indent=2))
    except Exception as e:
        print(f"Error: {e}", file=sys.stderr)
        sys.exit(1)


def main():
    parser = argparse.ArgumentParser(
        description="Customer Churn & Retention Analytics Core Engine CLI"
    )
    subparsers = parser.add_subparsers(dest="command", help="Available commands")

    # score-single
    p_single = subparsers.add_parser("score-single", help="Score a single customer from JSON")
    p_single.add_argument("--input", required=True, help="Path to customer JSON record")
    p_single.add_argument("--threshold", type=float, default=DEFAULT_THRESHOLD, help="Operating threshold (default: 0.35)")
    p_single.add_argument("--explain", action="store_true", help="Include TreeSHAP feature attributions")
    p_single.add_argument("--top-k", type=int, default=4, help="Number of drivers to explain")
    p_single.set_defaults(func=run_score_single)

    # score-batch
    p_batch = subparsers.add_parser("score-batch", help="Score a batch portfolio from CSV or JSON")
    p_batch.add_argument("--input", required=True, help="Path to input CSV/JSON file")
    p_batch.add_argument("--output", help="Optional path to save full scored JSON results")
    p_batch.add_argument("--threshold", type=float, default=DEFAULT_THRESHOLD, help="Operating threshold (default: 0.35)")
    p_batch.add_argument("--top-n", type=int, default=10, help="Number of top risk records to report")
    p_batch.set_defaults(func=run_score_batch)

    # explain
    p_explain = subparsers.add_parser("explain", help="Generate TreeSHAP explanation for a customer JSON")
    p_explain.add_argument("--input", required=True, help="Path to customer JSON record")
    p_explain.add_argument("--top-k", type=int, default=4, help="Number of drivers to explain")
    p_explain.set_defaults(func=run_explain)

    args = parser.parse_args()
    if not args.command:
        parser.print_help()
        sys.exit(1)

    args.func(args)


if __name__ == "__main__":
    main()
