"""Custom exceptions for the Customer Churn & Retention Analytics Core Engine."""

class RetentionEngineError(Exception):
    """Base exception for all retention core engine errors."""
    pass

class ValidationError(RetentionEngineError):
    """Raised when an input record fails schema, type, or boundary validation."""
    def __init__(self, message: str, errors: list = None):
        super().__init__(message)
        self.errors = errors or [message]

class ModelNotLoadedError(RetentionEngineError):
    """Raised when scoring is attempted without an available model artifact."""
    pass

class IncompatibleSchemaError(ValidationError):
    """Raised when a batch dataset does not match the required predictor contract."""
    pass
