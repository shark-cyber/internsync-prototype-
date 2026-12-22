# InternSync social clips

9-second vertical (1080x1920, 30 fps) animated clips in the flat explainer style.

    pip install cairocffi   # needs ffmpeg and the "Inter Display" font (falls back to any sans)
    python3 render.py all            # renders every clip to "InternSync <name> clip.mp4"
    python3 render.py noise --stills # key frames only, for checking

Add a new clip by writing a `clip_<name>(c, t)` function and registering it in `CLIPS`.
Rules: never show invented stats, reviews or real company logos; end every clip with `end_card`.
