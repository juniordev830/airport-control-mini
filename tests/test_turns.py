import unittest
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
from turns import AirportGame


class AirportGameTests(unittest.TestCase):
    def setUp(self):
        self.game = AirportGame(datetime(2026, 1, 1, 8))
        self.game.request("AB-1", "landing", 5)
        self.game.request("CD-2", "takeoff", 4)

    def test_runway_conflict_and_completion(self):
        first = self.game.authorize("AB-1")
        with self.assertRaises(ValueError):
            self.game.authorize("CD-2")
        self.game.advance(4)
        self.assertEqual(self.game.active, "AB-1")
        self.game.advance(1)
        self.assertEqual(self.game.flights["AB-1"].status, "completed")
        second = self.game.authorize("CD-2")
        self.assertGreaterEqual(second.start, first.end)

    def test_cancel_only_pending(self):
        self.game.cancel("CD-2")
        with self.assertRaises(ValueError):
            self.game.authorize("CD-2")
        self.game.authorize("AB-1")
        with self.assertRaises(ValueError):
            self.game.cancel("AB-1")
        self.assertEqual(self.game.active, "AB-1")

    def test_reject_duplicates_and_invalid_duration(self):
        with self.assertRaises(ValueError):
            self.game.request("AB-1", "landing")
        with self.assertRaises(ValueError):
            self.game.request("ZZ", "takeoff", -1)
        with self.assertRaises(ValueError):
            self.game.advance(0)
        self.assertEqual(len(self.game.waiting()), 2)

    def test_elapsed_minutes_cross_fall_back_without_releasing_runway_early(self):
        zone = ZoneInfo("America/New_York")
        start = datetime(2026, 11, 1, 1, 55, tzinfo=zone)
        game = AirportGame(start)
        game.request("AA", "landing", 10)
        game.request("BB", "takeoff", 5)
        op = game.authorize("AA")
        self.assertEqual(op.end.astimezone(timezone.utc),
                         start.astimezone(timezone.utc) + timedelta(minutes=10))
        self.assertEqual((op.end.hour, op.end.minute, op.end.fold), (1, 5, 1))
        game.advance(1)
        self.assertEqual(game.active, "AA")
        self.assertEqual(game.completed, [])
        game.advance(4)
        self.assertEqual((game.clock.hour, game.clock.minute, game.clock.fold), (1, 0, 1))
        with self.assertRaisesRegex(ValueError, "runway occupied"):
            game.authorize("BB")
        game.advance(5)
        self.assertEqual(game.completed, ["AA"])
        self.assertEqual(game.authorize("BB").start.astimezone(timezone.utc),
                         op.end.astimezone(timezone.utc))

    def test_elapsed_minutes_skip_nonexistent_spring_forward_times(self):
        zone = ZoneInfo("America/New_York")
        start = datetime(2026, 3, 8, 1, 55, tzinfo=zone)
        game = AirportGame(start)
        game.request("AA", "landing", 10)
        op = game.authorize("AA")
        self.assertEqual((op.end.hour, op.end.minute), (3, 5))
        game.advance(4)
        self.assertEqual(game.active, "AA")
        game.advance(6)
        self.assertEqual(game.completed, ["AA"])
        self.assertEqual((game.clock.hour, game.clock.minute), (3, 5))

    def test_clock_is_controlled(self):
        a = AirportGame(datetime(2026, 1, 1, 8))
        b = AirportGame(datetime(2026, 1, 1, 8))
        for g in (a, b):
            g.request("AA", "landing", 5)
            g.authorize("AA")
            g.advance(5)
        self.assertEqual(a.clock, b.clock)
        self.assertEqual(a.completed, b.completed)


if __name__ == "__main__":
    unittest.main()
