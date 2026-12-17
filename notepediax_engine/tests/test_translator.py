import unittest

from app.services.translator import (
    FLORES_LANGUAGES,
    infer_target_language,
    resolve_flores_code,
)


class TranslatorUnitTests(unittest.TestCase):
    def test_resolve_flores_codes_and_aliases(self):
        self.assertEqual(resolve_flores_code("hin_Deva"), "hin_Deva")
        self.assertEqual(resolve_flores_code("Marathi"), "mar_Deva")
        self.assertEqual(resolve_flores_code("tamil"), "tam_Taml")
        self.assertEqual(resolve_flores_code("telugu"), "tel_Telu")
        self.assertIn("ben_Beng", FLORES_LANGUAGES)

    def test_infer_target_language_from_prompt(self):
        tgt, _ = infer_target_language(
            "Translate Huygens principle explanation into clean academic Hindi.",
            "auto",
        )
        self.assertEqual(tgt, "hin_Deva")

        tgt_explicit, _ = infer_target_language(
            "Translate this into Hindi.",
            "tam_Taml",
        )
        self.assertEqual(tgt_explicit, "tam_Taml")


if __name__ == "__main__":
    unittest.main()
