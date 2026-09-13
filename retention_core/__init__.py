"""Attrivance — Customer Retention Intelligence Core Engine."""

from .config import (
    PRIMARY_RETENTION_THRESHOLD,
    CONSERVATIVE_THRESHOLD,
    DEFAULT_THRESHOLD,
    ALL_PREDICTORS,
    NUMERICAL_FEATURES,
    CATEGORICAL_FEATURES,
    FORBIDDEN_COLUMNS
)

from .exceptions import (
    RetentionEngineError,
    ValidationError,
    ModelNotLoadedError,
    IncompatibleSchemaError
)

from .model_manager import (
    get_model_pipeline,
    get_model_metadata,
    get_model_version
)

from .validation import (
    validate_single_customer,
    validate_batch_dataframe
)

from .scoring import (
    score_single_customer,
    score_batch_portfolio
)

from .explanation import (
    explain_customer_prediction
)

from .portfolio import (
    PortfolioAnalyticsService
)

__version__ = "1.0.0"
__all__ = [
    "PRIMARY_RETENTION_THRESHOLD",
    "CONSERVATIVE_THRESHOLD",
    "DEFAULT_THRESHOLD",
    "ALL_PREDICTORS",
    "NUMERICAL_FEATURES",
    "CATEGORICAL_FEATURES",
    "FORBIDDEN_COLUMNS",
    "RetentionEngineError",
    "ValidationError",
    "ModelNotLoadedError",
    "IncompatibleSchemaError",
    "get_model_pipeline",
    "get_model_metadata",
    "get_model_version",
    "validate_single_customer",
    "validate_batch_dataframe",
    "score_single_customer",
    "score_batch_portfolio",
    "explain_customer_prediction",
    "PortfolioAnalyticsService"
]
