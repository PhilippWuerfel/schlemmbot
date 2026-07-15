import json
import tempfile
import unittest
from pathlib import Path

from ingest import merge_with_custom


class MergeWithCustomTests(unittest.TestCase):
    def test_rejects_custom_name_that_collides_with_regenerated_bls(self):
        with tempfile.TemporaryDirectory() as directory:
            out_dir = Path(directory)
            (out_dir / "ingredients-custom.json").write_text(
                json.dumps([{"blsCode": "CUSTOM-000001", "nameDe": "Hafer", "nameEn": "Oats"}]),
                encoding="utf-8",
            )

            with self.assertRaisesRegex(ValueError, "Hafer.*exists in BLS"):
                merge_with_custom(
                    [{"blsCode": "A000001", "nameDe": "HAFER", "nameEn": "Oats"}], out_dir
                )

            self.assertFalse((out_dir / "ingredients.json").exists())

    def test_merges_custom_entries_when_names_remain_distinct(self):
        with tempfile.TemporaryDirectory() as directory:
            out_dir = Path(directory)
            (out_dir / "ingredients-custom.json").write_text(
                json.dumps([{"blsCode": "CUSTOM-000001", "nameDe": "Spaghetti", "nameEn": "Spaghetti"}]),
                encoding="utf-8",
            )

            merged, custom_count = merge_with_custom(
                [{"blsCode": "A000001", "nameDe": "Teigwaren", "nameEn": "Pasta"}], out_dir
            )

            self.assertEqual(custom_count, 1)
            self.assertEqual([item["nameDe"] for item in merged], ["Spaghetti", "Teigwaren"])
