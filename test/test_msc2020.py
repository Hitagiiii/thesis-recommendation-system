import unittest

from app.models.models import Paper
from app.services import msc2020
from app.services.arxiv_categories import (
    arxiv_category_names,
    arxiv_to_subject_category,
)
from app.services.classification import _classify_paper_category


def classify(title: str, abstract: str = "", keywords: str = "") -> str | None:
    paper = Paper(title=title, abstract=abstract, keywords=keywords)
    return _classify_paper_category(paper)


class TaxonomyTest(unittest.TestCase):
    def test_top_level_count(self):
        self.assertEqual(len(msc2020.top_subjects()), 63)

    def test_subject_category_shape(self):
        value = msc2020.subject_category("68T05")
        self.assertEqual(
            value,
            "Computer science (MSC 68): "
            "68T05 Learning and adaptive systems in artificial intelligence",
        )
        self.assertTrue(msc2020.is_msc_value(value))

    def test_section_codes_are_case_insensitive(self):
        self.assertEqual(
            msc2020.subject_category("05cxx"),
            "Combinatorics (MSC 05): 05Cxx Graph theory",
        )

    def test_unknown_code_is_rejected(self):
        self.assertIsNone(msc2020.subject_category("99Z99"))

    def test_parse_round_trip(self):
        value = msc2020.subject_category("62J05")
        self.assertEqual(
            msc2020.parse_subject_category(value),
            (
                "Statistics (MSC 62)",
                "62J05 Linear regression; mixed models",
            ),
        )


class ClassifierTest(unittest.TestCase):
    def test_matrix_completion(self):
        value = classify("Low rank matrix completion and realization of graphs")
        self.assertIn("15A83", value or "")

    def test_deep_learning(self):
        value = classify(
            "ImageNet classification with deep convolutional neural networks"
        )
        self.assertIn("68T07", value or "")

    def test_recommendation_system(self):
        value = classify("A Survey of Content-Based Recommendation Techniques")
        self.assertIn("68P20", value or "")

    def test_marketing(self):
        value = classify("The influence of social media marketing on consumer behavior")
        self.assertIn("90B60", value or "")

    def test_hamiltonian_graphs(self):
        value = classify("Counting Hamiltonian cycles in planar triangulations")
        self.assertIn("05C45", value or "")

    def test_fixed_point(self):
        value = classify("On a converse to Banach's fixed point theorem")
        self.assertIn("47H10", value or "")

    def test_general_education_is_not_force_fit(self):
        # MSC 97 is mathematics education. A language-teaching paper has
        # no honest MSC slot in this corpus, so it stays unclassified.
        value = classify(
            "Blended learning in an English language classroom",
            abstract="A qualitative study of teaching practice.",
            keywords="blended learning, language teaching",
        )
        self.assertIsNone(value)

    def test_awards_specific_subject_over_broad_method(self):
        value = classify("Graph coloring with a neural network heuristic")
        # The title names both; the specific named topic wins because it
        # appears before the generic machine-learning phrase in the table.
        self.assertIn("05C15", value or "")


class ArxivMappingTest(unittest.TestCase):
    def test_cs_lg_maps_to_msc_machine_learning(self):
        value = arxiv_to_subject_category("cs.LG")
        self.assertIn("68T05", value or "")

    def test_math_co_maps_to_graph_theory(self):
        value = arxiv_to_subject_category("math.CO")
        self.assertIn("05Cxx", value or "")

    def test_unknown_code_falls_through(self):
        self.assertIsNone(arxiv_to_subject_category("not.a.category"))

    def test_names_for_keywords(self):
        names = arxiv_category_names(["cs.LG", "cs.CL"])
        self.assertIn(
            "Learning and adaptive systems in artificial intelligence",
            names,
        )
        self.assertIn("Natural language processing", names)


if __name__ == "__main__":
    unittest.main()
