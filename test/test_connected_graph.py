"""Regression tests for the similar-papers graph's edge weights.

Appendix B.8 defines w(a, b) as a function of the unordered pair:
the same two papers must get the same weight no matter where they sit
in the ranked list. It also states that each component contributes a
relatedness in [0, 1]. These tests pin both properties, plus the
Dijkstra path properties already covered by test_shortest_paths.py.
"""

import unittest
from unittest.mock import patch

from app.models.models import Paper
from app.services import connected_graph


def _paper(paper_id, title, abstract="", keywords="", year=2020):
    return Paper(
        id=paper_id,
        title=title,
        abstract=abstract,
        keywords=keywords,
        publication_year=year,
        author="",
    )


class PairWeightTest(unittest.TestCase):
    def test_negative_sbert_cosine_contributes_zero(self):
        # A raw S-BERT cosine can be negative. Appendix B.8 treats each
        # component as a [0, 1] relatedness, so the negative term must
        # not drag the edge below its other signals.
        paper_a = _paper(1, "Alpha")
        paper_b = _paper(2, "Beta")

        weight = connected_graph._pair_weight(
            paper_a=paper_a,
            paper_b=paper_b,
            weights={"tfidf": 0.0, "sbert": 0.5, "metadata": 0.5},
            vectors={
                1: {"tfidf": None, "sbert": [1.0, 0.0]},
                2: {"tfidf": None, "sbert": [-1.0, 0.0]},
            },
            names={1: set(), 2: set()},
            metadata_score=1.0,
        )

        self.assertEqual(weight, 0.5)

    def test_positive_sbert_cosine_is_unchanged(self):
        paper_a = _paper(1, "Alpha")
        paper_b = _paper(2, "Beta")

        weight = connected_graph._pair_weight(
            paper_a=paper_a,
            paper_b=paper_b,
            weights={"tfidf": 0.0, "sbert": 1.0, "metadata": 0.0},
            vectors={
                1: {"tfidf": None, "sbert": [1.0, 0.0]},
                2: {"tfidf": None, "sbert": [1.0, 0.0]},
            },
            names={1: set(), 2: set()},
            metadata_score=0.0,
        )

        self.assertEqual(weight, 1.0)


class MetadataPairSymmetryTest(unittest.TestCase):
    """The metadata term must not depend on the list position of the pair."""

    def setUp(self):
        self.seed = _paper(1, "alpha beta gamma delta", "alpha beta gamma")
        self.a = _paper(2, "alpha alpha beta epsilon", "alpha beta delta")
        self.b = _paper(3, "alpha beta beta zeta", "beta gamma epsilon")
        self.c = _paper(4, "alpha gamma gamma eta", "gamma delta zeta")

    def _edges(self, order):
        graph = connected_graph.build_connected_graph(
            seed=self.seed,
            papers=[self.seed, *order],
            pipeline="custom",
            weights={"tfidf": 0.0, "sbert": 0.0, "metadata": 1.0},
        )
        return {
            (left, right): weight
            for left, right, weight in graph["edges"]
        }

    def test_edge_weights_do_not_depend_on_result_order(self):
        first = self._edges([self.a, self.b, self.c])
        second = self._edges([self.b, self.c, self.a])
        third = self._edges([self.c, self.a, self.b])

        self.assertEqual(first, second)
        self.assertEqual(first, third)

    def test_pair_weight_is_symmetric_when_built_in_either_order(self):
        # build_connected_graph stores each unordered pair once, so this
        # exercises the metadata scorer's own symmetry: the same pair in
        # the two possible directions must agree.
        from app.services.recommendation.metadata_pipeline import (
            score_candidates,
        )

        forward = score_candidates(
            query=None,
            seed_paper=self.b,
            candidates=[self.c],
        )[self.c.id]
        backward = score_candidates(
            query=None,
            seed_paper=self.c,
            candidates=[self.b],
        )[self.b.id]

        self.assertAlmostEqual(forward, backward, places=12)

class GraphBuildTest(unittest.TestCase):
    def test_origin_star_is_always_present_and_paths_are_bounded(self):
        seed = _paper(1, "alpha beta")
        others = [
            _paper(2, "alpha gamma"),
            _paper(3, "delta epsilon"),
        ]

        graph = connected_graph.build_connected_graph(
            seed=seed,
            papers=[seed, *others],
            pipeline="custom",
            weights={"tfidf": 0.0, "sbert": 0.0, "metadata": 1.0},
        )

        edge_pairs = {(left, right) for left, right, _ in graph["edges"]}
        self.assertIn((1, 2), edge_pairs)
        self.assertIn((1, 3), edge_pairs)
        self.assertTrue(all(distance <= 1.0 for distance in graph["path_lengths"].values()))

    def test_edge_threshold_is_not_applied_to_the_origin(self):
        seed = _paper(1, "alpha")
        far = _paper(2, "completely unrelated title")

        with patch.object(connected_graph, "MIN_EDGE_WEIGHT", 0.99):
            graph = connected_graph.build_connected_graph(
                seed=seed,
                papers=[seed, far],
                pipeline="custom",
                weights={"tfidf": 0.0, "sbert": 0.0, "metadata": 1.0},
            )

        self.assertIn((1, 2), {(l, r) for l, r, _ in graph["edges"]})


if __name__ == "__main__":
    unittest.main()
