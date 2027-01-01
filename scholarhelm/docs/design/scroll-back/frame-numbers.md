# Scrolling: missed frames before and after (Thursday 31 December 2026)

Measured in Chrome on an iPhone-sized screen (390 by 844) with the processor slowed down four times, scrolling each screen to the bottom and back with a steady finger-like scroll. "Missed" is the share of frames that took longer than one screen refresh (16.7 thousandths of a second). "Slowest" is the 95th slowest frame in 100. Target: at most 5 in 100 missed and the slowest at most 16.8.

| Where | Role | Screen | Before: slowest (ms) | Before: missed in 100 | After: slowest (ms) | After: missed in 100 |
|---|---|---|---|---|---|---|
| App | School admin | People (longest list) | 33.4 | 26.4 | 16.8 | 0.2 |
| App | School admin | Today | 33.3 | 12.7 | 16.8 | 0 |
| App | School admin | Settings | 33.3 | 8.9 | 16.7 | 0.1 |
| App | Student | Today | 33.4 | 15.8 | 16.7 | 0 |
| App | Student | Me | 33.3 | 16.6 | 16.8 | 0 |
| App | Parent | Settings | - | - | 16.8 | 0.2 |
| App | Teacher | Today | - | - | 16.8 | 0 |
| App | Teacher | Settings | - | - | 16.8 | 0.4 |
| Preview | Parent | Settings | 33.4 | 23.8 | 16.8 | 0.6 |
| Preview | Student | Timetable | 33.3 | 8.8 | 16.7 | 0.8 |
| Preview | Student | Me | 33.4 | 19.1 | 16.8 | 0 |
| Preview | Student | Settings | 33.4 | 23 | 16.8 | 0.1 |
| Preview | Teacher | Office | 33.3 | 11.7 | 16.7 | 0 |
| Preview | Teacher | Settings | 33.4 | 22.6 | 16.8 | 0.1 |
| Preview | School admin | People | 33.4 | 18.1 | 16.7 | 0.3 |
| Preview | School admin | Settings | 33.4 | 22.3 | 16.8 | 0.5 |

A dash: not measured before the change (the before run covered the student and school admin in the app, all four roles in the preview). No layout jumps and no layout shift (CLS 0) on any screen after the change.
