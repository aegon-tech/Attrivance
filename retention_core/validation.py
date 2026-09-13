"""Input validation layer for single-customer and batch customer records."""

from typing import Dict, Any, Tuple, List, Optional
import pandas as pd
import numpy as np

from .config import (
    NUMERICAL_FEATURES,
    CATEGORICAL_FEATURES,
    ALL_PREDICTORS,
    FORBIDDEN_COLUMNS,
    ALLOWED_CATEGORIES,
    NUMERICAL_BOUNDS
)
from .exceptions import ValidationError, IncompatibleSchemaError


def sanitize_input_record(data: Dict[str, Any]) -> Tuple[Dict[str, Any], Optional[str], List[str]]:
    """
    Separates predictor features from reference identifiers and strips forbidden columns.
    
    Returns:
        sanitized_data: dict containing only candidate predictor features
        reference_id: extracted customer identifier for tracking (never passed to model)
        stripped_forbidden: list of forbidden columns detected and removed
    """
    sanitized = {}
    reference_id = None
    stripped_forbidden = []

    for k, v in data.items():
        # Capture reference ID if provided (e.g., CLIENTNUM, customer_id, id, ref_id)
        if k in ("CLIENTNUM", "customer_id", "reference_id", "id", "ref_id"):
            reference_id = str(v)
            if k == "CLIENTNUM":
                stripped_forbidden.append(k)
            continue
        
        if k in FORBIDDEN_COLUMNS:
            stripped_forbidden.append(k)
            continue
            
        sanitized[k] = v

    return sanitized, reference_id, stripped_forbidden


def validate_single_customer(data: Dict[str, Any]) -> Tuple[Dict[str, Any], Optional[str]]:
    """
    Validates a single customer record against the 18 approved predictors contract.
    
    Raises:
        ValidationError: If any field is missing, has an invalid type, or has an out-of-domain value.
    
    Returns:
        validated_predictors: Clean dict containing exactly the 18 model features.
        reference_id: Optional string tracking ID (e.g., customer_id or masked reference).
    """
    if not isinstance(data, dict):
        raise ValidationError("Input record must be a key-value dictionary.")

    sanitized, reference_id, _ = sanitize_input_record(data)
    errors: List[str] = []
    validated: Dict[str, Any] = {}

    # 1. Check for Missing Required Fields
    missing_fields = [f for f in ALL_PREDICTORS if f not in sanitized or sanitized[f] is None or sanitized[f] == ""]
    if missing_fields:
        errors.append(f"Missing required fields: {', '.join(missing_fields)}")

    # 2. Validate Numerical Features
    for field in NUMERICAL_FEATURES:
        if field in sanitized and sanitized[field] is not None and sanitized[field] != "":
            val = sanitized[field]
            try:
                numeric_val = float(val)
                if np.isnan(numeric_val) or np.isinf(numeric_val):
                    errors.append(f"Field '{field}' cannot be NaN or Infinity.")
                    continue
                
                # Check boundary sanity
                bounds = NUMERICAL_BOUNDS.get(field)
                if bounds:
                    if numeric_val < bounds["min"]:
                        errors.append(f"Field '{field}' value {numeric_val} is below minimum allowed ({bounds['min']}).")
                    elif numeric_val > bounds["max"]:
                        errors.append(f"Field '{field}' value {numeric_val} exceeds maximum allowed ({bounds['max']}).")
                
                # Convert whole numbers back to int where appropriate
                if field in ("Total_Trans_Ct", "Contacts_Count_12_mon", "Months_Inactive_12_mon", 
                             "Total_Relationship_Count", "Customer_Age", "Months_on_book", "Dependent_count"):
                    validated[field] = int(round(numeric_val))
                else:
                    validated[field] = float(numeric_val)
                    
            except (ValueError, TypeError):
                errors.append(f"Field '{field}' must be a numeric value, got: '{val}' ({type(val).__name__}).")

    # 3. Validate Categorical Features
    for field in CATEGORICAL_FEATURES:
        if field in sanitized and sanitized[field] is not None and sanitized[field] != "":
            val = str(sanitized[field]).strip()
            allowed = ALLOWED_CATEGORIES.get(field, [])
            if val not in allowed:
                errors.append(
                    f"Invalid category for '{field}': '{val}'. Allowed options: {', '.join(allowed)}."
                )
            else:
                validated[field] = val

    if errors:
        raise ValidationError(f"Customer record validation failed with {len(errors)} error(s):", errors=errors)

    return validated, reference_id


def validate_batch_dataframe(df: pd.DataFrame) -> Tuple[pd.DataFrame, List[str]]:
    """
    Validates a batch DataFrame containing multiple customer records.
    
    Returns:
        clean_df: DataFrame with exactly the 18 predictor columns formatted properly.
        reference_ids: List of extracted or generated reference identifiers.
    
    Raises:
        IncompatibleSchemaError: If required columns are completely missing.
        ValidationError: If individual rows contain unparseable errors.
    """
    if not isinstance(df, pd.DataFrame):
        raise ValidationError("Batch input must be a pandas DataFrame.")
    
    if df.empty:
        raise ValidationError("Batch dataset cannot be empty.")

    # Check for missing required predictor columns
    missing_cols = [col for col in ALL_PREDICTORS if col not in df.columns]
    if missing_cols:
        raise IncompatibleSchemaError(
            f"Batch schema is missing {len(missing_cols)} required predictor column(s): {', '.join(missing_cols)}",
            errors=[f"Missing column: {col}" for col in missing_cols]
        )

    # Extract or generate reference identifiers
    reference_ids = []
    if "customer_id" in df.columns:
        reference_ids = df["customer_id"].astype(str).tolist()
    elif "reference_id" in df.columns:
        reference_ids = df["reference_id"].astype(str).tolist()
    elif "CLIENTNUM" in df.columns:
        # Use masked / hashed representation so CLIENTNUM is never exposed directly
        reference_ids = [f"REF-{str(cid)[-4:]}" if len(str(cid)) >= 4 else f"REF-{cid}" for cid in df["CLIENTNUM"]]
    else:
        reference_ids = [f"REF-{i+1:05d}" for i in range(len(df))]

    # Create working copy of predictors only
    clean_df = df[ALL_PREDICTORS].copy()

    # Validate numerical column parsing
    conversion_errors = []
    for col in NUMERICAL_FEATURES:
        clean_df[col] = pd.to_numeric(clean_df[col], errors="coerce")
        null_count = clean_df[col].isnull().sum()
        if null_count > 0:
            conversion_errors.append(f"Column '{col}' contains {null_count} null or unparseable numeric values.")

    # Validate categorical domains
    for col in CATEGORICAL_FEATURES:
        clean_df[col] = clean_df[col].astype(str).str.strip()
        allowed = ALLOWED_CATEGORIES[col]
        invalid_mask = ~clean_df[col].isin(allowed)
        invalid_count = invalid_mask.sum()
        if invalid_count > 0:
            sample_invalid = clean_df.loc[invalid_mask, col].unique()[:3].tolist()
            conversion_errors.append(
                f"Column '{col}' contains {invalid_count} records with invalid categories (e.g., {sample_invalid})."
            )

    if conversion_errors:
        raise ValidationError(
            f"Batch data validation failed on {len(conversion_errors)} column(s):",
            errors=conversion_errors
        )

    return clean_df, reference_ids
