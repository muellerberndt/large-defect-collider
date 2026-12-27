"""The folder of the repair law's reference code and native records.

The extract tools (tools/level-*.py) read it to write or verify the page data under docs/.
Set LDC_LAW_DIR to that folder, or place it beside this checkout as repair-law/. The pages,
the command line and the Node tests need neither.
"""

import os
from pathlib import Path

LAW_DIR = Path(os.environ.get("LDC_LAW_DIR") or Path(__file__).resolve().parents[2] / "repair-law")
