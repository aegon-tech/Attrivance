"""Model artifact loader and lifecycle management."""

import json
from pathlib import Path
from typing import Dict, Any, Optional
import joblib
from sklearn.pipeline import Pipeline

from .config import MODEL_ARTIFACT_PATH, METADATA_PATH
from .exceptions import ModelNotLoadedError


class ModelManager:
    """
    Thread-safe singleton manager for loading and serving the serialized model pipeline.
    Ensures the model is loaded once from disk and never retrained on startup.
    """
    _instance: Optional["ModelManager"] = None
    _pipeline: Optional[Pipeline] = None
    _metadata: Optional[Dict[str, Any]] = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(ModelManager, cls).__new__(cls)
            cls._instance._load_artifacts()
        return cls._instance

    def _load_artifacts(self) -> None:
        """Loads serialized pipeline and metadata from disk."""
        if not Path(MODEL_ARTIFACT_PATH).is_file():
            raise ModelNotLoadedError(
                f"Model artifact file not found at: {MODEL_ARTIFACT_PATH}. "
                "Ensure production model artifact has been exported."
            )

        if not Path(METADATA_PATH).is_file():
            raise ModelNotLoadedError(
                f"Model metadata file not found at: {METADATA_PATH}."
            )

        try:
            self._pipeline = joblib.load(MODEL_ARTIFACT_PATH)
        except Exception as e:
            raise ModelNotLoadedError(f"Failed to load model artifact: {str(e)}") from e

        try:
            with open(METADATA_PATH, "r") as f:
                self._metadata = json.load(f)
        except Exception as e:
            raise ModelNotLoadedError(f"Failed to load model metadata: {str(e)}") from e

    @property
    def pipeline(self) -> Pipeline:
        if self._pipeline is None:
            self._load_artifacts()
        return self._pipeline

    @property
    def metadata(self) -> Dict[str, Any]:
        if self._metadata is None:
            self._load_artifacts()
        return self._metadata

    @property
    def model_version(self) -> str:
        return self.metadata.get("model_version", "1.0.0")

    @property
    def model_name(self) -> str:
        return self.metadata.get("model_name", "Credit Card Churn Risk Predictor")

    @property
    def primary_threshold(self) -> float:
        return self.metadata.get("operating_thresholds", {}).get("primary_retention_threshold", 0.35)

    @property
    def conservative_threshold(self) -> float:
        return self.metadata.get("operating_thresholds", {}).get("conservative_baseline_threshold", 0.50)


# Module-level convenience functions
def get_model_pipeline() -> Pipeline:
    """Returns the loaded, ready-to-score scikit-learn Pipeline."""
    return ModelManager().pipeline


def get_model_metadata() -> Dict[str, Any]:
    """Returns the production model metadata dictionary."""
    return ModelManager().metadata


def get_model_version() -> str:
    """Returns the active model version string."""
    return ModelManager().model_version
