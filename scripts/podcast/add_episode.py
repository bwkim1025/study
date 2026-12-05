#!/usr/bin/env python3
"""만든 회차를 앱에 붙인다.

  python3 scripts/podcast/add_episode.py 2026-12-05 build/

build/<날짜>.mp3 를 assets/daily-audio/<날짜>-study.mp3 로 옮기고,
assets/podcast-listen.json 의 episodes[날짜]를 쓴다. 지난 날짜의 기록은 건드리지 않는다.
"""
import json, os, shutil, sys

def main():
    date, build = sys.argv[1], sys.argv[2]
    root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    ep = json.load(open(os.path.join(build, date + ".json"), encoding="utf-8"))["episode"]
    out = os.path.join(root, "assets", "daily-audio"); os.makedirs(out, exist_ok=True)
    rel = "assets/daily-audio/%s-study.mp3" % date
    shutil.copy(os.path.join(build, date + ".mp3"), os.path.join(root, rel))
    p = os.path.join(root, "assets", "podcast-listen.json")
    j = json.load(open(p, encoding="utf-8"))
    j.setdefault("episodes", {})[date] = {"date": date, "title": "땡이네 공부 · " + date, "audio": rel, "durationSec": ep["durationSec"], "chapters": ep["chapters"]}
    with open(p, "w", encoding="utf-8") as f:
        json.dump(j, f, ensure_ascii=False, indent=2); f.write("\n")
    print("붙임:", rel, "%d초" % ep["durationSec"], "장 %d개" % len(ep["chapters"]))

if __name__ == "__main__":
    main()
