#!/usr/bin/env python3
"""Build content/level-XX.json from content-src/level-XX.json + curriculum/level-XX.json.
Authoring files are compact: every MCQ is [question, correct, wrong1, wrong2, wrong3] with the
correct option FIRST; this script places it at a balanced, deterministic position.
Usage: python3 scripts/build_content.py [level ...]   (no args = every level that has a source file)
"""
import json, os, random, sys, glob

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def mcq(item, rnd):
    q, c, *d = item
    assert len(d) == 3 and len({c, *d}) == 4, item
    pos = rnd.randrange(4)
    opts = d[:]
    opts.insert(pos, c)
    return {"q": q, "options": opts, "answer": pos}

def balanced(n, seed):
    base = ([0, 1, 2, 3] * ((n + 3) // 4))[:n]
    random.Random(seed).shuffle(base)
    return base

def build(level):
    src = json.load(open(f"{ROOT}/content-src/level-{level:02d}.json"))
    cur = json.load(open(f"{ROOT}/curriculum/level-{level:02d}.json"))
    out = {"level": level, "cefr": cur["cefr"], "units": []}
    for cu in cur["units"]:
        su = next(u for u in src["units"] if u["unit"] == cu["unit"])
        unit = {"unit": cu["unit"], "theme": cu["theme"], "lessons": []}
        for cl in cu["lessons"]:
            sl = next(l for l in su["lessons"] if l["n"] == cl["n"])
            seed = level * 1000 + cu["unit"] * 10 + cl["n"]
            qs = [("g", i) for i in range(len(sl["g"]["q"]))] + [("l", i) for i in range(len(sl["l"]["q"]))]
            pos = balanced(len(qs), seed)
            def place(item, p):
                q, c, *d = item
                assert len(d) == 3 and len({c, *d}) == 4, (level, cu["unit"], cl["n"], item)
                opts = d[:]; opts.insert(p, c)
                return {"q": q, "options": opts, "answer": p}
            gq = [place(sl["g"]["q"][i], pos[k]) for k, (t, i) in enumerate(qs) if t == "g"]
            lq = [place(sl["l"]["q"][i], pos[k]) for k, (t, i) in enumerate(qs) if t == "l"]
            unit["lessons"].append({
                "n": cl["n"], "title": cl["title"], "goal": cl["goal"],
                "explanation": sl["x"],
                "vocabulary": [{"word": w, "meaning": m, "example": e, "id": idn} for w, m, e, idn in sl["v"]],
                "grammar": {"point": cl["grammar"], "rule": sl["g"]["rule"], "examples": sl["g"]["ex"], "exercises": gq},
                "listening": {"dialogue": [{"s": s, "t": t} for s, t in sl["l"]["d"]], "questions": lq},
                "speaking": {"prompt": sl["s"]["p"], "model_answer": sl["s"]["m"], "useful_phrases": sl["s"]["u"]},
            })
        out["units"].append(unit)
    json.dump(out, open(f"{ROOT}/content/level-{level:02d}.json", "w"), ensure_ascii=False, indent=1)
    return out

def validate(out):
    n = 0
    for u in out["units"]:
        assert len(u["lessons"]) == 4, (out["level"], u["unit"])
        for l in u["lessons"]:
            n += 1
            where = (out["level"], u["unit"], l["n"])
            assert len(l["explanation"].split()) >= 25, ("explanation too short", where)
            assert len(l["vocabulary"]) == 6 and all(all(v.values()) for v in l["vocabulary"]), ("vocab", where)
            assert len(l["grammar"]["examples"]) >= 2 and len(l["grammar"]["exercises"]) == 3, ("grammar", where)
            assert len(l["listening"]["dialogue"]) >= 2 and len(l["listening"]["questions"]) == 2, ("listening", where)
            sp = l["speaking"]
            assert sp["prompt"] and sp["model_answer"] and len(sp["useful_phrases"]) >= 3, ("speaking", where)
            for q in l["grammar"]["exercises"] + l["listening"]["questions"]:
                assert 0 <= q["answer"] <= 3 and len(set(q["options"])) == 4, ("mcq", where)
    return n

if __name__ == "__main__":
    levels = [int(a) for a in sys.argv[1:]] or sorted(int(os.path.basename(f)[6:8]) for f in glob.glob(f"{ROOT}/content-src/level-*.json"))
    total = 0
    for lv in levels:
        total += validate(build(lv))
        print("level", lv, "ok")
    print("lessons built:", total)
