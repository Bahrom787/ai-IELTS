import pytest

from app.services.scoring import band_from_raw, is_correct, normalize, round_half, round_overall, LISTENING_TABLE
from app.services.srs import review
from app.services.text_analysis import filler_counts, text_stats


@pytest.mark.parametrize(
    "value,expected", [(6.125, 6.0), (6.25, 6.5), (6.375, 6.5), (6.5, 6.5), (6.625, 6.5), (6.75, 7.0), (6.875, 7.0), (7.0, 7.0)]
)
def test_round_overall(value, expected):
    assert round_overall(value) == expected


def test_round_half():
    assert round_half(6.24) == 6.0 and round_half(6.26) == 6.5 and round_half(6.8) == 7.0


def test_answer_normalisation():
    assert normalize("  The Library-Card. ") == normalize("library card") or is_correct("gap_fill", "the library card", ["library card"])
    assert is_correct("gap_fill", "1,500", ["1500"])
    assert is_correct("gap_fill", "LIBRARY CARD", ["library card"])
    assert not is_correct("gap_fill", "library", ["library card"])
    assert is_correct("true_false_not_given", "t", ["TRUE"])
    assert is_correct("true_false_not_given", "not given", ["NOT GIVEN"])
    assert is_correct("yes_no_not_given", "N", ["NO"])
    assert is_correct("multiple_choice", "b", ["B"])
    assert not is_correct("multiple_choice", "", ["B"])


def test_band_table_scales_to_40():
    assert band_from_raw(40, 40, LISTENING_TABLE) == 9.0
    assert band_from_raw(0, 40, LISTENING_TABLE) == 0.0
    assert band_from_raw(20, 20, LISTENING_TABLE) == 9.0
    mid = band_from_raw(30, 40, LISTENING_TABLE)
    assert 6.5 <= mid <= 7.5


def test_text_stats_and_fillers():
    s = text_stats("First sentence here. However, the second one is longer!\n\nNew paragraph.")
    assert s["word_count"] == 11 and s["sentence_count"] == 3 and s["paragraph_count"] == 2
    assert "however" in s["linking_words"]
    assert filler_counts("Um I think, uh, you know, um yes")["um"] == 2


def test_srs_intervals_grow_and_reset():
    ease, interval, reps, due = review(2.5, 0, 0, "good")
    assert (interval, reps) == (1, 1)
    ease, interval, reps, due = review(ease, interval, reps, "good")
    assert interval == 6
    ease2, interval2, reps2, _ = review(ease, interval, reps, "easy")
    assert interval2 > 6 and ease2 > ease
    _, interval3, reps3, _ = review(ease, interval, reps, "again")
    assert interval3 == 0 and reps3 == 0
