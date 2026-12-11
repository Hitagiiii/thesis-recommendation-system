import unittest

from app.models.models import Paper
from app.services.domains import DOMAINS, classify_domain


def paper(title: str, abstract: str = "", keywords: str = "", subject_category=None):
    return Paper(
        title=title,
        abstract=abstract,
        keywords=keywords,
        subject_category=subject_category,
    )


class DomainClassifierTest(unittest.TestCase):
    def test_domains_are_a_closed_list(self):
        self.assertEqual(len(DOMAINS), len(set(DOMAINS)))
        self.assertIn("Education", DOMAINS)
        self.assertIn("Other", DOMAINS)

    def test_every_paper_gets_a_domain(self):
        for title in ("", "Untitled", "A study"):
            self.assertIn(classify_domain(paper(title)), DOMAINS)

    def test_education(self):
        value = classify_domain(
            paper(
                "Blended learning in an English language classroom",
                abstract="Students and teachers in higher education.",
                keywords="blended learning, curriculum",
            )
        )
        self.assertEqual(value, "Education")

    def test_marketing(self):
        value = classify_domain(
            paper(
                "The influence of social media marketing on consumer behaviour",
                keywords="brand, advertising, customer",
            )
        )
        self.assertEqual(value, "Business and Marketing")

    def test_machine_learning_is_computer_science(self):
        value = classify_domain(
            paper("Deep learning for image classification", keywords="neural network")
        )
        self.assertEqual(value, "Computer Science")

    def test_msc_90b60_promotes_marketing(self):
        value = classify_domain(
            paper(
                "Young children recognize advertisements",
                subject_category=(
                    "Operations research, mathematical programming (MSC 90): "
                    "90B60 Marketing, advertising"
                ),
            )
        )
        self.assertEqual(value, "Business and Marketing")

    def test_msc_91e_is_psychology(self):
        value = classify_domain(
            paper(
                "Social cognitive theory",
                subject_category=(
                    "Game theory, economics, finance, and other social and "
                    "behavioral sciences (MSC 91): 91E10 Cognitive psychology"
                ),
            )
        )
        self.assertEqual(value, "Psychology")

    def test_msc_94_is_computer_science(self):
        value = classify_domain(
            paper(
                "Information and communication theory",
                subject_category=(
                    "Information and communication theory, circuits (MSC 94): "
                    "94Cxx Circuits, networks"
                ),
            )
        )
        self.assertEqual(value, "Computer Science")

    def test_no_signal_is_other(self):
        self.assertEqual(classify_domain(paper("A study of things")), "Other")


if __name__ == "__main__":
    unittest.main()
