"""Loaded by the test-only PYTHONPATH before a managed server imports Uvicorn."""

import os

if "TP_FAMILY_AUDIT" in os.environ:
    try:
        from local_network import install

        install()
    except BaseException:
        import traceback

        try:
            traceback.print_exc()
        finally:
            # Python normally reports sitecustomize exceptions and continues.
            os._exit(71)
